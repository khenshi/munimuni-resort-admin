import { Suspense } from "react";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { permissions } from "@/lib/auth/permissions";
import { PaymentsView } from "./components/payments-view";

export default function Page() {
  return (
    <PermissionGuard
      anyOf={[
        permissions.revenueRead,
        permissions.paymentsReview,
        permissions.paymentsRead,
      ]}
    >
      <Suspense
        fallback={
          <p className="text-sm text-muted-foreground">Loading payments…</p>
        }
      >
        <PaymentsView />
      </Suspense>
    </PermissionGuard>
  );
}
