"use client";

import { recordSalePayment } from "@/app/actions/sales-payments";
import type {
  PaymentMethod,
  PaymentStatus,
  SalePaymentRow,
  SaleStatus,
} from "@/utils/supabase/database.types";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";

type PaymentSectionProps = {
  saleId: string;
  totalAmount: number;
  paidAmount: number;
  paymentStatus: PaymentStatus;
  saleStatus: SaleStatus;
  payments: SalePaymentRow[];
  canManageSales: boolean;
};

const paymentMethods: Array<{ value: PaymentMethod; label: string }> = [
  { value: "credit_card", label: "Credit card" },
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "cash", label: "Cash" },
  { value: "paypal", label: "PayPal" },
  { value: "stripe", label: "Stripe" },
];

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const initialState = { status: "idle" } as const;
const amountPattern = /^(0|[1-9]\d{0,9})(\.\d{1,2})?$/;

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsedDate = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsedDate.getTime()) &&
    parsedDate.toISOString().slice(0, 10) === value
  );
}

function formatPaymentStatus(status: PaymentStatus) {
  return status.replaceAll("_", " ");
}

function formatMethod(method: PaymentMethod | null) {
  return method
    ? paymentMethods.find(({ value }) => value === method)?.label ?? method
    : "Not specified";
}

export default function PaymentSection({
  saleId,
  totalAmount,
  paidAmount,
  paymentStatus,
  saleStatus,
  payments,
  canManageSales,
}: PaymentSectionProps) {
  const [state, formAction, isPending] = useActionState(
    recordSalePayment,
    initialState,
  );
  const [clientError, setClientError] = useState("");
  const router = useRouter();
  const outstandingBalance = Math.max(0, totalAmount - paidAmount);
  const canRecordPayment =
    canManageSales && outstandingBalance > 0 && saleStatus !== "cancelled";

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
    }
  }, [router, state]);

  function validatePayment(event: React.FormEvent<HTMLFormElement>) {
    const formData = new FormData(event.currentTarget);
    const amountValue = String(formData.get("amount") ?? "").trim();
    const paymentDate = String(formData.get("payment_date") ?? "").trim();
    const amount = Number(amountValue);

    if (!amountPattern.test(amountValue) || !Number.isFinite(amount) || amount <= 0) {
      event.preventDefault();
      setClientError("Enter a valid payment amount greater than zero.");
      return;
    }
    if (Math.round(amount * 100) > Math.round(outstandingBalance * 100)) {
      event.preventDefault();
      setClientError(
        "Payment amount exceeds the remaining outstanding balance.",
      );
      return;
    }
    if (!isValidDate(paymentDate)) {
      event.preventDefault();
      setClientError("Enter a valid payment date.");
      return;
    }

    setClientError("");
  }

  return (
    <section className="sale-payments" aria-labelledby="sale-payments-heading">
      <header className="sale-payments-heading">
        <div>
          <p className="eyebrow">Transaction settlement</p>
          <h2 id="sale-payments-heading">Payments</h2>
        </div>
        <span className={`sale-payment-status payment-status-${paymentStatus}`}>
          {formatPaymentStatus(paymentStatus)}
        </span>
      </header>

      <dl className="sale-payment-summary">
        <div>
          <dt>Transaction total</dt>
          <dd>{currency.format(totalAmount)}</dd>
        </div>
        <div>
          <dt>Total paid</dt>
          <dd>{currency.format(paidAmount)}</dd>
        </div>
        <div>
          <dt>Outstanding balance</dt>
          <dd>{currency.format(outstandingBalance)}</dd>
        </div>
      </dl>

      <div className="sale-payment-history">
        <h3>Payment history</h3>
        <div className="hrm-table-wrap">
          <table className="hrm-table">
            <thead>
              <tr>
                <th scope="col">Payment date</th>
                <th scope="col">Amount</th>
                <th scope="col">Method</th>
                <th scope="col">Reference</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => (
                <tr key={payment.id}>
                  <td data-label="Payment date">
                    <time dateTime={payment.payment_date}>
                      {new Date(
                        `${payment.payment_date}T00:00:00`,
                      ).toLocaleDateString()}
                    </time>
                  </td>
                  <td data-label="Amount">{currency.format(payment.amount)}</td>
                  <td data-label="Method">
                    {formatMethod(payment.payment_method)}
                  </td>
                  <td data-label="Reference">
                    {payment.reference || "—"}
                  </td>
                </tr>
              ))}
              {payments.length === 0 && (
                <tr>
                  <td className="hrm-empty" colSpan={4}>
                    No payments have been recorded for this transaction.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {canRecordPayment ? (
        <div className="sale-payment-form-section">
          <h3>Record a payment</h3>
          <form
            key={state.status === "success" ? state.paymentId : "new-payment"}
            className="sale-payment-form"
            action={formAction}
            onSubmit={validatePayment}
            noValidate
          >
            <input type="hidden" name="sale_id" value={saleId} />
            <label className="sales-field" htmlFor={`payment-amount-${saleId}`}>
              Payment amount
              <input
                id={`payment-amount-${saleId}`}
                name="amount"
                type="number"
                inputMode="decimal"
                min="0.01"
                max={outstandingBalance.toFixed(2)}
                step="0.01"
                required
                aria-describedby={`payment-balance-${saleId}`}
              />
            </label>
            <p
              className="sale-payment-help"
              id={`payment-balance-${saleId}`}
            >
              Enter an amount up to {currency.format(outstandingBalance)}.
            </p>
            <label className="sales-field" htmlFor={`payment-date-${saleId}`}>
              Payment date
              <input
                id={`payment-date-${saleId}`}
                name="payment_date"
                type="date"
                defaultValue={new Date().toISOString().slice(0, 10)}
                required
              />
            </label>
            <label className="sales-field" htmlFor={`payment-method-${saleId}`}>
              Payment method <span className="sale-payment-optional">(optional)</span>
              <select id={`payment-method-${saleId}`} name="payment_method">
                <option value="">Select a method</option>
                {paymentMethods.map((method) => (
                  <option key={method.value} value={method.value}>
                    {method.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="sales-field" htmlFor={`payment-reference-${saleId}`}>
              Reference <span className="sale-payment-optional">(optional)</span>
              <input
                id={`payment-reference-${saleId}`}
                name="reference"
                type="text"
                maxLength={200}
                autoComplete="off"
              />
            </label>

            {(clientError || state.status === "error") && (
              <p className="form-message form-error" role="alert">
                {clientError || (state.status === "error" ? state.message : "")}
              </p>
            )}
            {state.status === "success" && (
              <p className="form-message form-notice" role="status">
                {state.message}
              </p>
            )}
            <button
              className="link-button"
              type="submit"
              disabled={isPending}
            >
              {isPending ? "Recording payment…" : "Record payment"}
            </button>
          </form>
        </div>
      ) : (
        <p className="sale-payment-note" role="status">
          {!canManageSales
            ? "You don’t have permission to record payments."
            : saleStatus === "cancelled"
              ? "Payments cannot be recorded for a cancelled sale."
              : "This transaction is fully paid."}
        </p>
      )}
    </section>
  );
}
