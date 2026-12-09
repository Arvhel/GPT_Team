import Link from "next/link";
import { getEmployees, type Employee } from "@/app/actions/employees";
import { getDepartments } from "@/app/actions/departments";
import { getJobs } from "@/app/actions/jobs";
import {
  demoDepartments,
  demoEmployees,
  demoJobs,
} from "@/app/people/demo-data";
import { getHrAccess } from "@/utils/supabase/hr-access";
import { isEmployeeDirectorySchemaError } from "@/utils/supabase/employee-directory-schema-error";
import { isJobCatalogSchemaError } from "@/utils/supabase/job-catalog-schema-error";
import type { EmployeeStatus } from "@/utils/supabase/database.types";

type EmployeesPageProps = {
  searchParams: Promise<{
    search?: string | string[];
    department?: string | string[];
    job?: string | string[];
    status?: string | string[];
    error?: string | string[];
    message?: string | string[];
  }>;
};

const statuses = ["active", "archived"] as const satisfies readonly EmployeeStatus[];

const errors: Record<string, string> = {
  forbidden: "You don't have permission to manage employees.",
  "forbidden-job-history":
    "You don't have permission to view employee job history.",
  "forbidden-salary": "Salary information is restricted to HR roles.",
  "not-found": "That employee could not be found.",
  "archive-failed": "The employee could not be archived. Please try again.",
  "restore-failed": "The employee could not be restored. Please try again.",
  "invalid-separation-date":
    "Enter a valid separation date that is on or after the hire date.",
};

const messages: Record<string, string> = {
  archived: "Employee archived successfully.",
  restored: "Employee restored successfully.",
};

function firstParam(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

function formatLabel(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatDate(value: string | null) {
  if (!value) return "Not recorded";
  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString();
}

function employmentStatusLabel(status: Employee["employment_status"]) {
  return status === "terminated" ? "Separated" : formatLabel(status);
}

function filterDemoEmployees(
  search: string,
  departmentId: string,
  jobId: string,
  status: string,
) {
  const normalizedSearch = search.toLowerCase();
  return demoEmployees.filter((employee) => {
    const name = [employee.first_name, employee.last_name]
      .filter(Boolean)
      .join(" ");
    const matchesSearch = `${name} ${employee.employee_code ?? ""} ${
      employee.email ?? ""
    } ${employee.phone ?? ""} ${employee.position ?? ""}`
      .toLowerCase()
      .includes(normalizedSearch);
    return (
      matchesSearch &&
      (departmentId === "all" || employee.department_id === departmentId) &&
      (jobId === "all" || employee.job_id === jobId) &&
      (status === "all" || employee.status === status)
    );
  });
}

export default async function EmployeesPage({
  searchParams,
}: EmployeesPageProps) {
  const params = await searchParams;
  const search = firstParam(params.search)?.trim() ?? "";
  const requestedDepartment = firstParam(params.department) ?? "all";
  const requestedJob = firstParam(params.job) ?? "all";
  const requestedStatus = firstParam(params.status) ?? "all";
  const error = firstParam(params.error);
  const message = firstParam(params.message);
  const [databaseDepartments, jobResult, access] = await Promise.all([
    getDepartments(),
    getJobs()
      .then((jobs) => ({ jobs, isDemoData: false }))
      .catch((error: unknown) => {
        if (
          process.env.NODE_ENV === "development" &&
          isJobCatalogSchemaError(error)
        ) {
          return { jobs: demoJobs, isDemoData: true };
        }

        throw error;
      }),
    getHrAccess(),
  ]);
  let isDemoData = jobResult.isDemoData;
  let departments = isDemoData ? demoDepartments : databaseDepartments;
  let jobs = isDemoData ? demoJobs : jobResult.jobs;
  let validDepartment =
    requestedDepartment === "all" ||
    departments.some((department) => department.id === requestedDepartment)
      ? requestedDepartment
      : "all";
  let validJob =
    requestedJob === "all" || jobs.some((job) => job.id === requestedJob)
      ? requestedJob
      : "all";
  let validStatus =
    requestedStatus === "all" ||
    statuses.some((status) => status === requestedStatus)
      ? requestedStatus
      : "all";
  let employees: Employee[];

  if (isDemoData) {
    employees = filterDemoEmployees(
      search,
      validDepartment,
      validJob,
      validStatus,
    );
  } else {
    try {
      employees = await getEmployees(
        search,
        validDepartment,
        validStatus,
        validJob,
      );
    } catch (loadError) {
      if (
        process.env.NODE_ENV !== "development" ||
        (!isEmployeeDirectorySchemaError(loadError) &&
          !isJobCatalogSchemaError(loadError))
      ) {
        throw loadError;
      }

      isDemoData = true;
      departments = demoDepartments;
      jobs = demoJobs;
      validDepartment = departments.some(
        (department) => department.id === requestedDepartment,
      )
        ? requestedDepartment
        : "all";
      validJob = jobs.some((job) => job.id === requestedJob)
        ? requestedJob
        : "all";
      validStatus = statuses.some((status) => status === requestedStatus)
        ? requestedStatus
        : "all";
      employees = filterDemoEmployees(
        search,
        validDepartment,
        validJob,
        validStatus,
      );
    }
  }
  const canManageEmployees = access.canManageEmployees && !isDemoData;
  const hasActiveFilters =
    search.length > 0 ||
    validDepartment !== "all" ||
    validJob !== "all" ||
    validStatus !== "all";

  return (
    <main className="hrm-page">
      <header className="hrm-header">
        <div>
          <p className="eyebrow">HOPE, Inc.</p>
          <h1>Employees</h1>
          <p className="intro">Manage employee profiles and assignments.</p>
        </div>
        <div className="hrm-actions">
          <Link className="link-button secondary-button" href="/jobs">
            Jobs
          </Link>
          <Link className="link-button secondary-button" href="/departments">
            Departments
          </Link>
          {canManageEmployees && (
            <Link className="link-button" href="/employees/new">
              Add employee
            </Link>
          )}
        </div>
      </header>

      {error && errors[error] && (
        <p className="form-message form-error" role="alert">
          {errors[error]}
        </p>
      )}
      {message && messages[message] && (
        <p className="form-message form-notice" role="status">
          {messages[message]}
        </p>
      )}
      {isDemoData && (
        <p className="hrm-demo-notice" role="status">
          Demo data: the employee-directory or jobs migration is missing. These
          profiles are read-only and are not saved to Supabase.
        </p>
      )}
      {(requestedDepartment !== validDepartment ||
        requestedJob !== validJob ||
        requestedStatus !== validStatus) && (
        <p className="form-message form-error" role="alert">
          An unknown filter was ignored.
        </p>
      )}

      <form className="hrm-filters" action="/employees" method="get">
        <label>
          Search employees
          <input
            type="search"
            name="search"
            maxLength={100}
            placeholder="Search name, employee number, or email"
            defaultValue={search}
          />
        </label>
        <label>
          Department
          <select name="department" defaultValue={validDepartment}>
            <option value="all">All departments</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Job / position
          <select name="job" defaultValue={validJob}>
            <option value="all">All jobs</option>
            {jobs.map((job) => (
              <option key={job.id} value={job.id}>
                {job.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select name="status" defaultValue={validStatus}>
            <option value="all">All statuses</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </label>
        <div className="hrm-filter-actions">
          <button type="submit">Apply filters</button>
          <Link className="link-button secondary-button" href="/employees">
            Clear filters
          </Link>
        </div>
      </form>

      <div className="hrm-table-wrap">
        <table className="hrm-table hrm-employee-table">
          <thead>
            <tr>
              <th scope="col">Employee no.</th>
              <th scope="col">Employee</th>
              <th scope="col">Job / position</th>
              <th scope="col">Department</th>
              <th scope="col">Phone</th>
              <th scope="col">Employment type</th>
              <th scope="col">Hire date</th>
              <th scope="col">Employment status</th>
              <th scope="col">Separation date</th>
              <th scope="col">Record status</th>
              <th scope="col">Last updated</th>
              {!isDemoData && access.canManageEmployees && (
                <th scope="col">
                  <span className="visually-hidden">Actions</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {employees.map((employee) => (
              <tr key={employee.id}>
                <td data-label="Employee no.">
                  {employee.employee_code ?? "—"}
                </td>
                <td data-label="Employee">
                  <Link href={`/employees/${employee.id}`}>
                    {[employee.first_name, employee.last_name]
                      .filter(Boolean)
                      .join(" ") || employee.email || "Unnamed employee"}
                  </Link>
                  {employee.email && (
                    <span className="hrm-description">{employee.email}</span>
                  )}
                </td>
                <td data-label="Position">{employee.position ?? "—"}</td>
                <td data-label="Department">{employee.department_name ?? "—"}</td>
                <td data-label="Phone">
                  {employee.phone ? (
                    <a href={`tel:${employee.phone}`}>{employee.phone}</a>
                  ) : (
                    "—"
                  )}
                </td>
                <td data-label="Employment type">
                  {formatLabel(employee.employment_type)}
                </td>
                <td data-label="Hire date">
                  <time dateTime={employee.hire_date}>
                    {formatDate(employee.hire_date)}
                  </time>
                </td>
                <td data-label="Employment status">
                  <span className={`hrm-status hrm-status-${employee.employment_status.replaceAll("_", "-")}`}>
                    {employmentStatusLabel(employee.employment_status)}
                  </span>
                </td>
                <td data-label="Separation date">
                  {employee.separation_date ? (
                    <time dateTime={employee.separation_date}>
                      {formatDate(employee.separation_date)}
                    </time>
                  ) : (
                    "—"
                  )}
                </td>
                <td data-label="Record status">
                  <span className={`hrm-status hrm-status-${employee.status}`}>
                    {formatLabel(employee.status)}
                  </span>
                </td>
                <td data-label="Last updated">
                  <time dateTime={employee.updated_at}>
                    {formatDate(employee.updated_at)}
                  </time>
                </td>
                {!isDemoData && access.canManageEmployees && (
                  <td data-label="Actions">
                  <Link href={`/employees/${employee.id}`}>View</Link>
                    {" · "}
                    <Link href={`/employees/${employee.id}/edit`}>Edit</Link>
                  </td>
                )}
              </tr>
            ))}
            {employees.length === 0 && (
              <tr>
                <td
                  className="hrm-empty"
                  colSpan={
                    !isDemoData && access.canManageEmployees ? 12 : 11
                  }
                >
                  {hasActiveFilters
                    ? "No employees match your search and filters."
                    : access.canManageEmployees
                      ? "No employee records have been added yet."
                      : "No employee records are available to your account."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
