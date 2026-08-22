import { PermissionGuard } from "@/components/auth/permission-guard";
import { permissions } from "@/lib/auth/permissions";

export default function PackagesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PermissionGuard permission={permissions.packagesRead}>
      {children}
    </PermissionGuard>
  );
}
