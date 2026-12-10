import type {
  EmploymentStatus,
  EmploymentType,
  EmployeeStatus,
  ProductStatus,
} from "@/utils/supabase/database.types";

export type ReportsPermissions = {
  canViewProductMasterList: boolean;
  canViewActiveEmployees: boolean;
  canViewAllEmployees: boolean;
  canViewEmployeeJobHistory: boolean;
  canViewTopCustomers: boolean;
  canViewTopProducts: boolean;
  canViewTopSales: boolean;
};

export const salesReportTopNOptions = [5, 10, 25, 50] as const;

export type SalesReportFilters = {
  startDate: string;
  endDate: string;
  topN: number;
};

export type ProductMasterReportRow = {
  id: string;
  sku: string;
  name: string;
  category_id: string | null;
  category_name: string | null;
  unit_price: number;
  stock_quantity: number;
  status: ProductStatus;
};

export type EmployeeReportRow = {
  id: string;
  employee_code: string | null;
  name: string;
  position: string;
  department_name: string | null;
  hire_date: string;
  separation_date: string | null;
  employment_type: EmploymentType;
  employment_status: EmploymentStatus;
  status: EmployeeStatus;
};

export type EmployeeJobHistoryReportRow = {
  id: string;
  employee_code: string | null;
  employee_name: string;
  job_title: string;
  department_name: string | null;
  employment_type: EmploymentType | null;
  effective_date: string;
  end_date: string | null;
};

export type TopCustomerReportRow = {
  customer_id: string;
  customer_name: string;
  completed_sales: number;
  revenue: number;
};

export type TopProductReportRow = {
  product_id: string;
  sku: string;
  product_name: string;
  quantity_sold: number;
  revenue: number;
};

export type TopSaleReportRow = {
  sale_id: string;
  transaction_number: string;
  customer_name: string;
  created_at: string;
  total_amount: number;
};

export type ReportActionResult<T> =
  | { success: true; data: T }
  | {
      success: false;
      error: "forbidden" | "invalid-input" | "load-failed";
    };

export type ReportData =
  | { kind: "products"; rows: ProductMasterReportRow[] }
  | { kind: "activeEmployees"; rows: EmployeeReportRow[] }
  | { kind: "allEmployees"; rows: EmployeeReportRow[] }
  | { kind: "jobHistory"; rows: EmployeeJobHistoryReportRow[] }
  | { kind: "topCustomers"; rows: TopCustomerReportRow[] }
  | { kind: "topProducts"; rows: TopProductReportRow[] }
  | { kind: "topSales"; rows: TopSaleReportRow[] };

export type ReportKey = ReportData["kind"];
