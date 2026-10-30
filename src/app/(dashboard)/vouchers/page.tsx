import { PermissionGuard } from "@/components/auth/permission-guard";
import { permissions } from "@/lib/auth/permissions";
import { VouchersView } from "./components/vouchers-view";
export default function VouchersPage() {
  return (
    <PermissionGuard permission={permissions.vouchersRead}>
      <VouchersView />
    </PermissionGuard>
  );
}
