"use server";

import { revalidatePath } from "next/cache";
import type { PaymentMethod } from "@/utils/supabase/database.types";
import { getSalesAccess } from "@/utils/supabase/sales-access";

export type RecordPaymentState =
  | { status: "idle" }
  | { status: "success"; message: string; paymentId: string }
  | { status: "error"; message: string };

const paymentMethods = [
  "credit_card",
  "bank_transfer",
  "cash",
  "paypal",
  "stripe",
] as const satisfies readonly PaymentMethod[];
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const amountPattern = /^(0|[1-9]\d{0,9})(\.\d{1,2})?$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function isValidDate(value: string) {
  if (!datePattern.test(value)) {
    return false;
  }

  const parsedDate = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsedDate.getTime()) &&
    parsedDate.toISOString().slice(0, 10) === value
  );
}

function readString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function getPaymentErrorMessage(error: { message: string }) {
  const message = error.message.toLowerCase();

  if (message.includes("exceeds the remaining outstanding balance")) {
    return "Payment amount exceeds the remaining outstanding balance.";
  }
  if (message.includes("cancelled sale")) {
    return "Payments cannot be recorded for a cancelled sale.";
  }
  if (message.includes("not found")) {
    return "This sales transaction could not be found.";
  }

  console.error("[sales.record-payment] Supabase request failed.", error);
  return "The payment could not be recorded. Please try again.";
}

export async function recordSalePayment(
  _previousState: RecordPaymentState,
  formData: FormData,
): Promise<RecordPaymentState> {
  const access = await getSalesAccess();
  if (!access.canManageSales) {
    return {
      status: "error",
      message: "You don’t have permission to record payments.",
    };
  }

  const saleId = readString(formData, "sale_id");
  const amountValue = readString(formData, "amount");
  const paymentDate = readString(formData, "payment_date");
  const paymentMethodValue = readString(formData, "payment_method");
  const referenceValue = readString(formData, "reference");

  if (!uuidPattern.test(saleId)) {
    return { status: "error", message: "This sales transaction is invalid." };
  }
  if (!amountPattern.test(amountValue) || Number(amountValue) <= 0) {
    return {
      status: "error",
      message: "Enter a valid payment amount greater than zero.",
    };
  }
  if (!isValidDate(paymentDate)) {
    return { status: "error", message: "Enter a valid payment date." };
  }
  if (
    paymentMethodValue &&
    !paymentMethods.some((method) => method === paymentMethodValue)
  ) {
    return { status: "error", message: "Choose a valid payment method." };
  }
  if (referenceValue.length > 200) {
    return {
      status: "error",
      message: "Payment reference must be 200 characters or fewer.",
    };
  }

  const { data: paymentId, error } = await access.supabase.rpc(
    "record_sale_payment",
    {
      p_sale_id: saleId,
      p_amount: Number(amountValue),
      p_payment_date: paymentDate,
      p_payment_method: paymentMethodValue || null,
      p_reference: referenceValue || null,
    },
  );

  if (error) {
    return { status: "error", message: getPaymentErrorMessage(error) };
  }
  if (!paymentId) {
    console.error("[sales.record-payment] No payment ID returned.");
    return {
      status: "error",
      message: "The payment could not be recorded. Please try again.",
    };
  }

  revalidatePath("/sales");
  revalidatePath(`/sales/${saleId}`);

  return {
    status: "success",
    message: "Payment recorded successfully.",
    paymentId,
  };
}
