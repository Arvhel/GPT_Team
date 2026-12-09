import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getDepartments,
  type Department,
} from "@/app/actions/departments";
import {
  getEmployeeById,
  getEmployeeSalary,
  type Employee,
} from "@/app/actions/employees";
import { getEmployeeJobHistory } from "@/app/actions/employee-job-history";
import { getJobs, type Job } from "@/app/actions/jobs";
import EmployeeJobHistory from "@/app/employees/employee-job-history";
import EmployeeLifecycleActions from "@/app/employees/employee-lifecycle-actions";
import {
  demoDepartments,
  demoEmployees,
  demoJobHistory,
  demoJobs,
} from "@/app/people/demo-data";
import type { EmployeeJobHistoryRow } from "@/utils/supabase/database.types";
import { isEmployeeDirectorySchemaError } from "@/utils/supabase/employee-directory-schema-error";
import { getEmployeeHrAccess } from "@/utils/supabase/hr-access";
import { isJobCatalogSchemaError } from "@/utils/supabase/job-catalog-schema-error";

type EmployeeDetailsPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    message?: string | string[];
    error?: string | string[];
    historyMessage?: string | string[];
    historyError?: string | string[];
  }>;
};

function formatLabel(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export default async function EmployeeDetailsPage({
  params,
  searchParams,
}: EmployeeDetailsPageProps) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const message = Array.isArray(query.message)
    ? query.message[0]
    : query.message;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const historyMessage = Array.isArray(query.historyMessage)
    ? query.historyMessage[0]
    : query.historyMessage;
  const historyError = Array.isArray(query.historyError)
    ? query.historyError[0]
    : query.historyError;
  let employee: Employee | null;
  let isDemoData = false;
  try {
    employee = await getEmployeeById(id);
  } catch (loadError) {
    if (
      process.env.NODE_ENV !== "development" ||
      (!isEmployeeDirectorySchemaError(loadError) &&
        !isJobCatalogSchemaError(loadError))
    ) {
      throw loadError;
    }

    employee = demoEmployees.find((demoEmployee) => demoEmployee.id === id) ?? null;
    isDemoData = employee !== null;
    if (!employee) throw loadError;
  }

  if (!employee) {
    notFound();
  }

  let canManageEmployees = false;
  let canViewJobHistory = false;
  let canViewSalary = false;
  let history: EmployeeJobHistoryRow[] = [];
  let jobs: Job[] = [];
  let departments: Department[] = [];
  let salary: number | null = null;

  if (isDemoData) {
    canViewJobHistory = true;
    history = demoJobHistory.filter((record) => record.employee_id === employee.id);
    jobs = demoJobs;
    departments = demoDepartments;
  } else {
    const access = await getEmployeeHrAccess(employee.id);
    canManageEmployees = access.canManageEmployees;
    canViewJobHistory = access.canViewJobHistory;
    canViewSalary = access.canViewSalary;

    [history, jobs, departments, salary] = await Promise.all([
      access.canViewJobHistory
        ? getEmployeeJobHistory(employee.id)
        : Promise.resolve([]),
      getJobs(),
      getDepartments(),
      access.canViewSalary
        ? getEmployeeSalary(employee.id)
        : Promise.resolve(null),
    ]);
  }
  const employeeName =
    [employee.first_name, employee.last_name].filter(Boolean).join(" ") ||
    employee.email ||
    employee.employee_code ||
    "Employee profile";
  const isSeparated =
    employee.employment_status === "terminated" ||
    employee.separation_date !== null;
  const employmentStatusLabel = isSeparated
    ? "Separated"
    : formatLabel(employee.employment_status);
  const employmentStatusClass = isSeparated
    ? "separated"
    : employee.employment_status.replaceAll("_", "-");

  return (
    <main className="hrm-page">
      <Link className="hrm-back-link back-link" href="/employees">
        ← All employees
      </Link>
      <header className="hrm-header">
        <div>
          <p className="eyebrow">Employee profile</p>
          <h1>{employeeName}</h1>
          <p className="intro">{employee.position ?? "Position not provided"}</p>
        </div>
        <div className="employee-profile-statuses" aria-label="Employee status">
          <span
            aria-label={`Record status: ${formatLabel(employee.status)}`}
            className={`hrm-status hrm-status-${employee.status}`}
          >
            Record: {formatLabel(employee.status)}
          </span>
          <span
            aria-label={`Employment status: ${employmentStatusLabel}`}
            className={`hrm-status hrm-status-${employmentStatusClass}`}
          >
            Employment: {employmentStatusLabel}
          </span>
        </div>
      </header>

      {isDemoData && (
        <p className="hrm-demo-notice" role="status">
          Demo data: this profile and its timeline are read-only and are not
          saved to Supabase.
        </p>
      )}

      {message === "created" && (
        <p className="form-message form-notice" role="status">
          Employee created successfully.
        </p>
      )}
      {message === "updated" && (
        <p className="form-message form-notice" role="status">
          Employee details updated successfully.
        </p>
      )}
      {error === "invalid-separation-date" && (
        <p className="form-message form-error" role="alert">
          Enter a valid separation date that is on or after the hire date.
        </p>
      )}

      <dl className="hrm-details">
        <div>
          <dt>Employee number</dt>
          <dd>{employee.employee_code ?? "Not provided"}</dd>
        </div>
        <div>
          <dt>Email</dt>
          <dd>
            {employee.email ? (
              <a href={`mailto:${employee.email}`}>{employee.email}</a>
            ) : (
              "Not provided"
            )}
          </dd>
        </div>
        <div>
          <dt>Phone</dt>
          <dd>
            {employee.phone ? (
              <a href={`tel:${employee.phone}`}>{employee.phone}</a>
            ) : (
              "Not provided"
            )}
          </dd>
        </div>
        <div>
          <dt>Current job</dt>
          <dd>{employee.position ?? "Not assigned"}</dd>
        </div>
        <div>
          <dt>Current department</dt>
          <dd>{employee.department_name ?? "Not assigned"}</dd>
        </div>
        <div>
          <dt>Hire date</dt>
          <dd>
            <time dateTime={employee.hire_date}>
              {new Date(`${employee.hire_date}T00:00:00`).toLocaleDateString()}
            </time>
          </dd>
        </div>
        <div>
          <dt>Employment type</dt>
          <dd>{formatLabel(employee.employment_type)}</dd>
        </div>
        <div>
          <dt>Salary</dt>
          <dd>
            {canViewSalary ? (
              salary === null ? (
                "Not recorded"
              ) : (
                new Intl.NumberFormat("en-US", {
                  style: "currency",
                  currency: "USD",
                }).format(salary)
              )
            ) : (
              <>
                <span className="hrm-status hrm-status-restricted">
                  Restricted
                </span>
                <span className="hrm-description">
                  Salary information is limited to HR roles.
                </span>
              </>
            )}
          </dd>
        </div>
        <div>
          <dt>Employment status</dt>
          <dd>{employmentStatusLabel}</dd>
        </div>
        <div>
          <dt>Separation date</dt>
          <dd>
            {employee.separation_date ? (
              <time dateTime={employee.separation_date}>
                {new Date(
                  `${employee.separation_date}T00:00:00`,
                ).toLocaleDateString()}
              </time>
            ) : (
              "Not recorded"
            )}
          </dd>
        </div>
        <div>
          <dt>Profile created</dt>
          <dd>
            <time dateTime={employee.created_at}>
              {new Date(employee.created_at).toLocaleDateString()}
            </time>
          </dd>
        </div>
      </dl>

      {canManageEmployees && (
        <div className="hrm-actions">
          <Link
            className="link-button"
            href={`/employees/${employee.id}/edit`}
          >
            Edit employee
          </Link>
          <Link
            className="link-button secondary-button"
            href="#employee-job-history-heading"
          >
            Manage job timeline
          </Link>
          <EmployeeLifecycleActions
            employeeId={employee.id}
            employeeName={employeeName}
            hireDate={employee.hire_date}
            separationDate={employee.separation_date}
            status={employee.status}
          />
        </div>
      )}

      <EmployeeJobHistory
        employeeId={employee.id}
        records={history}
        jobs={jobs.map(({ id, title }) => ({ id, title }))}
        departments={departments.map(({ id, name }) => ({ id, name }))}
        currentJobId={employee.job_id}
        currentDepartmentId={employee.department_id}
        canViewHistory={canViewJobHistory}
        canManage={canManageEmployees}
        message={historyMessage}
        error={historyError}
      />
    </main>
  );
}
