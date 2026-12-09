"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type {
  ProductRow,
  ProductStatus,
} from "@/utils/supabase/database.types";
import {
  productStatuses,
  validateProductForm,
  type ProductFormValues,
} from "@/app/products/product-form-validation";
import { throwSupabaseError } from "@/utils/supabase/action-errors";
import {
  requireProductPermission,
} from "@/utils/supabase/product-access";

export type ManagedProduct = Pick<
  ProductRow,
  | "id"
  | "category_id"
  | "sku"
  | "name"
  | "description"
  | "unit_price"
  | "cost_price"
  | "status"
  | "created_at"
  | "updated_at"
> & {
  category_name: string | null;
  stock_quantity: number;
};

export type Product = Omit<ManagedProduct, "category_name">;
export type ProductCategory = { id: string; name: string };

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isProductStatus(value: string): value is ProductStatus {
  return productStatuses.some((status) => status === value);
}

export async function getProducts(): Promise<{
  products: ManagedProduct[];
  categories: ProductCategory[];
}> {
  const { supabase } = await requireProductPermission("view");
  const [productsResult, categoriesResult] = await Promise.all([
    supabase
      .from("products")
      .select(
        "id, category_id, sku, name, description, unit_price, cost_price, status, created_at, updated_at",
      )
      .order("name"),
    supabase.from("product_categories").select("id, name").order("name"),
  ]);

  if (productsResult.error) {
    throwSupabaseError(
      "products.list",
      productsResult.error,
      "Products could not be loaded. Please try again.",
    );
  }
  if (categoriesResult.error) {
    throwSupabaseError(
      "products.categories",
      categoriesResult.error,
      "Product categories could not be loaded. Please try again.",
    );
  }

  const { data: inventory, error: inventoryError } =
    productsResult.data.length > 0
      ? await supabase
          .from("product_inventory")
          .select("product_id, stock_quantity")
          .in(
            "product_id",
            productsResult.data.map((product) => product.id),
          )
      : { data: [], error: null };

  if (inventoryError) {
    throwSupabaseError(
      "products.inventory",
      inventoryError,
      "Product stock levels could not be loaded. Please try again.",
    );
  }

  const { data: currentPrices, error: currentPricesError } =
    productsResult.data.length > 0
      ? await supabase.rpc("get_product_prices_as_of", {
          p_product_ids: productsResult.data.map((product) => product.id),
        })
      : { data: [], error: null };

  if (currentPricesError) {
    throwSupabaseError(
      "products.current-prices",
      currentPricesError,
      "Current product prices could not be loaded. Please try again.",
    );
  }

  const categoriesById = new Map(
    categoriesResult.data.map((category) => [category.id, category.name]),
  );
  const inventoryByProductId = new Map(
    inventory.map((item) => [item.product_id, item.stock_quantity]),
  );
  const currentPricesByProductId = new Map(
    currentPrices.map((price) => [price.product_id, price]),
  );

  return {
    categories: categoriesResult.data,
    products: productsResult.data.map((product) => {
      const currentPrice = currentPricesByProductId.get(product.id);
      return {
        ...product,
        unit_price: currentPrice?.unit_price ?? product.unit_price,
        cost_price: currentPrice
          ? currentPrice.cost_price
          : product.cost_price,
        category_name: product.category_id
          ? (categoriesById.get(product.category_id) ?? null)
          : null,
        stock_quantity: inventoryByProductId.get(product.id) ?? 0,
      };
    }),
  };
}

export async function getProductCategories(): Promise<ProductCategory[]> {
  const { supabase } = await requireProductPermission("view");
  const { data, error } = await supabase
    .from("product_categories")
    .select("id, name")
    .order("name");

  if (error) {
    throwSupabaseError(
      "products.categories",
      error,
      "Product categories could not be loaded. Please try again.",
    );
  }

  return data;
}

export async function saveProduct(formData: FormData) {
  const rawId = formData.get("id");
  const id = typeof rawId === "string" ? rawId.trim() : "";
  if (id && !uuidPattern.test(id)) {
    redirect("/products?error=not-found");
  }
  const { supabase, canDeleteProducts } = await requireProductPermission(
    id ? "edit" : "add",
  );
  const formPath = id ? `/products/${id}/edit` : "/products/new";
  const readText = (field: keyof ProductFormValues) => {
    const value = formData.get(field);
    return typeof value === "string" ? value : "";
  };
  const values: ProductFormValues = {
    name: readText("name"),
    sku: readText("sku"),
    description: readText("description"),
    category_id: readText("category_id"),
    unit_price: readText("unit_price"),
    cost_price: readText("cost_price"),
    stock_quantity: readText("stock_quantity"),
    status: readText("status"),
  };
  const validationErrors = validateProductForm(values);

  if (
    Object.keys(validationErrors).length > 0 ||
    !isProductStatus(values.status)
  ) {
    redirect(`${formPath}?error=invalid-input`);
  }

  if (!canDeleteProducts && !id && values.status === "archived") {
    redirect(`${formPath}?error=forbidden-delete`);
  }
  if (!canDeleteProducts && id) {
    const { data: existingProduct, error: existingProductError } =
      await supabase
        .from("products")
        .select("status")
        .eq("id", id)
        .maybeSingle();

    if (existingProductError) {
      console.error(
        "[products.save.permission] Unable to verify the existing status.",
        existingProductError,
      );
      redirect(`${formPath}?error=save-failed`);
    }
    if (!existingProduct) {
      redirect("/products?error=not-found");
    }
    if (
      existingProduct.status !== values.status &&
      (existingProduct.status === "archived" || values.status === "archived")
    ) {
      redirect(`${formPath}?error=forbidden-delete`);
    }
  }

  const categoryId = values.category_id.trim() || null;
  const price = Number(values.unit_price);
  const costPrice = values.cost_price.trim()
    ? Number(values.cost_price)
    : null;
  const stock = Number(values.stock_quantity);

  const { data: productId, error } = await supabase.rpc("save_product", {
    p_product_id: id || null,
    p_category_id: categoryId,
    p_sku: values.sku.trim().toUpperCase(),
    p_name: values.name.trim(),
    p_description: values.description.trim() || null,
    p_unit_price: price,
    p_cost_price: costPrice,
    p_stock_quantity: stock,
    p_status: values.status,
  });

  if (error) {
    if (error.code === "23505") {
      redirect(`${formPath}?error=sku-exists`);
    }
    if (/Use the archive action/i.test(error.message)) {
      redirect(`${formPath}?error=archive-action-required`);
    }
    if (/Use the restore action/i.test(error.message)) {
      redirect(`${formPath}?error=restore-action-required`);
    }
    if (
      error.code === "42501" ||
      /not authorized|permission denied/i.test(error.message)
    ) {
      redirect(`${formPath}?error=forbidden`);
    }
    console.error("[products.save] Supabase request failed.", error);
    redirect(`${formPath}?error=save-failed`);
  }

  if (!productId) {
    redirect("/products?error=not-found");
  }

  revalidatePath("/products");
  revalidatePath("/sales/new");
  revalidatePath(`/products/${productId}`);
  redirect(`/products?message=${id ? "updated" : "created"}`);
}

export async function createProduct(formData: FormData) {
  formData.delete("id");
  await saveProduct(formData);
}

export async function updateProduct(id: string, formData: FormData) {
  formData.set("id", id);
  await saveProduct(formData);
}

export async function getProductById(
  id: string,
  asOf?: string,
): Promise<Product | null> {
  if (!uuidPattern.test(id)) return null;

  const { supabase } = await requireProductPermission("view");
  const { data: product, error } = await supabase
    .from("products")
    .select(
      "id, category_id, sku, name, description, unit_price, cost_price, status, created_at, updated_at",
    )
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throwSupabaseError(
      "products.details",
      error,
      "Product details could not be loaded. Please try again.",
    );
  }
  if (!product) return null;

  const [inventoryResult, priceResult] = await Promise.all([
    supabase
      .from("product_inventory")
      .select("stock_quantity")
      .eq("product_id", id)
      .maybeSingle(),
    supabase.rpc("get_product_prices_as_of", {
      p_product_ids: [id],
      p_as_of_date: asOf,
    }),
  ]);

  if (inventoryResult.error) {
    throwSupabaseError(
      "products.details-inventory",
      inventoryResult.error,
      "Product stock could not be loaded. Please try again.",
    );
  }
  if (priceResult.error) {
    throwSupabaseError(
      "products.details-price",
      priceResult.error,
      "Current product price could not be loaded. Please try again.",
    );
  }

  const currentPrice = priceResult.data[0];

  return {
    ...product,
    unit_price: currentPrice?.unit_price ?? product.unit_price,
    cost_price: currentPrice ? currentPrice.cost_price : product.cost_price,
    stock_quantity: inventoryResult.data?.stock_quantity ?? 0,
  };
}

export async function archiveProduct(id: string) {
  const { supabase } = await requireProductPermission("delete");
  if (!uuidPattern.test(id)) redirect("/products?error=not-found");

  const { data: archivedId, error } = await supabase.rpc("archive_product", {
    p_product_id: id,
  });

  if (error) {
    if (/pending sale|stock on hand/i.test(error.message)) {
      redirect("/products?error=dependency-blocked");
    }
    if (
      error.code === "42501" ||
      /not authorized|permission denied/i.test(error.message)
    ) {
      redirect("/products?error=forbidden");
    }
    console.error("[products.archive] Supabase request failed.", error);
    redirect("/products?error=archive-failed");
  }
  if (!archivedId) redirect("/products?error=not-found");

  revalidatePath("/products");
  revalidatePath("/sales/new");
  revalidatePath(`/products/${id}`);
  redirect("/products?message=archived");
}

export async function restoreProduct(id: string) {
  const { supabase } = await requireProductPermission("delete");
  if (!uuidPattern.test(id)) redirect("/products?error=not-found");

  const { data: restoredId, error } = await supabase.rpc("restore_product", {
    p_product_id: id,
  });

  if (error) {
    if (
      error.code === "42501" ||
      /not authorized|permission denied/i.test(error.message)
    ) {
      redirect("/products?error=forbidden");
    }
    console.error("[products.restore] Supabase request failed.", error);
    redirect("/products?error=restore-failed");
  }
  if (!restoredId) redirect("/products?error=not-found");

  revalidatePath("/products");
  revalidatePath("/sales/new");
  revalidatePath(`/products/${id}`);
  redirect("/products?message=restored");
}
