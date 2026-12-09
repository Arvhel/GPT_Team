"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type {
  CustomerRow,
  Json,
  ProductRow,
  SaleItemRow,
  SaleLifecycleEvent,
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
    salesperson: SaleSalespersonOption | null;
  };

export type SaleLineItem = SaleItemRow & {
  product: Pick<ProductRow, "id" | "name" | "sku">;
};

export type SaleDetails = SaleRecord & {
  items: SaleLineItem[];
  payments: Pick<
    SalePaymentRow,
    "id" | "amount" | "payment_method" | "payment_date" | "created_at"
  >[];
  lifecycleEvents: SaleLifecycleEvent[];
  availableProducts: SaleLineItemProductOption[];
};

export type CustomerSaleBalance = Omit<SaleRow, "salesperson_employee_id"> &
  SaleBalance;

export type CustomerBalanceSummary = {
  sales: CustomerSaleBalance[];
  total_billed: number;
  total_paid: number;
  outstanding_balance: number;
};

export type SaleLineItemProductOption = Pick<
  ProductRow,
  "id" | "name" | "sku"
> & {
  unit_price: number;
};

export type SaleLineItemMutationResult =
  | { success: true; message: string }
  | { success: false; message: string };

export type SaleCustomerOption = Pick<
  CustomerRow,
  "id" | "name" | "email"
>;

export type SaleSalespersonOption = {
  id: string;
  full_name: string;
  email: string | null;
};

type SalesSupabase = Awaited<ReturnType<typeof requireSalesManager>>["supabase"];

const saleStatuses = [
  "pending",
  "completed",
  "cancelled",
  "deleted",
] as const satisfies readonly SaleStatus[];
const mutableSaleStatuses = [
  "pending",
  "completed",
  "cancelled",
] as const satisfies readonly SaleStatus[];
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

function isMutableSaleStatus(
  value: string,
): value is Exclude<SaleStatus, "deleted"> {
  return mutableSaleStatuses.some((status) => status === value);
}

function isSalePaymentMethod(value: string): value is SalePaymentMethod {
  return paymentMethods.some((method) => method === value);
}

function isValidPaymentDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsedDate = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(parsedDate.getTime()) &&
    parsedDate.toISOString().slice(0, 10) === value
  );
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

async function getSalespeople(
  supabase: SalesSupabase,
  search: string | null = null,
  employeeIds: string[] | null = null,
): Promise<SaleSalespersonOption[]> {
  const { data, error } = await supabase.rpc("get_salespeople", {
    p_search: search,
    p_employee_ids: employeeIds,
  });

  if (error) {
    throwSupabaseError(
      "sales.salespeople",
      error,
      "Salespeople could not be loaded. Please try again.",
    );
  }

  return data;
}

async function getSaleLineItemProducts(
  supabase: SalesSupabase,
  saleCreatedAt: string,
): Promise<SaleLineItemProductOption[]> {
  const { data: products, error } = await supabase
    .from("products")
    .select("id, name, sku")
    .eq("status", "active")
    .order("name");

  if (error) {
    throwSupabaseError(
      "sales.line-item-products",
      error,
      "Available products could not be loaded. Please try again.",
    );
  }

  if (products.length === 0) {
    return [];
  }

  const { data: prices, error: pricesError } = await supabase.rpc(
    "get_product_prices_as_of",
    {
      p_product_ids: products.map((product) => product.id),
      p_as_of_date: saleCreatedAt,
    },
  );

  if (pricesError) {
    throwSupabaseError(
      "sales.line-item-prices",
      pricesError,
      "Product prices for this sale could not be loaded. Please try again.",
    );
  }

  const pricesByProductId = new Map(
    prices.map((price) => [price.product_id, price.unit_price]),
  );

  return products.map((product) => {
    const unitPrice = pricesByProductId.get(product.id);
    if (unitPrice === undefined) {
      throw new Error("A product price for this sale could not be loaded.");
    }

    return { ...product, unit_price: unitPrice };
  });
}

function parseSaleLineItemForm(formData: FormData) {
  const productId = formData.get("productId");
  const rawQuantity = formData.get("quantity");
  if (
    typeof productId !== "string" ||
    !uuidPattern.test(productId) ||
    typeof rawQuantity !== "string" ||
    !/^[1-9]\d*$/.test(rawQuantity)
  ) {
    return null;
  }

  const quantity = Number(rawQuantity);
  if (!Number.isSafeInteger(quantity) || quantity > 2_147_483_647) {
    return null;
  }

  return { productId, quantity };
}

function saleLineItemMutationError(
  error: { code: string; message: string },
  operation: "add" | "update" | "delete",
): SaleLineItemMutationResult {
  const message = error.message.toLowerCase();
  if (error.code === "42501") {
    return {
      success: false,
      message: "You do not have permission to change sale line items.",
    };
  }
  if (message.includes("only pending sales")) {
    return {
      success: false,
      message: "Line items can only be changed while the sale is pending.",
    };
  }
  if (message.includes("insufficient stock")) {
    return {
      success: false,
      message: "There is not enough stock for the requested quantity.",
    };
  }
  if (message.includes("stock information")) {
    return {
      success: false,
      message: "Stock information is unavailable for a selected product.",
    };
  }
  if (message.includes("transaction date is unavailable")) {
    return {
      success: false,
      message: "A price for this product is unavailable on the transaction date.",
    };
  }
  if (message.includes("stock amount") || message.includes("stock quantity")) {
    return {
      success: false,
      message: "The stock balance cannot be updated because it exceeds the supported amount.",
    };
  }
  if (message.includes("no more than 100 line items")) {
    return {
      success: false,
      message: "A sale cannot contain more than 100 line items.",
    };
  }
  if (error.code === "22003" || message.includes("sale total exceeds")) {
    return {
      success: false,
      message: "The updated sale total exceeds the supported amount.",
    };
  }
  if (error.code === "22023") {
    return {
      success: false,
      message: "Select an active product and enter a positive whole-number quantity.",
    };
  }

  console.error(`[sales.line-item.${operation}] Supabase request failed.`, error);
  return {
    success: false,
    message: `The line item could not be ${operation === "add" ? "added" : operation === "update" ? "updated" : "deleted"}. Please try again.`,
  };
}

export async function createSaleTransaction(
  customerId: string,
  salespersonEmployeeId: string,
  items: Array<{ productId: string; quantity: number; unitPrice: number }>,
) {
  const { supabase } = await requireSalesManager();

  if (
    !uuidPattern.test(customerId) ||
    !uuidPattern.test(salespersonEmployeeId) ||
    !validateSaleItems(items)
  ) {
    throw new Error(
      "Choose an active customer, an active salesperson, and valid products and quantities.",
    );
  }

  const { data: saleId, error } = await supabase.rpc(
    "create_sale_transaction",
    {
      p_customer_id: customerId,
      p_salesperson_employee_id: salespersonEmployeeId,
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
            : error.message.includes("active salesperson")
              ? "Select an active salesperson and try again."
            : "The sale could not be created. Please try again.";
    throw new Error(userMessage);
  }

  if (!saleId) {
    throw new Error("The sale could not be created.");
  }

  revalidatePath("/sales");
  revalidatePath(`/sales/${saleId}`);
  redirect("/sales?message=created");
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
  const rawPaymentDate = formData.get("payment_date");
  const amountText = typeof rawAmount === "string" ? rawAmount.trim() : "";
  const paymentMethod =
    typeof rawPaymentMethod === "string" ? rawPaymentMethod : "";
  const paymentDate =
    typeof rawPaymentDate === "string" ? rawPaymentDate : "";

  if (
    !decimalAmountPattern.test(amountText) ||
    !isSalePaymentMethod(paymentMethod) ||
    !isValidPaymentDate(paymentDate)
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
      p_payment_date: paymentDate,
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
    if (message.includes("deleted sales")) {
      redirect(`${paymentPath}?error=sale-deleted`);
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

  if (!uuidPattern.test(saleId) || !isMutableSaleStatus(status)) {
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
    if (error.message.includes("at least one line item")) {
      throw new Error("Add at least one line item before completing this sale.");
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

function revalidateSaleLifecyclePaths(saleId: string) {
  revalidatePath("/sales");
  revalidatePath(`/sales/${saleId}`);
  revalidatePath("/customers");
  revalidatePath("/customers/[id]", "page");
  revalidatePath("/reports");
}

export async function softDeleteSale(saleId: string) {
  const { supabase } = await requireSalesManager();

  if (!uuidPattern.test(saleId)) {
    redirect("/sales?error=invalid-input");
  }

  const { data: deletedSaleId, error } = await supabase.rpc(
    "soft_delete_sale",
    { p_sale_id: saleId },
  );

  if (error) {
    console.error("[sales.soft-delete] Supabase request failed.", error);
    const message = error.message.toLowerCase();
    if (message.includes("already deleted")) {
      redirect(`/sales/${saleId}?error=sale-already-deleted`);
    }
    if (message.includes("not authorized")) {
      redirect("/sales?error=forbidden");
    }
    redirect(`/sales/${saleId}?error=sale-action-failed`);
  }

  if (!deletedSaleId) {
    redirect("/sales?error=not-found");
  }

  revalidateSaleLifecyclePaths(saleId);
  redirect(`/sales/${saleId}?message=sale-deleted`);
}

export async function restoreSale(saleId: string) {
  const { supabase } = await requireSalesManager();

  if (!uuidPattern.test(saleId)) {
    redirect("/sales?error=invalid-input");
  }

  const { data: restoredSaleId, error } = await supabase.rpc("restore_sale", {
    p_sale_id: saleId,
  });

  if (error) {
    console.error("[sales.restore] Supabase request failed.", error);
    const message = error.message.toLowerCase();
    if (message.includes("not enough stock")) {
      redirect(`/sales/${saleId}?error=restore-insufficient-stock`);
    }
    if (message.includes("not deleted")) {
      redirect(`/sales/${saleId}?error=sale-not-deleted`);
    }
    if (message.includes("not authorized")) {
      redirect("/sales?error=forbidden");
    }
    redirect(`/sales/${saleId}?error=sale-action-failed`);
  }

  if (!restoredSaleId) {
    redirect("/sales?error=not-found");
  }

  revalidateSaleLifecyclePaths(saleId);
  redirect(`/sales/${saleId}?message=sale-restored`);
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
  let matchingCustomerIds: string[] = [];
  let matchingSalespersonIds: string[] = [];
  let searchPattern = "";

  if (search) {
    const escapedSearch = search
      .replaceAll("\\", "\\\\")
      .replaceAll('"', '\\"')
      .replaceAll("%", "\\%")
      .replaceAll("_", "\\_");
    searchPattern = `"%${escapedSearch}%"`;
    const [customerResult, matchingSalespeople] = await Promise.all([
      supabase
        .from("customers")
        .select("id")
        .or(
          `name.ilike.${searchPattern},email.ilike.${searchPattern}`,
        ),
      getSalespeople(supabase, search),
    ]);

    if (customerResult.error) {
      throwSupabaseError(
        "sales.search-customers",
        customerResult.error,
        "Sales could not be searched. Please try again.",
      );
    }

    matchingCustomerIds = customerResult.data.map((customer) => customer.id);
    matchingSalespersonIds = matchingSalespeople.map(
      (salesperson) => salesperson.id,
    );
  }

  let query = supabase
    .from("sales")
    .select(
      "id, transaction_number, customer_id, salesperson_employee_id, total_amount, status, deleted_at, deleted_by, status_before_delete, restored_at, restored_by, user_id, created_at, updated_at",
    )
    .order("created_at", { ascending: false });

  if (selectedStatus) {
    query = query.eq("status", selectedStatus);
  } else {
    query = query.neq("status", "deleted");
  }

  if (search) {
    const searchFilters = [
      `transaction_number.ilike.${searchPattern}`,
      `status.ilike.${searchPattern}`,
    ];
    if (matchingCustomerIds.length > 0) {
      searchFilters.push(`customer_id.in.(${matchingCustomerIds.join(",")})`);
    }
    if (matchingSalespersonIds.length > 0) {
      searchFilters.push(
        `salesperson_employee_id.in.(${matchingSalespersonIds.join(",")})`,
      );
    }
    query = query.or(searchFilters.join(","));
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

  const [customersResult, paymentsResult, salespeople] = await Promise.all([
    supabase
      .from("customers")
      .select("id, name, email, phone, address")
      .in("id", [...new Set(sales.map((sale) => sale.customer_id))]),
    supabase
      .from("sale_payments")
      .select("sale_id, amount")
      .in("sale_id", sales.map((sale) => sale.id)),
    getSalespeople(
      supabase,
      null,
      [
        ...new Set(
          sales
            .map((sale) => sale.salesperson_employee_id)
            .filter((id): id is string => id !== null),
        ),
      ],
    ),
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
  const salespeopleById = new Map(
    salespeople.map((salesperson) => [salesperson.id, salesperson]),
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
      salesperson: sale.salesperson_employee_id
        ? (salespeopleById.get(sale.salesperson_employee_id) ?? null)
        : null,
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
      "id, transaction_number, customer_id, salesperson_employee_id, total_amount, status, deleted_at, deleted_by, status_before_delete, restored_at, restored_by, user_id, created_at, updated_at",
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

  const [
    customerResult,
    itemsResult,
    paymentsResult,
    salespeople,
    lifecycleEventsResult,
  ] =
    await Promise.all([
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
        .select(
          "id, sale_id, amount, payment_method, payment_date, created_at",
        )
        .eq("sale_id", sale.id)
        .order("created_at", { ascending: false }),
      sale.salesperson_employee_id
        ? getSalespeople(supabase, null, [sale.salesperson_employee_id])
        : Promise.resolve([]),
      supabase.rpc("get_sale_lifecycle_events", { p_sale_id: sale.id }),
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
  if (lifecycleEventsResult.error) {
    throwSupabaseError(
      "sales.details-lifecycle-events",
      lifecycleEventsResult.error,
      "Sale audit history could not be loaded. Please try again.",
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
  const availableProducts =
    sale.status === "pending"
      ? await getSaleLineItemProducts(supabase, sale.created_at)
      : [];

  return {
    ...sale,
    customer: customerResult.data,
    salesperson: salespeople[0] ?? null,
    items: lineItems,
    payments: paymentsResult.data,
    lifecycleEvents: lifecycleEventsResult.data,
    availableProducts,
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
      "id, transaction_number, customer_id, total_amount, status, deleted_at, deleted_by, status_before_delete, restored_at, restored_by, user_id, created_at, updated_at",
    )
    .eq("customer_id", customerId)
    .neq("status", "deleted")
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

export async function addSaleLineItem(
  saleId: string,
  formData: FormData,
): Promise<SaleLineItemMutationResult> {
  const { supabase } = await requireSalesManager();
  const lineItem = parseSaleLineItemForm(formData);
  if (!uuidPattern.test(saleId) || !lineItem) {
    return {
      success: false,
      message: "Choose a product and enter a positive whole-number quantity.",
    };
  }

  const { data, error } = await supabase.rpc("save_sale_line_item", {
    p_sale_id: saleId,
    p_sale_item_id: null,
    p_product_id: lineItem.productId,
    p_quantity: lineItem.quantity,
  });

  if (error) {
    return saleLineItemMutationError(error, "add");
  }
  if (!data) {
    return {
      success: false,
      message: "The sale could not be found. Refresh and try again.",
    };
  }

  revalidatePath("/sales");
  revalidatePath(`/sales/${saleId}`);
  return { success: true, message: "Line item added successfully." };
}

export async function updateSaleLineItem(
  saleId: string,
  saleItemId: string,
  formData: FormData,
): Promise<SaleLineItemMutationResult> {
  const { supabase } = await requireSalesManager();
  const lineItem = parseSaleLineItemForm(formData);
  if (
    !uuidPattern.test(saleId) ||
    !uuidPattern.test(saleItemId) ||
    !lineItem
  ) {
    return {
      success: false,
      message: "Choose a product and enter a positive whole-number quantity.",
    };
  }

  const { data, error } = await supabase.rpc("save_sale_line_item", {
    p_sale_id: saleId,
    p_sale_item_id: saleItemId,
    p_product_id: lineItem.productId,
    p_quantity: lineItem.quantity,
  });

  if (error) {
    return saleLineItemMutationError(error, "update");
  }
  if (!data) {
    return {
      success: false,
      message: "The sale or line item could not be found. Refresh and try again.",
    };
  }

  revalidatePath("/sales");
  revalidatePath(`/sales/${saleId}`);
  return { success: true, message: "Line item updated successfully." };
}

export async function deleteSaleLineItem(
  saleId: string,
  saleItemId: string,
): Promise<SaleLineItemMutationResult> {
  const { supabase } = await requireSalesManager();
  if (!uuidPattern.test(saleId) || !uuidPattern.test(saleItemId)) {
    return {
      success: false,
      message: "The sale or line item is invalid. Refresh and try again.",
    };
  }

  const { data, error } = await supabase.rpc("delete_sale_line_item", {
    p_sale_id: saleId,
    p_sale_item_id: saleItemId,
  });

  if (error) {
    return saleLineItemMutationError(error, "delete");
  }
  if (!data) {
    return {
      success: false,
      message: "The sale or line item could not be found. Refresh and try again.",
    };
  }

  revalidatePath("/sales");
  revalidatePath(`/sales/${saleId}`);
  return { success: true, message: "Line item deleted successfully." };
}

export async function getSaleCreationOptions(): Promise<{
  customers: SaleCustomerOption[];
  salespeople: SaleSalespersonOption[];
  products: (Pick<ProductRow, "id" | "name" | "sku" | "unit_price"> & {
    stock_quantity: number;
  })[];
}> {
  const { supabase } = await requireSalesManager();
  const [customersResult, productsResult, salespeople] = await Promise.all([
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
    getSalespeople(supabase),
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
    salespeople,
    products: productsResult.data.flatMap((product) => {
      const stockQuantity = stockByProductId.get(product.id) ?? 0;
      return stockQuantity > 0
        ? [{ ...product, stock_quantity: stockQuantity }]
        : [];
    }),
  };
}
