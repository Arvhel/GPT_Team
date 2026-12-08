import Link from "next/link";
import { createClient } from "@/utils/supabase/server";
import WorkspaceSidebar from "@/app/components/workspace-sidebar";
import "./dashboard-theme.css";

type DashboardPageProps = {
  searchParams: Promise<{
    message?: string;
  }>;
};

const dashboardModules = [
  {
    key: "people",
    href: "/people",
    label: "People & HR",
    description: "Employee records and team information",
    permission: "employees",
    icon: "✳",
  },
  {
    key: "customers",
    href: "/customers",
    label: "Customers",
    description: "Customer relationships and account details",
    permission: "customers",
    icon: "◎",
  },
  {
    key: "sales",
    href: "/sales",
    label: "Sales",
    description: "Orders and sales activity",
    permission: "sales",
    icon: "↗",
  },
  {
    key: "products",
    href: "/products",
    label: "Products",
    description: "Product catalog and inventory",
    permission: "products",
    icon: "◇",
  },
] as const;

export default async function DashboardPage({
  searchParams,
}: DashboardPageProps) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error) {
    console.error("[dashboard] Unable to verify the current user.", error);
    throw new Error("Unable to verify your account. Please try again.");
  }

  if (!data.user) {
    throw new Error("The dashboard requires an authenticated user.");
  }

  const [
    { data: canManageEmployees, error: employeesPermissionError },
    { data: canManageCustomers, error: customersPermissionError },
    { data: canManageSales, error: salesPermissionError },
    { data: canManageProducts, error: productsPermissionError },
  ] = await Promise.all([
    supabase.rpc("is_hr_admin"),
    supabase.rpc("is_customer_manager"),
    supabase.rpc("is_sales_manager"),
    supabase.rpc("is_product_manager"),
  ]);

  const permissionError =
    employeesPermissionError ??
    customersPermissionError ??
    salesPermissionError ??
    productsPermissionError;
  const dashboardWarnings: string[] = [];

  if (permissionError) {
    console.error("[dashboard] Unable to check workspace permissions.", permissionError);
    dashboardWarnings.push("Workspace access could not be checked.");
  }

  const metrics = [];

  if (!permissionError && canManageEmployees) {
    const { count, error: metricError } = await supabase
      .from("employees")
      .select("id", { count: "exact", head: true });
    if (metricError) {
      console.error("[dashboard] Unable to load employee metrics.", metricError);
      dashboardWarnings.push("Employee metrics could not be loaded.");
    } else {
      metrics.push({ key: "people", label: "Employees", value: count ?? 0, icon: "✳" });
    }
  }

  if (!permissionError && canManageCustomers) {
    const { count, error: metricError } = await supabase
      .from("customers")
      .select("id", { count: "exact", head: true })
      .eq("status", "active");
    if (metricError) {
      console.error("[dashboard] Unable to load customer metrics.", metricError);
      dashboardWarnings.push("Customer metrics could not be loaded.");
    } else {
      metrics.push({ key: "customers", label: "Active customers", value: count ?? 0, icon: "◎" });
    }
  }

  if (!permissionError && canManageSales) {
    const { count, error: metricError } = await supabase
      .from("sales")
      .select("id", { count: "exact", head: true })
      .eq("status", "completed");
    if (metricError) {
      console.error("[dashboard] Unable to load sales metrics.", metricError);
      dashboardWarnings.push("Sales metrics could not be loaded.");
    } else {
      metrics.push({ key: "sales", label: "Completed sales", value: count ?? 0, icon: "↗" });
    }
  }

  if (!permissionError && canManageProducts) {
    const { count, error: metricError } = await supabase
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("status", "active");
    if (metricError) {
      console.error("[dashboard] Unable to load product metrics.", metricError);
      dashboardWarnings.push("Product metrics could not be loaded.");
    } else {
      metrics.push({ key: "products", label: "Active products", value: count ?? 0, icon: "◇" });
    }
  }

  const permissions = {
    employees: canManageEmployees,
    customers: canManageCustomers,
    sales: canManageSales,
    products: canManageProducts,
  };
  const availableModules = permissionError
    ? []
    : dashboardModules.filter((module) => permissions[module.permission]);
  const initials = (data.user.email ?? "H").charAt(0).toUpperCase();

  return (
    <main className="dashboard-shell">
      <WorkspaceSidebar active="overview" />

      <section className="dashboard-main">
        <header className="dashboard-page-header">
          <div>
            <p className="dashboard-breadcrumb">WORKSPACE <span>/</span> OVERVIEW</p>
            <h1>Dashboard</h1>
          </div>
          <div className="dashboard-header-user">
            <span className="dashboard-status-dot" aria-hidden="true" />
            <span>Workspace online</span>
            <span className="dashboard-avatar dashboard-header-avatar">{initials}</span>
          </div>
        </header>

        <div className="dashboard-content">
          <section className="dashboard-welcome-banner" aria-labelledby="dashboard-welcome-title">
            <div className="dashboard-welcome-copy">
              <p className="dashboard-eyebrow">YOUR HOPE WORKSPACE</p>
              <h2 id="dashboard-welcome-title">Welcome back.</h2>
              <p>Here’s a clear view of the work moving your team forward.</p>
            </div>
            <div className="dashboard-welcome-art" aria-hidden="true">
              <span className="dashboard-art-ring dashboard-art-ring-one" />
              <span className="dashboard-art-ring dashboard-art-ring-two" />
              <span className="dashboard-art-mark">H</span>
            </div>
          </section>

          {params.message === "password-updated" && (
            <p className="form-message form-notice" role="status">
              Your password was updated.
            </p>
          )}
          {dashboardWarnings.length > 0 && (
            <p className="dashboard-data-warning" role="status">
              Some dashboard information is temporarily unavailable. Please refresh or contact your administrator.
            </p>
          )}

          <section className="dashboard-section" aria-labelledby="dashboard-metrics-title">
            <div className="dashboard-section-heading">
              <div>
                <p className="dashboard-section-kicker">AT A GLANCE</p>
                <h2 id="dashboard-metrics-title">Your workspace</h2>
              </div>
              <span className="dashboard-live-label"><i /> Live data</span>
            </div>
            {metrics.length > 0 ? (
              <div className="dashboard-metrics">
                {metrics.map((metric) => (
                  <article className={`dashboard-metric-card metric-${metric.key}`} key={metric.key}>
                    <span className="dashboard-metric-icon" aria-hidden="true">{metric.icon}</span>
                    <span className="dashboard-metric-label">{metric.label}</span>
                    <strong>{metric.value.toLocaleString()}</strong>
                    <small>Current total</small>
                  </article>
                ))}
              </div>
            ) : (
              <p className="dashboard-empty-access">
                No management metrics are available for this account yet. Ask your administrator about workspace access.
              </p>
            )}
          </section>

          <section className="dashboard-section dashboard-actions-section" aria-labelledby="dashboard-actions-title">
            <div className="dashboard-section-heading">
              <div>
                <p className="dashboard-section-kicker">GET THINGS DONE</p>
                <h2 id="dashboard-actions-title">Quick actions</h2>
              </div>
              <span className="dashboard-actions-count">{availableModules.length} available</span>
            </div>
            {availableModules.length > 0 ? (
              <nav className="dashboard-quick-actions" aria-label="Quick actions">
                {availableModules.map((module) => (
                  <Link className="dashboard-action-card" href={module.href} key={module.key}>
                    <span className={`dashboard-action-icon action-${module.key}`} aria-hidden="true">
                      {module.icon}
                    </span>
                    <span className="dashboard-action-copy">
                      <strong>{module.label}</strong>
                      <small>{module.description}</small>
                    </span>
                    <span className="dashboard-action-arrow" aria-hidden="true">↗</span>
                  </Link>
                ))}
              </nav>
            ) : (
              <p className="dashboard-empty-access">
                Your assigned records remain available from the main navigation.
              </p>
            )}
          </section>

          <footer className="dashboard-footer">
            <span>HOPE, INC. <i>·</i> ONE SHARED WORKSPACE</span>
            <span>Signed in as <strong>{data.user.email}</strong></span>
          </footer>
        </div>
      </section>
    </main>
  );
}
