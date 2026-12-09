import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import type { ReportsPermissions } from "@/app/reports/report-types";

export async function getReportsAccess(): Promise<{
  supabase: Awaited<ReturnType<typeof createClient>>;
  employeeId: string | null;
  permissions: ReportsPermissions;
}> {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError) {
    console.error("[reports] Unable to verify the current user.", authError);
    throw new Error("Unable to verify your account. Please try again.");
  }

  if (!authData.user) {
    redirect("/login");
  }

  const [productManager, salesManager, hrManager] = await Promise.all([
    supabase.rpc("is_product_manager"),
    supabase.rpc("is_sales_manager"),
    supabase.rpc("is_hr_admin"),
  ]);

  if (productManager.error) {
    console.error("[reports] Unable to check product report access.", productManager.error);
    throw new Error("Report permissions could not be checked. Please try again.");
  }
  if (salesManager.error) {
    console.error("[reports] Unable to check sales report access.", salesManager.error);
    throw new Error("Report permissions could not be checked. Please try again.");
  }
  if (hrManager.error) {
    console.error("[reports] Unable to check HR report access.", hrManager.error);
    throw new Error("Report permissions could not be checked. Please try again.");
  }

  let employeeId: string | null = null;
  if (!hrManager.data) {
    const { data: employee, error } = await supabase
      .from("employees")
      .select("id")
      .eq("profile_id", authData.user.id)
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error("[reports] Unable to check employee job-history access.", error);
      throw new Error("Report permissions could not be checked. Please try again.");
    }

    employeeId = employee?.id ?? null;
  }

  return {
    supabase,
    employeeId,
    permissions: {
      canViewProductMasterList: productManager.data || salesManager.data,
      canViewActiveEmployees: hrManager.data,
      canViewAllEmployees: hrManager.data,
      canViewEmployeeJobHistory: hrManager.data || employeeId !== null,
      canViewTopCustomers: salesManager.data,
      canViewTopProducts: salesManager.data,
      canViewTopSales: salesManager.data,
    },
  };
}
