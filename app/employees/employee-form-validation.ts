import type {
  EmployeeStatus,
  EmploymentStatus,
  EmploymentType,
} from "@/utils/supabase/database.types";

export const employeeRecordStatuses: readonly EmployeeStatus[] = [
  "active",
  "archived",
];
export const employmentStatuses: readonly EmploymentStatus[] = [
  "active",
  "on_leave",
  "terminated",
  "suspended",
];
export const employmentTypes: readonly EmploymentType[] = [
  "full_time",
  "part_time",
  "contractor",
  "intern",
];

export type EmployeeFormValues = {
  employee_code: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  job_id: string;
  department_id: string;
  hire_date: string;
  employment_type: string;
  employment_status: string;
  status: string;
};

export type EmployeeFormField = keyof EmployeeFormValues;
export type EmployeeFormErrors = Partial<
  Record<EmployeeFormField, string>
>;
export type EmployeeFormRecord = Omit<
  EmployeeFormValues,
  "phone" | "employment_type" | "employment_status" | "status"
> & {
  phone: string | null;
  employment_type: EmploymentType;
  employment_status: EmploymentStatus;
  status: EmployeeStatus;
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isEmployeeRecordStatus(
  value: string,
): value is EmployeeStatus {
  return employeeRecordStatuses.some((status) => status === value);
}

export function isEmploymentStatus(
  value: string,
): value is EmploymentStatus {
  return employmentStatuses.some((status) => status === value);
}

export function isEmploymentType(value: string): value is EmploymentType {
  return employmentTypes.some((type) => type === value);
}

export function readEmployeeFormValues(formData: FormData): EmployeeFormValues {
  const readText = (name: EmployeeFormField) => {
    const value = formData.get(name);
    return typeof value === "string" ? value.trim() : "";
  };

  return {
    employee_code: readText("employee_code"),
    first_name: readText("first_name"),
    last_name: readText("last_name"),
    email: readText("email"),
    phone: readText("phone"),
    job_id: readText("job_id"),
    department_id: readText("department_id"),
    hire_date: readText("hire_date"),
    employment_type: readText("employment_type"),
    employment_status: readText("employment_status"),
    status: readText("status"),
  };
}

export function validateEmployeeForm(
  values: EmployeeFormValues,
): EmployeeFormErrors {
  const errors: EmployeeFormErrors = {};
  const employeeCode = values.employee_code.trim();
  const firstName = values.first_name.trim();
  const lastName = values.last_name.trim();
  const email = values.email.trim();
  const phone = values.phone.trim();

  if (!employeeCode) {
    errors.employee_code = "Enter an employee number.";
  } else if (employeeCode.length > 50) {
    errors.employee_code =
      "Employee numbers must be 50 characters or fewer.";
  }

  if (!firstName) {
    errors.first_name = "Enter a first name.";
  } else if (firstName.length > 100) {
    errors.first_name = "First names must be 100 characters or fewer.";
  }

  if (!lastName) {
    errors.last_name = "Enter a last name.";
  } else if (lastName.length > 100) {
    errors.last_name = "Last names must be 100 characters or fewer.";
  }

  if (!email) {
    errors.email = "Enter an email address.";
  } else if (email.length > 254) {
    errors.email = "Email addresses must be 254 characters or fewer.";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (phone.length > 30) {
    errors.phone = "Phone numbers must be 30 characters or fewer.";
  }

  if (!uuidPattern.test(values.job_id)) {
    errors.job_id = "Choose a job.";
  }

  if (!uuidPattern.test(values.department_id)) {
    errors.department_id = "Choose a department.";
  }

  const hireDate = values.hire_date;
  const parsedDate =
    /^\d{4}-\d{2}-\d{2}$/.test(hireDate)
      ? new Date(`${hireDate}T00:00:00.000Z`)
      : null;
  if (
    !parsedDate ||
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== hireDate
  ) {
    errors.hire_date = "Enter a valid hire date.";
  }

  if (!isEmploymentType(values.employment_type)) {
    errors.employment_type = "Choose a valid employment type.";
  }

  if (!isEmploymentStatus(values.employment_status)) {
    errors.employment_status = "Choose a valid employment status.";
  }

  if (!isEmployeeRecordStatus(values.status)) {
    errors.status = "Choose a valid employee record status.";
  }

  return errors;
}

export function parseEmployeeForm(
  formData: FormData,
): EmployeeFormRecord | null {
  const values = readEmployeeFormValues(formData);
  if (Object.keys(validateEmployeeForm(values)).length > 0) {
    return null;
  }

  if (
    !isEmploymentType(values.employment_type) ||
    !isEmploymentStatus(values.employment_status) ||
    !isEmployeeRecordStatus(values.status)
  ) {
    return null;
  }

  return {
    ...values,
    email: values.email.toLowerCase(),
    phone: values.phone || null,
    employment_type: values.employment_type,
    employment_status: values.employment_status,
    status: values.status,
  };
}
