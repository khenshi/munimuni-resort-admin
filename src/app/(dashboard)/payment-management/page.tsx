import { Suspense } from "react";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { permissions } from "@/lib/auth/permissions";
import { PaymentManagementView } from "../payments/components/payments-view";

export default function Page() {
  return (
    <PermissionGuard permission={permissions.paymentsReview}>
      <Suspense fallback={<p>Loading payment reviews...</p>}>
        <PaymentManagementView />
      </Suspense>
    </PermissionGuard>
  );
}
