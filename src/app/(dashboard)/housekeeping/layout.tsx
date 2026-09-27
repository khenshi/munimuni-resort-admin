import { PermissionGuard } from "@/components/auth/permission-guard";
import { permissions } from "@/lib/auth/permissions";

export default function HousekeepingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PermissionGuard permission={permissions.housekeepingRead}>
      {children}
    </PermissionGuard>
  );
}
