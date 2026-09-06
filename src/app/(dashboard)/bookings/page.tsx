import { Suspense } from "react";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { permissions } from "@/lib/auth/permissions";
import { BookingsView } from "./components/bookings-view";

export default function Page() {
  return (
    <PermissionGuard permission={permissions.reservationsRead}>
      <Suspense
        fallback={
          <p className="text-sm text-muted-foreground">Loading reservations…</p>
        }
      >
        <BookingsView />
      </Suspense>
    </PermissionGuard>
  );
}
