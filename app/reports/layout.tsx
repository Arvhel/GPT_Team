import WorkspaceSidebar from "@/app/components/workspace-sidebar";
import "../dashboard/dashboard-theme.css";
import "./reports.css";

export default function ReportsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="workspace-module-shell reports-app">
      <WorkspaceSidebar active="reports" />
      <div className="workspace-module-content">{children}</div>
    </div>
  );
}
