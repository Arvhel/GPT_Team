import {
  addProductPriceHistory,
  deleteProductPriceHistory,
  updateProductPriceHistory,
} from "@/app/actions/product-price-history";
import RecordActionConfirmation from "@/app/components/record-action-confirmation";
import type { ProductPriceHistoryRow } from "@/utils/supabase/database.types";
import { toDateTimeInputValue } from "@/app/products/product-price-validation";

type ProductPriceHistoryProps = {
  productId: string;
  records: ProductPriceHistoryRow[];
  currentPriceHistoryId: string | null;
  asOf: string;
  canAddPrices: boolean;
  canEditPrices: boolean;
  canDeletePrices: boolean;
  defaultEffectiveAt: string;
  message?: string;
  error?: string;
};

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
  timeZoneName: "short",
});

const messages: Record<string, string> = {
  created: "Price history record added successfully.",
  updated: "Price history record updated successfully.",
  deleted: "Price history record deleted successfully.",
};

const errors: Record<string, string> = {
  "invalid-input":
    "Enter a valid non-negative price and effective date/time, then try again.",
  "add-failed": "The price history record could not be added. Please try again.",
  "update-failed":
    "The price history record could not be updated. Please try again.",
  "delete-failed":
    "The price history record could not be deleted. Please try again.",
  "not-found":
    "The product or price history record could not be found. Refresh and try again.",
};

function priceStatus(
  record: ProductPriceHistoryRow,
  currentPriceHistoryId: string | null,
  asOf: string,
) {
  if (record.id === currentPriceHistoryId) return "Current";
  return Date.parse(record.effective_at) > Date.parse(asOf)
    ? "Scheduled"
    : "Previous";
}

function PriceFields({
  record,
  defaultEffectiveAt,
}: {
  record?: ProductPriceHistoryRow;
  defaultEffectiveAt: string;
}) {
  return (
    <div className="product-price-fields">
      <label>
        Unit price (USD)
        <input
          name="unit_price"
          type="text"
          inputMode="decimal"
          required
          maxLength={13}
          pattern="(0|[1-9][0-9]{0,9})(\.[0-9]{1,2})?"
          title="Use a non-negative amount with up to two decimal places."
          defaultValue={record?.unit_price.toFixed(2) ?? ""}
        />
      </label>
      <label>
        Cost price (USD) <span className="field-hint">(optional)</span>
        <input
          name="cost_price"
          type="text"
          inputMode="decimal"
          maxLength={13}
          pattern="(0|[1-9][0-9]{0,9})(\.[0-9]{1,2})?"
          title="Use a non-negative amount with up to two decimal places."
          defaultValue={record?.cost_price?.toFixed(2) ?? ""}
        />
      </label>
      <label>
        Effective date/time (UTC)
        <input
          name="effective_at"
          type="datetime-local"
          step={60}
          required
          defaultValue={
            record
              ? toDateTimeInputValue(record.effective_at)
              : defaultEffectiveAt
          }
        />
      </label>
      <label>
        Notes <span className="field-hint">(optional)</span>
        <input name="notes" type="text" defaultValue={record?.notes ?? ""} />
      </label>
    </div>
  );
}

export default function ProductPriceHistory({
  productId,
  records,
  currentPriceHistoryId,
  asOf,
  canAddPrices,
  canEditPrices,
  canDeletePrices,
  defaultEffectiveAt,
  message,
  error,
}: ProductPriceHistoryProps) {
  return (
    <section
      className="product-price-history"
      aria-labelledby="product-price-history-heading"
    >
      <div className="product-price-history-heading">
        <div>
          <p className="eyebrow">EFFECTIVE-DATED PRICING</p>
          <h2 id="product-price-history-heading">Price history</h2>
        </div>
        <p>Prices are shown in USD. Effective times use UTC.</p>
      </div>

      {message && messages[message] && (
        <p className="form-message form-notice" role="status">
          {messages[message]}
        </p>
      )}
      {error && errors[error] && (
        <p className="form-message form-error" role="alert">
          {errors[error]}
        </p>
      )}

      {canAddPrices && (
        <details className="product-price-add">
          <summary>Add price record</summary>
          <form
            action={addProductPriceHistory.bind(null, productId)}
            className="product-price-form"
          >
            <PriceFields defaultEffectiveAt={defaultEffectiveAt} />
            <button className="link-button" type="submit">
              Add price
            </button>
          </form>
        </details>
      )}

      {records.length === 0 ? (
        <div className="product-price-history-empty">
          <h3>No price history yet</h3>
          <p>
            Price changes recorded for this product will appear here with their
            effective dates.
          </p>
        </div>
      ) : (
        <ol className="product-price-records">
          {records.map((record) => (
            <li className="product-price-record" key={record.id}>
              <div className="product-price-record-heading">
                <div>
                  <strong>{currencyFormatter.format(record.unit_price)}</strong>
                  <span
                    className={`product-price-state price-state-${priceStatus(
                      record,
                      currentPriceHistoryId,
                      asOf,
                    ).toLowerCase()}`}
                  >
                    {priceStatus(record, currentPriceHistoryId, asOf)}
                  </span>
                </div>
                <time dateTime={record.effective_at}>
                  {dateTimeFormatter.format(new Date(record.effective_at))}
                </time>
              </div>
              <dl className="product-price-record-details">
                <div>
                  <dt>Cost price</dt>
                  <dd>
                    {record.cost_price === null
                      ? "Not set"
                      : currencyFormatter.format(record.cost_price)}
                  </dd>
                </div>
                {record.notes && (
                  <div>
                    <dt>Notes</dt>
                    <dd>{record.notes}</dd>
                  </div>
                )}
              </dl>
              {(canEditPrices || canDeletePrices) && (
                <div className="product-price-record-actions">
                  {canEditPrices && (
                    <details className="product-price-edit">
                      <summary>Edit price record</summary>
                      <form
                        action={updateProductPriceHistory.bind(
                          null,
                          productId,
                          record.id,
                        )}
                        className="product-price-form"
                      >
                        <PriceFields
                          record={record}
                          defaultEffectiveAt={defaultEffectiveAt}
                        />
                        <button className="link-button" type="submit">
                          Save price changes
                        </button>
                      </form>
                    </details>
                  )}
                  {canDeletePrices && (
                    <RecordActionConfirmation
                      action={deleteProductPriceHistory.bind(
                        null,
                        productId,
                        record.id,
                      )}
                      triggerClassName="danger-button"
                      triggerLabel="Delete price record"
                      title="Delete this price record?"
                      description="This price entry will be permanently removed from the history. The product and its other price records will remain."
                      confirmLabel="Delete price record"
                    />
                  )}
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
