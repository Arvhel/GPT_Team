import WorkspaceSidebar from "@/app/components/workspace-sidebar";
import { getSuperadminAccess } from "@/utils/supabase/superadmin-access";
import "../dashboard/dashboard-theme.css";
import "./reports.css";

export default async function ReportsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { isSuperadmin } = await getSuperadminAccess();

  return (
    <div className="workspace-module-shell reports-app">
      <WorkspaceSidebar active="reports" isSuperadmin={isSuperadmin} />
      <div className="workspace-module-content">{children}</div>
    </div>
  );
}
