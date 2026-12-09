import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";

type ProductPermission =
  | "view"
  | "add"
  | "edit"
  | "delete"
  | "addPrice"
  | "editPrice"
  | "deletePrice";

const forbiddenErrors: Record<ProductPermission, string> = {
  view: "forbidden-view",
  add: "forbidden-add",
  edit: "forbidden-edit",
  delete: "forbidden-delete",
  addPrice: "forbidden-price-add",
  editPrice: "forbidden-price-edit",
  deletePrice: "forbidden-price-delete",
};

export async function getProductAccess() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error) {
    console.error("[products] Unable to verify the current user.", error);
    throw new Error("Unable to verify your account. Please try again.");
  }

  if (!data.user) {
    redirect("/login");
  }

  const [productManager, salesManager, customerManager] = await Promise.all([
    supabase.rpc("is_product_manager"),
    supabase.rpc("is_sales_manager"),
    supabase.rpc("is_customer_manager"),
  ]);

  if (productManager.error) {
    console.error(
      "[products] Unable to check product permissions.",
      productManager.error,
    );
    throw new Error("Product permissions could not be checked. Please try again.");
  }
  if (salesManager.error) {
    console.error(
      "[products] Unable to check product viewing permissions.",
      salesManager.error,
    );
    throw new Error("Product permissions could not be checked. Please try again.");
  }
  if (customerManager.error) {
    console.error(
      "[products] Unable to check administrative permissions.",
      customerManager.error,
    );
    throw new Error("Product permissions could not be checked. Please try again.");
  }

  const canManageProducts = productManager.data;
  const canViewProducts = productManager.data || salesManager.data;
  const canDeleteProducts = productManager.data && customerManager.data;
  return {
    supabase,
    user: data.user,
    canViewProducts,
    canAddProducts: canManageProducts,
    canEditProducts: canManageProducts,
    canDeleteProducts,
    canAddPrices: canManageProducts,
    canEditPrices: canManageProducts,
    canDeletePrices: canDeleteProducts,
    canManageProducts,
  };
}

export async function requireProductPermission(permission: ProductPermission) {
  const access = await getProductAccess();
  const allowed = {
    view: access.canViewProducts,
    add: access.canAddProducts,
    edit: access.canEditProducts,
    delete: access.canDeleteProducts,
    addPrice: access.canAddPrices,
    editPrice: access.canEditPrices,
    deletePrice: access.canDeletePrices,
  }[permission];

  if (!allowed) {
    redirect(`/products?error=${forbiddenErrors[permission]}`);
  }

  return access;
}

export async function requireProductManager() {
  return requireProductPermission("edit");
}
