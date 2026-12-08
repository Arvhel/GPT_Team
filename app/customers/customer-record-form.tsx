"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import type { CustomerStatus } from "@/utils/supabase/database.types";
import {
  customerStatuses,
  validateCustomerForm,
  type CustomerFormErrors,
  type CustomerFormField,
  type CustomerFormValues,
} from "./customer-form-validation";
import "./customers.css";

type CustomerFormAction = (formData: FormData) => void | Promise<void>;

type CustomerRecord = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
  status: CustomerStatus;
};

type CustomerRecordFormProps = {
  customer?: CustomerRecord;
  action: CustomerFormAction;
  error?: string;
};

const errorMessages: Record<string, string> = {
  "invalid-input": "Check the highlighted fields and try again.",
  duplicate: "A customer with that email address already exists.",
  "save-failed": "The customer could not be saved. Please try again.",
};

function readFormValues(formData: FormData): CustomerFormValues {
  const readText = (name: CustomerFormField) => {
    const value = formData.get(name);
    return typeof value === "string" ? value : "";
  };

  return {
    name: readText("name"),
    email: readText("email"),
    phone: readText("phone"),
    address: readText("address"),
    status: readText("status"),
  };
}

export default function CustomerRecordForm({
  customer,
  action,
  error,
}: CustomerRecordFormProps) {
  const [fieldErrors, setFieldErrors] = useState<CustomerFormErrors>({});
  const isEditing = customer !== undefined;

  function validateChangedField(
    event: ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
    field: CustomerFormField,
  ) {
    if (!fieldErrors[field]) {
      return;
    }

    const form = event.currentTarget.form;
    if (form) {
      const currentErrors = validateCustomerForm(
        readFormValues(new FormData(form)),
      );
      setFieldErrors((previous) => ({
        ...previous,
        [field]: currentErrors[field],
      }));
    }
  }

  function validateBeforeSubmit(event: FormEvent<HTMLFormElement>) {
    const errors = validateCustomerForm(
      readFormValues(new FormData(event.currentTarget)),
    );
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      event.preventDefault();
      event.currentTarget
        .querySelector<HTMLElement>(`[name="${Object.keys(errors)[0]}"]`)
        ?.focus();
    }
  }

  function fieldError(field: CustomerFormField) {
    return fieldErrors[field] ? (
      <span className="customer-record-field-error" id={`${field}-error`}>
        {fieldErrors[field]}
      </span>
    ) : null;
  }

  return (
    <form
      className="customer-record-form"
      action={action}
      noValidate
      onSubmit={validateBeforeSubmit}
    >
      {error && (
        <p className="customer-record-form-error" role="alert">
          {errorMessages[error] ??
            "The customer could not be saved. Please try again."}
        </p>
      )}
      <div className="customer-record-form-grid">
        <label>
          Name
          <input
            name="name"
            required
            maxLength={200}
            autoComplete="name"
            defaultValue={customer?.name ?? ""}
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={fieldErrors.name ? "name-error" : undefined}
            onChange={(event) => validateChangedField(event, "name")}
          />
          {fieldError("name")}
        </label>
        <label>
          Email
          <input
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            defaultValue={customer?.email ?? ""}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "email-error" : undefined}
            onChange={(event) => validateChangedField(event, "email")}
          />
          {fieldError("email")}
        </label>
        <label>
          Phone <span className="customer-record-optional">(optional)</span>
          <input
            name="phone"
            type="tel"
            maxLength={30}
            autoComplete="tel"
            defaultValue={customer?.phone ?? ""}
            aria-invalid={Boolean(fieldErrors.phone)}
            aria-describedby={fieldErrors.phone ? "phone-error" : undefined}
            onChange={(event) => validateChangedField(event, "phone")}
          />
          {fieldError("phone")}
        </label>
        <label>
          Address <span className="customer-record-optional">(optional)</span>
          <textarea
            name="address"
            rows={3}
            maxLength={1000}
            autoComplete="street-address"
            defaultValue={customer?.address ?? ""}
            aria-invalid={Boolean(fieldErrors.address)}
            aria-describedby={fieldErrors.address ? "address-error" : undefined}
            onChange={(event) => validateChangedField(event, "address")}
          />
          {fieldError("address")}
        </label>
        <label>
          Status
          <select
            name="status"
            defaultValue={customer?.status ?? "active"}
            aria-invalid={Boolean(fieldErrors.status)}
            aria-describedby={fieldErrors.status ? "status-error" : undefined}
            onChange={(event) => validateChangedField(event, "status")}
          >
            {customerStatuses.map((status) => (
              <option key={status} value={status}>
                {status === "active" ? "Active" : "Archived"}
              </option>
            ))}
          </select>
          {fieldError("status")}
        </label>
      </div>
      <div className="customer-record-form-actions">
        <button type="submit">
          {isEditing ? "Save changes" : "Create customer"}
        </button>
        <Link
          className="customer-record-cancel"
          href={isEditing ? `/customers/${customer.id}` : "/customers"}
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
