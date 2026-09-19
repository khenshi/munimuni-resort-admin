import { PermissionGuard } from "@/components/auth/permission-guard";
import { permissions } from "@/lib/auth/permissions";

export default function EquipmentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PermissionGuard
      anyOf={[permissions.equipmentRead, permissions.rentalsRead]}
    >
      {children}
    </PermissionGuard>
  );
}
