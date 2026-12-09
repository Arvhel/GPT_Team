"use client";

import { useId, useState, type FormEvent } from "react";
import type { Job } from "@/app/actions/jobs";

type JobFormAction = (formData: FormData) => void | Promise<void>;
type JobRecord = Pick<Job, "id" | "title" | "description">;
type JobFieldErrors = {
  title?: string;
  description?: string;
};

type JobRecordFormProps = {
  job?: JobRecord;
  action: JobFormAction;
  compact?: boolean;
};

export default function JobRecordForm({
  job,
  action,
  compact = false,
}: JobRecordFormProps) {
  const formId = useId();
  const [errors, setErrors] = useState<JobFieldErrors>({});

  function validateBeforeSubmit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const formData = new FormData(form);
    const rawTitle = formData.get("title");
    const rawDescription = formData.get("description");
    const title = typeof rawTitle === "string" ? rawTitle.trim() : "";
    const description =
      typeof rawDescription === "string" ? rawDescription.trim() : "";
    const nextErrors: JobFieldErrors = {};

    if (!title) {
      nextErrors.title = "Enter a job title.";
    } else if (title.length > 150) {
      nextErrors.title = "Job titles must be 150 characters or fewer.";
    }

    if (description.length > 2000) {
      nextErrors.description =
        "Descriptions must be 2,000 characters or fewer.";
    }

    setErrors(nextErrors);
    if (nextErrors.title || nextErrors.description) {
      event.preventDefault();
      const firstInvalidField = nextErrors.title ? "title" : "description";
      form.querySelector<HTMLInputElement | HTMLTextAreaElement>(
        `[name="${firstInvalidField}"]`,
      )?.focus();
    }
  }

  return (
    <form
      action={action}
      className={
        compact ? "hrm-form hrm-job-edit-form" : "hrm-form hrm-job-create-form"
      }
      noValidate
      onSubmit={validateBeforeSubmit}
    >
      <div className="hrm-form-grid">
        <label>
          Job title
          <input
            name="title"
            required
            maxLength={150}
            defaultValue={job?.title ?? ""}
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? `${formId}-title-error` : undefined}
            onChange={() =>
              setErrors((previous) => ({ ...previous, title: undefined }))
            }
          />
          {errors.title && (
            <span className="hrm-field-error" id={`${formId}-title-error`}>
              {errors.title}
            </span>
          )}
        </label>
        <label>
          Description <span className="hrm-hint">(optional)</span>
          <textarea
            name="description"
            rows={compact ? 2 : 3}
            maxLength={2000}
            defaultValue={job?.description ?? ""}
            aria-invalid={Boolean(errors.description)}
            aria-describedby={
              errors.description ? `${formId}-description-error` : undefined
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
              id={`${formId}-description-error`}
            >
              {errors.description}
            </span>
          )}
        </label>
      </div>
      <button className="link-button" type="submit">
        {job ? "Save changes" : "Create job"}
      </button>
    </form>
  );
}
