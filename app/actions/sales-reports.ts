"use server";

import { getSalesAccess } from "@/utils/supabase/sales-access";
import type {
  ReportActionResult,
  SalesReportFilters,
  TopCustomerReportRow,
  TopProductReportRow,
  TopSaleReportRow,
} from "@/app/reports/report-types";
import { salesReportTopNOptions } from "@/app/reports/report-types";

type SalesSupabase = Awaited<ReturnType<typeof getSalesAccess>>["supabase"];
type CompletedSale = {
  id: string;
  customer_id: string;
  total_amount: number;
};
type DateRangeBounds = {
  startInclusive: string;
  endExclusive: string;
};

const pageSize = 500;
const saleIdBatchSize = 200;

function failed<T>(
  error: "forbidden" | "invalid-input" | "load-failed",
): ReportActionResult<T> {
  return { success: false, error };
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function getDateRangeBounds(
  filters: SalesReportFilters | null | undefined,
): DateRangeBounds | null {
  if (
    !filters ||
    typeof filters !== "object" ||
    !validDate(filters.startDate) ||
    !validDate(filters.endDate) ||
    filters.startDate > filters.endDate ||
    !salesReportTopNOptions.some((option) => option === filters.topN)
  ) {
    return null;
  }

  const endExclusive = new Date(`${filters.endDate}T00:00:00.000Z`);
  endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);

  return {
    startInclusive: `${filters.startDate}T00:00:00.000Z`,
    endExclusive: endExclusive.toISOString(),
  };
}

async function loadCompletedSales(
  supabase: SalesSupabase,
  bounds: DateRangeBounds,
): Promise<ReportActionResult<CompletedSale[]>> {
  const sales: CompletedSale[] = [];

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from("sales")
      .select("id, customer_id, total_amount")
      .eq("status", "completed")
      .gte("created_at", bounds.startInclusive)
      .lt("created_at", bounds.endExclusive)
      .order("id")
      .range(offset, offset + pageSize - 1);

    if (error) {
      console.error(
        "[sales-reports.completed-sales] Unable to load completed sales.",
        error,
      );
      return failed("load-failed");
    }

    sales.push(...data);
    if (data.length < pageSize) {
      break;
    }
  }

  return { success: true, data: sales };
}

async function loadCustomerNames(
  supabase: SalesSupabase,
  customerIds: string[],
): Promise<ReportActionResult<Map<string, string>>> {
  if (customerIds.length === 0) {
    return { success: true, data: new Map() };
  }

  const { data, error } = await supabase
    .from("customers")
    .select("id, name")
    .in("id", customerIds);

  if (error) {
    console.error(
      "[sales-reports.customers] Unable to load customer names.",
      error,
    );
    return failed("load-failed");
  }
  if (data.length !== customerIds.length) {
    console.error(
      "[sales-reports.customers] Customer details are missing for completed sales.",
    );
    return failed("load-failed");
  }

  return {
    success: true,
    data: new Map(data.map((customer) => [customer.id, customer.name])),
  };
}

export async function getTopCustomersReport(
  filters: SalesReportFilters,
): Promise<ReportActionResult<TopCustomerReportRow[]>> {
  const { supabase, canManageSales } = await getSalesAccess();
  if (!canManageSales) {
    return failed("forbidden");
  }

  const bounds = getDateRangeBounds(filters);
  if (!bounds) {
    return failed("invalid-input");
  }

  const salesResult = await loadCompletedSales(supabase, bounds);
  if (!salesResult.success) {
    return salesResult;
  }

  const totalsByCustomer = new Map<
    string,
    { completed_sales: number; revenue_cents: number }
  >();
  for (const sale of salesResult.data) {
    const current = totalsByCustomer.get(sale.customer_id) ?? {
      completed_sales: 0,
      revenue_cents: 0,
    };
    current.completed_sales += 1;
    current.revenue_cents += Math.round(sale.total_amount * 100);
    totalsByCustomer.set(sale.customer_id, current);
  }

  const topCustomers = [...totalsByCustomer.entries()]
    .map(([customer_id, totals]) => ({ customer_id, ...totals }))
    .sort(
      (left, right) =>
        right.revenue_cents - left.revenue_cents ||
        right.completed_sales - left.completed_sales ||
        left.customer_id.localeCompare(right.customer_id),
    )
    .slice(0, filters.topN);
  const customerNamesResult = await loadCustomerNames(
    supabase,
    topCustomers.map((customer) => customer.customer_id),
  );

  if (!customerNamesResult.success) {
    return customerNamesResult;
  }

  const rows: TopCustomerReportRow[] = [];
  for (const customer of topCustomers) {
    const customerName = customerNamesResult.data.get(customer.customer_id);
    if (customerName === undefined) {
      console.error(
        "[sales-reports.customers] A ranked customer name is unavailable.",
      );
      return failed("load-failed");
    }

    rows.push({
      customer_id: customer.customer_id,
      customer_name: customerName,
      completed_sales: customer.completed_sales,
      revenue: customer.revenue_cents / 100,
    });
  }

  return { success: true, data: rows };
}

export async function getTopProductsReport(
  filters: SalesReportFilters,
): Promise<ReportActionResult<TopProductReportRow[]>> {
  const { supabase, canManageSales } = await getSalesAccess();
  if (!canManageSales) {
    return failed("forbidden");
  }

  const bounds = getDateRangeBounds(filters);
  if (!bounds) {
    return failed("invalid-input");
  }

  const salesResult = await loadCompletedSales(supabase, bounds);
  if (!salesResult.success) {
    return salesResult;
  }
  if (salesResult.data.length === 0) {
    return { success: true, data: [] };
  }

  const totalsByProduct = new Map<
    string,
    { quantity_sold: number; revenue_cents: number }
  >();
  const saleIds = salesResult.data.map((sale) => sale.id);

  for (
    let batchStart = 0;
    batchStart < saleIds.length;
    batchStart += saleIdBatchSize
  ) {
    const saleIdBatch = saleIds.slice(
      batchStart,
      batchStart + saleIdBatchSize,
    );

    for (let offset = 0; ; offset += pageSize) {
      const { data: items, error } = await supabase
        .from("sale_items")
        .select("id, product_id, quantity, subtotal")
        .in("sale_id", saleIdBatch)
        .order("id")
        .range(offset, offset + pageSize - 1);

      if (error) {
        console.error(
          "[sales-reports.product-sales] Unable to load completed sale items.",
          error,
        );
        return failed("load-failed");
      }

      for (const item of items) {
        const current = totalsByProduct.get(item.product_id) ?? {
          quantity_sold: 0,
          revenue_cents: 0,
        };
        current.quantity_sold += item.quantity;
        current.revenue_cents += Math.round(item.subtotal * 100);
        totalsByProduct.set(item.product_id, current);
      }

      if (items.length < pageSize) {
        break;
      }
    }
  }

  const topProducts = [...totalsByProduct.entries()]
    .map(([product_id, totals]) => ({ product_id, ...totals }))
    .sort(
      (left, right) =>
        right.revenue_cents - left.revenue_cents ||
        right.quantity_sold - left.quantity_sold ||
        left.product_id.localeCompare(right.product_id),
    )
    .slice(0, filters.topN);

  if (topProducts.length === 0) {
    return { success: true, data: [] };
  }

  const productIds = topProducts.map((product) => product.product_id);
  const { data: products, error } = await supabase
    .from("products")
    .select("id, sku, name")
    .in("id", productIds);

  if (error) {
    console.error(
      "[sales-reports.products] Unable to load product names.",
      error,
    );
    return failed("load-failed");
  }
  if (products.length !== productIds.length) {
    console.error(
      "[sales-reports.products] Product details are missing for completed sale items.",
    );
    return failed("load-failed");
  }

  const productsById = new Map(
    products.map((product) => [product.id, product]),
  );

  const rows: TopProductReportRow[] = [];
  for (const product of topProducts) {
    const details = productsById.get(product.product_id);
    if (!details) {
      console.error(
        "[sales-reports.products] A ranked product detail is unavailable.",
      );
      return failed("load-failed");
    }

    rows.push({
      product_id: product.product_id,
      sku: details.sku,
      product_name: details.name,
      quantity_sold: product.quantity_sold,
      revenue: product.revenue_cents / 100,
    });
  }

  return { success: true, data: rows };
}

export async function getTopSalesReport(
  filters: SalesReportFilters,
): Promise<ReportActionResult<TopSaleReportRow[]>> {
  const { supabase, canManageSales } = await getSalesAccess();
  if (!canManageSales) {
    return failed("forbidden");
  }

  const bounds = getDateRangeBounds(filters);
  if (!bounds) {
    return failed("invalid-input");
  }

  const { data: sales, error } = await supabase
    .from("sales")
    .select("id, transaction_number, customer_id, created_at, total_amount")
    .eq("status", "completed")
    .gte("created_at", bounds.startInclusive)
    .lt("created_at", bounds.endExclusive)
    .order("total_amount", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id")
    .range(0, filters.topN - 1);

  if (error) {
    console.error("[sales-reports.top-sales] Unable to load sales.", error);
    return failed("load-failed");
  }

  const customerIds = [...new Set(sales.map((sale) => sale.customer_id))];
  const customerNamesResult = await loadCustomerNames(supabase, customerIds);
  if (!customerNamesResult.success) {
    return customerNamesResult;
  }

  const rows: TopSaleReportRow[] = [];
  for (const sale of sales) {
    const customerName = customerNamesResult.data.get(sale.customer_id);
    if (customerName === undefined) {
      console.error(
        "[sales-reports.top-sales] A sale's customer name is unavailable.",
      );
      return failed("load-failed");
    }

    rows.push({
      sale_id: sale.id,
      transaction_number: sale.transaction_number,
      customer_name: customerName,
      created_at: sale.created_at,
      total_amount: sale.total_amount,
    });
  }

  return {
    success: true,
    data: rows,
  };
}
