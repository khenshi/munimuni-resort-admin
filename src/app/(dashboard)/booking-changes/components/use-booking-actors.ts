"use client";

import { useEffect, useRef, useState } from "react";
import { getStaff } from "@/lib/staff/staff-api";
import type { StaffUser } from "@/lib/staff/types";

export type BookingActor = Pick<StaffUser, "firstName" | "lastName" | "email">;

/** Resolve visible booking-change actors without caching guest data. */
export function useBookingActors(ids: string[], enabled: boolean) {
  const key = JSON.stringify([...new Set(ids)].sort());
  const cache = useRef(new Map<string, BookingActor>());
  const [actors, setActors] = useState<Record<string, BookingActor | null>>({});
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    if (!enabled) {
      cache.current.clear();
      setActors({});
      return;
    }

    const parsed: unknown = JSON.parse(key);
    const requested = Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string")
      : [];
    const next: Record<string, BookingActor | null> = {};

    for (const id of requested) {
      const saved = cache.current.get(id);
      if (saved !== undefined) next[id] = saved;
    }
    setActors({ ...next });

    const missing = requested.filter((id) => !cache.current.has(id));
    let cursor = 0;
    const worker = async () => {
      while (active && cursor < missing.length) {
        const id = missing[cursor++];
        try {
          const actor = await getStaff(id);
          if (!active) return;
          next[id] = {
            firstName: actor.firstName,
            lastName: actor.lastName,
            email: actor.email,
          };
          cache.current.set(id, next[id]);
          if (cache.current.size > 100) {
            const oldest = cache.current.keys().next().value;
            if (oldest !== undefined) cache.current.delete(oldest);
          }
        } catch {
          if (!active) return;
          next[id] = null;
        }
        if (active) setActors({ ...next });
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
    actors: enabled ? actors : {},
    retryActors: () => setRetry((value) => value + 1),
  };
}
