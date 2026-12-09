import Link from "next/link";
import { createEmployee } from "@/app/actions/employees";
import { getDepartments } from "@/app/actions/departments";
import { getJobs } from "@/app/actions/jobs";
import EmployeeRecordForm from "@/app/employees/employee-record-form";
import { requireHrManager } from "@/utils/supabase/hr-access";

type NewEmployeePageProps = {
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function NewEmployeePage({
  searchParams,
}: NewEmployeePageProps) {
  await requireHrManager();
  const [departments, jobs, params] = await Promise.all([
    getDepartments(),
    getJobs(),
    searchParams,
  ]);
  const error = Array.isArray(params.error) ? params.error[0] : params.error;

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
        jobs={jobs}
        error={error}
      />
    </main>
  );
}
