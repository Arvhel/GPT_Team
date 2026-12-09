"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  readEmployeeJobHistoryFormValues,
  validateEmployeeJobHistoryForm,
} from "@/app/employees/employee-job-history-validation";
import type { EmployeeJobHistoryRow } from "@/utils/supabase/database.types";
import { throwSupabaseError } from "@/utils/supabase/action-errors";
import {
  requireHrManager,
  requireHrPermission,
} from "@/utils/supabase/hr-access";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const historyFields =
  "id, employee_id, department_id, job_title, employment_type, effective_date, end_date, notes, previous_job_id, new_job_id, previous_department_id, new_department_id, created_at, updated_at";

function historyPath(employeeId: string) {
  return `/employees/${employeeId}`;
}

function redirectHistoryError(employeeId: string, error: string): never {
  redirect(`${historyPath(employeeId)}?historyError=${error}`);
}

function revalidateEmployeeHistory(employeeId: string) {
  revalidatePath("/employees");
  revalidatePath(historyPath(employeeId));
}

function parseHistoryForm(formData: FormData) {
  const values = readEmployeeJobHistoryFormValues(formData);
  if (Object.keys(validateEmployeeJobHistoryForm(values)).length > 0) {
    return null;
  }

  return {
    values,
    previous_job_id: values.previous_job_id || null,
    new_job_id: values.new_job_id,
    previous_department_id: values.previous_department_id || null,
    new_department_id: values.new_department_id,
    effective_date: values.effective_date,
    notes: values.notes || null,
  };
}

async function validateHistorySelections(
  employeeId: string,
  supabase: Awaited<ReturnType<typeof requireHrManager>>["supabase"],
  history: NonNullable<ReturnType<typeof parseHistoryForm>>,
) {
  const jobIds = [
    ...new Set(
      [history.previous_job_id, history.new_job_id].filter(
        (id): id is string => Boolean(id),
      ),
    ),
  ];
  const departmentIds = [
    ...new Set(
      [history.previous_department_id, history.new_department_id].filter(
        (id): id is string => Boolean(id),
      ),
    ),
  ];

  const [jobs, departments] = await Promise.all([
    supabase.from("jobs").select("id, title").in("id", jobIds),
    supabase.from("departments").select("id").in("id", departmentIds),
  ]);

  if (jobs.error) {
    console.error(
      "[employees.job-history.validate-jobs] Supabase request failed.",
      jobs.error,
    );
    redirectHistoryError(employeeId, "check-failed");
  }
  if (departments.error) {
    console.error(
      "[employees.job-history.validate-departments] Supabase request failed.",
      departments.error,
    );
    redirectHistoryError(employeeId, "check-failed");
  }
  if (
    jobs.data.length !== jobIds.length ||
    departments.data.length !== departmentIds.length
  ) {
    return null;
  }

  const newJob = jobs.data.find((job) => job.id === history.new_job_id);
  return newJob ? { newJobTitle: newJob.title } : null;
}

async function ensureEmployeeExists(
  employeeId: string,
  supabase: Awaited<ReturnType<typeof requireHrManager>>["supabase"],
) {
  const { data, error } = await supabase
    .from("employees")
    .select("id")
    .eq("id", employeeId)
    .maybeSingle();

  if (error) {
    console.error(
      "[employees.job-history.employee-check] Supabase request failed.",
      error,
    );
    redirectHistoryError(employeeId, "check-failed");
  }
  if (!data) redirectHistoryError(employeeId, "not-found");
}

async function hasDuplicateEffectiveDate(
  supabase: Awaited<ReturnType<typeof requireHrManager>>["supabase"],
  employeeId: string,
  effectiveDate: string,
  excludeRecordId?: string,
) {
  let query = supabase
    .from("employee_job_history")
    .select("id")
    .eq("employee_id", employeeId)
    .eq("effective_date", effectiveDate);

  if (excludeRecordId) {
    query = query.neq("id", excludeRecordId);
  }

  const { data, error } = await query.maybeSingle();
  if (error) {
    console.error(
      "[employees.job-history.duplicate-check] Supabase request failed.",
      error,
    );
    return null;
  }

  return Boolean(data);
}

function handleMutationError(
  employeeId: string,
  operation: "add" | "update" | "delete",
  error: { code: string; details: string; message: string },
): never {
  if (error.code === "23505") {
    redirectHistoryError(employeeId, "effective-date-exists");
  }
  if (error.code === "42501") {
    redirectHistoryError(employeeId, "forbidden");
  }
  if (error.code === "23503") {
    redirectHistoryError(employeeId, "invalid-selection");
  }

  console.error(
    `[employees.job-history.${operation}] Supabase request failed.`,
    error,
  );
  redirectHistoryError(employeeId, `${operation}-failed`);
}

export async function getEmployeeJobHistory(
  employeeId: string,
): Promise<EmployeeJobHistoryRow[]> {
  const { supabase } = await requireHrPermission(
    "viewJobHistory",
    employeeId,
  );
  const { data, error } = await supabase
    .from("employee_job_history")
    .select(historyFields)
    .eq("employee_id", employeeId)
    .order("effective_date", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    throwSupabaseError(
      "employees.job-history.list",
      error,
      "Employee job history could not be loaded. Please try again.",
    );
  }

  return data;
}

export async function addEmployeeJobHistory(
  employeeId: string,
  formData: FormData,
) {
  const { supabase } = await requireHrManager();
  if (!uuidPattern.test(employeeId)) redirect("/employees?error=not-found");

  const history = parseHistoryForm(formData);
  if (!history) redirectHistoryError(employeeId, "invalid-input");

  await ensureEmployeeExists(employeeId, supabase);

  const selections = await validateHistorySelections(
    employeeId,
    supabase,
    history,
  );
  if (!selections) redirectHistoryError(employeeId, "invalid-selection");

  const duplicate = await hasDuplicateEffectiveDate(
    supabase,
    employeeId,
    history.effective_date,
  );
  if (duplicate === null) redirectHistoryError(employeeId, "check-failed");
  if (duplicate) redirectHistoryError(employeeId, "effective-date-exists");

  const { error } = await supabase.from("employee_job_history").insert({
    employee_id: employeeId,
    previous_job_id: history.previous_job_id,
    new_job_id: history.new_job_id,
    previous_department_id: history.previous_department_id,
    new_department_id: history.new_department_id,
    department_id: history.new_department_id,
    job_title: selections.newJobTitle,
    effective_date: history.effective_date,
    notes: history.notes,
  });

  if (error) handleMutationError(employeeId, "add", error);

  revalidateEmployeeHistory(employeeId);
  redirect(`${historyPath(employeeId)}?historyMessage=created`);
}

export async function updateEmployeeJobHistory(
  employeeId: string,
  historyId: string,
  formData: FormData,
) {
  const { supabase } = await requireHrManager();
  if (!uuidPattern.test(employeeId) || !uuidPattern.test(historyId)) {
    redirect("/employees?error=not-found");
  }

  const history = parseHistoryForm(formData);
  if (!history) redirectHistoryError(employeeId, "invalid-input");

  const selections = await validateHistorySelections(
    employeeId,
    supabase,
    history,
  );
  if (!selections) redirectHistoryError(employeeId, "invalid-selection");

  const { data: existing, error: lookupError } = await supabase
    .from("employee_job_history")
    .select("id, end_date")
    .eq("id", historyId)
    .eq("employee_id", employeeId)
    .maybeSingle();
  if (lookupError) {
    console.error(
      "[employees.job-history.update-check] Supabase request failed.",
      lookupError,
    );
    redirectHistoryError(employeeId, "check-failed");
  }
  if (!existing) redirectHistoryError(employeeId, "not-found");
  if (existing.end_date && history.effective_date > existing.end_date) {
    redirectHistoryError(employeeId, "invalid-input");
  }

  const duplicate = await hasDuplicateEffectiveDate(
    supabase,
    employeeId,
    history.effective_date,
    historyId,
  );
  if (duplicate === null) redirectHistoryError(employeeId, "check-failed");
  if (duplicate) redirectHistoryError(employeeId, "effective-date-exists");

  const { data, error } = await supabase
    .from("employee_job_history")
    .update({
      previous_job_id: history.previous_job_id,
      new_job_id: history.new_job_id,
      previous_department_id: history.previous_department_id,
      new_department_id: history.new_department_id,
      department_id: history.new_department_id,
      job_title: selections.newJobTitle,
      effective_date: history.effective_date,
      notes: history.notes,
      updated_at: new Date().toISOString(),
    })
    .eq("id", historyId)
    .eq("employee_id", employeeId)
    .select("id")
    .maybeSingle();

  if (error) handleMutationError(employeeId, "update", error);
  if (!data) redirectHistoryError(employeeId, "not-found");

  revalidateEmployeeHistory(employeeId);
  redirect(`${historyPath(employeeId)}?historyMessage=updated`);
}

export async function deleteEmployeeJobHistory(
  employeeId: string,
  historyId: string,
  _formData: FormData,
) {
  const { supabase } = await requireHrManager();
  if (!uuidPattern.test(employeeId) || !uuidPattern.test(historyId)) {
    redirect("/employees?error=not-found");
  }

  const { data, error } = await supabase
    .from("employee_job_history")
    .delete()
    .eq("id", historyId)
    .eq("employee_id", employeeId)
    .select("id")
    .maybeSingle();

  if (error) handleMutationError(employeeId, "delete", error);
  if (!data) redirectHistoryError(employeeId, "not-found");

  revalidateEmployeeHistory(employeeId);
  redirect(`${historyPath(employeeId)}?historyMessage=deleted`);
}
