import { StaffManagement } from "./staff-management";
import { ChangePasswordForm } from "@/components/auth/change-password-form";

export default function DashboardSettingsPage() {
  return <div className="space-y-6"><ChangePasswordForm /><StaffManagement /></div>;
}
