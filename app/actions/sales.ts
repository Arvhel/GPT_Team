"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type {
  CustomerRow,
  Json,
  ProductRow,
  SaleItemRow,
  SalePaymentMethod,
  SalePaymentRow,
  SaleRow,
  SaleStatus,
} from "@/utils/supabase/database.types";
import { throwSupabaseError } from "@/utils/supabase/action-errors";
import { requireSalesManager } from "@/utils/supabase/sales-access";

export type SaleBalance = {
  amount_paid: number;
  outstanding_balance: number;
  payment_status: "paid" | "partially_paid" | "unpaid";
};

export type SaleRecord = SaleRow &
  SaleBalance & {
    customer: Pick<
      CustomerRow,
      "id" | "name" | "email" | "phone" | "address"
    >;
  };

export type SaleLineItem = SaleItemRow & {
  product: Pick<ProductRow, "id" | "name" | "sku">;
};

export type SaleDetails = SaleRecord & {
  items: SaleLineItem[];
  payments: Pick<
    SalePaymentRow,
    "id" | "amount" | "payment_method" | "created_at"
  >[];
};

export type CustomerSaleBalance = SaleRow & SaleBalance;

export type CustomerBalanceSummary = {
  sales: CustomerSaleBalance[];
  total_billed: number;
  total_paid: number;
  outstanding_balance: number;
};

export type SaleCustomerOption = Pick<
  CustomerRow,
  "id" | "name" | "email"
>;

const saleStatuses = ["pending", "completed", "cancelled"] as const;
const paymentMethods = [
  "cash",
  "bank_transfer",
  "credit_card",
  "paypal",
  "stripe",
] as const satisfies readonly SalePaymentMethod[];
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const maxAmount = 9_999_999_999.99;
const decimalAmountPattern = /^(0|[1-9]\d*)(\.\d{1,2})?$/;

function isSaleStatus(value: string): value is SaleStatus {
  return saleStatuses.some((status) => status === value);
}

function isSalePaymentMethod(value: string): value is SalePaymentMethod {
  return paymentMethods.some((method) => method === value);
}

function amountToCents(amount: number) {
  return Math.round(amount * 100);
}

function outstandingCents(totalAmount: number, amountPaidCents: number) {
  return Math.max(0, amountToCents(totalAmount) - amountPaidCents);
}

function getSaleBalance(
  totalAmount: number,
  amountPaidCents: number,
): SaleBalance {
  const balanceCents = outstandingCents(totalAmount, amountPaidCents);

  return {
    amount_paid: amountPaidCents / 100,
    outstanding_balance: balanceCents / 100,
    payment_status:
      balanceCents === 0
        ? "paid"
        : amountPaidCents > 0
          ? "partially_paid"
          : "unpaid",
  };
}

function summarizePayments(
  payments: Array<Pick<SalePaymentRow, "sale_id" | "amount">>,
) {
  const totals = new Map<string, number>();

  for (const payment of payments) {
    totals.set(
      payment.sale_id,
      (totals.get(payment.sale_id) ?? 0) + amountToCents(payment.amount),
    );
  }

  return totals;
}

function validateSaleItems(
  items: Array<{ productId: string; quantity: number; unitPrice: number }>,
) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 100) {
    return false;
  }

  return items.every(
    (item) =>
      item !== null &&
      typeof item === "object" &&
      uuidPattern.test(item.productId) &&
      Number.isSafeInteger(item.quantity) &&
      item.quantity > 0 &&
      item.quantity <= 2_147_483_647 &&
      Number.isFinite(item.unitPrice) &&
      item.unitPrice >= 0 &&
      item.unitPrice <= maxAmount &&
      /^(0|[1-9]\d*)(\.\d{1,2})?$/.test(String(item.unitPrice)),
  );
}

export async function createSaleTransaction(
  customerId: string,
  items: Array<{ productId: string; quantity: number; unitPrice: number }>,
) {
  const { supabase } = await requireSalesManager();

  if (!uuidPattern.test(customerId) || !validateSaleItems(items)) {
    throw new Error("Choose a customer and valid products and quantities.");
  }

  const { data: saleId, error } = await supabase.rpc(
    "create_sale_transaction",
    {
      p_customer_id: customerId,
      p_items: items.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      })) as Json,
    },
  );

  if (error) {
    console.error("[sales.create] Supabase request failed.", error);
    const userMessage = error.message.includes("Insufficient stock")
      ? "Some selected products do not have enough stock. Update the quantities and try again."
      : error.message.includes("price changed")
        ? "A product price changed. Refresh the page and try again."
        : error.message.includes("no longer available")
          ? "A selected product is no longer active. Refresh the page and try again."
          : error.message.includes("active customer")
            ? "Select an active customer and try again."
            : "The sale could not be created. Please try again.";
    throw new Error(userMessage);
  }

  if (!saleId) {
    throw new Error("The sale could not be created.");
  }

  revalidatePath("/sales");
  redirect(`/sales/${saleId}`);
}

export async function recordSalePayment(
  saleId: string,
  formData: FormData,
) {
  const { supabase } = await requireSalesManager();

  if (!uuidPattern.test(saleId)) {
    redirect("/sales?error=not-found");
  }

  const paymentPath = `/sales/${saleId}`;
  const rawAmount = formData.get("amount");
  const rawPaymentMethod = formData.get("payment_method");
  const amountText = typeof rawAmount === "string" ? rawAmount.trim() : "";
  const paymentMethod =
    typeof rawPaymentMethod === "string" ? rawPaymentMethod : "";

  if (
    !decimalAmountPattern.test(amountText) ||
    !isSalePaymentMethod(paymentMethod)
  ) {
    redirect(`${paymentPath}?error=invalid-payment`);
  }

  const amount = Number(amountText);
  if (!Number.isFinite(amount) || amount <= 0 || amount > maxAmount) {
    redirect(`${paymentPath}?error=invalid-payment`);
  }

  const { data: sale, error: saleError } = await supabase
    .from("sales")
    .select("customer_id")
    .eq("id", saleId)
    .maybeSingle();

  if (saleError) {
    console.error(
      "[sales.record-payment-sale] Supabase request failed.",
      saleError,
    );
    redirect(`${paymentPath}?error=payment-failed`);
  }
  if (!sale) {
    redirect("/sales?error=not-found");
  }

  const { data: paymentId, error } = await supabase.rpc(
    "record_sale_payment",
    {
      p_sale_id: saleId,
      p_amount: amount,
      p_payment_method: paymentMethod,
    },
  );

  if (error) {
    console.error("[sales.record-payment] Supabase request failed.", error);
    const message = error.message.toLowerCase();
    if (message.includes("exceeds the outstanding")) {
      redirect(`${paymentPath}?error=payment-exceeds-balance`);
    }
    if (message.includes("cancelled sales")) {
      redirect(`${paymentPath}?error=sale-cancelled`);
    }
    if (message.includes("sale not found")) {
      redirect("/sales?error=not-found");
    }
    if (message.includes("not authorized")) {
      redirect("/sales?error=forbidden");
    }
    if (message.includes("valid payment amount")) {
      redirect(`${paymentPath}?error=invalid-payment`);
    }
    redirect(`${paymentPath}?error=payment-failed`);
  }

  if (!paymentId) {
    redirect(`${paymentPath}?error=payment-failed`);
  }

  revalidatePath("/sales");
  revalidatePath(paymentPath);
  revalidatePath("/customers");
  revalidatePath(`/customers/${sale.customer_id}`);
  redirect(`${paymentPath}?message=payment-recorded`);
}

export async function updateSaleStatus(
  saleId: string,
  status: SaleStatus,
) {
  const { supabase } = await requireSalesManager();

  if (!uuidPattern.test(saleId) || !isSaleStatus(status)) {
    redirect("/sales?error=invalid-input");
  }

  const { data, error } = await supabase.rpc(
    "update_sale_status_transaction",
    {
      p_sale_id: saleId,
      p_status: status,
    },
  );

  if (error) {
    console.error("[sales.update-status] Supabase request failed.", error);
    if (error.message.includes("not enough stock")) {
      throw new Error(
        "This cancelled sale cannot be reopened because there is not enough stock.",
      );
    }
    throw new Error("The sale status could not be updated. Please try again.");
  }

  if (!data) {
    redirect("/sales?error=not-found");
  }

  revalidatePath("/sales");
  revalidatePath(`/sales/${saleId}`);
  redirect(`/sales/${saleId}`);
}

export async function getSalesRecords(
  searchQuery?: string,
  statusFilter?: string,
): Promise<SaleRecord[]> {
  const { supabase } = await requireSalesManager();

  if (statusFilter && statusFilter !== "all" && !isSaleStatus(statusFilter)) {
    throw new Error("Invalid sale status filter.");
  }
  const selectedStatus: SaleStatus | undefined =
    statusFilter && statusFilter !== "all" && isSaleStatus(statusFilter)
      ? statusFilter
      : undefined;

  const search = searchQuery?.trim().slice(0, 100);
  let matchingCustomerIds: string[] | undefined;

  if (search) {
    const escapedSearch = search
      .replaceAll("\\", "\\\\")
      .replaceAll('"', '\\"')
      .replaceAll("%", "\\%")
      .replaceAll("_", "\\_");
    const pattern = `"%${escapedSearch}%"`;
    const { data: matchingCustomers, error } = await supabase
      .from("customers")
      .select("id")
      .or(`name.ilike.${pattern},email.ilike.${pattern}`);

    if (error) {
      throwSupabaseError(
        "sales.search-customers",
        error,
        "Sales could not be searched. Please try again.",
      );
    }

    matchingCustomerIds = matchingCustomers.map((customer) => customer.id);
    if (matchingCustomerIds.length === 0) {
      return [];
    }
  }

  let query = supabase
    .from("sales")
    .select(
      "id, transaction_number, customer_id, total_amount, status, user_id, created_at, updated_at",
    )
    .order("created_at", { ascending: false });

  if (selectedStatus) {
    query = query.eq("status", selectedStatus);
  }

  if (matchingCustomerIds) {
    query = query.in("customer_id", matchingCustomerIds);
  }

  const { data: sales, error } = await query;
  if (error) {
    throwSupabaseError(
      "sales.list",
      error,
      "Sales could not be loaded. Please try again.",
    );
  }

  if (sales.length === 0) {
    return [];
  }

  const [customersResult, paymentsResult] = await Promise.all([
    supabase
      .from("customers")
      .select("id, name, email, phone, address")
      .in("id", [...new Set(sales.map((sale) => sale.customer_id))]),
    supabase
      .from("sale_payments")
      .select("sale_id, amount")
      .in("sale_id", sales.map((sale) => sale.id)),
  ]);

  if (customersResult.error) {
    throwSupabaseError(
      "sales.customer-details",
      customersResult.error,
      "Customer information for sales could not be loaded. Please try again.",
    );
  }
  if (paymentsResult.error) {
    throwSupabaseError(
      "sales.payment-totals",
      paymentsResult.error,
      "Payment totals for sales could not be loaded. Please try again.",
    );
  }

  const customersById = new Map(
    customersResult.data.map((customer) => [customer.id, customer]),
  );
  const paymentsBySaleId = summarizePayments(paymentsResult.data);

  const records = sales.map((sale) => {
    const customer = customersById.get(sale.customer_id);
    if (!customer) {
      throw new Error("Customer information for a sale could not be loaded.");
    }

    return {
      ...sale,
      customer,
      ...getSaleBalance(
        sale.total_amount,
        paymentsBySaleId.get(sale.id) ?? 0,
      ),
    };
  });

  return records;
}

export async function getSaleDetails(saleId: string): Promise<SaleDetails | null> {
  const { supabase } = await requireSalesManager();

  if (!uuidPattern.test(saleId)) {
    return null;
  }

  const { data: sale, error } = await supabase
    .from("sales")
    .select(
      "id, transaction_number, customer_id, total_amount, status, user_id, created_at, updated_at",
    )
    .eq("id", saleId)
    .maybeSingle();

  if (error) {
    throwSupabaseError(
      "sales.details",
      error,
      "Sale details could not be loaded. Please try again.",
    );
  }

  if (!sale) {
    return null;
  }

  const [customerResult, itemsResult, paymentsResult] = await Promise.all([
    supabase
      .from("customers")
      .select("id, name, email, phone, address")
      .eq("id", sale.customer_id)
      .maybeSingle(),
    supabase
      .from("sale_items")
      .select("id, sale_id, product_id, quantity, unit_price, subtotal")
      .eq("sale_id", sale.id)
      .order("id"),
    supabase
      .from("sale_payments")
      .select("id, sale_id, amount, payment_method, created_at")
      .eq("sale_id", sale.id)
      .order("created_at", { ascending: false }),
  ]);

  if (customerResult.error) {
    throwSupabaseError(
      "sales.details-customer",
      customerResult.error,
      "Customer information for the sale could not be loaded. Please try again.",
    );
  }
  if (itemsResult.error) {
    throwSupabaseError(
      "sales.details-items",
      itemsResult.error,
      "Sale items could not be loaded. Please try again.",
    );
  }
  if (paymentsResult.error) {
    throwSupabaseError(
      "sales.details-payments",
      paymentsResult.error,
      "Sale payments could not be loaded. Please try again.",
    );
  }
  if (!customerResult.data) {
    return null;
  }

  const productIds = [
    ...new Set(itemsResult.data.map((item) => item.product_id)),
  ];
  const { data: products, error: productsError } =
    productIds.length > 0
      ? await supabase
          .from("products")
          .select("id, name, sku")
          .in("id", productIds)
      : { data: [], error: null };

  if (productsError) {
    throwSupabaseError(
      "sales.details-products",
      productsError,
      "Product information for the sale could not be loaded. Please try again.",
    );
  }

  const productsById = new Map(products.map((product) => [product.id, product]));

  const lineItems = itemsResult.data.map((item) => {
    const product = productsById.get(item.product_id);
    if (!product) {
      throw new Error("Product information for a sale item could not be loaded.");
    }

    return { ...item, product };
  });

  return {
    ...sale,
    customer: customerResult.data,
    items: lineItems,
    payments: paymentsResult.data,
    ...getSaleBalance(
      sale.total_amount,
      summarizePayments(paymentsResult.data).get(sale.id) ?? 0,
    ),
  };
}

export async function getCustomerSalesBalances(
  customerId: string,
): Promise<CustomerBalanceSummary | null> {
  const { supabase } = await requireSalesManager();

  if (!uuidPattern.test(customerId)) {
    return null;
  }

  const { data: sales, error } = await supabase
    .from("sales")
    .select(
      "id, transaction_number, customer_id, total_amount, status, user_id, created_at, updated_at",
    )
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });

  if (error) {
    throwSupabaseError(
      "sales.customer-balances",
      error,
      "Customer transaction balances could not be loaded. Please try again.",
    );
  }

  if (sales.length === 0) {
    return {
      sales: [],
      total_billed: 0,
      total_paid: 0,
      outstanding_balance: 0,
    };
  }

  const { data: payments, error: paymentsError } = await supabase
    .from("sale_payments")
    .select("sale_id, amount")
    .in("sale_id", sales.map((sale) => sale.id));

  if (paymentsError) {
    throwSupabaseError(
      "sales.customer-payment-totals",
      paymentsError,
      "Customer payment totals could not be loaded. Please try again.",
    );
  }

  const paymentsBySaleId = summarizePayments(payments);
  let totalBilledCents = 0;
  let totalPaidCents = 0;
  let totalOutstandingCents = 0;
  const records = sales.map((sale) => {
    const amountPaidCents = paymentsBySaleId.get(sale.id) ?? 0;
    totalBilledCents += amountToCents(sale.total_amount);
    totalPaidCents += amountPaidCents;
    totalOutstandingCents += outstandingCents(
      sale.total_amount,
      amountPaidCents,
    );

    return {
      ...sale,
      ...getSaleBalance(sale.total_amount, amountPaidCents),
    };
  });

  return {
    sales: records,
    total_billed: totalBilledCents / 100,
    total_paid: totalPaidCents / 100,
    outstanding_balance: totalOutstandingCents / 100,
  };
}

export async function getSaleCreationOptions(): Promise<{
  customers: SaleCustomerOption[];
  products: (Pick<ProductRow, "id" | "name" | "sku" | "unit_price"> & {
    stock_quantity: number;
  })[];
}> {
  const { supabase } = await requireSalesManager();
  const [customersResult, productsResult] = await Promise.all([
    supabase
      .from("customers")
      .select("id, name, email")
      .eq("status", "active")
      .order("name"),
    supabase
      .from("products")
      .select("id, name, sku, unit_price")
      .eq("status", "active")
      .order("name"),
  ]);

  if (customersResult.error) {
    throwSupabaseError(
      "sales.customer-options",
      customersResult.error,
      "Available customers could not be loaded. Please try again.",
    );
  }
  if (productsResult.error) {
    throwSupabaseError(
      "sales.product-options",
      productsResult.error,
      "Available products could not be loaded. Please try again.",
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
      "sales.inventory-options",
      inventoryError,
      "Available stock could not be loaded. Please try again.",
    );
  }

  const stockByProductId = new Map(
    inventory.map((item) => [item.product_id, item.stock_quantity]),
  );

  return {
    customers: customersResult.data,
    products: productsResult.data.flatMap((product) => {
      const stockQuantity = stockByProductId.get(product.id) ?? 0;
      return stockQuantity > 0
        ? [{ ...product, stock_quantity: stockQuantity }]
        : [];
    }),
  };
}
