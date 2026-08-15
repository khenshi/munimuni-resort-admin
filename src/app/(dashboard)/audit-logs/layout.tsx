import { PermissionGuard } from "@/components/auth/permission-guard";
import { permissions } from "@/lib/auth/permissions";

export default function AuditLogsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PermissionGuard
      permission={permissions.auditRead}
      requiredRole="SUPERADMIN"
    >
      {children}
    </PermissionGuard>
  );
}
