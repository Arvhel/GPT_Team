import "./products.css";
import "../dashboard/dashboard-theme.css";
import WorkspaceSidebar from "@/app/components/workspace-sidebar";

export default function ProductsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="workspace-module-shell">
      <WorkspaceSidebar active="products" />
      <div className="workspace-module-content">{children}</div>
    </div>
  );
}
