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

export type ReportActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: "forbidden" | "load-failed" };

export type ReportData =
  | { kind: "products"; rows: ProductMasterReportRow[] }
  | { kind: "activeEmployees"; rows: EmployeeReportRow[] }
  | { kind: "allEmployees"; rows: EmployeeReportRow[] }
  | { kind: "jobHistory"; rows: EmployeeJobHistoryReportRow[] };

export type ReportKey = ReportData["kind"];
