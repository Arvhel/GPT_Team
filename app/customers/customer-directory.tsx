"use client";

import Link from "next/link";
import { useState } from "react";
import type { Customer } from "@/app/actions/customers";
import type { CustomerStatus } from "@/utils/supabase/database.types";
import CustomerStatusAction from "./customer-status-action";

type CustomerDirectoryProps = {
  customers: Customer[];
  canManageCustomers: boolean;
  statusFilter: CustomerStatus | "all";
  search: string;
};

function CustomerProfile({
  customer,
  canManageCustomers,
  onClose,
}: {
  customer: Customer;
  canManageCustomers: boolean;
  onClose: () => void;
}) {
  return (
    <div
      className="customer-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        className="customer-modal customer-profile-modal customer-directory-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-profile-title"
      >
        <button
          className="customer-modal-close"
          type="button"
          onClick={onClose}
          aria-label="Close customer profile"
        >
          ×
        </button>
        <div className="customer-profile-cover">
          <span>CUSTOMER PROFILE</span>
          <i>✳</i>
        </div>
        <span className={`customer-directory-status status-${customer.status}`}>
          {customer.status}
        </span>
        <h2 id="customer-profile-title">{customer.name}</h2>
        <dl className="customer-directory-details">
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
        </dl>
        <div className="customer-directory-modal-actions">
          <Link className="customer-status-action view" href={`/customers/${customer.id}`}>
            View full profile
          </Link>
          {canManageCustomers && (
            <CustomerStatusAction
              customerId={customer.id}
              customerName={customer.name}
              status={customer.status}
            />
          )}
        </div>
      </section>
    </div>
  );
}

export default function CustomerDirectory({
  customers,
  canManageCustomers,
  statusFilter,
  search,
}: CustomerDirectoryProps) {
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    null,
  );

  return (
    <>
      <form className="customer-directory-toolbar" method="get">
        <label>
          Search customers
          <input
            type="search"
            name="search"
            maxLength={100}
            defaultValue={search}
            placeholder="Name or email"
          />
        </label>
        <label>
          Status
          <select name="status" defaultValue={statusFilter}>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
            <option value="all">All customers</option>
          </select>
        </label>
        <button className="customer-directory-filter-button" type="submit">
          Apply filters
        </button>
      </form>

      <div className="hrm-table-wrap customer-directory-table-wrap">
        <table className="hrm-table customer-directory-table">
          <thead>
            <tr>
              <th scope="col">Customer</th>
              <th scope="col">Contact</th>
              <th scope="col">Status</th>
              <th scope="col">Last updated</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((customer) => (
              <tr key={customer.id}>
                <td data-label="Customer">
                  <strong>{customer.name}</strong>
                  <span className="hrm-description">{customer.email}</span>
                </td>
                <td data-label="Contact">
                  {customer.phone || customer.address || "Not provided"}
                </td>
                <td data-label="Status">
                  <span
                    className={`customer-directory-status status-${customer.status}`}
                  >
                    {customer.status}
                  </span>
                </td>
                <td data-label="Last updated">
                  <time dateTime={customer.updated_at}>
                    {customer.updated_at.slice(0, 10)}
                  </time>
                </td>
                <td data-label="Actions">
                  <div className="customer-directory-row-actions">
                    <button
                      className="customer-status-action view"
                      type="button"
                      onClick={() => setSelectedCustomer(customer)}
                    >
                      Quick view
                    </button>
                    <Link
                      className="customer-status-action view"
                      href={`/customers/${customer.id}`}
                    >
                      Details
                    </Link>
                    {canManageCustomers && (
                      <CustomerStatusAction
                        customerId={customer.id}
                        customerName={customer.name}
                        status={customer.status}
                      />
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {customers.length === 0 && (
              <tr>
                <td colSpan={5} className="customer-directory-empty">
                  {statusFilter === "archived"
                    ? "No archived customers found."
                    : "No customers found. Try another search or status filter."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selectedCustomer && (
        <CustomerProfile
          customer={selectedCustomer}
          canManageCustomers={canManageCustomers}
          onClose={() => setSelectedCustomer(null)}
        />
      )}
    </>
  );
}
