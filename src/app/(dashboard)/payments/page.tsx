import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { permissions } from "@/lib/auth/permissions";
import { PaymentsView } from "./components/payments-view";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  if (query.view === "proofs" || query.view === "booking-requests") {
    const params = new URLSearchParams({ view: query.view });
    if (typeof query.notification === "string")
      params.set("notification", query.notification);
    redirect(`/payment-management?${params}`);
  }
  return (
    <PermissionGuard
      anyOf={[permissions.revenueRead, permissions.paymentsRead]}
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
