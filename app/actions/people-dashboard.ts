"use server";

import { getDepartments } from "@/app/actions/departments";
import { getEmployees, type Employee } from "@/app/actions/employees";
import { getJobs } from "@/app/actions/jobs";
import { getHrAccess } from "@/utils/supabase/hr-access";

export type PeopleDashboardEmployee = Pick<
  Employee,
  | "id"
  | "employee_code"
  | "first_name"
  | "last_name"
  | "email"
  | "position"
  | "department_id"
  | "department_name"
  | "hire_date"
  | "employment_type"
  | "employment_status"
  | "status"
>;

export type PeopleDashboardDepartment = {
  id: string;
  name: string;
  description: string | null;
};

export type PeopleDashboardJob = {
  id: string;
  title: string;
};

export type PeopleDashboardResult =
  | { status: "unconfigured" }
  | {
      status: "ready";
      employees: PeopleDashboardEmployee[];
      departments: PeopleDashboardDepartment[];
      jobs: PeopleDashboardJob[];
      canManageEmployees: boolean;
    };

export async function getPeopleDashboardData(): Promise<PeopleDashboardResult> {
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !supabaseKey) {
    return { status: "unconfigured" };
  }

  const [employees, departments, jobs, access] = await Promise.all([
    getEmployees(),
    getDepartments(),
    getJobs(),
    getHrAccess(),
  ]);

  return {
    status: "ready",
    employees: employees.map((employee) => ({
      id: employee.id,
      employee_code: employee.employee_code,
      first_name: employee.first_name,
      last_name: employee.last_name,
      email: employee.email,
      position: employee.position,
      department_id: employee.department_id,
      department_name: employee.department_name,
      hire_date: employee.hire_date,
      employment_type: employee.employment_type,
      employment_status: employee.employment_status,
      status: employee.status,
    })),
    departments: departments.map(({ id, name, description }) => ({
      id,
      name,
      description,
    })),
    jobs: jobs.map(({ id, title }) => ({ id, title })),
    canManageEmployees: Boolean(access.canManageEmployees),
  };
}
