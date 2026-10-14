"use client";

import { useEffect, useState } from "react";
import { listPublicBookingExtras } from "@/lib/booking-extras";
import type {
  BookingExtraPackageType,
  PublicBookingExtra,
} from "@/lib/booking-extras";

export function usePublicBookingExtras(
  packageType: BookingExtraPackageType | "",
) {
  const [extras, setExtras] = useState<PublicBookingExtra[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!packageType) {
      setExtras([]);
      setError(null);
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    setError(null);
    void listPublicBookingExtras(packageType)
      .then((result) => {
        if (alive) setExtras(result);
      })
      .catch(() => {
        if (alive) {
          setExtras([]);
          setError(
            "Optional extras could not be loaded. You can continue without extras.",
          );
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [packageType, retry]);

  return {
    extras,
    loading,
    error,
    retry: () => setRetry((value) => value + 1),
  };
}
