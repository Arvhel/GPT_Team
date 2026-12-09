"use client";

import Link from "next/link";
import { useState, type ChangeEvent, type FormEvent } from "react";
import type { Employee } from "@/app/actions/employees";
import {
  employmentStatuses,
  employmentTypes,
  readEmployeeFormValues,
  validateEmployeeForm,
  type EmployeeFormErrors,
  type EmployeeFormField,
} from "@/app/employees/employee-form-validation";

type EmployeeFormAction = (formData: FormData) => void | Promise<void>;
type EmployeeFormRecord = Pick<
  Employee,
  | "id"
  | "employee_code"
  | "first_name"
  | "last_name"
  | "email"
  | "phone"
  | "job_id"
  | "department_id"
  | "hire_date"
  | "separation_date"
  | "employment_type"
  | "employment_status"
>;

type EmployeeRecordFormProps = {
  employee?: EmployeeFormRecord;
  action: EmployeeFormAction;
  departments: { id: string; name: string }[];
  jobs: { id: string; title: string }[];
  error?: string;
};

const errorMessages: Record<string, string> = {
  "invalid-input":
    "The employee details did not pass validation. Review the fields and try again.",
  "employee-number-exists":
    "An employee with that employee number already exists.",
  "email-exists": "An employee with that email address already exists.",
  "invalid-separation-date":
    "Enter a valid separation date that is on or after the hire date.",
  "save-failed": "The employee could not be saved. Please try again.",
};

function getOptionLabel(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export default function EmployeeRecordForm({
  employee,
  action,
  departments,
  jobs,
  error,
}: EmployeeRecordFormProps) {
  const [fieldErrors, setFieldErrors] = useState<EmployeeFormErrors>({});
  const isEditing = employee !== undefined;
  const hireDate =
    employee?.hire_date ?? new Date().toISOString().slice(0, 10);
  const missingCatalogs = departments.length === 0 || jobs.length === 0;

  function validateChangedField(
    event: ChangeEvent<HTMLInputElement | HTMLSelectElement>,
    field: EmployeeFormField,
  ) {
    if (Object.keys(fieldErrors).length === 0) {
      return;
    }

    const form = event.currentTarget.form;
    if (!form) {
      return;
    }

    const errors = validateEmployeeForm(
      readEmployeeFormValues(new FormData(form)),
    );
    setFieldErrors((previous) => {
      const updatedErrors = {
        ...previous,
        [field]: errors[field],
      };
      if (field === "employment_status" || field === "hire_date") {
        updatedErrors.separation_date = errors.separation_date;
      }
      return updatedErrors;
    });
  }

  function validateBeforeSubmit(event: FormEvent<HTMLFormElement>) {
    const errors = validateEmployeeForm(
      readEmployeeFormValues(new FormData(event.currentTarget)),
    );
    setFieldErrors(errors);

    const firstInvalidField = Object.keys(errors)[0];
    if (firstInvalidField) {
      event.preventDefault();
      event.currentTarget
        .querySelector<HTMLElement>(`[name="${firstInvalidField}"]`)
        ?.focus();
    }
  }

  function fieldError(field: EmployeeFormField) {
    return fieldErrors[field] ? (
      <span className="hrm-field-error" id={`${field}-error`}>
        {fieldErrors[field]}
      </span>
    ) : null;
  }

  return (
    <form
      className="hrm-form employee-record-form"
      action={action}
      noValidate
      onSubmit={validateBeforeSubmit}
    >
      {error && (
        <p className="form-message form-error" role="alert">
          {errorMessages[error] ??
            "The employee could not be saved. Please try again."}
        </p>
      )}
      {departments.length === 0 && (
        <p className="form-message form-error" role="alert">
          Create a department before assigning an employee.{" "}
          <Link href="/departments">Manage departments</Link>
        </p>
      )}
      {jobs.length === 0 && (
        <p className="form-message form-error" role="alert">
          Create a job before assigning an employee.{" "}
          <Link href="/jobs">Manage jobs</Link>
        </p>
      )}
      <div className="hrm-form-grid">
        <label>
          Employee number
          <input
            name="employee_code"
            required
            maxLength={50}
            autoComplete="off"
            defaultValue={employee?.employee_code ?? ""}
            aria-invalid={Boolean(fieldErrors.employee_code)}
            aria-describedby={
              fieldErrors.employee_code ? "employee_code-error" : undefined
            }
            onChange={(event) =>
              validateChangedField(event, "employee_code")
            }
          />
          {fieldError("employee_code")}
        </label>
        <label>
          First name
          <input
            name="first_name"
            required
            maxLength={100}
            autoComplete="given-name"
            defaultValue={employee?.first_name ?? ""}
            aria-invalid={Boolean(fieldErrors.first_name)}
            aria-describedby={
              fieldErrors.first_name ? "first_name-error" : undefined
            }
            onChange={(event) => validateChangedField(event, "first_name")}
          />
          {fieldError("first_name")}
        </label>
        <label>
          Last name
          <input
            name="last_name"
            required
            maxLength={100}
            autoComplete="family-name"
            defaultValue={employee?.last_name ?? ""}
            aria-invalid={Boolean(fieldErrors.last_name)}
            aria-describedby={
              fieldErrors.last_name ? "last_name-error" : undefined
            }
            onChange={(event) => validateChangedField(event, "last_name")}
          />
          {fieldError("last_name")}
        </label>
        <label>
          Email
          <input
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            defaultValue={employee?.email ?? ""}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "email-error" : undefined}
            onChange={(event) => validateChangedField(event, "email")}
          />
          {fieldError("email")}
        </label>
        <label>
          Phone <span className="hrm-hint">(optional)</span>
          <input
            name="phone"
            type="tel"
            maxLength={30}
            autoComplete="tel"
            defaultValue={employee?.phone ?? ""}
            aria-invalid={Boolean(fieldErrors.phone)}
            aria-describedby={fieldErrors.phone ? "phone-error" : undefined}
            onChange={(event) => validateChangedField(event, "phone")}
          />
          {fieldError("phone")}
        </label>
        <label>
          Department
          <select
            name="department_id"
            required
            defaultValue={employee?.department_id ?? ""}
            aria-invalid={Boolean(fieldErrors.department_id)}
            aria-describedby={
              fieldErrors.department_id ? "department_id-error" : undefined
            }
            onChange={(event) => validateChangedField(event, "department_id")}
          >
            <option value="">Select a department</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </select>
          {fieldError("department_id")}
        </label>
        <label>
          Job / position
          <select
            name="job_id"
            required
            defaultValue={employee?.job_id ?? ""}
            aria-invalid={Boolean(fieldErrors.job_id)}
            aria-describedby={fieldErrors.job_id ? "job_id-error" : undefined}
            onChange={(event) => validateChangedField(event, "job_id")}
          >
            <option value="">Select a job</option>
            {jobs.map((job) => (
              <option key={job.id} value={job.id}>
                {job.title}
              </option>
            ))}
          </select>
          {fieldError("job_id")}
        </label>
        <label>
          Hire date
          <input
            name="hire_date"
            type="date"
            required
            defaultValue={hireDate}
            aria-invalid={Boolean(fieldErrors.hire_date)}
            aria-describedby={
              fieldErrors.hire_date ? "hire_date-error" : undefined
            }
            onChange={(event) => validateChangedField(event, "hire_date")}
          />
          {fieldError("hire_date")}
        </label>
        <label>
          Separation date{" "}
          <span className="hrm-hint">(required for terminated employees)</span>
          <input
            name="separation_date"
            type="date"
            defaultValue={employee?.separation_date ?? ""}
            required={employee?.employment_status === "terminated"}
            aria-invalid={Boolean(fieldErrors.separation_date)}
            aria-describedby={
              fieldErrors.separation_date
                ? "separation_date-error"
                : undefined
            }
            onChange={(event) =>
              validateChangedField(event, "separation_date")
            }
          />
          {fieldError("separation_date")}
        </label>
        <label>
          Employment type
          <select
            name="employment_type"
            required
            defaultValue={employee?.employment_type ?? "full_time"}
            aria-invalid={Boolean(fieldErrors.employment_type)}
            aria-describedby={
              fieldErrors.employment_type
                ? "employment_type-error"
                : undefined
            }
            onChange={(event) =>
              validateChangedField(event, "employment_type")
            }
          >
            {employmentTypes.map((type) => (
              <option key={type} value={type}>
                {getOptionLabel(type)}
              </option>
            ))}
          </select>
          {fieldError("employment_type")}
        </label>
        <label>
          Employment status
          <select
            name="employment_status"
            required
            defaultValue={employee?.employment_status ?? "active"}
            aria-invalid={Boolean(fieldErrors.employment_status)}
            aria-describedby={
              fieldErrors.employment_status
                ? "employment_status-error"
                : undefined
            }
            onChange={(event) =>
              validateChangedField(event, "employment_status")
            }
          >
            {employmentStatuses.map((status) => (
              <option key={status} value={status}>
                {getOptionLabel(status)}
              </option>
            ))}
          </select>
          {fieldError("employment_status")}
        </label>
      </div>
      <div className="hrm-actions">
        <button type="submit" disabled={missingCatalogs}>
          {isEditing ? "Save changes" : "Create employee"}
        </button>
        <Link href={isEditing ? `/employees/${employee.id}` : "/employees"}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
