export type ProductPriceFormValues = {
  unit_price: string;
  cost_price: string;
  effective_at: string;
  notes: string;
};

export type ProductPriceFormErrors = Partial<
  Record<keyof ProductPriceFormValues, string>
>;

const pricePattern = /^(0|[1-9]\d*)(\.\d{1,2})?$/;
const effectiveAtPattern =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;
const maximumPrice = 9_999_999_999.99;

function isValidPrice(value: string) {
  return (
    pricePattern.test(value) &&
    Number.isFinite(Number(value)) &&
    Number(value) <= maximumPrice
  );
}

export function isValidEffectiveAt(value: string) {
  const match = effectiveAtPattern.exec(value);
  if (!match) return false;

  const [, yearText, monthText, dayText, hourText, minuteText, secondText] =
    match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText ?? "0");

  if (
    year < 1000 ||
    month < 1 ||
    month > 12 ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return false;
  }

  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function validateProductPriceForm(
  values: ProductPriceFormValues,
): ProductPriceFormErrors {
  const errors: ProductPriceFormErrors = {};
  const unitPrice = values.unit_price.trim();
  const costPrice = values.cost_price.trim();
  const effectiveAt = values.effective_at.trim();

  if (!unitPrice || !isValidPrice(unitPrice)) {
    errors.unit_price =
      "Enter a non-negative price with no more than 2 decimal places.";
  }

  if (costPrice && !isValidPrice(costPrice)) {
    errors.cost_price =
      "Enter a non-negative cost with no more than 2 decimal places.";
  }

  if (!effectiveAt || !isValidEffectiveAt(effectiveAt)) {
    errors.effective_at = "Enter a valid effective date and time.";
  }

  return errors;
}

export function toEffectiveAtTimestamp(value: string) {
  if (!isValidEffectiveAt(value)) return null;
  return new Date(`${value.length === 16 ? `${value}:00` : value}Z`).toISOString();
}

export function toDateTimeInputValue(value: string) {
  return new Date(value).toISOString().slice(0, 16);
}
