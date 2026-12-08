import type { ProductStatus } from "@/utils/supabase/database.types";

export type ProductFormValues = {
  name: string;
  sku: string;
  description: string;
  category_id: string;
  unit_price: string;
  cost_price: string;
  stock_quantity: string;
  status: string;
};

export type ProductFormField = keyof ProductFormValues;
export type ProductFormErrors = Partial<Record<ProductFormField, string>>;

export const productStatuses: readonly ProductStatus[] = [
  "draft",
  "active",
  "out_of_stock",
  "archived",
];

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const decimalPattern = /^(0|[1-9]\d*)(\.\d{1,2})?$/;
const maximumPrice = 9_999_999_999.99;

function isValidPrice(value: string) {
  return (
    decimalPattern.test(value) &&
    Number.isFinite(Number(value)) &&
    Number(value) <= maximumPrice
  );
}

export function validateProductForm(
  values: ProductFormValues,
): ProductFormErrors {
  const errors: ProductFormErrors = {};
  const name = values.name.trim();
  const sku = values.sku.trim();
  const categoryId = values.category_id.trim();
  const unitPrice = values.unit_price.trim();
  const costPrice = values.cost_price.trim();
  const stockQuantity = values.stock_quantity.trim();

  if (!name) {
    errors.name = "Enter a product name.";
  } else if (values.name.length > 200) {
    errors.name = "Product names must be 200 characters or fewer.";
  }

  if (!sku) {
    errors.sku = "Enter a SKU.";
  } else if (values.sku.length > 64) {
    errors.sku = "SKUs must be 64 characters or fewer.";
  }

  if (values.description.length > 2000) {
    errors.description = "Descriptions must be 2,000 characters or fewer.";
  }

  if (categoryId && !uuidPattern.test(categoryId)) {
    errors.category_id = "Choose a valid product category.";
  }

  if (!unitPrice) {
    errors.unit_price = "Enter a unit price.";
  } else if (!isValidPrice(unitPrice)) {
    errors.unit_price =
      "Enter a non-negative price with no more than 2 decimal places.";
  }

  if (costPrice && !isValidPrice(costPrice)) {
    errors.cost_price =
      "Enter a non-negative cost with no more than 2 decimal places.";
  }

  if (!stockQuantity) {
    errors.stock_quantity = "Enter a stock quantity.";
  } else if (
    !/^(0|[1-9]\d*)$/.test(stockQuantity) ||
    !Number.isSafeInteger(Number(stockQuantity)) ||
    Number(stockQuantity) > 2_147_483_647
  ) {
    errors.stock_quantity =
      "Stock quantity must be a whole number between 0 and 2,147,483,647.";
  }

  if (!productStatuses.some((status) => status === values.status)) {
    errors.status = "Choose a valid product status.";
  }

  return errors;
}
