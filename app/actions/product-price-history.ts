"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ProductPriceHistoryRow } from "@/utils/supabase/database.types";
import { throwSupabaseError } from "@/utils/supabase/action-errors";
import {
  requireProductPermission,
} from "@/utils/supabase/product-access";
import {
  toEffectiveAtTimestamp,
  validateProductPriceForm,
  type ProductPriceFormValues,
} from "@/app/products/product-price-validation";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const priceHistoryFields =
  "id, product_id, unit_price, cost_price, effective_at, notes, created_by, created_at";

function readPriceForm(formData: FormData): ProductPriceFormValues {
  const readText = (field: keyof ProductPriceFormValues) => {
    const value = formData.get(field);
    return typeof value === "string" ? value : "";
  };

  return {
    unit_price: readText("unit_price"),
    cost_price: readText("cost_price"),
    effective_at: readText("effective_at"),
    notes: readText("notes"),
  };
}

function parsePriceForm(formData: FormData) {
  const values = readPriceForm(formData);
  if (Object.keys(validateProductPriceForm(values)).length > 0) {
    return null;
  }

  const effectiveAt = toEffectiveAtTimestamp(values.effective_at);
  if (!effectiveAt) return null;

  return {
    unitPrice: Number(values.unit_price),
    costPrice: values.cost_price.trim() ? Number(values.cost_price) : null,
    effectiveAt,
    notes: values.notes.trim() || null,
  };
}

function productPricePath(productId: string) {
  return `/products/${productId}`;
}

function revalidatePriceHistory(productId: string) {
  revalidatePath("/products");
  revalidatePath(productPricePath(productId));
}

export async function getProductPriceHistory(
  productId: string,
): Promise<ProductPriceHistoryRow[]> {
  if (!uuidPattern.test(productId)) return [];

  const { supabase } = await requireProductPermission("view");
  const { data, error } = await supabase
    .from("product_price_history")
    .select(priceHistoryFields)
    .eq("product_id", productId)
    .order("effective_at", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    throwSupabaseError(
      "products.price-history",
      error,
      "Product price history could not be loaded. Please try again.",
    );
  }

  return data;
}

export async function addProductPriceHistory(
  productId: string,
  formData: FormData,
) {
  const { supabase } = await requireProductPermission("addPrice");
  if (!uuidPattern.test(productId)) redirect("/products?error=not-found");

  const price = parsePriceForm(formData);
  if (!price) {
    redirect(`${productPricePath(productId)}?priceError=invalid-input`);
  }

  const { data, error } = await supabase.rpc("add_product_price_history", {
    p_product_id: productId,
    p_unit_price: price.unitPrice,
    p_cost_price: price.costPrice,
    p_effective_at: price.effectiveAt,
    p_notes: price.notes,
  });

  if (error) {
    if (error.code === "42501") redirect("/products?error=forbidden");
    if (error.code === "22023") {
      redirect(`${productPricePath(productId)}?priceError=invalid-input`);
    }
    console.error("[products.price-history.add] Supabase request failed.", error);
    redirect(`${productPricePath(productId)}?priceError=add-failed`);
  }
  if (!data) {
    redirect(`${productPricePath(productId)}?priceError=not-found`);
  }

  revalidatePriceHistory(productId);
  redirect(`${productPricePath(productId)}?priceMessage=created`);
}

export async function updateProductPriceHistory(
  productId: string,
  priceHistoryId: string,
  formData: FormData,
) {
  const { supabase } = await requireProductPermission("editPrice");
  if (
    !uuidPattern.test(productId) ||
    !uuidPattern.test(priceHistoryId)
  ) {
    redirect("/products?error=not-found");
  }

  const price = parsePriceForm(formData);
  if (!price) {
    redirect(`${productPricePath(productId)}?priceError=invalid-input`);
  }

  const { data, error } = await supabase.rpc("update_product_price_history", {
    p_product_id: productId,
    p_price_history_id: priceHistoryId,
    p_unit_price: price.unitPrice,
    p_cost_price: price.costPrice,
    p_effective_at: price.effectiveAt,
    p_notes: price.notes,
  });

  if (error) {
    if (error.code === "42501") redirect("/products?error=forbidden");
    if (error.code === "22023") {
      redirect(`${productPricePath(productId)}?priceError=invalid-input`);
    }
    console.error("[products.price-history.update] Supabase request failed.", error);
    redirect(`${productPricePath(productId)}?priceError=update-failed`);
  }
  if (!data) {
    redirect(`${productPricePath(productId)}?priceError=not-found`);
  }

  revalidatePriceHistory(productId);
  redirect(`${productPricePath(productId)}?priceMessage=updated`);
}

export async function deleteProductPriceHistory(
  productId: string,
  priceHistoryId: string,
) {
  const { supabase } = await requireProductPermission("deletePrice");
  if (
    !uuidPattern.test(productId) ||
    !uuidPattern.test(priceHistoryId)
  ) {
    redirect("/products?error=not-found");
  }

  const { data, error } = await supabase.rpc("delete_product_price_history", {
    p_product_id: productId,
    p_price_history_id: priceHistoryId,
  });

  if (error) {
    if (error.code === "42501") redirect("/products?error=forbidden");
    if (error.code === "22023") {
      redirect(`${productPricePath(productId)}?priceError=invalid-input`);
    }
    console.error("[products.price-history.delete] Supabase request failed.", error);
    redirect(`${productPricePath(productId)}?priceError=delete-failed`);
  }
  if (!data) {
    redirect(`${productPricePath(productId)}?priceError=not-found`);
  }

  revalidatePriceHistory(productId);
  redirect(`${productPricePath(productId)}?priceMessage=deleted`);
}
