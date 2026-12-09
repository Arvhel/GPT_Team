import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";

export type HrPermission = "viewJobHistory" | "viewSalary";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const forbiddenErrors: Record<HrPermission, string> = {
  viewJobHistory: "forbidden-job-history",
  viewSalary: "forbidden-salary",
};

export async function getHrAccess() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error) {
    console.error("[hr] Unable to verify the current user.", error);
    throw new Error("Unable to verify your account. Please try again.");
  }

  if (!data.user) {
    redirect("/login");
  }

  const { data: canManageEmployees, error: permissionError } =
    await supabase.rpc("is_hr_admin");

  if (permissionError) {
    console.error("[hr] Unable to check HR permissions.", permissionError);
    throw new Error("HR permissions could not be checked. Please try again.");
  }

  return {
    supabase,
    user: data.user,
    canManageEmployees,
    canViewJobHistory: canManageEmployees,
    canViewSalary: canManageEmployees,
  };
}

export async function getEmployeeHrAccess(employeeId: string) {
  const access = await getHrAccess();
  if (access.canManageEmployees) {
    return access;
  }
  if (!uuidPattern.test(employeeId)) {
    return { ...access, canViewJobHistory: false };
  }

  const { data: employee, error } = await access.supabase
    .from("employees")
    .select("id")
    .eq("id", employeeId)
    .maybeSingle();

  if (error) {
    console.error("[hr] Unable to check employee job-history access.", error);
    throw new Error("Employee permissions could not be checked. Please try again.");
  }

  return {
    ...access,
    canViewJobHistory: Boolean(employee),
  };
}

export async function requireHrPermission(
  permission: HrPermission,
  employeeId: string,
) {
  if (!uuidPattern.test(employeeId)) {
    redirect("/employees?error=not-found");
  }

  const access =
    permission === "viewJobHistory"
      ? await getEmployeeHrAccess(employeeId)
      : await getHrAccess();
  const allowed =
    permission === "viewJobHistory"
      ? access.canViewJobHistory
      : access.canViewSalary;

  if (!allowed) {
    redirect(`/employees?error=${forbiddenErrors[permission]}`);
  }

  return access;
}

export async function requireHrManager() {
  const access = await getHrAccess();

  if (!access.canManageEmployees) {
    redirect("/employees?error=forbidden");
  }

  return access;
}

export async function requireDepartmentManager() {
  const access = await getHrAccess();

  if (!access.canManageEmployees) {
    redirect("/departments?error=forbidden");
  }

  return access;
}

export async function requireJobManager() {
  const access = await getHrAccess();

  if (!access.canManageEmployees) {
    redirect("/jobs?error=forbidden");
  }

  return access;
}
