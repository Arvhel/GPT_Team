import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";

type CustomerPermission = "view" | "add" | "edit" | "delete";

export async function getCustomerAccess() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error) {
    console.error("[customers] Unable to verify the current user.", error);
    throw new Error("Unable to verify your account. Please try again.");
  }

  if (!data.user) {
    redirect("/login");
  }

  const [customerManager, productManager] = await Promise.all([
    supabase.rpc("is_customer_manager"),
    supabase.rpc("is_product_manager"),
  ]);

  if (customerManager.error) {
    console.error(
      "[customers] Unable to check customer permissions.",
      customerManager.error,
    );
    throw new Error("Customer permissions could not be checked. Please try again.");
  }
  if (productManager.error) {
    console.error(
      "[customers] Unable to check administrative permissions.",
      productManager.error,
    );
    throw new Error("Customer permissions could not be checked. Please try again.");
  }

  const canManageCustomers = customerManager.data;
  const canDeleteCustomers = customerManager.data && productManager.data;
  return {
    supabase,
    user: data.user,
    canViewCustomers: canManageCustomers,
    canAddCustomers: canManageCustomers,
    canEditCustomers: canManageCustomers,
    canDeleteCustomers,
    canManageCustomers,
  };
}

export async function requireCustomerPermission(permission: CustomerPermission) {
  const access = await getCustomerAccess();
  const allowed = {
    view: access.canViewCustomers,
    add: access.canAddCustomers,
    edit: access.canEditCustomers,
    delete: access.canDeleteCustomers,
  }[permission];

  if (!allowed) {
    redirect(`/customers?error=forbidden-${permission}`);
  }

  return access;
}

export async function requireCustomerManager() {
  return requireCustomerPermission("edit");
}
