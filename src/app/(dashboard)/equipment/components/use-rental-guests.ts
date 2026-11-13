"use client";

import { useEffect, useState } from "react";
import { getReservation } from "@/lib/reservations/reservations-api";
import type { EquipmentRental } from "@/lib/rentals/types";

export function useRentalGuests(rentals: EquipmentRental[], enabled: boolean) {
  const [names, setNames] = useState<Record<string, string | null>>({});
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setNames({});
    if (!enabled) return;
    const ids = [...new Set(rentals.map((rental) => rental.reservationId))];
    let cursor = 0;
    const worker = async () => {
      while (active && cursor < ids.length) {
        const id = ids[cursor++];
        let name: string | null = null;
        try {
          const { contact } = await getReservation(id);
          name =
            [contact.firstName, contact.lastName]
              .map((part) => part.trim())
              .filter(Boolean)
              .join(" ") || null;
        } catch {
          // A missing or forbidden reservation must not hide its rental.
        }
        if (active) setNames((current) => ({ ...current, [id]: name }));
      }
    };
    void Promise.all(Array.from({ length: Math.min(4, ids.length) }, worker));
    return () => {
      active = false;
    };
  }, [rentals, enabled, retry]);

  return {
    names: enabled ? names : {},
    retryNames: () => setRetry((current) => current + 1),
  };
}
