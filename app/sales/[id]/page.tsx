import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getSaleDetails,
  updateSaleStatus,
} from "@/app/actions/sales";
import SaleLineItems from "./SaleLineItems";
import { getSalesAccess } from "@/utils/supabase/sales-access";
import type { SaleStatus } from "@/utils/supabase/database.types";

type SaleDetailsPageProps = {
  params: Promise<{ id: string }>;
};

function formatDate(value: string) {
  return new Date(value).toLocaleString();
}

export default async function SaleDetailsPage({
  params,
}: SaleDetailsPageProps) {
  const { id } = await params;
  const [sale, access] = await Promise.all([
    getSaleDetails(id),
    getSalesAccess(),
  ]);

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
  const availableStatusActions = (statusActions[sale.status] ?? []).filter(
    ({ status }) => status !== "completed" || sale.items.length > 0,
  );
  const salesperson =
    sale.salesperson?.full_name ??
    (sale.user_id === access.user.id ? access.user.email ?? "You" : "Team member");

  return (
    <main className="hrm-page sales-page">
      <Link className="hrm-back-link back-link" href="/sales">
        ← All sales
      </Link>
      <header className="hrm-header">
        <div>
          <p className="eyebrow">Sales transaction</p>
          <h1>Sale details</h1>
          <p className="intro">
            Review transaction details and line items.
          </p>
        </div>
      </header>

      <dl className="sales-transaction-details" aria-label="Transaction information">
        <div>
          <dt>Transaction number</dt>
          <dd className="sales-reference" title={sale.transaction_number}>
            {sale.transaction_number}
          </dd>
        </div>
        <div>
          <dt>Salesperson</dt>
          <dd>
            {salesperson}
            {sale.salesperson?.email && (
              <span className="hrm-description">{sale.salesperson.email}</span>
            )}
          </dd>
        </div>
        <div>
          <dt>Transaction date</dt>
          <dd><time dateTime={sale.created_at}>{formatDate(sale.created_at)}</time></dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>
            <span className={`hrm-status sales-status-${sale.status}`}>
              {sale.status}
            </span>
          </dd>
        </div>
      </dl>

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

      <SaleLineItems
        saleId={sale.id}
        items={sale.items}
        products={sale.availableProducts}
        saleStatus={sale.status}
        canManage={access.canManageSales}
        totalAmount={sale.total_amount}
      />

      {access.canManageSales &&
        sale.status === "pending" &&
        sale.items.length === 0 && (
          <p className="form-message form-notice" role="status">
            Add at least one line item before completing this sale.
          </p>
        )}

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
