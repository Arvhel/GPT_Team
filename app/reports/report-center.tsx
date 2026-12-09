"use client";

import { useEffect, useState } from "react";
import {
  getActiveEmployeesReport,
  getAllEmployeesReport,
  getEmployeeJobHistoryReport,
  getProductMasterReport,
} from "@/app/actions/reports";
import type {
  EmployeeJobHistoryReportRow,
  EmployeeReportRow,
  ProductMasterReportRow,
  ReportActionResult,
  ReportData,
  ReportKey,
  ReportsPermissions,
} from "@/app/reports/report-types";

const reportOptions: {
  key: ReportKey;
  label: string;
  description: string;
  permission: keyof ReportsPermissions;
}[] = [
  {
    key: "products",
    label: "Product Master List",
    description: "Product catalog, category, price, and available stock.",
    permission: "canViewProductMasterList",
  },
  {
    key: "activeEmployees",
    label: "Active Employees",
    description: "Current employee directory and assignments.",
    permission: "canViewActiveEmployees",
  },
  {
    key: "allEmployees",
    label: "All Employees",
    description: "Active and archived employee records.",
    permission: "canViewAllEmployees",
  },
  {
    key: "jobHistory",
    label: "Employee Job History",
    description: "Employee position and department history.",
    permission: "canViewEmployeeJobHistory",
  },
];

type ReportState =
  | { status: "loading" }
  | { status: "error"; error: "forbidden" | "load-failed" | "unexpected" }
  | { status: "ready"; data: ReportData };

async function loadReport(
  key: ReportKey,
): Promise<ReportActionResult<ReportData>> {
  switch (key) {
    case "products": {
      const result = await getProductMasterReport();
      return result.success
        ? { success: true, data: { kind: key, rows: result.data } }
        : result;
    }
    case "activeEmployees": {
      const result = await getActiveEmployeesReport();
      return result.success
        ? { success: true, data: { kind: key, rows: result.data } }
        : result;
    }
    case "allEmployees": {
      const result = await getAllEmployeesReport();
      return result.success
        ? { success: true, data: { kind: key, rows: result.data } }
        : result;
    }
    case "jobHistory": {
      const result = await getEmployeeJobHistoryReport();
      return result.success
        ? { success: true, data: { kind: key, rows: result.data } }
        : result;
    }
  }
}

export default function ReportCenter({
  permissions,
}: {
  permissions: ReportsPermissions;
}) {
  const availableReports = reportOptions.filter(
    (report) => permissions[report.permission],
  );
  const [selectedReport, setSelectedReport] = useState<ReportKey | null>(
    availableReports[0]?.key ?? null,
  );
  const [reportStates, setReportStates] = useState<
    Partial<Record<ReportKey, ReportState>>
  >(() =>
    availableReports[0]
      ? { [availableReports[0].key]: { status: "loading" } }
      : {},
  );
  const [requestVersion, setRequestVersion] = useState(0);

  useEffect(() => {
    if (!selectedReport) {
      return;
    }

    let active = true;
    void loadReport(selectedReport)
      .then((result) => {
        if (!active) {
          return;
        }

        setReportStates((current) => ({
          ...current,
          [selectedReport]: result.success
            ? { status: "ready", data: result.data }
            : { status: "error", error: result.error },
        }));
      })
      .catch((error: unknown) => {
        console.error("[reports] The selected report could not be loaded.", error);
        if (active) {
          setReportStates((current) => ({
            ...current,
            [selectedReport]: { status: "error", error: "unexpected" },
          }));
        }
      });

    return () => {
      active = false;
    };
  }, [requestVersion, selectedReport]);

  function retryReport() {
    if (selectedReport) {
      setReportStates((current) => ({
        ...current,
        [selectedReport]: { status: "loading" },
      }));
    }
    setRequestVersion((version) => version + 1);
  }

  function selectReport(key: ReportKey) {
    setSelectedReport(key);
    setReportStates((current) => ({
      ...current,
      [key]: { status: "loading" },
    }));
    setRequestVersion((version) => version + 1);
  }

  const selectedOption = reportOptions.find(
    (report) => report.key === selectedReport,
  );
  const state = selectedReport ? reportStates[selectedReport] : undefined;

  return (
    <main className="reports-page">
      <header className="reports-header">
        <div>
          <p className="eyebrow">HOPE, INC. · INSIGHTS</p>
          <h1>Reports</h1>
          <p className="reports-intro">
            Live reference reports for the product catalog and people
            operations.
          </p>
        </div>
      </header>

      {availableReports.length === 0 ? (
        <section className="reports-message" role="status">
          <h2>No reports available</h2>
          <p>
            Your account does not have access to any reports. Contact an
            administrator if you need access.
          </p>
        </section>
      ) : (
        <>
          <nav className="reports-tabs" aria-label="Available reports">
            {availableReports.map((report) => (
              <button
                aria-pressed={selectedReport === report.key}
                className={
                  selectedReport === report.key
                    ? "reports-tab is-active"
                    : "reports-tab"
                }
                key={report.key}
                onClick={() => selectReport(report.key)}
                type="button"
              >
                {report.label}
              </button>
            ))}
          </nav>

          <section
            aria-busy={state?.status === "loading"}
            aria-labelledby="selected-report-title"
            className="reports-panel"
          >
            <div className="reports-panel-heading">
              <div>
                <p className="reports-kicker">LIVE REPORT</p>
                <h2 id="selected-report-title">{selectedOption?.label}</h2>
                <p>{selectedOption?.description}</p>
              </div>
            </div>

            {state?.status === "loading" && (
              <p className="reports-state" role="status">
                Loading report data…
              </p>
            )}
            {state?.status === "error" && (
              <div className="reports-state reports-state-error" role="alert">
                <p>
                  {state.error === "forbidden"
                    ? "You no longer have permission to view this report."
                    : "This report could not be loaded. Please try again."}
                </p>
                <button className="reports-button" onClick={retryReport} type="button">
                  Retry
                </button>
              </div>
            )}
            {state?.status === "ready" && (
              <ReportDisplay
                data={state.data}
                label={selectedOption?.label ?? "Report"}
              />
            )}
          </section>
        </>
      )}
    </main>
  );
}

function ReportDisplay({
  data,
  label,
}: {
  data: ReportData;
  label: string;
}) {
  return (
    <section className="reports-output" aria-label={`${label} results`}>
      <div className="reports-output-heading">
        <p className="reports-count" role="status">
          {data.rows.length.toLocaleString()}{" "}
          {data.rows.length === 1 ? "record" : "records"}
        </p>
        <div className="reports-print-controls">
          <button
            className="reports-button reports-button-secondary"
            onClick={() => window.print()}
            type="button"
          >
            Print
          </button>
          <button
            className="reports-button"
            onClick={() => window.print()}
            title="Choose Save as PDF in your browser's print dialog."
            type="button"
          >
            Save as PDF
          </button>
        </div>
      </div>

      {data.kind === "products" && <ProductReport rows={data.rows} />}
      {(data.kind === "activeEmployees" || data.kind === "allEmployees") && (
        <EmployeeReport rows={data.rows} includeStatus={data.kind === "allEmployees"} />
      )}
      {data.kind === "jobHistory" && <JobHistoryReport rows={data.rows} />}
    </section>
  );
}

function ProductReport({ rows }: { rows: ProductMasterReportRow[] }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const categories = [...new Set(rows.map((row) => row.category_name).filter(
    (name): name is string => Boolean(name),
  ))].sort((a, b) => a.localeCompare(b));
  const normalizedSearch = search.trim().toLowerCase();
  const filtered = rows.filter((row) => {
    const matchesSearch = `${row.sku} ${row.name} ${row.category_name ?? ""}`
      .toLowerCase()
      .includes(normalizedSearch);
    return matchesSearch && (category === "all" || row.category_name === category);
  });

  return (
    <>
      <div className="reports-filters">
        <label>
          Search products
          <input
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name or SKU"
            type="search"
            value={search}
          />
        </label>
        <label>
          Category
          <select
            onChange={(event) => setCategory(event.target.value)}
            value={category}
          >
            <option value="all">All categories</option>
            {categories.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </label>
      </div>
      {filtered.length === 0 ? (
        <EmptyReport hasRows={rows.length > 0} />
      ) : (
        <div className="reports-table-wrap">
          <table className="reports-table">
            <thead>
              <tr>
                <th scope="col">SKU</th>
                <th scope="col">Product</th>
                <th scope="col">Category</th>
                <th scope="col">Unit price</th>
                <th scope="col">Stock</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id}>
                  <td data-label="SKU">{row.sku}</td>
                  <td data-label="Product">{row.name}</td>
                  <td data-label="Category">{row.category_name ?? "—"}</td>
                  <td data-label="Unit price">{formatCurrency(row.unit_price)}</td>
                  <td data-label="Stock">{row.stock_quantity.toLocaleString()}</td>
                  <td data-label="Status">{humanize(row.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function EmployeeReport({
  rows,
  includeStatus,
}: {
  rows: EmployeeReportRow[];
  includeStatus: boolean;
}) {
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("all");
  const [status, setStatus] = useState("all");
  const departments = [...new Set(
    rows
      .map((row) => row.department_name)
      .filter((name): name is string => Boolean(name)),
  )].sort((a, b) => a.localeCompare(b));
  const normalizedSearch = search.trim().toLowerCase();
  const filtered = rows.filter((row) => {
    const matchesSearch =
      `${row.employee_code ?? ""} ${row.name} ${row.position} ${row.department_name ?? ""}`
        .toLowerCase()
        .includes(normalizedSearch);
    return (
      matchesSearch &&
      (department === "all" || row.department_name === department) &&
      (status === "all" || row.status === status)
    );
  });

  return (
    <>
      <div className="reports-filters">
        <label>
          Search employees
          <input
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name, number, or position"
            type="search"
            value={search}
          />
        </label>
        <label>
          Department
          <select
            onChange={(event) => setDepartment(event.target.value)}
            value={department}
          >
            <option value="all">All departments</option>
            {departments.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </label>
        {includeStatus && (
          <label>
            Record status
            <select
              onChange={(event) => setStatus(event.target.value)}
              value={status}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </select>
          </label>
        )}
      </div>
      {filtered.length === 0 ? (
        <EmptyReport hasRows={rows.length > 0} />
      ) : (
        <div className="reports-table-wrap">
          <table className="reports-table">
            <thead>
              <tr>
                <th scope="col">Employee no.</th>
                <th scope="col">Employee</th>
                <th scope="col">Position</th>
                <th scope="col">Department</th>
                <th scope="col">Hire date</th>
                {includeStatus && <th scope="col">Separation date</th>}
                {includeStatus && <th scope="col">Record status</th>}
                <th scope="col">Employment</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id}>
                  <td data-label="Employee no.">{row.employee_code ?? "—"}</td>
                  <td data-label="Employee">{row.name}</td>
                  <td data-label="Position">{row.position}</td>
                  <td data-label="Department">{row.department_name ?? "—"}</td>
                  <td data-label="Hire date">{formatDate(row.hire_date)}</td>
                  {includeStatus && (
                    <td data-label="Separation date">
                      {formatDate(row.separation_date)}
                    </td>
                  )}
                  {includeStatus && (
                    <td data-label="Record status">{humanize(row.status)}</td>
                  )}
                  <td data-label="Employment">{humanize(row.employment_status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function JobHistoryReport({ rows }: { rows: EmployeeJobHistoryReportRow[] }) {
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [throughDate, setThroughDate] = useState("");
  const normalizedSearch = search.trim().toLowerCase();
  const filtered = rows.filter((row) => {
    const matchesSearch =
      `${row.employee_code ?? ""} ${row.employee_name} ${row.job_title} ${row.department_name ?? ""}`
        .toLowerCase()
        .includes(normalizedSearch);
    return (
      matchesSearch &&
      (!fromDate || row.effective_date >= fromDate) &&
      (!throughDate || row.effective_date <= throughDate)
    );
  });

  return (
    <>
      <div className="reports-filters">
        <label>
          Search history
          <input
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search employee or position"
            type="search"
            value={search}
          />
        </label>
        <label>
          Effective from
          <input
            onChange={(event) => setFromDate(event.target.value)}
            type="date"
            value={fromDate}
          />
        </label>
        <label>
          Effective through
          <input
            onChange={(event) => setThroughDate(event.target.value)}
            type="date"
            value={throughDate}
          />
        </label>
      </div>
      {filtered.length === 0 ? (
        <EmptyReport hasRows={rows.length > 0} />
      ) : (
        <div className="reports-table-wrap">
          <table className="reports-table">
            <thead>
              <tr>
                <th scope="col">Employee no.</th>
                <th scope="col">Employee</th>
                <th scope="col">Position</th>
                <th scope="col">Department</th>
                <th scope="col">Employment type</th>
                <th scope="col">Effective date</th>
                <th scope="col">End date</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id}>
                  <td data-label="Employee no.">{row.employee_code ?? "—"}</td>
                  <td data-label="Employee">{row.employee_name}</td>
                  <td data-label="Position">{row.job_title}</td>
                  <td data-label="Department">{row.department_name ?? "—"}</td>
                  <td data-label="Employment type">
                    {row.employment_type ? humanize(row.employment_type) : "—"}
                  </td>
                  <td data-label="Effective date">
                    {formatDate(row.effective_date)}
                  </td>
                  <td data-label="End date">{formatDate(row.end_date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function EmptyReport({ hasRows }: { hasRows: boolean }) {
  return (
    <p className="reports-empty" role="status">
      {hasRows
        ? "No records match the selected filters."
        : "No report records are available yet."}
    </p>
  );
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}

function formatDate(value: string | null) {
  if (!value) {
    return "—";
  }

  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Intl.DateTimeFormat("en-US").format(
    new Date(year, month - 1, day),
  );
}

function humanize(value: string) {
  return value
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
