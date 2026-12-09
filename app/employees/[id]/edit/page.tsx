import Link from "next/link";
import { notFound } from "next/navigation";
import { getEmployeeById, updateEmployee } from "@/app/actions/employees";
import { getDepartments } from "@/app/actions/departments";
import { getJobs } from "@/app/actions/jobs";
import EmployeeRecordForm from "@/app/employees/employee-record-form";
import { requireHrManager } from "@/utils/supabase/hr-access";

type EditEmployeePageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function EditEmployeePage({
  params,
  searchParams,
}: EditEmployeePageProps) {
  await requireHrManager();
  const [{ id }, query, departments, jobs] = await Promise.all([
    params,
    searchParams,
    getDepartments(),
    getJobs(),
  ]);
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const employee = await getEmployeeById(id);

  if (!employee) {
    notFound();
  }

  return (
    <main className="hrm-page">
      <Link className="hrm-back-link back-link" href={`/employees/${employee.id}`}>
        ← Employee profile
      </Link>
      <p className="eyebrow">Employee directory</p>
      <h1>Edit employee</h1>
      <p className="intro">
        Update {[employee.first_name, employee.last_name].filter(Boolean).join(" ")}.
      </p>
      <EmployeeRecordForm
        employee={employee}
        action={updateEmployee.bind(null, employee.id)}
        departments={departments}
        jobs={jobs}
        error={error}
      />
    </main>
  );
}
