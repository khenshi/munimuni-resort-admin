"use client";

import { useEffect, useRef, useState } from "react";
import { getReservation } from "@/lib/reservations/reservations-api";

/** Resolve only the visible request page and selected request; cache references, not guest data. */
export function useBookingReferences(ids: string[], enabled: boolean) {
  const key = JSON.stringify([...new Set(ids)]);
  const cache = useRef(new Map<string, string>());
  const [references, setReferences] = useState<Record<string, string | null>>(
    {},
  );
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    if (!enabled) {
      cache.current.clear();
      setReferences({});
      return;
    }
    const requested = JSON.parse(key) as string[];
    const next: Record<string, string | null> = {};
    for (const id of requested) {
      const saved = cache.current.get(id);
      if (saved) next[id] = saved;
    }
    setReferences({ ...next });
    const missing = requested.filter((id) => !cache.current.has(id));
    let cursor = 0;
    const worker = async () => {
      while (active && cursor < missing.length) {
        const id = missing[cursor++];
        try {
          const reservation = await getReservation(id);
          if (!active) return;
          next[id] = reservation.bookingReference;
          cache.current.set(id, reservation.bookingReference);
          if (cache.current.size > 100)
            cache.current.delete(cache.current.keys().next().value!);
        } catch {
          if (!active) return;
          next[id] = null;
        }
        if (active) setReferences({ ...next });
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
    retryReferences: () => setRetry((value) => value + 1),
  };
}
