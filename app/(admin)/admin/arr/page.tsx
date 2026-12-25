import { AdminMetricPage } from "@/components/admin/admin-metric-page";
export default function AdminArrPage() {
  return (
    <AdminMetricPage
      title="درآمد سالانهٔ تکرارشونده"
      endpoint="/api/admin/arr"
      metrics={[{ key: "arr", label: "ARR", currency: true }]}
    />
  );
}
