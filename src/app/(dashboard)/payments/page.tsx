import { PermissionGuard } from "@/components/auth/permission-guard";
import { permissions } from "@/lib/auth/permissions";
import { PaymentsView } from "./components/payments-view";

export default function Page() {
  return (
    <PermissionGuard
      anyOf={[permissions.paymentsRead, permissions.paymentsReview]}
    >
      <PaymentsView />
    </PermissionGuard>
  );
}
