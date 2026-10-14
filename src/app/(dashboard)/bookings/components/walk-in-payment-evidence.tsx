"use client";

import { useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { getWalkInPaymentEvidence } from "@/lib/reservations/reservations-api";
import type { WalkInPaymentEvidenceResponse } from "@/lib/reservations/types";

function dateTime(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

function errorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "Payment evidence could not be loaded. Please try again.";
  if (error.status === 403)
    return "You do not have permission to view walk-in payment evidence.";
  if (error.status === 404) return "This walk-in booking could not be found.";
  if (error.status === 502)
    return "Payment evidence access could not be refreshed. Try again shortly.";
  if (error.status === 503)
    return "The booking service is temporarily unavailable.";
  return error.message;
}

export function WalkInPaymentEvidence({
  reservationId,
}: {
  reservationId: string;
}) {
  const { user } = useAuth();
  const canView =
    hasPermission(user, permissions.reservationsRead) &&
    hasPermission(user, permissions.paymentsRead);
  const [evidence, setEvidence] =
    useState<WalkInPaymentEvidenceResponse["evidence"]>(null);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!canView) return null;

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const result = await getWalkInPaymentEvidence(reservationId);
      setEvidence(result.evidence);
      setLoaded(true);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mt-6 border-t border-border-soft pt-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Walk-in payment evidence</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Optional non-cash screenshots are private and loaded through a
            temporary signed link.
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          disabled={loading}
          onClick={() => void load()}
        >
          {loading
            ? "Loading…"
            : loaded
              ? "Refresh access"
              : "View payment evidence"}
        </Button>
      </div>
      {error && (
        <p
          role="alert"
          className="mt-3 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {loaded &&
        (evidence ? (
          <>
            <object
              data={evidence.url}
              aria-label="Walk-in payment evidence"
              className="mt-3 h-80 w-full rounded-lg border border-border bg-background object-contain"
            >
              <a
                href={evidence.url}
                target="_blank"
                rel="noreferrer"
                className="text-primary underline"
              >
                Open walk-in payment evidence in a new tab
              </a>
            </object>
            <p className="mt-2 text-xs text-muted-foreground">
              Access expires {dateTime(evidence.expiresAt)}. Refresh to request
              another signed URL.
            </p>
          </>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">
            No payment screenshot was submitted for this walk-in.
          </p>
        ))}
    </section>
  );
}
