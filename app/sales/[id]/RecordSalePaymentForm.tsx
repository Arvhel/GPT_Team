"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import type { SalePaymentMethod } from "@/utils/supabase/database.types";

type RecordPaymentAction = (formData: FormData) => Promise<void>;

type RecordSalePaymentFormProps = {
  action: RecordPaymentAction;
  outstandingBalance: number;
  defaultPaymentDate: string;
  transactionNumber: string;
};

const paymentMethods: Array<{ value: SalePaymentMethod; label: string }> = [
  { value: "cash", label: "Cash" },
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "credit_card", label: "Credit card" },
  { value: "paypal", label: "PayPal" },
  { value: "stripe", label: "Stripe" },
];

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function isValidPaymentDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsedDate = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(parsedDate.getTime()) &&
    parsedDate.toISOString().slice(0, 10) === value
  );
}

function formatPaymentDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString();
}

export default function RecordSalePaymentForm({
  action,
  outstandingBalance,
  defaultPaymentDate,
  transactionNumber,
}: RecordSalePaymentFormProps) {
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const methodRef = useRef<HTMLSelectElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const reviewButtonRef = useRef<HTMLButtonElement>(null);
  const confirmedSubmit = useRef(false);
  const [review, setReview] = useState({
    amount: 0,
    paymentDate: defaultPaymentDate,
    paymentMethod: "Cash",
  });

  function reviewPayment() {
    const form = formRef.current;
    const amountInput = amountRef.current;
    const dateInput = dateRef.current;
    const methodSelect = methodRef.current;

    if (!form || !amountInput || !dateInput || !methodSelect) {
      return;
    }

    amountInput.setCustomValidity("");
    dateInput.setCustomValidity("");

    const amount = Number(amountInput.value);
    if (
      amountInput.value &&
      Number.isFinite(amount) &&
      amount > outstandingBalance
    ) {
      amountInput.setCustomValidity(
        "Payment cannot exceed the outstanding balance.",
      );
    }
    if (dateInput.value && !isValidPaymentDate(dateInput.value)) {
      dateInput.setCustomValidity("Enter a valid payment date.");
    }

    if (!form.reportValidity()) {
      return;
    }

    setReview({
      amount,
      paymentDate: dateInput.value,
      paymentMethod:
        paymentMethods.find(({ value }) => value === methodSelect.value)
          ?.label ?? methodSelect.value,
    });
    dialogRef.current?.showModal();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (!confirmedSubmit.current) {
      event.preventDefault();
      reviewPayment();
      return;
    }

    confirmedSubmit.current = false;
  }

  return (
    <>
      <form
        id={formId}
        ref={formRef}
        className="sales-form sale-payment-form"
        action={action}
        onSubmit={handleSubmit}
      >
        <h3>Record a payment</h3>
        <div className="sale-payment-fields">
          <label className="sales-field" htmlFor={`${formId}-amount`}>
            Amount (USD)
            <input
              ref={amountRef}
              id={`${formId}-amount`}
              name="amount"
              type="number"
              min="0.01"
              max={outstandingBalance.toFixed(2)}
              step="0.01"
              required
              onChange={() => amountRef.current?.setCustomValidity("")}
            />
          </label>
          <label className="sales-field" htmlFor={`${formId}-payment-date`}>
            Payment date
            <input
              ref={dateRef}
              id={`${formId}-payment-date`}
              name="payment_date"
              type="date"
              defaultValue={defaultPaymentDate}
              required
              onChange={() => dateRef.current?.setCustomValidity("")}
            />
          </label>
          <label className="sales-field" htmlFor={`${formId}-payment-method`}>
            Payment method
            <select
              ref={methodRef}
              id={`${formId}-payment-method`}
              name="payment_method"
              defaultValue="cash"
              required
            >
              {paymentMethods.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="sales-form-actions">
          <button
            ref={reviewButtonRef}
            className="sales-primary-button"
            type="button"
            onClick={reviewPayment}
          >
            Review payment
          </button>
        </div>
      </form>
      <dialog
        ref={dialogRef}
        className="record-action-confirmation sales-payment-confirmation"
        aria-labelledby={`${formId}-confirmation-title`}
        aria-describedby={`${formId}-confirmation-description`}
        onClose={() => reviewButtonRef.current?.focus()}
      >
        <span
          className="record-action-confirmation-icon sales-payment-confirmation-icon"
          aria-hidden="true"
        >
          $
        </span>
        <h2 id={`${formId}-confirmation-title`}>Confirm payment</h2>
        <p id={`${formId}-confirmation-description`}>
          Review the payment details for {transactionNumber} before recording.
        </p>
        <dl className="sales-payment-confirmation-summary">
          <div>
            <dt>Payment date</dt>
            <dd>{formatPaymentDate(review.paymentDate)}</dd>
          </div>
          <div>
            <dt>Payment method</dt>
            <dd>{review.paymentMethod}</dd>
          </div>
          <div>
            <dt>Payment amount</dt>
            <dd>{currency.format(review.amount)}</dd>
          </div>
          <div>
            <dt>Balance after payment</dt>
            <dd>{currency.format(outstandingBalance - review.amount)}</dd>
          </div>
        </dl>
        <div className="record-action-confirmation-actions">
          <button type="button" onClick={() => dialogRef.current?.close()}>
            Cancel
          </button>
          <button
            className="record-action-confirmation-submit sales-payment-confirmation-submit"
            type="submit"
            form={formId}
            onClick={() => {
              confirmedSubmit.current = true;
              dialogRef.current?.close();
            }}
          >
            Confirm payment
          </button>
        </div>
      </dialog>
    </>
  );
}
