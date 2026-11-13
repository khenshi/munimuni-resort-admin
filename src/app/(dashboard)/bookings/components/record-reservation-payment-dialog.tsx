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
  return (
    <LedgerActionDialog
      action={{ type: "payment" }}
      reservationId={reservationId}
      settlements={[]}
      context={`${reference} · Balance due ₱${balanceDue}`}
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
