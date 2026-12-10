import Link from "next/link";
import {
  getSalesRecords,
  restoreSale,
  softDeleteSale,
} from "@/app/actions/sales";
import RecordActionConfirmation from "@/app/components/record-action-confirmation";
import { getSalesAccess } from "@/utils/supabase/sales-access";
import type { SaleStatus } from "@/utils/supabase/database.types";

type SalesPageProps = {
  searchParams: Promise<{
    search?: string | string[];
    status?: string | string[];
    error?: string | string[];
    message?: string | string[];
  }>;
};

const statuses = [
  "pending",
  "completed",
  "cancelled",
  "deleted",
] as const satisfies readonly SaleStatus[];
const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const paymentStatusLabels = {
  paid: "Paid",
  partially_paid: "Partially paid",
  unpaid: "Unpaid",
} as const;

function firstParam(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function SalesPage({ searchParams }: SalesPageProps) {
  const params = await searchParams;
  const search = firstParam(params.search)?.trim() ?? "";
  const requestedStatus = firstParam(params.status) ?? "all";
  const error = firstParam(params.error);
  const message = firstParam(params.message);
  const validStatus =
    requestedStatus === "all" ||
    statuses.some((status) => status === requestedStatus)
      ? requestedStatus
      : "all";
  const [sales, access] = await Promise.all([
    getSalesRecords(search, validStatus),
    getSalesAccess(),
  ]);

  return (
    <main className="hrm-page sales-page">
      <header className="hrm-header">
        <div>
          <p className="eyebrow">HOPE, Inc.</p>
          <h1>Sales</h1>
          <p className="intro">Review and manage customer transactions.</p>
        </div>
        {access.canManageSales && (
          <Link className="link-button" href="/sales/new">
            New Sale
          </Link>
        )}
      </header>

      {message === "created" && (
        <p className="form-message form-notice" role="status">
          Sale created successfully.
        </p>
      )}
      {message === "sale-deleted" && (
        <p className="form-message form-notice" role="status">
          Sale deleted. Its payments and audit history have been retained.
        </p>
      )}
      {message === "sale-restored" && (
        <p className="form-message form-notice" role="status">
          Sale restored successfully.
        </p>
      )}
      {error === "forbidden" && (
        <p className="form-message form-error" role="alert">
          You don’t have permission to manage sales.
        </p>
      )}
      {error === "not-found" && (
        <p className="form-message form-error" role="alert">
          That sale could not be found.
        </p>
      )}
      {error === "invalid-input" && (
        <p className="form-message form-error" role="alert">
          The sale status or identifier is invalid.
        </p>
      )}
      {requestedStatus !== validStatus && (
        <p className="form-message form-error" role="alert">
          Unknown status filter. Showing all sales.
        </p>
      )}

      <form className="hrm-filters sales-filters" action="/sales" method="get">
        <label>
          Search sales
          <input
            type="search"
            name="search"
            maxLength={100}
            placeholder="Transaction number, customer, salesperson, or status"
            defaultValue={search}
          />
        </label>
        <label>
          Status
          <select name="status" defaultValue={validStatus}>
            <option value="all">All statuses</option>
            {statuses
              .filter((status) => status !== "deleted" || access.canManageSales)
              .map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
          </select>
        </label>
        <button type="submit">Apply filters</button>
      </form>

      <div className="hrm-table-wrap">
        <table className="hrm-table">
          <thead>
            <tr>
              <th scope="col">Transaction #</th>
              <th scope="col">Customer</th>
              <th scope="col">Salesperson</th>
              <th scope="col">Transaction date</th>
              <th scope="col">Total billed</th>
              <th scope="col">Amount paid</th>
              <th scope="col">Balance due</th>
              <th scope="col">Payment status</th>
              <th scope="col">Sale status</th>
              <th scope="col">
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {sales.map((sale) => (
              <tr key={sale.id}>
                <td data-label="Transaction #">
                  <Link
                    className="sales-reference"
                    href={`/sales/${sale.id}`}
                    title={sale.transaction_number}
                    aria-label={`View transaction ${sale.transaction_number}`}
                  >
                    {sale.transaction_number}
                  </Link>
                </td>
                <td data-label="Customer">
                  <Link href={`/sales/${sale.id}`}>{sale.customer.name}</Link>
                  <span className="hrm-description">{sale.customer.email}</span>
                </td>
                <td data-label="Salesperson">
                  {sale.salesperson?.full_name ??
                    (sale.user_id === access.user.id
                      ? access.user.email ?? "You"
                      : "Team member")}
                  {sale.salesperson?.email && (
                    <span className="hrm-description">
                      {sale.salesperson.email}
                    </span>
                  )}
                </td>
                <td data-label="Transaction date">
                  <time dateTime={sale.created_at}>
                    {new Date(sale.created_at).toLocaleDateString()}
                  </time>
                </td>
                <td data-label="Total billed">
                  {currency.format(sale.total_amount)}
                </td>
                <td data-label="Amount paid">
                  {currency.format(sale.amount_paid)}
                </td>
                <td data-label="Balance due">
                  {currency.format(sale.outstanding_balance)}
                </td>
                <td data-label="Payment status">
                  <span
                    className={`sales-payment-status sales-payment-${sale.payment_status}`}
                  >
                    {paymentStatusLabels[sale.payment_status]}
                  </span>
                </td>
                <td data-label="Status">
                  <span className={`hrm-status sales-status-${sale.status}`}>
                    {sale.status}
                  </span>
                </td>
                <td data-label="Actions">
                  <Link href={`/sales/${sale.id}`}>View details</Link>
                  {access.canManageSales &&
                    (sale.status === "deleted" ? (
                      <RecordActionConfirmation
                        action={restoreSale.bind(null, sale.id)}
                        triggerLabel="Restore"
                        triggerClassName="sales-row-action"
                        title="Restore this sale?"
                        description="The sale will return to its status before deletion. Restoring it may fail if its inventory reservation is no longer available."
                        confirmLabel="Restore sale"
                      />
                    ) : (
                      <RecordActionConfirmation
                        action={softDeleteSale.bind(null, sale.id)}
                        triggerLabel="Delete"
                        triggerClassName="sales-row-action hrm-danger-button"
                        title="Delete this sale?"
                        description="The transaction and payment history will be retained. Its inventory reservation will be released, and you can restore the sale later."
                        confirmLabel="Delete sale"
                      />
                    ))}
                </td>
              </tr>
            ))}
            {sales.length === 0 && (
              <tr>
                <td className="hrm-empty" colSpan={10}>
                  {search || validStatus !== "all" ? (
                    "No sales match these filters."
                  ) : (
                    <>
                      No sales yet.{" "}
                      {access.canManageSales && (
                        <Link href="/sales/new">Create your first sale.</Link>
                      )}
                    </>
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
