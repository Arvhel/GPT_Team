import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getSaleDetails,
  recordSalePayment,
  updateSaleStatus,
} from "@/app/actions/sales";
import { getSalesAccess } from "@/utils/supabase/sales-access";
import type {
  SalePaymentMethod,
  SaleStatus,
} from "@/utils/supabase/database.types";

type SaleDetailsPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    error?: string | string[];
    message?: string | string[];
  }>;
};

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const paymentMethodLabels: Record<SalePaymentMethod, string> = {
  cash: "Cash",
  bank_transfer: "Bank transfer",
  credit_card: "Credit card",
  paypal: "PayPal",
  stripe: "Stripe",
};
const paymentStatusLabels = {
  paid: "Paid",
  partially_paid: "Partially paid",
  unpaid: "Unpaid",
} as const;
const paymentMessages: Record<string, string> = {
  "payment-recorded": "Payment recorded successfully. The balance has been updated.",
};
const paymentErrors: Record<string, string> = {
  "invalid-payment": "Enter a valid payment amount and method.",
  "payment-exceeds-balance":
    "The payment is greater than the outstanding balance. Refresh and try again.",
  "sale-cancelled": "Payments cannot be recorded for a cancelled sale.",
  "payment-failed": "The payment could not be recorded. Please try again.",
  forbidden: "You do not have permission to record sale payments.",
  "not-found": "That sale could not be found.",
};

function formatDate(value: string) {
  return new Date(value).toLocaleString();
}

function formatSaleNumber(transactionNumber: number) {
  return `SALE-${String(transactionNumber).padStart(6, "0")}`;
}

export default async function SaleDetailsPage({
  params,
  searchParams,
}: SaleDetailsPageProps) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [sale, access] = await Promise.all([
    getSaleDetails(id),
    getSalesAccess(),
  ]);
  const message = Array.isArray(query.message)
    ? query.message[0]
    : query.message;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;

  if (!sale) {
    notFound();
  }

  const statusActions: Partial<
    Record<SaleStatus, Array<{ status: SaleStatus; label: string }>>
  > = {
    pending: [
      { status: "completed", label: "Mark completed" },
      { status: "cancelled", label: "Cancel sale" },
    ],
  };
  const availableStatusActions = statusActions[sale.status] ?? [];

  return (
    <main className="hrm-page">
      {message && paymentMessages[message] && (
        <p className="sales-notice" role="status">
          {paymentMessages[message]}
        </p>
      )}
      {error && paymentErrors[error] && (
        <p className="form-message form-error sales-payment-error" role="alert">
          {paymentErrors[error]}
        </p>
      )}
      <Link className="hrm-back-link back-link" href="/sales">
        ← All sales
      </Link>
      <header className="hrm-header">
        <div>
          <p className="eyebrow">Sales transaction</p>
          <h1>{formatSaleNumber(sale.transaction_number)}</h1>
          <p className="intro">Created {formatDate(sale.created_at)}</p>
        </div>
        <span className={`hrm-status sales-status-${sale.status}`}>
          {sale.status}
        </span>
      </header>

      <section aria-labelledby="sale-customer-heading">
        <h2 id="sale-customer-heading">Customer</h2>
        <dl className="hrm-details sale-customer-details">
          <div>
            <dt>Name</dt>
            <dd>{sale.customer.name}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>
              <a href={`mailto:${sale.customer.email}`}>
                {sale.customer.email}
              </a>
            </dd>
          </div>
          <div>
            <dt>Phone</dt>
            <dd>
              {sale.customer.phone ? (
                <a href={`tel:${sale.customer.phone}`}>
                  {sale.customer.phone}
                </a>
              ) : (
                "Not provided"
              )}
            </dd>
          </div>
          <div>
            <dt>Address</dt>
            <dd>{sale.customer.address || "Not provided"}</dd>
          </div>
        </dl>
      </section>

      <section className="sale-balance" aria-labelledby="sale-balance-heading">
        <div className="sale-section-heading">
          <div>
            <p className="eyebrow">Payment summary</p>
            <h2 id="sale-balance-heading">Transaction balance</h2>
          </div>
          <span
            className={`sales-payment-status sales-payment-${sale.payment_status}`}
          >
            {paymentStatusLabels[sale.payment_status]}
          </span>
        </div>
        <dl className="sale-balance-summary">
          <div>
            <dt>Total transaction amount</dt>
            <dd>{currency.format(sale.total_amount)}</dd>
          </div>
          <div>
            <dt>Total recorded payments</dt>
            <dd>{currency.format(sale.amount_paid)}</dd>
          </div>
          <div className="sale-balance-due">
            <dt>Outstanding balance</dt>
            <dd>{currency.format(sale.outstanding_balance)}</dd>
          </div>
        </dl>

        {access.canManageSales &&
          sale.status !== "cancelled" &&
          sale.outstanding_balance > 0 && (
            <form
              className="sales-form sale-payment-form"
              action={recordSalePayment.bind(null, sale.id)}
            >
              <h3>Record a payment</h3>
              <div className="sale-payment-fields">
                <label className="sales-field">
                  Amount (USD)
                  <input
                    name="amount"
                    type="number"
                    min="0.01"
                    max={sale.outstanding_balance.toFixed(2)}
                    step="0.01"
                    required
                  />
                </label>
                <label className="sales-field">
                  Payment method
                  <select name="payment_method" defaultValue="cash" required>
                    {Object.entries(paymentMethodLabels).map(
                      ([method, label]) => (
                        <option key={method} value={method}>
                          {label}
                        </option>
                      ),
                    )}
                  </select>
                </label>
              </div>
              <div className="sales-form-actions">
                <button className="sales-primary-button" type="submit">
                  Record payment
                </button>
              </div>
            </form>
          )}
        {sale.status === "cancelled" && (
          <p className="sale-payment-note">
            Payments cannot be recorded for a cancelled sale.
          </p>
        )}

        <h3 className="sale-payment-history-heading">Payment history</h3>
        <div className="hrm-table-wrap">
          <table className="hrm-table">
            <thead>
              <tr>
                <th scope="col">Recorded</th>
                <th scope="col">Method</th>
                <th scope="col">Amount</th>
              </tr>
            </thead>
            <tbody>
              {sale.payments.map((payment) => (
                <tr key={payment.id}>
                  <td data-label="Recorded">
                    <time dateTime={payment.created_at}>
                      {formatDate(payment.created_at)}
                    </time>
                  </td>
                  <td data-label="Method">
                    {paymentMethodLabels[payment.payment_method]}
                  </td>
                  <td data-label="Amount">{currency.format(payment.amount)}</td>
                </tr>
              ))}
              {sale.payments.length === 0 && (
                <tr>
                  <td className="hrm-empty" colSpan={3}>
                    No payments have been recorded for this transaction.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="sale-items-heading">
        <h2 id="sale-items-heading">Line items</h2>
        <div className="hrm-table-wrap">
          <table className="hrm-table">
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col">SKU</th>
                <th scope="col">Unit price</th>
                <th scope="col">Quantity</th>
                <th scope="col">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {sale.items.map((item) => (
                <tr key={item.id}>
                  <td data-label="Product">{item.product.name}</td>
                  <td data-label="SKU">{item.product.sku}</td>
                  <td data-label="Unit price">
                    {currency.format(item.unit_price)}
                  </td>
                  <td data-label="Quantity">{item.quantity}</td>
                  <td data-label="Subtotal">
                    {currency.format(item.subtotal)}
                  </td>
                </tr>
              ))}
              {sale.items.length === 0 && (
                <tr>
                  <td className="hrm-empty" colSpan={5}>
                    This sale has no line items.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="sales-total">
          <span>Order total</span>
          <strong>{currency.format(sale.total_amount)}</strong>
        </div>
      </section>

      <dl className="sale-history">
        <div>
          <dt>Created</dt>
          <dd>
            <time dateTime={sale.created_at}>{formatDate(sale.created_at)}</time>
          </dd>
        </div>
        <div>
          <dt>Last updated</dt>
          <dd>
            <time dateTime={sale.updated_at}>{formatDate(sale.updated_at)}</time>
          </dd>
        </div>
      </dl>

      {access.canManageSales && availableStatusActions.length > 0 && (
        <div className="hrm-actions">
          {availableStatusActions.map(({ status, label }) => (
            <form
              key={status}
              action={updateSaleStatus.bind(null, sale.id, status)}
            >
              <button
                className={
                  status === "cancelled" ? "hrm-danger-button" : undefined
                }
                type="submit"
              >
                {label}
              </button>
            </form>
          ))}
        </div>
      )}
    </main>
  );
}
