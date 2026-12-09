import Link from "next/link";
import {
  getAuditLogPageData,
  type AuditLogFilters,
} from "@/utils/supabase/audit-logs";

type AuditLogsPageProps = {
  searchParams: Promise<{
    user?: string | string[];
    action?: string | string[];
    module?: string | string[];
    from?: string | string[];
    to?: string | string[];
    page?: string | string[];
  }>;
};

const dateTimeFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
});

function firstParam(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

function pageHref(filters: AuditLogFilters, page: number) {
  const params = new URLSearchParams();

  if (filters.userId) params.set("user", filters.userId);
  if (filters.actionType) params.set("action", filters.actionType);
  if (filters.module) params.set("module", filters.module);
  if (filters.startDate) params.set("from", filters.startDate);
  if (filters.endDate) params.set("to", filters.endDate);
  params.set("page", String(page));

  return `/audit-logs?${params.toString()}`;
}

export default async function AuditLogsPage({
  searchParams,
}: AuditLogsPageProps) {
  const params = await searchParams;
  const result = await getAuditLogPageData({
    user: firstParam(params.user),
    action: firstParam(params.action),
    module: firstParam(params.module),
    from: firstParam(params.from),
    to: firstParam(params.to),
    page: firstParam(params.page),
  });
  const filters = result.filters;

  return (
    <main className="reports-page audit-logs-page">
      <header className="reports-header">
        <div>
          <p className="eyebrow">HOPE, Inc. · Security and compliance</p>
          <h1>Audit Logs</h1>
          <p className="reports-intro">
            Review recorded activity across users and ERP modules. Entries are
            shown newest first.
          </p>
        </div>
      </header>

      <section className="reports-panel" aria-labelledby="audit-log-filters">
        <div className="reports-panel-heading">
          <div>
            <p className="reports-kicker">ACTIVITY HISTORY</p>
            <h2 id="audit-log-filters">Filter audit entries</h2>
          </div>
        </div>

        <form
          className="reports-filters audit-logs-filters"
          action="/audit-logs"
          method="get"
        >
          <label>
            User
            <select name="user" defaultValue={filters.userId}>
              <option value="">All users</option>
              <option value="__system">System or unknown user</option>
              {result.users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name} ({user.email})
                </option>
              ))}
            </select>
          </label>
          <label>
            Action type
            <input
              autoComplete="off"
              maxLength={64}
              name="action"
              placeholder="CREATE, UPDATE, DELETE"
              defaultValue={filters.actionType}
            />
          </label>
          <label>
            Module
            <input
              autoComplete="off"
              maxLength={64}
              name="module"
              placeholder="sales_orders, employees, products"
              defaultValue={filters.module}
            />
          </label>
          <label>
            From date (UTC)
            <input name="from" type="date" defaultValue={filters.startDate} />
          </label>
          <label>
            To date (UTC)
            <input name="to" type="date" defaultValue={filters.endDate} />
          </label>
          <div className="audit-logs-filter-actions">
            <button className="reports-button" type="submit">
              Apply filters
            </button>
            <Link className="audit-logs-clear" href="/audit-logs">
              Clear filters
            </Link>
          </div>
        </form>

        {result.success ? (
          result.entries.length === 0 ? (
            <p className="reports-empty" role="status">
              No audit entries match these filters.
            </p>
          ) : (
            <>
              <div className="reports-output-heading">
                <p className="reports-count" role="status">
                  Showing {result.rangeStart}–{result.rangeEnd} of{" "}
                  {result.totalCount} entries
                </p>
                {result.pageCount > 1 && (
                  <nav
                    className="audit-logs-pagination"
                    aria-label="Audit log pages"
                  >
                    <span>
                      Page {result.page} of {result.pageCount}
                    </span>
                    {result.page > 1 && (
                      <Link href={pageHref(filters, result.page - 1)}>
                        Previous
                      </Link>
                    )}
                    {result.page < result.pageCount && (
                      <Link href={pageHref(filters, result.page + 1)}>
                        Next
                      </Link>
                    )}
                  </nav>
                )}
              </div>
              <div className="reports-table-wrap">
                <table className="reports-table audit-logs-table">
                  <thead>
                    <tr>
                      <th scope="col">User</th>
                      <th scope="col">Action</th>
                      <th scope="col">Module</th>
                      <th scope="col">Record</th>
                      <th scope="col">Activity date</th>
                      <th scope="col">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.entries.map((entry) => (
                      <tr key={entry.id}>
                        <td data-label="User">
                          <strong>{entry.userName}</strong>
                          {entry.userEmail && (
                            <span className="audit-logs-secondary">
                              {entry.userEmail}
                            </span>
                          )}
                        </td>
                        <td data-label="Action">
                          <span className="audit-logs-action">
                            {entry.action_type}
                          </span>
                        </td>
                        <td data-label="Module">
                          <code>{entry.module}</code>
                        </td>
                        <td data-label="Record">
                          {entry.record_id ? (
                            <code>{entry.record_id}</code>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td data-label="Activity date">
                          <time dateTime={entry.created_at}>
                            {dateTimeFormat.format(new Date(entry.created_at))}
                          </time>
                        </td>
                        <td data-label="Details">
                          {entry.details === null ? (
                            "—"
                          ) : (
                            <details className="audit-logs-details">
                              <summary>View details</summary>
                              <pre>{JSON.stringify(entry.details, null, 2)}</pre>
                            </details>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )
        ) : (
          <div className="reports-state reports-state-error" role="alert">
            <p>
              {result.error === "invalid-filters"
                ? "Check the selected user, action, module, and date range."
                : "Audit logs could not be loaded. Please try again."}
            </p>
            <Link href="/audit-logs">Reload audit logs</Link>
          </div>
        )}
      </section>
    </main>
  );
}
