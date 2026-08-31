import { PermissionGuard } from "@/components/auth/permission-guard";
import { permissions } from "@/lib/auth/permissions";
import { BookingsView } from "./components/bookings-view";

export default function Page() {
  return (
    <PermissionGuard permission={permissions.reservationsRead}>
      <BookingsView />
    </PermissionGuard>
  );
}
