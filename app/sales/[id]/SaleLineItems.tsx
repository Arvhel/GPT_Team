"use client";

import {
  addSaleLineItem,
  deleteSaleLineItem,
  updateSaleLineItem,
} from "@/app/actions/sales";
import type {
  SaleLineItem,
  SaleLineItemMutationResult,
  SaleLineItemProductOption,
} from "@/app/actions/sales";
import type { SaleStatus } from "@/utils/supabase/database.types";
import { Fragment, useState, useTransition } from "react";
import type { FormEvent } from "react";

type SaleLineItemsProps = {
  saleId: string;
  items: SaleLineItem[];
  products: SaleLineItemProductOption[];
  saleStatus: SaleStatus;
  canManage: boolean;
  totalAmount: number;
};

type Feedback = {
  kind: "success" | "error";
  message: string;
};

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function positiveQuantity(value: string) {
  const quantity = Number(value);
  return Number.isSafeInteger(quantity) &&
    quantity > 0 &&
    quantity <= 2_147_483_647
    ? quantity
    : null;
}

function productLabel(product: SaleLineItemProductOption) {
  return `${product.name} (${product.sku}) · ${currency.format(product.unit_price)}`;
}

export default function SaleLineItems({
  saleId,
  items,
  products,
  saleStatus,
  canManage,
  totalAmount,
}: SaleLineItemsProps) {
  const canEdit = canManage && saleStatus === "pending";
  const [selectedProductId, setSelectedProductId] = useState("");
  const [newQuantity, setNewQuantity] = useState("1");
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editProductId, setEditProductId] = useState("");
  const [editQuantity, setEditQuantity] = useState("1");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [isPending, startTransition] = useTransition();
  const selectedProduct = products.find(
    (product) => product.id === selectedProductId,
  );
  const selectedQuantity = positiveQuantity(newQuantity);
  const editedProduct = products.find(
    (product) => product.id === editProductId,
  );
  const editedQuantity = positiveQuantity(editQuantity);

  function runMutation(
    action: () => Promise<SaleLineItemMutationResult>,
    fallbackMessage: string,
    onSuccess: () => void,
  ) {
    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await action();
        setFeedback({
          kind: result.success ? "success" : "error",
          message: result.message,
        });
        if (result.success) {
          onSuccess();
        }
      } catch {
        setFeedback({ kind: "error", message: fallbackMessage });
      }
    });
  }

  function submitAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    runMutation(
      () => addSaleLineItem(saleId, formData),
      "The line item could not be added. Please try again.",
      () => {
        setSelectedProductId("");
        setNewQuantity("1");
      },
    );
  }

  function submitEdit(
    event: FormEvent<HTMLFormElement>,
    saleItemId: string,
  ) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    runMutation(
      () => updateSaleLineItem(saleId, saleItemId, formData),
      "The line item could not be updated. Please try again.",
      () => setEditingItemId(null),
    );
  }

  function confirmDelete(item: SaleLineItem) {
    if (
      !window.confirm(
        `Remove ${item.product.name} from this sale? The sale total and reserved stock will be updated.`,
      )
    ) {
      return;
    }

    runMutation(
      () => deleteSaleLineItem(saleId, item.id),
      "The line item could not be deleted. Please try again.",
      () => setEditingItemId(null),
    );
  }

  return (
    <section className="sales-items" aria-labelledby="sale-items-heading">
      <div className="sales-items-heading">
        <div>
          <h2 id="sale-items-heading">Line items</h2>
          <p className="intro">
            Product prices are resolved as of the transaction date.
          </p>
        </div>
      </div>

      {isPending && (
        <p className="form-message form-notice" role="status">
          Saving line item changes…
        </p>
      )}
      {feedback && (
        <p
          className={`form-message ${feedback.kind === "success" ? "form-notice" : "form-error"}`}
          role={feedback.kind === "success" ? "status" : "alert"}
        >
          {feedback.message}
        </p>
      )}

      {canManage && saleStatus !== "pending" && (
        <p className="form-message form-notice" role="status">
          Line items are locked after a sale is completed or cancelled.
        </p>
      )}

      {canEdit && (
        <form className="sales-line-item-form" onSubmit={submitAdd}>
          <label className="sales-field" htmlFor="sale-add-product">
            Product
            <select
              id="sale-add-product"
              name="productId"
              required
              value={selectedProductId}
              disabled={isPending || products.length === 0 || items.length >= 100}
              onChange={(event) => {
                setSelectedProductId(event.target.value);
                setFeedback(null);
              }}
            >
              <option value="">Select a product</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {productLabel(product)}
                </option>
              ))}
            </select>
          </label>
          <label className="sales-field" htmlFor="sale-add-quantity">
            Quantity
            <input
              id="sale-add-quantity"
              name="quantity"
              type="number"
              min="1"
              max="2147483647"
              step="1"
              required
              value={newQuantity}
              disabled={isPending || products.length === 0 || items.length >= 100}
              onChange={(event) => {
                setNewQuantity(event.target.value);
                setFeedback(null);
              }}
            />
          </label>
          <div className="sales-line-item-preview">
            <span>Line amount</span>
            <strong>
              {selectedProduct && selectedQuantity
                ? currency.format(selectedProduct.unit_price * selectedQuantity)
                : "—"}
            </strong>
          </div>
          <button
            className="link-button"
            type="submit"
            disabled={
              isPending ||
              products.length === 0 ||
              items.length >= 100 ||
              !selectedProduct ||
              !selectedQuantity
            }
          >
            {isPending ? "Saving…" : "Add line item"}
          </button>
          {items.length >= 100 && (
            <p className="sales-line-item-hint">
              This sale has reached the 100-line-item limit.
            </p>
          )}
          {products.length === 0 && (
            <p className="sales-line-item-hint">
              No active products are available for this sale.
            </p>
          )}
        </form>
      )}

      <div className="hrm-table-wrap">
        <table className="hrm-table">
          <thead>
            <tr>
              <th scope="col">Product</th>
              <th scope="col">SKU</th>
              <th scope="col">Unit price</th>
              <th scope="col">Quantity</th>
              <th scope="col">Line amount</th>
              {canEdit && <th scope="col">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <Fragment key={item.id}>
                <tr>
                  <td data-label="Product">{item.product.name}</td>
                  <td data-label="SKU">{item.product.sku}</td>
                  <td data-label="Unit price">
                    {currency.format(item.unit_price)}
                  </td>
                  <td data-label="Quantity">{item.quantity}</td>
                  <td data-label="Line amount">
                    {currency.format(item.subtotal)}
                  </td>
                  {canEdit && (
                    <td className="sales-line-item-actions" data-label="Actions">
                      <button
                        className="secondary-button"
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          setEditingItemId(item.id);
                          setEditProductId(item.product_id);
                          setEditQuantity(String(item.quantity));
                          setFeedback(null);
                        }}
                      >
                        Edit
                      </button>
                      <button
                        className="sales-remove-button"
                        type="button"
                        disabled={isPending}
                        onClick={() => confirmDelete(item)}
                      >
                        Delete
                      </button>
                    </td>
                  )}
                </tr>
                {canEdit && editingItemId === item.id && (
                  <tr className="sales-line-item-edit-row">
                    <td colSpan={6}>
                      <form
                        className="sales-line-item-form sales-line-item-edit-form"
                        onSubmit={(event) => submitEdit(event, item.id)}
                      >
                        <label
                          className="sales-field"
                          htmlFor={`sale-edit-product-${item.id}`}
                        >
                          Product
                          <select
                            id={`sale-edit-product-${item.id}`}
                            name="productId"
                            required
                            value={editProductId}
                            disabled={isPending || products.length === 0}
                            onChange={(event) => {
                              setEditProductId(event.target.value);
                              setFeedback(null);
                            }}
                          >
                            <option value="">Select a product</option>
                            {products.map((product) => (
                              <option key={product.id} value={product.id}>
                                {productLabel(product)}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label
                          className="sales-field"
                          htmlFor={`sale-edit-quantity-${item.id}`}
                        >
                          Quantity
                          <input
                            id={`sale-edit-quantity-${item.id}`}
                            name="quantity"
                            type="number"
                            min="1"
                            max="2147483647"
                            step="1"
                            required
                            value={editQuantity}
                            disabled={isPending}
                            onChange={(event) => {
                              setEditQuantity(event.target.value);
                              setFeedback(null);
                            }}
                          />
                        </label>
                        <div className="sales-line-item-preview">
                          <span>Recalculated line amount</span>
                          <strong>
                            {editedProduct && editedQuantity
                              ? currency.format(
                                  editedProduct.unit_price * editedQuantity,
                                )
                              : "—"}
                          </strong>
                        </div>
                        <div className="sales-line-item-edit-actions">
                          <button
                            className="link-button"
                            type="submit"
                            disabled={
                              isPending ||
                              !products.some(
                                (product) => product.id === editProductId,
                              ) ||
                              !positiveQuantity(editQuantity)
                            }
                          >
                            {isPending ? "Saving…" : "Save changes"}
                          </button>
                          <button
                            className="secondary-button"
                            type="button"
                            disabled={isPending}
                            onClick={() => setEditingItemId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
            {items.length === 0 && (
              <tr>
                <td className="hrm-empty" colSpan={canEdit ? 6 : 5}>
                  This sale has no line items yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="sales-total">
        <span>Order total</span>
        <strong>{currency.format(totalAmount)}</strong>
      </div>
    </section>
  );
}
