"use server";

import { getReportsAccess } from "@/utils/supabase/reports-access";
import type {
  EmployeeJobHistoryReportRow,
  EmployeeReportRow,
  ProductMasterReportRow,
  ReportActionResult,
} from "@/app/reports/report-types";

type ReportsSupabase = Awaited<ReturnType<typeof getReportsAccess>>["supabase"];

const employeeFields =
  "id, employee_code, first_name, last_name, department_id, job_id, job_title, position, hire_date, separation_date, employment_type, employment_status, status";

function failed<T>(
  error: "forbidden" | "load-failed",
): ReportActionResult<T> {
  return { success: false, error };
}

async function loadEmployeeRows(
  supabase: ReportsSupabase,
  status?: "active",
): Promise<ReportActionResult<EmployeeReportRow[]>> {
  let query = supabase
    .from("employees")
    .select(employeeFields)
    .order("last_name")
    .order("first_name");

  if (status) {
    query = query.eq("status", status);
  }

  const { data: employees, error } = await query;
  if (error) {
    console.error("[reports.employees] Unable to load employee report data.", error);
    return failed("load-failed");
  }

  const departmentIds = [
    ...new Set(
      employees
        .map((employee) => employee.department_id)
        .filter((id): id is string => id !== null),
    ),
  ];
  const jobIds = [
    ...new Set(
      employees
        .map((employee) => employee.job_id)
        .filter((id): id is string => id !== null),
    ),
  ];
  const departmentNames = new Map<string, string>();
  const jobTitles = new Map<string, string>();

  if (departmentIds.length > 0) {
    const { data: departments, error: departmentError } = await supabase
      .from("departments")
      .select("id, name")
      .in("id", departmentIds);

    if (departmentError) {
      console.error(
        "[reports.employees] Unable to load department names.",
        departmentError,
      );
      return failed("load-failed");
    }

    for (const department of departments) {
      departmentNames.set(department.id, department.name);
    }
  }

  if (jobIds.length > 0) {
    const { data: jobs, error: jobError } = await supabase
      .from("jobs")
      .select("id, title")
      .in("id", jobIds);

    if (jobError) {
      console.error("[reports.employees] Unable to load job titles.", jobError);
      return failed("load-failed");
    }

    for (const job of jobs) {
      jobTitles.set(job.id, job.title);
    }
  }

  return {
    success: true,
    data: employees.map((employee) => {
      const name = [employee.first_name, employee.last_name]
        .filter(Boolean)
        .join(" ");

      return {
        id: employee.id,
        employee_code: employee.employee_code,
        name: name || "Unnamed employee",
        position:
          (employee.job_id ? jobTitles.get(employee.job_id) : null) ??
          employee.position ??
          employee.job_title,
        department_name: employee.department_id
          ? (departmentNames.get(employee.department_id) ?? null)
          : null,
        hire_date: employee.hire_date,
        separation_date: employee.separation_date,
        employment_type: employee.employment_type,
        employment_status: employee.employment_status,
        status: employee.status,
      };
    }),
  };
}

export async function getProductMasterReport(): Promise<
  ReportActionResult<ProductMasterReportRow[]>
> {
  const { supabase, permissions } = await getReportsAccess();
  if (!permissions.canViewProductMasterList) {
    return failed("forbidden");
  }

  const [productsResult, categoriesResult] = await Promise.all([
    supabase
      .from("products")
      .select("id, sku, name, category_id, unit_price, status")
      .order("name"),
    supabase.from("product_categories").select("id, name").order("name"),
  ]);

  if (productsResult.error) {
    console.error("[reports.products] Unable to load product report data.", productsResult.error);
    return failed("load-failed");
  }
  if (categoriesResult.error) {
    console.error("[reports.products] Unable to load product categories.", categoriesResult.error);
    return failed("load-failed");
  }

  const productIds = productsResult.data.map((product) => product.id);
  let inventoryByProductId = new Map<string, number>();
  if (productIds.length > 0) {
    const { data: inventory, error } = await supabase
      .from("product_inventory")
      .select("product_id, stock_quantity")
      .in("product_id", productIds);

    if (error) {
      console.error("[reports.products] Unable to load product inventory.", error);
      return failed("load-failed");
    }

    inventoryByProductId = new Map(
      inventory.map((item) => [item.product_id, item.stock_quantity]),
    );
  }

  const categoryNames = new Map(
    categoriesResult.data.map((category) => [category.id, category.name]),
  );

  return {
    success: true,
    data: productsResult.data.map((product) => ({
      ...product,
      category_name: product.category_id
        ? (categoryNames.get(product.category_id) ?? null)
        : null,
      stock_quantity: inventoryByProductId.get(product.id) ?? 0,
    })),
  };
}

export async function getActiveEmployeesReport(): Promise<
  ReportActionResult<EmployeeReportRow[]>
> {
  const { supabase, permissions } = await getReportsAccess();
  if (!permissions.canViewActiveEmployees) {
    return failed("forbidden");
  }

  return loadEmployeeRows(supabase, "active");
}

export async function getAllEmployeesReport(): Promise<
  ReportActionResult<EmployeeReportRow[]>
> {
  const { supabase, permissions } = await getReportsAccess();
  if (!permissions.canViewAllEmployees) {
    return failed("forbidden");
  }

  return loadEmployeeRows(supabase);
}

export async function getEmployeeJobHistoryReport(): Promise<
  ReportActionResult<EmployeeJobHistoryReportRow[]>
> {
  const { supabase, employeeId, permissions } = await getReportsAccess();
  if (!permissions.canViewEmployeeJobHistory) {
    return failed("forbidden");
  }

  let query = supabase
    .from("employee_job_history")
    .select(
      "id, employee_id, department_id, job_title, employment_type, effective_date, end_date",
    )
    .order("effective_date", { ascending: false });

  if (employeeId) {
    query = query.eq("employee_id", employeeId);
  }

  const { data: history, error } = await query;
  if (error) {
    console.error("[reports.job-history] Unable to load job history.", error);
    return failed("load-failed");
  }

  if (history.length === 0) {
    return { success: true, data: [] };
  }

  const employeeIds = [...new Set(history.map((record) => record.employee_id))];
  const departmentIds = [
    ...new Set(
      history
        .map((record) => record.department_id)
        .filter((id): id is string => id !== null),
    ),
  ];
  const [employeesResult, departmentsResult] = await Promise.all([
    supabase
      .from("employees")
      .select("id, employee_code, first_name, last_name")
      .in("id", employeeIds),
    departmentIds.length > 0
      ? supabase.from("departments").select("id, name").in("id", departmentIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (employeesResult.error) {
    console.error(
      "[reports.job-history] Unable to load employee names.",
      employeesResult.error,
    );
    return failed("load-failed");
  }
  if (departmentsResult.error) {
    console.error(
      "[reports.job-history] Unable to load department names.",
      departmentsResult.error,
    );
    return failed("load-failed");
  }

  const employeesById = new Map(
    employeesResult.data.map((employee) => [
      employee.id,
      {
        employee_code: employee.employee_code,
        name:
          [employee.first_name, employee.last_name].filter(Boolean).join(" ") ||
          "Unnamed employee",
      },
    ]),
  );
  const departmentNames = new Map(
    departmentsResult.data.map((department) => [department.id, department.name]),
  );

  return {
    success: true,
    data: history.map((record) => {
      const employee = employeesById.get(record.employee_id);

      return {
        id: record.id,
        employee_code: employee?.employee_code ?? null,
        employee_name: employee?.name ?? "Unnamed employee",
        job_title: record.job_title,
        department_name: record.department_id
          ? (departmentNames.get(record.department_id) ?? null)
          : null,
        employment_type: record.employment_type,
        effective_date: record.effective_date,
        end_date: record.end_date,
      };
    }),
  };
}
