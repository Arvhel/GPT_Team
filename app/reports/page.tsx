import ReportCenter from "@/app/reports/report-center";
import { getReportsAccess } from "@/utils/supabase/reports-access";

export default async function ReportsPage() {
  const { permissions } = await getReportsAccess();
  const today = new Date();
  const defaultEndDate = today.toISOString().slice(0, 10);
  const defaultStartDate = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1),
  )
    .toISOString()
    .slice(0, 10);

  return (
    <ReportCenter
      defaultEndDate={defaultEndDate}
      defaultStartDate={defaultStartDate}
      permissions={permissions}
    />
  );
}
