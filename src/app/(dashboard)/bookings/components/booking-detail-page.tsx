"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card } from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import { getReservation } from "@/lib/reservations/reservations-api";
import type { StaffReservation } from "@/lib/reservations/types";
import { BookingDetailSkeleton } from "./booking-detail-skeleton";
import { ReservationDialog } from "./reservation-dialog";

export function BookingDetailPage({
  id,
  returnTo = "/bookings",
}: {
  id: string;
  returnTo?: string;
}) {
  const router = useRouter();
  const [reservation, setReservation] = useState<StaffReservation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setReservation(null);
    setError(null);
    void getReservation(id)
      .then((value) => {
        if (active) setReservation(value);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setError(
          caught instanceof ApiRequestError && caught.status === 404
            ? "This booking could not be found."
            : caught instanceof ApiRequestError && caught.status === 403
              ? "You do not have permission to view this booking."
              : "The booking could not be loaded. Please try again.",
        );
      });
    return () => {
      active = false;
    };
  }, [id, retry]);
  if (error)
    return (
      <Card>
        <p role="alert">{error}</p>
        <div className="mt-4 flex gap-2">
          <Button variant="secondary" onClick={() => router.push(returnTo)}>
            Back to list
          </Button>
          <Button onClick={() => setRetry((value) => value + 1)}>Retry</Button>
        </div>
      </Card>
    );
  if (!reservation) return <BookingDetailSkeleton />;
  return (
    <ReservationDialog
      key={reservation.id}
      page
      reservation={reservation}
      onUpdated={setReservation}
      onClose={() => router.push(returnTo)}
    />
  );
}
