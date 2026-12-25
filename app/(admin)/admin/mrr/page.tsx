import { AdminMetricPage } from "@/components/admin/admin-metric-page";
export default function AdminMrrPage() {
  return (
    <AdminMetricPage
      title="درآمد ماهانهٔ تکرارشونده"
      endpoint="/api/admin/mrr"
      metrics={[
        { key: "mrr", label: "MRR", currency: true },
        { key: "arr", label: "ARR", currency: true },
      ]}
    />
  );
}
