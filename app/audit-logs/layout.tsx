import WorkspaceSidebar from "@/app/components/workspace-sidebar";
import { requireSuperadmin } from "@/utils/supabase/superadmin-access";
import "../dashboard/dashboard-theme.css";
import "../reports/reports.css";
import "./audit-logs.css";

export default async function AuditLogsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireSuperadmin();

  return (
    <div className="workspace-module-shell reports-app audit-logs-app">
      <WorkspaceSidebar active="audit-logs" isSuperadmin />
      <div className="workspace-module-content">{children}</div>
    </div>
  );
}
