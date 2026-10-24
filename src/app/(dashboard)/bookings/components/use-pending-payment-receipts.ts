"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { listPaymentSubmissions } from "@/lib/payments/payment-submissions-api";

export function usePendingPaymentReceipts(enabled: boolean) {
  const [reservationIds, setReservationIds] = useState<Set<string>>(new Set());
  const [unavailable, setUnavailable] = useState(false);
  const sequence = useRef(0);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    const request = ++sequence.current;
    try {
      const ids = new Set<string>();
      let totalPages = 1;
      for (let page = 1; page <= totalPages; page++) {
        const result = await listPaymentSubmissions({
          status: "PENDING",
          page,
          limit: 100,
        });
        if (request !== sequence.current) return;
        totalPages = result.pagination.totalPages;
        for (const item of result.data) {
          if (item.status === "PENDING") ids.add(item.reservation.id);
        }
      }
      setReservationIds(ids);
      setUnavailable(false);
    } catch {
      if (request === sequence.current) setUnavailable(true);
    }
  }, [enabled]);

  useEffect(() => {
    const requests = sequence;
    void refresh();
    return () => {
      requests.current++;
    };
  }, [refresh]);

  function statusFor(reservationId: string | null) {
    if (!enabled || !reservationId) return null;
    if (unavailable) return "Receipt check unavailable";
    return reservationIds.has(reservationId) ? "Receipt awaiting review" : null;
  }

  return { refresh, statusFor };
}
