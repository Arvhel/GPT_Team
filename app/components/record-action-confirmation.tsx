"use client";

import { useId, useRef } from "react";

type RecordAction = (formData: FormData) => void | Promise<void>;

type RecordActionConfirmationProps = {
  action: RecordAction;
  triggerLabel: string;
  triggerClassName: string;
  title: string;
  description: string;
  confirmLabel: string;
};

export default function RecordActionConfirmation({
  action,
  triggerLabel,
  triggerClassName,
  title,
  description,
  confirmLabel,
}: RecordActionConfirmationProps) {
  const dialogId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  return (
    <form className="record-action-form" action={action}>
      <button
        ref={triggerRef}
        aria-controls={`${dialogId}-dialog`}
        aria-haspopup="dialog"
        className={triggerClassName}
        type="button"
        onClick={() => dialogRef.current?.showModal()}
      >
        {triggerLabel}
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby={`${dialogId}-title`}
        aria-describedby={`${dialogId}-description`}
        className="record-action-confirmation"
        id={`${dialogId}-dialog`}
        onClose={() => triggerRef.current?.focus()}
      >
        <span className="record-action-confirmation-icon" aria-hidden="true">
          !
        </span>
        <h2 id={`${dialogId}-title`}>{title}</h2>
        <p id={`${dialogId}-description`}>{description}</p>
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
            {confirmLabel}
          </button>
        </div>
      </dialog>
    </form>
  );
}
