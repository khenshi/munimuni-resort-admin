import { PermissionGuard } from "@/components/auth/permission-guard";
import { permissions } from "@/lib/auth/permissions";

export default function InventoryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PermissionGuard permission={permissions.housekeepingInventoryRead}>
      {children}
    </PermissionGuard>
  );
}
