"use client";

import { useEffect, useRef, useState } from "react";
import { getReservation } from "@/lib/reservations/reservations-api";
import type { StaffReservation } from "@/lib/reservations/types";

type BookingReferenceLookup = Pick<
  StaffReservation,
  "bookingReference" | "contact"
>;

/** Resolve the visible request page and selected request, reusing reservation contacts. */
export function useBookingReferences(ids: string[], enabled: boolean) {
  const key = JSON.stringify([...new Set(ids)]);
  const cache = useRef(new Map<string, BookingReferenceLookup>());
  const [references, setReferences] = useState<Record<string, string | null>>(
    {},
  );
  const [contacts, setContacts] = useState<
    Record<string, StaffReservation["contact"] | null>
  >({});
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    if (!enabled) {
      cache.current.clear();
      setReferences({});
      setContacts({});
      return;
    }
    const requested = JSON.parse(key) as string[];
    const nextReferences: Record<string, string | null> = {};
    const nextContacts: Record<string, StaffReservation["contact"] | null> = {};
    for (const id of requested) {
      const saved = cache.current.get(id);
      if (saved) {
        nextReferences[id] = saved.bookingReference;
        nextContacts[id] = saved.contact;
      }
    }
    setReferences({ ...nextReferences });
    setContacts({ ...nextContacts });
    const missing = requested.filter((id) => !cache.current.has(id));
    let cursor = 0;
    const worker = async () => {
      while (active && cursor < missing.length) {
        const id = missing[cursor++];
        try {
          const reservation = await getReservation(id);
          if (!active) return;
          const snapshot: BookingReferenceLookup = {
            bookingReference: reservation.bookingReference,
            contact: reservation.contact,
          };
          nextReferences[id] = snapshot.bookingReference;
          nextContacts[id] = snapshot.contact;
          cache.current.set(id, snapshot);
          if (cache.current.size > 100)
            cache.current.delete(cache.current.keys().next().value!);
        } catch {
          if (!active) return;
          nextReferences[id] = null;
          nextContacts[id] = null;
        }
        if (active) {
          setReferences({ ...nextReferences });
          setContacts({ ...nextContacts });
        }
      }
    };
    void Promise.all(
      Array.from({ length: Math.min(4, missing.length) }, worker),
    );
    return () => {
      active = false;
    };
  }, [key, enabled, retry]);

  return {
    references: enabled ? references : {},
    contacts: enabled ? contacts : {},
    retryReferences: () => setRetry((value) => value + 1),
  };
}
