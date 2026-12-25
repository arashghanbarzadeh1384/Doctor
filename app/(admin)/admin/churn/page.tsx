import { AdminMetricPage } from "@/components/admin/admin-metric-page";
export default function AdminChurnPage() {
  return (
    <AdminMetricPage
      title="نرخ ریزش اشتراک"
      endpoint="/api/admin/churn"
      metrics={[{ key: "churnPct", label: "نرخ ریزش اخیر" }]}
    />
  );
}
