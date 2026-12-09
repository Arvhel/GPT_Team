import ReportCenter from "@/app/reports/report-center";
import { getReportsAccess } from "@/utils/supabase/reports-access";

export default async function ReportsPage() {
  const { permissions } = await getReportsAccess();

  return <ReportCenter permissions={permissions} />;
}
