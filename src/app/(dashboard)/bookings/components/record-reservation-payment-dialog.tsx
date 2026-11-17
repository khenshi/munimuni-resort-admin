"use client";

import { LedgerActionDialog } from "@/app/(dashboard)/payments/components/payment-ledger-view";

export function RecordReservationPaymentDialog({
  reservationId,
  reference,
  balanceDue,
  onClose,
  onRefresh,
  onBusyChange,
}: {
  reservationId: string;
  reference: string;
  balanceDue: string;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onBusyChange?: (busy: boolean) => void;
}) {
  const [whole, decimals = "00"] = balanceDue.split(".");
  const balanceLabel = `₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decimals.padEnd(2, "0")}`;
  return (
    <LedgerActionDialog
      action={{ type: "payment" }}
      reservationId={reservationId}
      settlements={[]}
      context={
        <dl className="grid gap-3 border-b border-border-soft pb-4 min-[480px]:grid-cols-[minmax(0,1fr)_auto] min-[480px]:items-end min-[480px]:gap-6">
          <div className="min-w-0">
            <dt className="text-xs font-medium text-muted-foreground">
              Booking reference
            </dt>
            <dd className="mt-1 text-base font-semibold tracking-tight break-all text-foreground">
              {reference}
            </dd>
          </div>
          <div className="min-[480px]:text-right">
            <dt className="text-xs font-medium text-muted-foreground">
              Balance due
            </dt>
            <dd className="mt-1 text-2xl leading-tight font-semibold tracking-tight tabular-nums text-foreground">
              {balanceLabel}
            </dd>
          </div>
        </dl>
      }
      onClose={onClose}
      onBusyChange={onBusyChange}
      onReload={onRefresh}
      onSaved={async () => {
        // Close after a successful payment even if refreshing fails, so staff
        // cannot accidentally submit a second payment to recover a stale view.
        onClose();
        await onRefresh().catch(() => undefined);
      }}
    />
  );
}
