import Link from "next/link";
import { notFound } from "next/navigation";
import { getCustomerById } from "@/app/actions/customers";
import { getCustomerSalesBalances } from "@/app/actions/sales";
import CustomerBalanceView from "@/app/customers/customer-balance-view";
import CustomerStatusAction from "@/app/customers/customer-status-action";
import { getCustomerAccess } from "@/utils/supabase/customer-access";
import { getSalesAccess } from "@/utils/supabase/sales-access";
import "../customers.css";

type CustomerDetailsPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    error?: string | string[];
    message?: string | string[];
  }>;
};

const detailMessages: Record<string, string> = {
  created: "Customer created successfully.",
  updated: "Customer details updated successfully.",
  archived: "Customer archived successfully.",
  restored: "Customer restored successfully.",
};

const detailErrors: Record<string, string> = {
  forbidden: "You do not have permission to manage customer records.",
  "not-found": "That customer could not be found or its status has changed.",
  "archive-failed": "The customer could not be archived. Please try again.",
  "restore-failed": "The customer could not be restored. Please try again.",
};

function formatDate(value: string) {
  return new Date(value).toLocaleString();
}

export default async function CustomerDetailsPage({
  params,
  searchParams,
}: CustomerDetailsPageProps) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [customer, access, salesAccess] = await Promise.all([
    getCustomerById(id),
    getCustomerAccess(),
    getSalesAccess(),
  ]);
  const message = Array.isArray(query.message)
    ? query.message[0]
    : query.message;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;

  if (!customer) {
    notFound();
  }

  const balance = salesAccess.canManageSales
    ? await getCustomerSalesBalances(customer.id)
    : null;

  return (
    <main className="hrm-page">
      {message && detailMessages[message] && (
        <p className="customer-notice customer-notice-success" role="status">
          {detailMessages[message]}
        </p>
      )}
      {error && detailErrors[error] && (
        <p className="customer-notice customer-notice-error" role="alert">
          {detailErrors[error]}
        </p>
      )}
      <Link className="hrm-back-link back-link" href="/customers">
        ← All customers
      </Link>
      <header className="hrm-header">
        <div>
          <p className="eyebrow">Customer profile</p>
          <h1>{customer.name}</h1>
          <p className="intro">{customer.email}</p>
        </div>
        <span className={`hrm-status hrm-status-${customer.status}`}>
          {customer.status}
        </span>
      </header>

      <dl className="hrm-details">
        <div>
          <dt>Email</dt>
          <dd>
            <a href={`mailto:${customer.email}`}>{customer.email}</a>
          </dd>
        </div>
        <div>
          <dt>Phone</dt>
          <dd>
            {customer.phone ? (
              <a href={`tel:${customer.phone}`}>{customer.phone}</a>
            ) : (
              "Not provided"
            )}
          </dd>
        </div>
        <div>
          <dt>Address</dt>
          <dd>{customer.address || "Not provided"}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>{customer.status}</dd>
        </div>
      </dl>

      <section aria-labelledby="customer-history-heading">
        <h2 id="customer-history-heading">Profile history</h2>
        <ol className="customer-history">
          <li>
            <strong>Customer profile created</strong>
            <time dateTime={customer.created_at}>
              {formatDate(customer.created_at)}
            </time>
          </li>
          {customer.updated_at !== customer.created_at && (
            <li>
              <strong>Profile last updated</strong>
              <time dateTime={customer.updated_at}>
                {formatDate(customer.updated_at)}
              </time>
            </li>
          )}
        </ol>
      </section>

      {balance && <CustomerBalanceView balance={balance} />}

      {(access.canEditCustomers || access.canDeleteCustomers) && (
        <div className="hrm-actions">
          {access.canEditCustomers && (
            <Link
              className="link-button"
              href={`/customers/${customer.id}/edit`}
            >
              Edit customer
            </Link>
          )}
          {access.canDeleteCustomers && (
            <CustomerStatusAction
              customerId={customer.id}
              customerName={customer.name}
              status={customer.status}
              variant="button"
            />
          )}
        </div>
      )}
    </main>
  );
}
