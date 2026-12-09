"use client";

import { useState, type FormEvent } from "react";
import type { Department } from "@/app/actions/departments";

type DepartmentFormAction = (formData: FormData) => void | Promise<void>;
type DepartmentRecord = Pick<Department, "id" | "name" | "description">;
type DepartmentFieldErrors = {
  name?: string;
  description?: string;
};

type DepartmentRecordFormProps = {
  department?: DepartmentRecord;
  action: DepartmentFormAction;
  compact?: boolean;
};

export default function DepartmentRecordForm({
  department,
  action,
  compact = false,
}: DepartmentRecordFormProps) {
  const [errors, setErrors] = useState<DepartmentFieldErrors>({});

  function validateBeforeSubmit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const formData = new FormData(form);
    const nameValue = formData.get("name");
    const descriptionValue = formData.get("description");
    const name = typeof nameValue === "string" ? nameValue.trim() : "";
    const description =
      typeof descriptionValue === "string" ? descriptionValue.trim() : "";
    const nextErrors: DepartmentFieldErrors = {};

    if (!name) {
      nextErrors.name = "Enter a department name.";
    } else if (name.length > 120) {
      nextErrors.name = "Department names must be 120 characters or fewer.";
    }

    if (description.length > 2000) {
      nextErrors.description =
        "Descriptions must be 2,000 characters or fewer.";
    }

    setErrors(nextErrors);
    if (nextErrors.name || nextErrors.description) {
      event.preventDefault();
      const firstInvalidField = nextErrors.name ? "name" : "description";
      form.querySelector<HTMLInputElement | HTMLTextAreaElement>(
        `[name="${firstInvalidField}"]`,
      )?.focus();
    }
  }

  return (
    <form
      action={action}
      className={
        compact
          ? "hrm-form hrm-department-edit-form"
          : "hrm-form hrm-department-create-form"
      }
      noValidate
      onSubmit={validateBeforeSubmit}
    >
      <div className="hrm-form-grid">
        <label>
          Department name
          <input
            name="name"
            required
            maxLength={120}
            defaultValue={department?.name ?? ""}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "department-name-error" : undefined}
            onChange={() =>
              setErrors((previous) => ({ ...previous, name: undefined }))
            }
          />
          {errors.name && (
            <span className="hrm-field-error" id="department-name-error">
              {errors.name}
            </span>
          )}
        </label>
        <label>
          Description <span className="hrm-hint">(optional)</span>
          <textarea
            name="description"
            rows={compact ? 2 : 3}
            maxLength={2000}
            defaultValue={department?.description ?? ""}
            aria-invalid={Boolean(errors.description)}
            aria-describedby={
              errors.description ? "department-description-error" : undefined
            }
            onChange={() =>
              setErrors((previous) => ({
                ...previous,
                description: undefined,
              }))
            }
          />
          {errors.description && (
            <span
              className="hrm-field-error"
              id="department-description-error"
            >
              {errors.description}
            </span>
          )}
        </label>
      </div>
      <button className="link-button" type="submit">
        {department ? "Save changes" : "Create department"}
      </button>
    </form>
  );
}
