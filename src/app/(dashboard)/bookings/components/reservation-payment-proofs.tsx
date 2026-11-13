"use client";

import { ReceiptText, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { ApiRequestError } from "@/lib/api";
import {
  getPaymentSubmission,
  listPaymentSubmissions,
} from "@/lib/payments/payment-submissions-api";
import { getBookingChangeRequest } from "@/lib/booking-changes/booking-changes-api";
import type { StaffPaymentSubmission } from "@/lib/payments/types";
import type { StaffBookingChange } from "@/lib/booking-changes/types";
import { getReservation } from "@/lib/reservations/reservations-api";
import type { StaffReservation } from "@/lib/reservations/types";
import { ProofDialog } from "../../payments/components/payments-view";

export function ReservationPaymentProofs({
  reservationId,
  onUpdated,
  onBusyChange,
}: {
  reservationId: string;
  onUpdated: (reservation: StaffReservation) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const { user } = useAuth();
  const canReview = hasPermission(user, permissions.paymentsReview);
  const [items, setItems] = useState<StaffPaymentSubmission[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [linkedChange, setLinkedChange] = useState<StaffBookingChange | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sequence = useRef(0);

  const load = useCallback(async () => {
    if (!canReview) return;
    const request = ++sequence.current;
    setLoading(true);
    setError(null);
    try {
      const first = await listPaymentSubmissions({
        status: "PENDING",
        limit: 100,
      });
      const submissions = [...first.data];
      for (let page = 2; page <= first.pagination.totalPages; page++) {
        submissions.push(
          ...(
            await listPaymentSubmissions({
              status: "PENDING",
              page,
              limit: 100,
            })
          ).data,
        );
      }
      if (request !== sequence.current) return;
      const scoped = submissions.filter(
        (item) => item.reservation.id === reservationId,
      );
      setItems(scoped);
      setSelectedId((current) =>
        scoped.some((item) => item.id === current)
          ? current
          : (scoped[0]?.id ?? null),
      );
    } catch (caught) {
      if (request === sequence.current)
        setError(
          caught instanceof ApiRequestError
            ? caught.message
            : "Payment receipts could not be loaded. Please try again.",
        );
    } finally {
      if (request === sequence.current) setLoading(false);
    }
  }, [canReview, reservationId]);

  useEffect(() => {
    const requests = sequence;
    void load();
    return () => {
      requests.current++;
    };
  }, [load]);

  const handleBusyChange = useCallback(
    (value: boolean) => {
      setBusy(value);
      onBusyChange(value);
    },
    [onBusyChange],
  );

  async function refreshReservation() {
    try {
      onUpdated(await getReservation(reservationId));
    } catch {
      setError(
        "The reservation totals could not be refreshed. Refresh receipts to try again.",
      );
    }
  }

  async function reviewed(submission: StaffPaymentSubmission) {
    setItems((current) =>
      current.map((item) => (item.id === submission.id ? submission : item)),
    );
    await refreshReservation();
  }

  const selected = items.find((item) => item.id === selectedId);

  useEffect(() => {
    let active = true;
    if (!selected?.bookingChangeId) {
      setLinkedChange(null);
      return () => {
        active = false;
      };
    }
    void getBookingChangeRequest(selected.bookingChangeId)
      .then((change) => {
        if (active) setLinkedChange(change);
      })
      .catch(() => {
        if (active) setLinkedChange(null);
      });
    return () => {
      active = false;
    };
  }, [selected?.bookingChangeId]);

  if (!canReview) return null;

  return (
    <section
      className="mt-5 rounded-lg border border-border-soft p-4"
      aria-label="Additional payment receipts"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Additional payment receipts</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Submitted payments count toward the balance only after approval.
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          disabled={loading || busy}
          onClick={() => void load().then(refreshReservation)}
        >
          <RefreshCw
            size={14}
            aria-hidden="true"
            className={loading ? "motion-safe:animate-spin" : ""}
          />
          Refresh receipts
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      {loading ? (
        <p role="status" className="mt-3 text-sm text-muted-foreground">
          Loading payment receipts…
        </p>
      ) : !error && items.length === 0 ? (
        <div className="mt-4 flex items-center gap-3 rounded-lg bg-background px-4 py-3">
          <ReceiptText
            size={18}
            strokeWidth={1.5}
            aria-hidden="true"
            className="shrink-0 text-muted-foreground"
          />
          <p className="text-sm text-muted-foreground">
            No payment receipts awaiting review.
          </p>
        </div>
      ) : null}
      {!loading && items.length > 1 && (
        <div
          className="mt-3 flex flex-wrap gap-2"
          role="group"
          aria-label="Choose a receipt"
        >
          {items.map((item, index) => (
            <Button
              key={item.id}
              size="sm"
              variant="secondary"
              disabled={busy}
              aria-pressed={item.id === selectedId}
              onClick={() => setSelectedId(item.id)}
            >
              Receipt {index + 1} · {item.externalReference ?? item.amount}
            </Button>
          ))}
        </div>
      )}
      {!loading && selected && (
        <div className="mt-4 border-t border-border-soft pt-4">
          <ProofDialog
            key={selected.id}
            embedded
            submission={selected}
            outcome={null}
            linkedChange={linkedChange}
            onClose={() => undefined}
            onBusyChange={handleBusyChange}
            onReload={async () => {
              const refreshed = await getPaymentSubmission(selected.id);
              setItems((current) =>
                current.map((item) =>
                  item.id === refreshed.id ? refreshed : item,
                ),
              );
              if (refreshed.bookingChangeId)
                setLinkedChange(
                  await getBookingChangeRequest(refreshed.bookingChangeId),
                );
              else setLinkedChange(null);
              await refreshReservation();
            }}
            onReviewed={reviewed}
          />
        </div>
      )}
    </section>
  );
}
