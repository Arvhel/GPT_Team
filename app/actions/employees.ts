"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  getSeparationDateError,
  isEmployeeRecordStatus,
  parseEmployeeForm,
  readEmployeeFormValues,
  validateEmployeeForm,
} from "@/app/employees/employee-form-validation";
import type {
  EmployeeStatus,
  EmploymentStatus,
  EmploymentType,
} from "@/utils/supabase/database.types";
import { throwSupabaseError } from "@/utils/supabase/action-errors";
import { EmployeeDirectorySchemaError } from "@/utils/supabase/employee-directory-schema-error";
import {
  isMissingJobCatalogSchema,
  JobCatalogSchemaError,
} from "@/utils/supabase/job-catalog-schema-error";
import {
  getHrAccess,
  requireHrManager,
  requireHrPermission,
} from "@/utils/supabase/hr-access";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const employeeFields =
  "id, employee_code, first_name, last_name, email, phone, position, department_id, job_id, hire_date, separation_date, employment_type, employment_status, status, created_at, updated_at";

export type Employee = {
  id: string;
  employee_code: string | null;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  position: string | null;
  department_id: string | null;
  job_id: string | null;
  department_name: string | null;
  hire_date: string;
  separation_date: string | null;
  employment_type: EmploymentType;
  employment_status: EmploymentStatus;
  status: EmployeeStatus;
  created_at: string;
  updated_at: string;
};

function invalidEmployeeForm(path: string): never {
  redirect(`${path}?error=invalid-input`);
}

function parseEmployeeFormForAction(formData: FormData, path: string) {
  const formErrors = validateEmployeeForm(readEmployeeFormValues(formData));
  if (formErrors.separation_date) {
    redirect(`${path}?error=invalid-separation-date`);
  }

  const employee = parseEmployeeForm(formData);
  if (!employee) {
    invalidEmployeeForm(path);
  }

  return employee;
}

function duplicateEmployeeFormError(error: {
  code: string;
  details: string;
  message: string;
}): "employee-number-exists" | "email-exists" | null {
  if (error.code !== "23505") {
    return null;
  }

  const description = `${error.message} ${error.details}`.toLowerCase();
  if (
    description.includes("employee_code") ||
    description.includes("employee code")
  ) {
    return "employee-number-exists";
  }
  if (description.includes("email")) {
    return "email-exists";
  }

  return null;
}

async function validateDepartment(
  supabase: Awaited<ReturnType<typeof requireHrManager>>["supabase"],
  departmentId: string,
  errorPath: string,
) {
  const { data, error } = await supabase
    .from("departments")
    .select("id")
    .eq("id", departmentId)
    .maybeSingle();

  if (error) {
    throwSupabaseError(
      "employees.department-validation",
      error,
      "The department could not be verified. Please try again.",
    );
  }

  if (!data) {
    invalidEmployeeForm(errorPath);
  }
}

async function validateJob(
  supabase: Awaited<ReturnType<typeof requireHrManager>>["supabase"],
  jobId: string,
  errorPath: string,
): Promise<{ id: string; title: string }> {
  const { data, error } = await supabase
    .from("jobs")
    .select("id, title")
    .eq("id", jobId)
    .maybeSingle();

  if (error) {
    throwSupabaseError(
      "employees.job-validation",
      error,
      "The job could not be verified. Please try again.",
    );
  }

  if (!data) {
    invalidEmployeeForm(errorPath);
  }

  return data;
}

async function addDepartmentNames(
  supabase: Awaited<ReturnType<typeof getHrAccess>>["supabase"],
  employees: Array<{
    id: string;
    employee_code: string | null;
    first_name: string | null;
    last_name: string | null;
    email: string | null;
    phone: string | null;
    position: string | null;
    department_id: string | null;
    job_id: string | null;
    hire_date: string;
    separation_date: string | null;
    employment_type: EmploymentType;
    employment_status: EmploymentStatus;
    status: EmployeeStatus;
    created_at: string;
    updated_at: string;
  }>,
): Promise<Employee[]> {
  const departmentIds = [
    ...new Set(
      employees
        .map((employee) => employee.department_id)
        .filter((id): id is string => id !== null),
    ),
  ];

  if (departmentIds.length === 0) {
    return employees.map((employee) => ({ ...employee, department_name: null }));
  }

  const { data: departments, error } = await supabase
    .from("departments")
    .select("id, name")
    .in("id", departmentIds);

  if (error) {
    throwSupabaseError(
      "employees.department-names",
      error,
      "Department information could not be loaded. Please try again.",
    );
  }

  const departmentNames = new Map(
    departments.map((department) => [department.id, department.name]),
  );

  return employees.map((employee) => ({
    ...employee,
    department_name:
      employee.department_id === null
        ? null
        : (departmentNames.get(employee.department_id) ?? null),
  }));
}

async function addJobTitles(
  supabase: Awaited<ReturnType<typeof getHrAccess>>["supabase"],
  employees: Employee[],
): Promise<Employee[]> {
  const jobIds = [
    ...new Set(
      employees
        .map((employee) => employee.job_id)
        .filter((id): id is string => id !== null),
    ),
  ];

  if (jobIds.length === 0) {
    return employees;
  }

  const { data: jobs, error } = await supabase
    .from("jobs")
    .select("id, title")
    .in("id", jobIds);

  if (error) {
    if (isMissingJobCatalogSchema(error)) {
      console.error(
        "[employees.job-titles] Job catalog schema is missing.",
        error,
      );
      throw new JobCatalogSchemaError();
    }

    throwSupabaseError(
      "employees.job-titles",
      error,
      "Job information could not be loaded. Please try again.",
    );
  }

  const jobTitles = new Map(jobs.map((job) => [job.id, job.title]));
  return employees.map((employee) => ({
    ...employee,
    position:
      employee.job_id === null
        ? employee.position
        : (jobTitles.get(employee.job_id) ?? employee.position),
  }));
}

export async function createEmployee(formData: FormData) {
  const { supabase } = await requireHrManager();
  const path = "/employees/new";
  const employee = parseEmployeeFormForAction(formData, path);

  const [, job] = await Promise.all([
    validateDepartment(supabase, employee.department_id, path),
    validateJob(supabase, employee.job_id, path),
  ]);

  const { data, error } = await supabase
    .from("employees")
    .insert({
      ...employee,
      status: "active",
      position: job.title,
      job_title: job.title,
    })
    .select("id")
    .single();

  if (error) {
    const duplicateError = duplicateEmployeeFormError(error);
    if (duplicateError) {
      redirect(`${path}?error=${duplicateError}`);
    }

    throwSupabaseError(
      "employees.create",
      error,
      "The employee could not be created. Please try again.",
    );
  }

  revalidatePath("/employees");
  revalidatePath(`/employees/${data.id}`);
  redirect(`/employees/${data.id}?message=created`);
}

export async function updateEmployee(id: string, formData: FormData) {
  const { supabase } = await requireHrManager();

  if (!uuidPattern.test(id)) {
    redirect("/employees?error=not-found");
  }

  const path = `/employees/${encodeURIComponent(id)}/edit`;
  const employee = parseEmployeeFormForAction(formData, path);

  const [, job] = await Promise.all([
    validateDepartment(supabase, employee.department_id, path),
    validateJob(supabase, employee.job_id, path),
  ]);

  const { data, error } = await supabase
    .from("employees")
    .update({
      ...employee,
      position: job.title,
      job_title: job.title,
    })
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    const duplicateError = duplicateEmployeeFormError(error);
    if (duplicateError) {
      redirect(`${path}?error=${duplicateError}`);
    }

    throwSupabaseError(
      "employees.update",
      error,
      "The employee could not be updated. Please try again.",
    );
  }

  if (!data) {
    redirect("/employees?error=not-found");
  }

  revalidatePath("/employees");
  revalidatePath(`/employees/${id}`);
  redirect(`/employees/${id}?message=updated`);
}

export async function archiveEmployee(id: string, formData: FormData) {
  const { supabase } = await requireHrManager();

  if (!uuidPattern.test(id)) {
    redirect("/employees?error=not-found");
  }

  const employeePath = `/employees/${id}`;
  const { data: employee, error: employeeError } = await supabase
    .from("employees")
    .select("hire_date, status")
    .eq("id", id)
    .maybeSingle();

  if (employeeError) {
    console.error("[employees.archive] Could not load employee.", employeeError);
    redirect("/employees?error=archive-failed");
  }

  if (!employee || employee.status !== "active") {
    redirect("/employees?error=not-found");
  }

  const separationDateValue = formData.get("separation_date");
  const separationDate =
    typeof separationDateValue === "string" ? separationDateValue.trim() : "";
  if (getSeparationDateError(separationDate, employee.hire_date, true)) {
    redirect(`${employeePath}?error=invalid-separation-date`);
  }

  const { data, error } = await supabase
    .from("employees")
    .update({
      status: "archived",
      employment_status: "terminated",
      separation_date: separationDate,
    })
    .eq("id", id)
    .eq("status", "active")
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "23514") {
      redirect(`${employeePath}?error=invalid-separation-date`);
    }

    console.error("[employees.archive] Supabase request failed.", error);
    redirect("/employees?error=archive-failed");
  }

  if (!data) {
    redirect("/employees?error=not-found");
  }

  revalidatePath("/employees");
  revalidatePath(employeePath);
  redirect("/employees?status=archived&message=archived");
}

export async function restoreEmployee(id: string) {
  const { supabase } = await requireHrManager();

  if (!uuidPattern.test(id)) {
    redirect("/employees?error=not-found");
  }

  const { data, error } = await supabase
    .from("employees")
    .update({
      status: "active",
      employment_status: "active",
      separation_date: null,
    })
    .eq("id", id)
    .eq("status", "archived")
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("[employees.restore] Supabase request failed.", error);
    redirect("/employees?error=restore-failed");
  }

  if (!data) {
    redirect("/employees?error=not-found");
  }

  revalidatePath("/employees");
  revalidatePath(`/employees/${id}`);
  redirect("/employees?status=active&message=restored");
}

export async function getEmployees(
  searchQuery?: string,
  departmentId?: string,
  status?: string,
  jobId?: string,
): Promise<Employee[]> {
  const { supabase } = await getHrAccess();
  const query = supabase
    .from("employees")
    .select(employeeFields)
    .order("created_at", { ascending: false });
  const search = searchQuery?.trim().slice(0, 100);

  if (search) {
    const toPattern = (value: string) =>
      `"%${value
        .replaceAll("\\", "\\\\")
        .replaceAll('"', '\\"')
        .replaceAll("%", "\\%")
        .replaceAll("_", "\\_")}%"`;
    const pattern = toPattern(search);
    const fullNameTerms = search.split(/\s+/).filter(Boolean);
    const fullNameFilter =
      fullNameTerms.length > 1
        ? `,and(first_name.ilike.${toPattern(fullNameTerms[0])},last_name.ilike.${toPattern(fullNameTerms.slice(1).join(" "))})`
        : "";
    const jobSearchPattern = `%${search
      .replaceAll("\\", "\\\\")
      .replaceAll("%", "\\%")
      .replaceAll("_", "\\_")}%`;
    const { data: matchingJobs, error: matchingJobsError } = await supabase
      .from("jobs")
      .select("id")
      .ilike("title", jobSearchPattern);

    if (matchingJobsError) {
      throwSupabaseError(
        "employees.job-search",
        matchingJobsError,
        "Employees could not be searched. Please try again.",
      );
    }

    const jobIdFilter =
      matchingJobs.length > 0
        ? `,job_id.in.(${matchingJobs.map((job) => job.id).join(",")})`
        : "";
    const legacyPositionFilter = `,and(job_id.is.null,position.ilike.${pattern})`;
    query.or(
      `first_name.ilike.${pattern},last_name.ilike.${pattern},employee_code.ilike.${pattern},email.ilike.${pattern}${jobIdFilter}${legacyPositionFilter}${fullNameFilter}`,
    );
  }

  if (departmentId && departmentId !== "all") {
    if (!uuidPattern.test(departmentId)) {
      throw new Error("Invalid department filter.");
    }

    query.eq("department_id", departmentId);
  }

  if (status && status !== "all") {
    if (!isEmployeeRecordStatus(status)) {
      throw new Error("Invalid employee status filter.");
    }

    query.eq("status", status);
  }

  if (jobId && jobId !== "all") {
    if (!uuidPattern.test(jobId)) {
      throw new Error("Invalid job filter.");
    }

    query.eq("job_id", jobId);
  }

  const { data: employees, error } = await query;

  if (error) {
    if (
      error.code === "42P01" ||
      ((error.code === "42703" ||
        error.code === "PGRST204" ||
        error.code === "PGRST205") &&
        /(?:public\.)?employees/i.test(error.message))
    ) {
      console.error(
        "[employees.list] Employee directory schema is missing required columns.",
        error,
      );
      throw new EmployeeDirectorySchemaError();
    }
    if (isMissingJobCatalogSchema(error)) {
      console.error(
        "[employees.list] Job catalog schema is missing.",
        error,
      );
      throw new JobCatalogSchemaError();
    }

    throwSupabaseError(
      "employees.list",
      error,
      "Employees could not be loaded. Please try again.",
    );
  }

  const employeesWithDepartments = await addDepartmentNames(supabase, employees);
  return addJobTitles(supabase, employeesWithDepartments);
}

export async function getEmployeeById(id: string): Promise<Employee | null> {
  const { supabase } = await getHrAccess();

  if (!uuidPattern.test(id)) {
    return null;
  }

  const { data: employee, error } = await supabase
    .from("employees")
    .select(employeeFields)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    if (
      error.code === "42P01" ||
      ((error.code === "42703" ||
        error.code === "PGRST204" ||
        error.code === "PGRST205") &&
        /(?:public\.)?employees/i.test(error.message))
    ) {
      console.error(
        "[employees.details] Employee directory schema is missing required columns.",
        error,
      );
      throw new EmployeeDirectorySchemaError();
    }
    if (isMissingJobCatalogSchema(error)) {
      console.error(
        "[employees.details] Job catalog schema is missing.",
        error,
      );
      throw new JobCatalogSchemaError();
    }

    throwSupabaseError(
      "employees.details",
      error,
      "Employee details could not be loaded. Please try again.",
    );
  }

  if (!employee) {
    return null;
  }

  const [employeeWithDepartment] = await addDepartmentNames(supabase, [employee]);
  const [enrichedEmployee] = await addJobTitles(supabase, [employeeWithDepartment]);
  return enrichedEmployee;
}

export async function getEmployeeSalary(
  employeeId: string,
): Promise<number | null> {
  const { supabase } = await requireHrPermission("viewSalary", employeeId);
  const { data, error } = await supabase
    .from("employee_salaries")
    .select("salary")
    .eq("employee_id", employeeId)
    .maybeSingle();

  if (error) {
    throwSupabaseError(
      "employees.salary",
      error,
      "Salary information could not be loaded. Please try again.",
    );
  }

  return data?.salary ?? null;
}
