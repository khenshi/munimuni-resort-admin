"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type {
  PublicPackage,
  PublicReservationQuoteInput,
} from "@/lib/catalog/types";
import { loadAvailableBookingPackages } from "@/lib/reservations/available-booking-packages";

export function useBookingAvailability(
  packages: PublicPackage[],
  input: Omit<PublicReservationQuoteInput, "packageId"> | null,
  retry: number,
) {
  const key = input
    ? JSON.stringify({ input, ids: packages.map((item) => item.id), retry })
    : "";
  const request = useMemo(() => ({ key }), [key]);
  const [result, setResult] = useState<{
    request: typeof request | null;
    items: PublicPackage[];
    error?: unknown;
  }>({ request: null, items: [] });
  const cache = useRef(
    new Map<string, { expires: number; items: PublicPackage[] }>(),
  );
  const inputRef = useRef(input);
  inputRef.current = input;
  useEffect(() => {
    if (!key || !inputRef.current) return;
    const controller = new AbortController();
    const cached = cache.current.get(key);
    if (cached && cached.expires > Date.now()) {
      setResult({ request, items: cached.items });
      return;
    }
    const criteria = inputRef.current;
    const timer = setTimeout(() => {
      void loadAvailableBookingPackages(packages, criteria, controller.signal)
        .then((items) => {
          if (controller.signal.aborted) return;
          if (cache.current.size >= 10)
            cache.current.delete(cache.current.keys().next().value!);
          cache.current.set(key, { items, expires: Date.now() + 30_000 });
          setResult({ request, items });
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted)
            setResult({ request, items: [], error });
        });
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, request, packages]);
  return {
    pending: !!key && result.request !== request,
    items: key && result.request === request ? result.items : [],
    error: key && result.request === request ? result.error : undefined,
  };
}
