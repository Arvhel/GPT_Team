"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { archiveCustomer, type Customer } from "@/app/actions/customers";
import type { CustomerStatus } from "@/utils/supabase/database.types";
import "./customers.css";
import "../dashboard/dashboard-theme.css";

type CustomerListProps = {
  customers: Customer[];
  canManageCustomers: boolean;
  error?: string;
  message?: string;
};

type StatusFilter = "all" | CustomerStatus;
type IconName =
  | "grid"
  | "box"
  | "people"
  | "chart"
  | "search"
  | "plus"
  | "down"
  | "leaf"
  | "sparkle";

function Icon({ name }: { name: IconName }) {
  const paths = {
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </>
    ),
    box: (
      <>
        <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
        <path d="m4.5 7.7 7.5 4.2 7.5-4.2M12 12v8.5" />
      </>
    ),
    people: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3.5 20v-1.5a5.5 5.5 0 0 1 11 0V20M16 5.5a3 3 0 0 1 0 5.8M18 14a5 5 0 0 1 2.5 4.5V20" />
      </>
    ),
    chart: (
      <>
        <path d="M4 20V11M10 20V5M16 20v-7M22 20H2" />
        <path d="m3 8 6-4 6 6 6-5" />
      </>
    ),
    search: (
      <>
        <circle cx="10.8" cy="10.8" r="6.8" />
        <path d="m16 16 4.5 4.5" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    down: <path d="m7 10 5 5 5-5" />,
    leaf: (
      <>
        <path d="M20 4C10 4 5 7.5 5 14a6 6 0 0 0 6 6c6.5 0 9-6 9-16Z" />
        <path d="M4 21c2-5 5-8 11-11" />
      </>
    ),
    sparkle: (
      <>
        <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
        <path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" />
      </>
    ),
  };

  return (
    <svg
      aria-hidden="true"
      className="customer-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

function Initials({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <span className="customer-avatar avatar-sage" aria-hidden="true">
      {initials}
    </span>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(value));
}

const listMessages: Record<string, string> = {
  created: "Customer created successfully.",
  updated: "Customer updated successfully.",
  archived: "Customer archived successfully.",
};

const listErrors: Record<string, string> = {
  forbidden: "You do not have permission to manage customer records.",
  "not-found": "That customer could not be found.",
};

export default function CustomerList({
  customers,
  canManageCustomers,
  error,
  message,
}: CustomerListProps) {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedQuery(query.trim().toLowerCase());
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [query]);

  const visibleCustomers = useMemo(() => {
    return customers.filter((customer) => {
      const matchesSearch =
        !debouncedQuery ||
        [customer.name, customer.email, customer.phone, customer.address].some(
          (field) =>           field?.toLowerCase().includes(debouncedQuery),
        );
      const matchesStatus =
        statusFilter === "all" || customer.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [customers, debouncedQuery, statusFilter]);

  const activeCount = customers.filter(
    (customer) => customer.status === "active",
  ).length;
  const archivedCount = customers.length - activeCount;
  const mostRecent = customers[0]?.created_at;
  const hasFilters = Boolean(query.trim() || statusFilter !== "all");

  function clearFilters() {
    setQuery("");
    setDebouncedQuery("");
    setStatusFilter("all");
  }

  return (
    <main className="customers-app">
      <aside className="customers-sidebar">
        <Link className="customers-brand" href="/" aria-label="Hope home">
          <span className="customers-mark">
            <Icon name="leaf" />
          </span>
          <span>
            hope<span>, inc.</span>
          </span>
        </Link>
        <div className="customers-workspace">
          <span className="customers-workspace-avatar">H</span>
          <span>
            <b>Hope Studio</b>
            <small>Workspace</small>
          </span>
          <Icon name="down" />
        </div>
        <span className="customers-sidebar-label">YOUR WORKSPACE</span>
        <nav className="customers-nav" aria-label="Workspace navigation">
          <Link href="/dashboard">
            <Icon name="grid" />
            Overview
          </Link>
          <Link href="/products">
            <Icon name="box" />
            Products
          </Link>
          <Link href="/people">
            <Icon name="people" />
            People
          </Link>
          <Link href="/sales">
            <Icon name="chart" />
            Sales
          </Link>
          <Link
            className="customer-nav-child active-child"
            href="/customers"
            aria-current="page"
          >
            <Icon name="sparkle" />
            Customer management
            <span>{customers.length}</span>
          </Link>
        </nav>
        <div className="customers-sidebar-bottom">
          <div className="customers-side-note">
            <span>✳</span>
            <b>Every good thing starts with a connection.</b>
            <p>Keep the details close. Make the follow-through feel personal.</p>
          </div>
          <Link href="/" className="customers-home-link">
            ← <span>Back to Hope home</span>
          </Link>
          <div className="customers-sidebar-profile">
            <span className="customer-avatar avatar-blue">AM</span>
            <span>
              <b>Alex Morgan</b>
              <small>Workspace owner</small>
            </span>
            <span className="customers-profile-dots">···</span>
          </div>
        </div>
      </aside>

      <section className="customers-main">
        <header className="customers-topbar">
          <div className="customers-breadcrumb">
            <span>Workspace</span>
            <i>/</i>
            <b>Customer management</b>
          </div>
          <div className="customers-topbar-right">
            <span>RELATIONSHIPS, NOT JUST RECORDS</span>
            <span className="customers-topbar-avatar">A</span>
          </div>
        </header>

        <div className="customers-content">
          {message && listMessages[message] && (
            <p className="customer-notice customer-notice-success" role="status">
              {listMessages[message]}
            </p>
          )}
          {error && listErrors[error] && (
            <p className="customer-notice customer-notice-error" role="alert">
              {listErrors[error]}
            </p>
          )}
          <div className="customers-heading">
            <div>
              <span className="customers-eyebrow">
                THE PEOPLE BEHIND THE PARTNERSHIPS
              </span>
              <h1>
                Customer management<span>.</span>
              </h1>
              <p>A warmer, clearer view of every customer relationship.</p>
            </div>
            {canManageCustomers && (
              <Link
                className="customer-primary-button add-customer-button"
                href="/customers/new"
              >
                <Icon name="plus" />
                Add customer
              </Link>
            )}
          </div>

          <section
            className="customer-overview"
            aria-label="Customer overview"
          >
            <article className="customer-stat-card customer-stat-total">
              <span>
                PEOPLE IN YOUR CORNER <i>✳</i>
              </span>
              <strong>{customers.length.toString().padStart(2, "0")}</strong>
              <small>Registered customers</small>
              <b aria-hidden="true">01</b>
            </article>
            <article className="customer-stat-card">
              <span>GROWING TOGETHER</span>
              <strong>{activeCount.toString().padStart(2, "0")}</strong>
              <small>
                <i className="customer-dot dot-active" />
                Active customers
              </small>
            </article>
            <article className="customer-stat-card">
              <span>PAST CONNECTIONS</span>
              <strong>{archivedCount.toString().padStart(2, "0")}</strong>
              <small>Archived customers</small>
            </article>
            <article className="customer-stat-card customer-stat-value">
              <span>MOST RECENT REGISTRATION</span>
              <strong className="customer-recent-date">
                {mostRecent ? formatDate(mostRecent) : "—"}
              </strong>
              <small>Latest customer added</small>
              <i aria-hidden="true">⌁</i>
            </article>
          </section>

          <section
            className="customer-list-panel"
            aria-labelledby="customer-list-title"
          >
            <div className="customer-list-heading">
              <div>
                <span className="customers-eyebrow">
                  GOOD CONVERSATIONS, ALL IN ONE PLACE
                </span>
                <h2 id="customer-list-title">
                  Your customers <span>{customers.length}</span>
                </h2>
              </div>
            </div>
            <div className="customer-toolbar">
              <label className="customer-search">
                <Icon name="search" />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search name, email, phone, or address"
                  aria-label="Search customers by name, email, phone, or address"
                />
              </label>
              <label className="customer-filter">
                <span className="sr-only">Filter customers by status</span>
                <select
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(event.target.value as StatusFilter)
                  }
                >
                  <option value="all">All statuses</option>
                  <option value="active">Active</option>
                  <option value="archived">Archived</option>
                </select>
                <Icon name="down" />
              </label>
              {hasFilters && (
                <button
                  className="customer-secondary-button customer-clear-filters"
                  type="button"
                  onClick={clearFilters}
                >
                  Clear filters
                </button>
              )}
            </div>

            {customers.length === 0 ? (
              <div className="customer-state-panel">
                <span className="customer-state-icon">
                  <Icon name="people" />
                </span>
                <h3>No customers yet.</h3>
                <p>
                  {canManageCustomers
                    ? "Add a customer to start building your relationship list."
                    : "There are no registered customers to show yet."}
                </p>
                {canManageCustomers && (
                  <Link
                    className="customer-primary-button"
                    href="/customers/new"
                  >
                    <Icon name="plus" />
                    Add customer
                  </Link>
                )}
              </div>
            ) : visibleCustomers.length === 0 ? (
              <div className="customer-state-panel">
                <span className="customer-state-icon">
                  <Icon name="search" />
                </span>
                <h3>No customers match these filters.</h3>
                <p>Try another search or clear your filters.</p>
                <button
                  className="customer-secondary-button"
                  type="button"
                  onClick={clearFilters}
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="customer-table-wrap">
                <table className="customer-table">
                  <thead>
                    <tr>
                      <th scope="col">CUSTOMER</th>
                      <th scope="col">EMAIL</th>
                      <th scope="col">PHONE</th>
                      <th scope="col">ADDRESS</th>
                      <th scope="col">STATUS</th>
                      <th scope="col">REGISTERED</th>
                      {canManageCustomers && (
                        <th scope="col">
                          <span className="sr-only">Actions</span>
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleCustomers.map((customer) => (
                      <tr key={customer.id}>
                        <td>
                          <Link
                            className="customer-person-button"
                            href={`/customers/${customer.id}`}
                          >
                            <Initials name={customer.name} />
                            <span>
                              <b>{customer.name}</b>
                            </span>
                          </Link>
                        </td>
                        <td className="customer-contact-cell">
                          <a href={`mailto:${customer.email}`}>
                            {customer.email}
                          </a>
                        </td>
                        <td className="customer-contact-cell">
                          {customer.phone ? (
                            <a
                              href={`tel:${customer.phone.replace(/[^\d+]/g, "")}`}
                            >
                              {customer.phone}
                            </a>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="customer-address-cell">
                          {customer.address || "—"}
                        </td>
                        <td>
                          <span
                            className={`customer-status status-${customer.status}`}
                          >
                            <i />
                            {customer.status}
                          </span>
                        </td>
                        <td className="customer-date-cell">
                          <time dateTime={customer.created_at}>
                            {formatDate(customer.created_at)}
                          </time>
                        </td>
                        {canManageCustomers && (
                          <td className="customer-actions-cell">
                            <Link
                              className="customer-inline-action"
                              href={`/customers/${customer.id}/edit`}
                            >
                              Edit
                            </Link>
                            {customer.status === "active" && (
                              <form
                                action={archiveCustomer.bind(
                                  null,
                                  customer.id,
                                )}
                              >
                                <button
                                  className="customer-inline-action customer-archive-action"
                                  type="submit"
                                >
                                  Archive
                                </button>
                              </form>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {visibleCustomers.length > 0 && (
              <div className="customer-table-foot">
                <span>
                  Showing <b>{visibleCustomers.length}</b> of{" "}
                  <b>{customers.length}</b> customers
                </span>
                <span>
                  Small details. Stronger connections. <i>✳</i>
                </span>
              </div>
            )}
          </section>

          <footer className="customers-footer">
            <span>HOPE, INC. &nbsp;·&nbsp; MADE FOR THE WAY TEAMS REALLY WORK</span>
            <Link href="/">
              A little more in sync <Icon name="leaf" />
            </Link>
          </footer>
        </div>
      </section>
    </main>
  );
}
