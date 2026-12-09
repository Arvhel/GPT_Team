import "./sales-management.css";
import "../dashboard/dashboard-theme.css";
import WorkspaceSidebar from "@/app/components/workspace-sidebar";

export default function SalesLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="workspace-module-shell">
      <WorkspaceSidebar active="sales" />
      <div className="workspace-module-content">{children}</div>
    </div>
  );
}
