"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import {
  archiveEmployee,
  restoreEmployee,
} from "@/app/actions/employees";
import RecordActionConfirmation from "@/app/components/record-action-confirmation";
import { getSeparationDateError } from "@/app/employees/employee-form-validation";
import type { EmployeeStatus } from "@/utils/supabase/database.types";

type EmployeeLifecycleActionsProps = {
  employeeId: string;
  employeeName: string;
  hireDate: string;
  separationDate: string | null;
  status: EmployeeStatus;
};

export default function EmployeeLifecycleActions({
  employeeId,
  employeeName,
  hireDate,
  separationDate,
  status,
}: EmployeeLifecycleActionsProps) {
  const dialogId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const separationDateRef = useRef<HTMLInputElement>(null);
  const [validationError, setValidationError] = useState("");

  if (status === "archived") {
    return (
      <RecordActionConfirmation
        action={restoreEmployee.bind(null, employeeId)}
        triggerClassName="secondary-button"
        triggerLabel="Restore employee"
        title="Restore this employee?"
        description={`${employeeName} will return to the active employee list with an active employment status.`}
        confirmLabel="Restore employee"
      />
    );
  }

  function validateArchive(event: FormEvent<HTMLFormElement>) {
    const formData = new FormData(event.currentTarget);
    const dateValue = formData.get("separation_date");
    const date = typeof dateValue === "string" ? dateValue.trim() : "";
    const error = getSeparationDateError(date, hireDate, true);

    if (error) {
      event.preventDefault();
      setValidationError(error);
      separationDateRef.current?.focus();
    }
  }

  return (
    <form
      className="employee-lifecycle-form"
      action={archiveEmployee.bind(null, employeeId)}
      noValidate
      onSubmit={validateArchive}
    >
      <button
        ref={triggerRef}
        aria-controls={`${dialogId}-dialog`}
        aria-haspopup="dialog"
        className="hrm-danger-button"
        type="button"
        onClick={() => {
          setValidationError("");
          dialogRef.current?.showModal();
        }}
      >
        Archive employee
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby={`${dialogId}-title`}
        aria-describedby={`${dialogId}-description`}
        className="record-action-confirmation employee-lifecycle-dialog"
        id={`${dialogId}-dialog`}
        onClose={() => triggerRef.current?.focus()}
      >
        <span className="record-action-confirmation-icon" aria-hidden="true">
          !
        </span>
        <h2 id={`${dialogId}-title`}>Archive this employee?</h2>
        <p id={`${dialogId}-description`}>
          {employeeName} will leave the active employee list. This records a
          separation date and marks the employee as terminated. You can restore
          the record later.
        </p>
        <label className="employee-separation-label">
          Separation date
          <input
            ref={separationDateRef}
            name="separation_date"
            type="date"
            min={hireDate}
            required
            defaultValue={separationDate ?? ""}
            aria-invalid={Boolean(validationError)}
            aria-describedby={
              validationError ? `${dialogId}-error` : undefined
            }
            onChange={() => setValidationError("")}
          />
        </label>
        {validationError && (
          <p
            className="employee-lifecycle-error"
            id={`${dialogId}-error`}
            role="alert"
          >
            {validationError}
          </p>
        )}
        <div className="record-action-confirmation-actions">
          <button
            className="record-action-confirmation-cancel"
            type="button"
            autoFocus
            onClick={() => dialogRef.current?.close()}
          >
            Cancel
          </button>
          <button
            className="record-action-confirmation-submit"
            type="submit"
          >
            Confirm archive
          </button>
        </div>
      </dialog>
    </form>
  );
}
