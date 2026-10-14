import { Suspense } from "react";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { permissions } from "@/lib/auth/permissions";
import { BookingChangeRequestsView } from "./components/booking-change-requests-view";

export default function Page() {
  return (
    <PermissionGuard permission={permissions.reservationsReviewRequests}>
      <Suspense
        fallback={
          <p className="text-sm text-muted-foreground">
            Loading booking changes…
          </p>
        }
      >
        <BookingChangeRequestsView />
      </Suspense>
    </PermissionGuard>
  );
}
