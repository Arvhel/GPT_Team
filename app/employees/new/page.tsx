import Link from "next/link";
import { createEmployee, getEmployees } from "@/app/actions/employees";
import { getDepartments } from "@/app/actions/departments";
import { getJobs } from "@/app/actions/jobs";
import EmployeeRecordForm from "@/app/employees/employee-record-form";
import { isEmployeeDirectorySchemaError } from "@/utils/supabase/employee-directory-schema-error";
import { requireHrManager } from "@/utils/supabase/hr-access";
import { isJobCatalogSchemaError } from "@/utils/supabase/job-catalog-schema-error";

type NewEmployeePageProps = {
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function NewEmployeePage({
  searchParams,
}: NewEmployeePageProps) {
  await requireHrManager();
  const [departments, jobResult, employeeResult, params] = await Promise.all([
    getDepartments(),
    getJobs()
      .then((jobs) => ({ jobs, isDemoData: false }))
      .catch((error: unknown) => {
        if (
          process.env.NODE_ENV === "development" &&
          isJobCatalogSchemaError(error)
        ) {
          return { jobs: [], isDemoData: true };
        }

        throw error;
      }),
    getEmployees("", "all", "all", "all")
      .then(() => ({ isDemoData: false }))
      .catch((error: unknown) => {
        if (
          process.env.NODE_ENV === "development" &&
          (isEmployeeDirectorySchemaError(error) ||
            isJobCatalogSchemaError(error))
        ) {
          return { isDemoData: true };
        }

        throw error;
      }),
    searchParams,
  ]);
  const error = Array.isArray(params.error) ? params.error[0] : params.error;
  if (jobResult.isDemoData || employeeResult.isDemoData) {
    return (
      <main className="hrm-page">
        <Link className="hrm-back-link back-link" href="/employees">
          ← All employees
        </Link>
        <p className="eyebrow">Employee directory</p>
        <h1>Add an employee</h1>
        <p className="hrm-demo-notice" role="status">
          Employee setup is read-only while the employee-directory and job
          migrations are missing. Apply the required migrations before saving
          employee records.
        </p>
        <Link className="link-button secondary-button" href="/employees">
          View employee directory
        </Link>
      </main>
    );
  }

  return (
    <main className="hrm-page">
      <Link className="hrm-back-link back-link" href="/employees">
        ← All employees
      </Link>
      <p className="eyebrow">Employee directory</p>
      <h1>Add an employee</h1>
      <p className="intro">Enter the employee’s profile and assignment.</p>
      <EmployeeRecordForm
        action={createEmployee}
        departments={departments}
        jobs={jobResult.jobs}
        error={error}
      />
    </main>
  );
}
