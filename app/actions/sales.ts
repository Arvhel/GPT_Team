"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type {
  CustomerRow,
  Json,
  ProductRow,
  SaleItemRow,
  SaleRow,
  SaleStatus,
} from "@/utils/supabase/database.types";
import { throwSupabaseError } from "@/utils/supabase/action-errors";
import { requireSalesManager } from "@/utils/supabase/sales-access";

export type SaleRecord = SaleRow & {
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
  availableProducts: SaleLineItemProductOption[];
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

const saleStatuses = ["pending", "completed", "cancelled"] as const;
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const maxAmount = 9_999_999_999.99;

function isSaleStatus(value: string): value is SaleStatus {
  return saleStatuses.some((status) => status === value);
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
      "id, transaction_number, customer_id, salesperson_employee_id, total_amount, status, user_id, created_at, updated_at",
    )
    .order("created_at", { ascending: false });

  if (selectedStatus) {
    query = query.eq("status", selectedStatus);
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

  const [customersResult, salespeople] = await Promise.all([
    supabase
      .from("customers")
      .select("id, name, email, phone, address")
      .in("id", [...new Set(sales.map((sale) => sale.customer_id))]),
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

  const customersById = new Map(
    customersResult.data.map((customer) => [customer.id, customer]),
  );
  const salespeopleById = new Map(
    salespeople.map((salesperson) => [salesperson.id, salesperson]),
  );

  const records = sales.map((sale) => {
    const customer = customersById.get(sale.customer_id);
    if (!customer) {
      throw new Error("Customer information for a sale could not be loaded.");
    }

    return {
      ...sale,
      customer,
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
      "id, transaction_number, customer_id, salesperson_employee_id, total_amount, status, user_id, created_at, updated_at",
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

  const [customerResult, itemsResult, salespeople] = await Promise.all([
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
    sale.salesperson_employee_id
      ? getSalespeople(supabase, null, [sale.salesperson_employee_id])
      : Promise.resolve([]),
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
    availableProducts,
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
