import type { EmployeeJobHistoryRow } from "@/utils/supabase/database.types";

export type EmployeeJobHistoryFormValues = {
  previous_job_id: string;
  new_job_id: string;
  previous_department_id: string;
  new_department_id: string;
  effective_date: string;
  notes: string;
};

export type EmployeeJobHistoryFormErrors = Partial<
  Record<keyof EmployeeJobHistoryFormValues, string>
>;

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function readEmployeeJobHistoryFormValues(
  formData: FormData,
): EmployeeJobHistoryFormValues {
  const readText = (field: keyof EmployeeJobHistoryFormValues) => {
    const value = formData.get(field);
    return typeof value === "string" ? value.trim() : "";
  };

  return {
    previous_job_id: readText("previous_job_id"),
    new_job_id: readText("new_job_id"),
    previous_department_id: readText("previous_department_id"),
    new_department_id: readText("new_department_id"),
    effective_date: readText("effective_date"),
    notes: readText("notes"),
  };
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export function validateEmployeeJobHistoryForm(
  values: EmployeeJobHistoryFormValues,
  records: EmployeeJobHistoryRow[] = [],
  editingRecordId?: string,
): EmployeeJobHistoryFormErrors {
  const errors: EmployeeJobHistoryFormErrors = {};
  const editingRecord = records.find(
    (record) => record.id === editingRecordId,
  );

  if (values.previous_job_id && !uuidPattern.test(values.previous_job_id)) {
    errors.previous_job_id = "Select a valid previous job.";
  }
  if (!uuidPattern.test(values.new_job_id)) {
    errors.new_job_id = "Select a new job.";
  }
  if (
    values.previous_department_id &&
    !uuidPattern.test(values.previous_department_id)
  ) {
    errors.previous_department_id = "Select a valid previous department.";
  }
  if (!uuidPattern.test(values.new_department_id)) {
    errors.new_department_id = "Select a new department.";
  }
  if (!isValidDate(values.effective_date)) {
    errors.effective_date = "Enter a valid effective date.";
  } else if (
    editingRecord?.end_date &&
    values.effective_date > editingRecord.end_date
  ) {
    errors.effective_date = "The effective date cannot be after this entry's end date.";
  } else if (
    records.some(
      (record) =>
        record.id !== editingRecordId &&
        record.effective_date === values.effective_date,
    )
  ) {
    errors.effective_date =
      "A job history entry already exists for this effective date.";
  }
  if (values.notes.length > 2000) {
    errors.notes = "Notes must be 2,000 characters or fewer.";
  }

  return errors;
}
