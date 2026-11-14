"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, StatusBadge } from "@/components/ui";
import { getAccommodationUnit } from "@/lib/accommodations/accommodations-api";
import type { AccommodationUnit } from "@/lib/accommodations/types";

type HousekeepingIndicatorState = AccommodationUnit | "loading" | "unavailable";

export function ReservationUnitHousekeepingIndicator({
  enabled,
  unitId,
}: {
  enabled: boolean;
  unitId: string;
}) {
  const router = useRouter();
  const [state, setState] = useState<HousekeepingIndicatorState>(
    enabled ? "loading" : "unavailable",
  );

  useEffect(() => {
    if (!enabled) {
      setState("unavailable");
      return;
    }

    let active = true;
    setState("loading");
    void getAccommodationUnit(unitId).then(
      (unit) => {
        if (active) setState(unit);
      },
      () => {
        if (active) setState("unavailable");
      },
    );

    return () => {
      active = false;
    };
  }, [enabled, unitId]);

  if (!enabled || state === "loading") return null;

  if (state === "unavailable") {
    return <StatusBadge>Housekeeping status unavailable</StatusBadge>;
  }

  if (state.housekeepingStatus === "CLEAN") return null;

  const housekeepingTaskId = state.housekeepingTask?.id;
  if (housekeepingTaskId) {
    const isCleaning = state.housekeepingStatus === "CLEANING";
    return (
      <Button
        size="sm"
        variant={isCleaning ? "secondary" : "danger"}
        className={isCleaning ? "" : "rounded-full px-2.5 py-1 text-xs"}
        onClick={() =>
          router.push(
            `/housekeeping?taskId=${encodeURIComponent(housekeepingTaskId)}`,
          )
        }
      >
        {isCleaning ? "Housekeeping in progress" : "Housekeeping needed"}
      </Button>
    );
  }

  return <StatusBadge tone="danger">Housekeeping needed</StatusBadge>;
}
