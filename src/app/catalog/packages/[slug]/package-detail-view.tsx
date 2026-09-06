"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  BedDouble,
  CalendarDays,
  Check,
  UsersRound,
} from "lucide-react";
import { Button, Card, Input, MediaImageView } from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import {
  formatPackagePricing,
  getPublicPackageAvailability,
  getPublicPackage,
} from "@/lib/catalog/public-catalog-api";
import type { PublicPackage } from "@/lib/catalog/types";
import { selectPackageCoverImage } from "@/lib/media/types";

function today() {
  return new Date().toISOString().slice(0, 10);
}

export function PackageDetailView({ slug }: { slug: string }) {
  const [item, setItem] = useState<PublicPackage | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [availabilityDate, setAvailabilityDate] = useState(today);
  const [guestCount, setGuestCount] = useState(1);
  const [remainingCapacity, setRemainingCapacity] = useState<number | null>(
    null,
  );
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(
    null,
  );
  const [capacityError, setCapacityError] = useState<string | null>(null);

  const loadPackage = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setItem(await getPublicPackage(slug));
    } catch (caught: unknown) {
      setError(
        caught instanceof ApiRequestError
          ? caught.message
          : "The package could not be loaded. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void loadPackage();
  }, [loadPackage]);

  const checkAvailability = useCallback(async () => {
    if (!item || item.type !== "DAY_TOUR" || !availabilityDate) return;
    setAvailabilityLoading(true);
    setAvailabilityError(null);
    setCapacityError(null);
    try {
      const result = await getPublicPackageAvailability(
        item.slug,
        availabilityDate,
      );
      setRemainingCapacity(result.remainingCapacity);
      if (guestCount > result.remainingCapacity) {
        setCapacityError(
          `Only ${result.remainingCapacity} guest${result.remainingCapacity === 1 ? "" : "s"} can still be accommodated for this date. Please reduce your guest count or select another date.`,
        );
      }
    } catch (caught: unknown) {
      setRemainingCapacity(null);
      setAvailabilityError(
        caught instanceof ApiRequestError
          ? caught.message
          : "Availability could not be checked. Please try again.",
      );
    } finally {
      setAvailabilityLoading(false);
    }
  }, [availabilityDate, guestCount, item]);

  useEffect(() => {
    if (item?.type === "DAY_TOUR") void checkAvailability();
  }, [checkAvailability, item?.type]);

  function updateGuestCount(value: string) {
    const next = Math.max(1, Number(value) || 1);
    setGuestCount(next);
    if (remainingCapacity !== null && next > remainingCapacity) {
      setCapacityError(
        `Only ${remainingCapacity} guest${remainingCapacity === 1 ? "" : "s"} can still be accommodated for this date. Please reduce your guest count or select another date.`,
      );
    } else {
      setCapacityError(null);
    }
  }

  return (
    <main className="mx-auto max-w-250 px-4 py-10 sm:px-6">
      <Link
        href="/catalog"
        className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
      >
        <ArrowLeft aria-hidden="true" size={16} />
        Back to catalog
      </Link>

      {isLoading ? (
        <Card className="mt-6">
          <p
            className="py-20 text-center text-sm text-muted-foreground"
            role="status"
          >
            Loading package&hellip;
          </p>
        </Card>
      ) : error ? (
        <Card className="mt-6">
          <div className="flex min-h-56 flex-col items-center justify-center gap-4 px-5 text-center">
            <h1 className="text-xl font-bold">Package unavailable</h1>
            <p role="alert" className="max-w-lg text-sm text-destructive">
              {error}
            </p>
            <Button variant="secondary" onClick={() => void loadPackage()}>
              Retry
            </Button>
          </div>
        </Card>
      ) : item ? (
        <article className="mt-6 space-y-5">
          <Card>
            <MediaImageView
              image={selectPackageCoverImage(item.images, item.requirements)}
              fallbackLabel={item.name}
              className="mb-5 max-h-96 w-full rounded-xl"
              priority
            />
            <div className="flex flex-wrap items-start justify-between gap-5">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold tracking-[0.16em] text-primary uppercase">
                  {item.type === "DAY_TOUR" ? "Day tour" : "Overnight package"}
                </p>
                <h1 className="mt-2 text-3xl font-bold tracking-[-0.04em]">
                  {item.name}
                </h1>
                {item.description && (
                  <p className="mt-4 text-sm leading-7 text-foreground-muted">
                    {item.description}
                  </p>
                )}
              </div>
              <div className="rounded-xl bg-primary-soft px-5 py-4 text-right">
                <p className="text-lg font-bold text-primary">
                  {formatPackagePricing(item)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {item.maxGuests !== null
                    ? `Maximum ${item.maxGuests} guests`
                    : item.includedGuests !== null
                      ? `Good for ${item.includedGuests} guests`
                      : "Per-guest admission"}
                </p>
              </div>
            </div>
          </Card>

          <div className="grid gap-5 md:grid-cols-2">
            <Card title="Package inclusions">
              {item.inclusions.length > 0 ? (
                <ul className="space-y-3">
                  {item.inclusions.map((inclusion, index) => (
                    <li
                      key={`${index}-${inclusion}`}
                      className="flex gap-3 text-sm leading-6"
                    >
                      <Check
                        aria-hidden="true"
                        size={17}
                        className="mt-1 shrink-0 text-primary"
                      />
                      <span>{inclusion}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No inclusions are listed.
                </p>
              )}
            </Card>

            <Card title="Guest coverage">
              <div className="space-y-4 text-sm">
                <p className="flex items-center gap-3">
                  <UsersRound
                    aria-hidden="true"
                    size={18}
                    className="text-primary"
                  />
                  Up to {item.maxGuests} guests
                </p>
                {item.includedGuests !== null && (
                  <p className="text-foreground-muted">
                    Entrance for {item.includedGuests} guests is included in the
                    fixed package price.
                  </p>
                )}
              </div>
            </Card>
          </div>

          {item.requirements.length > 0 && (
            <Card title="Accommodation composition">
              <ul className="grid gap-3 md:grid-cols-2">
                {item.requirements.map((requirement) => (
                  <li
                    key={requirement.accommodationType.id}
                    className="flex items-center gap-3 rounded-lg bg-background p-3 text-sm"
                  >
                    <BedDouble
                      aria-hidden="true"
                      size={18}
                      className="shrink-0 text-primary"
                    />
                    <span className="flex-1 font-medium">
                      {requirement.accommodationType.name}
                    </span>
                    <span className="text-muted-foreground">
                      × {requirement.quantity}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {item.type === "DAY_TOUR" ? (
            <Card title="Check day-tour capacity">
              <form
                className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
                onSubmit={(event) => {
                  event.preventDefault();
                  void checkAvailability();
                }}
              >
                <label className="grid gap-2 text-sm font-semibold">
                  Date
                  <span className="relative">
                    <CalendarDays
                      aria-hidden="true"
                      size={16}
                      className="pointer-events-none absolute top-3 left-3 text-muted-foreground"
                    />
                    <Input
                      type="date"
                      min={today()}
                      value={availabilityDate}
                      onChange={(event) => {
                        setAvailabilityDate(event.target.value);
                        setRemainingCapacity(null);
                        setCapacityError(null);
                      }}
                      className="pl-9"
                      required
                    />
                  </span>
                </label>
                <label className="grid gap-2 text-sm font-semibold">
                  Number of guests
                  <Input
                    type="number"
                    min={1}
                    value={guestCount}
                    onChange={(event) => updateGuestCount(event.target.value)}
                    required
                  />
                </label>
                <Button type="submit" disabled={availabilityLoading}>
                  {availabilityLoading ? "Checking..." : "Check capacity"}
                </Button>
              </form>
              {availabilityError && (
                <p role="alert" className="mt-4 text-sm text-destructive">
                  {availabilityError}
                </p>
              )}
              {capacityError && (
                <p role="alert" className="mt-4 text-sm text-destructive">
                  {capacityError}
                </p>
              )}
              {remainingCapacity !== null && !capacityError && (
                <p role="status" className="mt-4 text-sm text-foreground-muted">
                  {remainingCapacity === 0
                    ? "No guests can be accommodated for this date. Please select another date."
                    : `${remainingCapacity} guest${remainingCapacity === 1 ? "" : "s"} can still be accommodated for this date.`}
                </p>
              )}
              <p className="mt-3 text-xs text-muted-foreground">
                Capacity is checked for the selected date. Final reservation
                confirmation is completed by the booking service.
              </p>
            </Card>
          ) : (
            <p className="rounded-lg border border-border bg-surface px-4 py-3 text-sm leading-6 text-muted-foreground">
              Date-based availability and online reservations are not connected
              for this package yet.
            </p>
          )}
        </article>
      ) : null}
    </main>
  );
}
