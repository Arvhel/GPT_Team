"use client";

import Link from "next/link";
import { useState, type ChangeEvent, type FormEvent } from "react";
import type { Product } from "@/app/actions/products";
import {
  productStatuses,
  validateProductForm,
  type ProductFormErrors,
  type ProductFormField,
  type ProductFormValues,
} from "@/app/products/product-form-validation";

type ProductFormAction = (formData: FormData) => void | Promise<void>;
type ProductFormRecord = Pick<
  Product,
  | "id"
  | "name"
  | "sku"
  | "description"
  | "category_id"
  | "unit_price"
  | "cost_price"
  | "status"
  | "stock_quantity"
>;

type ProductRecordFormProps = {
  product?: ProductFormRecord;
  categories: { id: string; name: string }[];
  action: ProductFormAction;
  canDeleteProducts: boolean;
  error?: string;
};

const errorMessages: Record<string, string> = {
  "invalid-input":
    "Some product details are invalid. Review the required fields, number formats, and limits.",
  "sku-exists": "That SKU is already in use. Choose a unique SKU.",
  "save-failed": "The product could not be saved. Please try again.",
  forbidden: "You don't have permission to manage products.",
  "forbidden-delete": "You don't have permission to archive or restore products.",
  "archive-action-required":
    "Use the Archive product action to archive this product.",
  "restore-action-required":
    "Use the Restore product action to return this product to the active list.",
};

function readProductForm(formData: FormData): ProductFormValues {
  const readText = (field: ProductFormField) => {
    const value = formData.get(field);
    return typeof value === "string" ? value : "";
  };

  return {
    name: readText("name"),
    sku: readText("sku"),
    description: readText("description"),
    category_id: readText("category_id"),
    unit_price: readText("unit_price"),
    cost_price: readText("cost_price"),
    stock_quantity: readText("stock_quantity"),
    status: readText("status"),
  };
}

function formatStatus(status: string) {
  return status.replaceAll("_", " ");
}

export default function ProductRecordForm({
  product,
  categories,
  action,
  canDeleteProducts,
  error,
}: ProductRecordFormProps) {
  const [fieldErrors, setFieldErrors] = useState<ProductFormErrors>({});
  const isEditing = product !== undefined;
  const editableStatuses = canDeleteProducts
    ? productStatuses
    : productStatuses.filter((status) => status !== "archived");

  function validateChangedField(
    event: ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
    field: ProductFormField,
  ) {
    if (!fieldErrors[field]) {
      return;
    }

    const form = event.currentTarget.form;
    if (!form) {
      return;
    }

    const errors = validateProductForm(readProductForm(new FormData(form)));
    setFieldErrors((previous) => ({
      ...previous,
      [field]: errors[field],
    }));
  }

  function validateBeforeSubmit(event: FormEvent<HTMLFormElement>) {
    const errors = validateProductForm(
      readProductForm(new FormData(event.currentTarget)),
    );
    setFieldErrors(errors);

    const firstInvalidField = Object.keys(errors)[0];
    if (firstInvalidField) {
      event.preventDefault();
      event.currentTarget
        .querySelector<HTMLElement>(`[name="${firstInvalidField}"]`)
        ?.focus();
    }
  }

  function fieldError(field: ProductFormField) {
    return fieldErrors[field] ? (
      <span className="product-field-error" id={`${field}-error`}>
        {fieldErrors[field]}
      </span>
    ) : null;
  }

  return (
    <form
      className="product-form product-record-form"
      action={action}
      noValidate
      onSubmit={validateBeforeSubmit}
    >
      {error && (
        <p className="form-message form-error" role="alert">
          {errorMessages[error] ?? "The product could not be saved. Please try again."}
        </p>
      )}
      {isEditing && <input type="hidden" name="id" value={product.id} />}
      <div className="product-form-grid">
        <label>
          Product name
          <input
            name="name"
            required
            maxLength={200}
            defaultValue={product?.name ?? ""}
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={fieldErrors.name ? "name-error" : undefined}
            onChange={(event) => validateChangedField(event, "name")}
          />
          {fieldError("name")}
        </label>
        <label>
          SKU
          <input
            name="sku"
            required
            maxLength={64}
            defaultValue={product?.sku ?? ""}
            aria-invalid={Boolean(fieldErrors.sku)}
            aria-describedby={fieldErrors.sku ? "sku-error" : undefined}
            onChange={(event) => validateChangedField(event, "sku")}
          />
          {fieldError("sku")}
        </label>
        <label>
          Unit price (USD)
          <input
            name="unit_price"
            type="number"
            min="0"
            max="9999999999.99"
            step="0.01"
            required
            defaultValue={product?.unit_price ?? "0.00"}
            aria-invalid={Boolean(fieldErrors.unit_price)}
            aria-describedby={
              fieldErrors.unit_price ? "unit_price-error" : undefined
            }
            onChange={(event) => validateChangedField(event, "unit_price")}
          />
          {fieldError("unit_price")}
        </label>
        <label>
          Cost price (USD) <span className="field-hint">(optional)</span>
          <input
            name="cost_price"
            type="number"
            min="0"
            max="9999999999.99"
            step="0.01"
            defaultValue={product?.cost_price ?? ""}
            aria-invalid={Boolean(fieldErrors.cost_price)}
            aria-describedby={
              fieldErrors.cost_price ? "cost_price-error" : undefined
            }
            onChange={(event) => validateChangedField(event, "cost_price")}
          />
          {fieldError("cost_price")}
        </label>
        <label>
          Stock quantity
          <input
            name="stock_quantity"
            type="number"
            min="0"
            max="2147483647"
            step="1"
            required
            defaultValue={product?.stock_quantity ?? 0}
            aria-invalid={Boolean(fieldErrors.stock_quantity)}
            aria-describedby={
              fieldErrors.stock_quantity ? "stock_quantity-error" : undefined
            }
            onChange={(event) => validateChangedField(event, "stock_quantity")}
          />
          {fieldError("stock_quantity")}
        </label>
        <label>
          Category <span className="field-hint">(optional)</span>
          <select
            name="category_id"
            defaultValue={product?.category_id ?? ""}
            aria-invalid={Boolean(fieldErrors.category_id)}
            aria-describedby={
              fieldErrors.category_id ? "category_id-error" : undefined
            }
            onChange={(event) => validateChangedField(event, "category_id")}
          >
            <option value="">Uncategorized</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          {fieldError("category_id")}
        </label>
        <label>
          Status
          {product?.status === "archived" && !canDeleteProducts ? (
            <>
              <input type="hidden" name="status" value="archived" />
              <span className="field-hint">
                Archived; only administrators can restore this product.
              </span>
            </>
          ) : (
            <select
              name="status"
              defaultValue={product?.status ?? "active"}
              aria-invalid={Boolean(fieldErrors.status)}
              aria-describedby={fieldErrors.status ? "status-error" : undefined}
              onChange={(event) => validateChangedField(event, "status")}
            >
              {editableStatuses.map((status) => (
                <option key={status} value={status}>
                  {formatStatus(status)}
                </option>
              ))}
            </select>
          )}
          {fieldError("status")}
        </label>
      </div>
      <label className="product-form-description">
        Description <span className="field-hint">(optional)</span>
        <textarea
          name="description"
          rows={4}
          maxLength={2000}
          defaultValue={product?.description ?? ""}
          aria-invalid={Boolean(fieldErrors.description)}
          aria-describedby={
            fieldErrors.description ? "description-error" : undefined
          }
          onChange={(event) => validateChangedField(event, "description")}
        />
        {fieldError("description")}
      </label>
      <div className="product-form-actions">
        <button className="link-button" type="submit">
          {isEditing ? "Save changes" : "Create product"}
        </button>
        <Link
          className="link-button secondary-button"
          href={isEditing ? `/products/${product.id}` : "/products"}
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
