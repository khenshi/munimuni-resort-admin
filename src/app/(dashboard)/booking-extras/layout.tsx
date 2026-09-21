import { PermissionGuard } from "@/components/auth/permission-guard";
import { permissions } from "@/lib/auth/permissions";

export default function BookingExtrasLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PermissionGuard permission={permissions.bookingExtrasRead}>
      {children}
    </PermissionGuard>
  );
}
