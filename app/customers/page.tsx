import Link from "next/link";
import { getCustomers } from "@/app/actions/customers";
import CustomerDirectory from "@/app/customers/customer-directory";
import type { CustomerStatus } from "@/utils/supabase/database.types";
import { getCustomerAccess } from "@/utils/supabase/customer-access";
import "./customers.css";

type CustomersPageProps = {
  searchParams: Promise<{
    search?: string | string[];
    status?: string | string[];
    message?: string | string[];
    error?: string | string[];
  }>;
};

function firstParam(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

function isCustomerStatus(value: string): value is CustomerStatus {
  return value === "active" || value === "archived";
}

export default async function CustomersPage({
  searchParams,
}: CustomersPageProps) {
  const [params, access] = await Promise.all([
    searchParams,
    getCustomerAccess(),
  ]);
  const requestedStatus = firstParam(params.status);
  const statusFilter: CustomerStatus | "all" =
    requestedStatus === "all"
      ? "all"
      : requestedStatus && isCustomerStatus(requestedStatus)
        ? requestedStatus
        : "active";
  const search = firstParam(params.search)?.trim().slice(0, 100) ?? "";
  const customers = await getCustomers(search, statusFilter);
  const message = firstParam(params.message);
  const error = firstParam(params.error);

  return (
    <main className="customer-directory-page">
      <header className="customer-directory-header">
        <div>
          <p className="eyebrow">HOPE, Inc. · CUSTOMER MANAGEMENT</p>
          <h1>Customer relationships</h1>
          <p className="intro">
            Keep customer details close and records safely recoverable.
          </p>
        </div>
        {access.canManageCustomers && (
          <Link className="customer-directory-add" href="/customers/new">
            Add customer
          </Link>
        )}
      </header>

      {message === "archived" && (
        <p className="form-message form-notice" role="status">
          Customer archived. The record and its history are still available.
        </p>
      )}
      {message === "restored" && (
        <p className="form-message form-notice" role="status">
          Customer restored to the active list.
        </p>
      )}
      {error === "forbidden" && (
        <p className="form-message form-error" role="alert">
          You don’t have permission to archive or restore customers.
        </p>
      )}
      {error === "not-found" && (
        <p className="form-message form-error" role="alert">
          That customer was not found or its status has already changed.
        </p>
      )}
      {error === "archive-failed" && (
        <p className="form-message form-error" role="alert">
          The customer could not be archived. Please try again.
        </p>
      )}
      {error === "restore-failed" && (
        <p className="form-message form-error" role="alert">
          The customer could not be restored. Please try again.
        </p>
      )}

      <section className="customer-directory-panel" aria-labelledby="customer-list-heading">
        <div className="customer-directory-panel-heading">
          <div>
            <p className="customers-eyebrow">CUSTOMER RECORDS</p>
            <h2 id="customer-list-heading">Your customers</h2>
          </div>
          <span>{customers.length} shown</span>
        </div>
        <CustomerDirectory
          customers={customers}
          canManageCustomers={access.canManageCustomers}
          statusFilter={statusFilter}
          search={search}
        />
      </section>
    </main>
  );
}
