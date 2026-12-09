"use client";

import Link from "next/link";
import { useState, type ChangeEvent, type FormEvent } from "react";
import type { Customer } from "@/app/actions/customers";
import {
  customerStatuses,
  validateCustomerForm,
  type CustomerFormErrors,
  type CustomerFormField,
  type CustomerFormValues,
} from "@/app/customers/customer-form-validation";
import "./customers.css";

type CustomerFormAction = (formData: FormData) => void | Promise<void>;
type CustomerFormRecord = Pick<
  Customer,
  "id" | "name" | "email" | "phone" | "address" | "status"
>;

type CustomerRecordFormProps = {
  customer?: CustomerFormRecord;
  action: CustomerFormAction;
  canChangeStatus?: boolean;
  error?: string;
};

const errorMessages: Record<string, string> = {
  "invalid-input":
    "The customer details did not pass validation. Review the fields and try again.",
  duplicate: "A customer with that email address already exists.",
  "save-failed": "The customer could not be saved. Please try again.",
  "forbidden-delete":
    "You do not have permission to change customer archive status.",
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
    status: readText("status") || "active",
  };
}

export default function CustomerRecordForm({
  customer,
  action,
  canChangeStatus = false,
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
    if (!form) {
      return;
    }

    const errors = validateCustomerForm(readFormValues(new FormData(form)));
    setFieldErrors((previous) => ({
      ...previous,
      [field]: errors[field],
    }));
  }

  function validateBeforeSubmit(event: FormEvent<HTMLFormElement>) {
    const errors = validateCustomerForm(
      readFormValues(new FormData(event.currentTarget)),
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

  function fieldError(field: CustomerFormField) {
    return fieldErrors[field] ? (
      <span className="customer-field-error" id={`${field}-error`}>
        {fieldErrors[field]}
      </span>
    ) : null;
  }

  return (
    <form
      className="hrm-form customer-form customer-record-form"
      action={action}
      noValidate
      onSubmit={validateBeforeSubmit}
    >
      {error && (
        <p className="form-message form-error" role="alert">
          {errorMessages[error] ??
            "The customer could not be saved. Please try again."}
        </p>
      )}
      <div className="customer-form-card-heading">
        <span className="customer-form-card-icon" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="9" cy="8" r="3.2" />
            <path d="M3.5 20v-1.5a5.5 5.5 0 0 1 11 0V20M16 5.5a3 3 0 0 1 0 5.8M18 14a5 5 0 0 1 2.5 4.5V20" />
          </svg>
        </span>
        <div>
          <span className="customer-form-card-eyebrow">CUSTOMER PROFILE</span>
          <h2>Profile and contact</h2>
          <p>Keep the details that help your team stay connected.</p>
        </div>
      </div>
      <div className="hrm-form-grid">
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
          Phone <span className="hrm-hint">(optional)</span>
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
          Address <span className="hrm-hint">(optional)</span>
          <textarea
            name="address"
            rows={3}
            maxLength={1000}
            autoComplete="street-address"
            defaultValue={customer?.address ?? ""}
            aria-invalid={Boolean(fieldErrors.address)}
            aria-describedby={
              fieldErrors.address ? "address-error" : undefined
            }
            onChange={(event) => validateChangedField(event, "address")}
          />
          {fieldError("address")}
        </label>
        {canChangeStatus && (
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
        )}
      </div>
      <div className="hrm-actions customer-form-actions">
        <button className="customer-primary-button" type="submit">
          {isEditing ? "Save changes" : "Create customer"}
        </button>
        <Link
          className="customer-secondary-button"
          href={isEditing ? `/customers/${customer.id}` : "/customers"}
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
