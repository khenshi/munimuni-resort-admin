"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { BedDouble, PackageOpen, UsersRound } from "lucide-react";
import { Button, Card, EmptyState, MediaImageView } from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import {
  formatPackagePricing,
  listPublicAccommodations,
  listPublicPackages,
} from "@/lib/catalog/public-catalog-api";
import type {
  PackageType,
  PublicAccommodationType,
  PublicPackage,
} from "@/lib/catalog/types";
import { selectCoverImage, selectPackageCoverImage } from "@/lib/media/types";

function getErrorMessage(error: unknown): string {
  return error instanceof ApiRequestError
    ? error.message
    : "The catalog could not be loaded. Please try again.";
}

export function CatalogView() {
  const [accommodations, setAccommodations] = useState<
    PublicAccommodationType[]
  >([]);
  const [packages, setPackages] = useState<PublicPackage[]>([]);
  const [packageType, setPackageType] = useState<PackageType | "">("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [accommodationLoading, setAccommodationLoading] = useState(true);
  const [packageLoading, setPackageLoading] = useState(true);
  const [accommodationError, setAccommodationError] = useState<string | null>(
    null,
  );
  const [packageError, setPackageError] = useState<string | null>(null);

  const loadAccommodations = useCallback(async () => {
    setAccommodationLoading(true);
    setAccommodationError(null);
    try {
      setAccommodations(await listPublicAccommodations());
    } catch (error: unknown) {
      setAccommodationError(getErrorMessage(error));
    } finally {
      setAccommodationLoading(false);
    }
  }, []);

  const loadPackages = useCallback(async () => {
    setPackageLoading(true);
    setPackageError(null);
    try {
      const result = await listPublicPackages({
        type: packageType || undefined,
        page,
        limit: 12,
      });
      setPackages(result.data);
      setTotalPages(result.pagination.totalPages);
    } catch (error: unknown) {
      setPackageError(getErrorMessage(error));
    } finally {
      setPackageLoading(false);
    }
  }, [packageType, page]);

  useEffect(() => {
    void loadAccommodations();
  }, [loadAccommodations]);

  useEffect(() => {
    void loadPackages();
  }, [loadPackages]);

  return (
    <main>
      <section className="border-b border-border bg-primary-soft px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-300">
          <p className="font-accent text-xs font-semibold tracking-[0.2em] text-primary uppercase">
            Muni-Muni Beach Resort
          </p>
          <h1 className="mt-3 max-w-3xl text-3xl font-bold tracking-[-0.04em] sm:text-4xl">
            Explore stays and resort packages
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-foreground-muted sm:text-base">
            Browse active offers, then check current date availability and the
            authoritative price and payment terms from each package page.
          </p>
          <Link
            href="/catalog/payment-request"
            className="mt-5 inline-flex items-center rounded-[9px] border border-primary bg-primary px-4 py-2 text-sm font-semibold text-white! hover:bg-primary-hover"
          >
            Check payment-request status
          </Link>
          <Link
            href="/catalog/reservation"
            className="mt-5 ml-2 inline-flex items-center rounded-[9px] border border-border bg-surface px-4 py-2 text-sm font-semibold hover:border-primary hover:text-primary"
          >
            Manage an existing reservation
          </Link>
          <Link
            href="/catalog/booking-management"
            className="mt-5 ml-2 inline-flex items-center rounded-[9px] border border-border bg-surface px-4 py-2 text-sm font-semibold hover:border-primary hover:text-primary"
          >
            Request a booking change
          </Link>
        </div>
      </section>

      <div className="mx-auto max-w-300 space-y-14 px-4 py-10 sm:px-6">
        <section aria-labelledby="packages-title">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2
                id="packages-title"
                className="text-2xl font-bold tracking-[-0.03em]"
              >
                Packages
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Active day-tour and overnight offers.
              </p>
            </div>
            <select
              value={packageType}
              onChange={(event) => {
                setPage(1);
                setPackageType(event.target.value as PackageType | "");
              }}
              aria-label="Filter packages by type"
              className="rounded-[9px] border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            >
              <option value="">All packages</option>
              <option value="DAY_TOUR">Day tour</option>
              <option value="OVERNIGHT">Overnight</option>
            </select>
          </div>

          {packageError ? (
            <ErrorState
              message={packageError}
              onRetry={() => void loadPackages()}
            />
          ) : packageLoading ? (
            <LoadingState label="Loading packages…" />
          ) : packages.length === 0 ? (
            <Card>
              <EmptyState
                title="No active packages"
                description="No packages match the selected type right now."
              />
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {packages.map((item) => (
                <Card key={item.id} className="h-full">
                  <article className="flex h-full flex-col">
                    <MediaImageView
                      image={selectPackageCoverImage(
                        item.images,
                        item.requirements,
                      )}
                      fallbackLabel={item.name}
                      fallbackSrc="/images/accommodation-placeholder.svg"
                      className="mb-4 w-full rounded-lg"
                    />
                    <div className="flex items-start justify-between gap-3">
                      <span className="flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
                        <PackageOpen aria-hidden="true" size={19} />
                      </span>
                      <span className="rounded-full bg-background px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                        {item.type === "DAY_TOUR" ? "Day tour" : "Overnight"}
                      </span>
                    </div>
                    <h3 className="mt-4 text-lg font-bold">{item.name}</h3>
                    <p className="mt-2 flex-1 text-sm leading-6 text-foreground-muted">
                      {item.shortDescription ??
                        item.description ??
                        "Package details are available on the next page."}
                    </p>
                    <div className="mt-5 flex items-end justify-between gap-3 border-t border-border-soft pt-4">
                      <div>
                        <p className="text-sm font-bold text-primary">
                          {formatPackagePricing(item)}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {item.maxGuests !== null
                            ? `Up to ${item.maxGuests} guests`
                            : item.includedGuests !== null
                              ? `Good for ${item.includedGuests} guests`
                              : "Per guest"}
                        </p>
                      </div>
                      <Link
                        href={`/catalog/packages/${encodeURIComponent(item.slug)}`}
                        className="text-sm font-semibold text-primary hover:underline"
                      >
                        View details
                      </Link>
                    </div>
                  </article>
                </Card>
              ))}
            </div>
          )}

          {!packageLoading && !packageError && packages.length > 0 && (
            <div className="mt-5 flex items-center justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((value) => value - 1)}
              >
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {page} of {Math.max(totalPages, 1)}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((value) => value + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </section>

        <section aria-labelledby="accommodations-title">
          <div className="mb-5">
            <h2
              id="accommodations-title"
              className="text-2xl font-bold tracking-[-0.03em]"
            >
              Accommodation types
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Active accommodation categories with currently active units.
            </p>
          </div>

          {accommodationError ? (
            <ErrorState
              message={accommodationError}
              onRetry={() => void loadAccommodations()}
            />
          ) : accommodationLoading ? (
            <LoadingState label="Loading accommodations…" />
          ) : accommodations.length === 0 ? (
            <Card>
              <EmptyState
                title="No active accommodations"
                description="The public accommodation catalog is currently empty."
              />
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {accommodations.map((item) => (
                <Card key={item.id} className="h-full">
                  <article>
                    <MediaImageView
                      image={selectCoverImage(item.images)}
                      fallbackLabel={item.name}
                      className="mb-4 w-full rounded-lg"
                    />
                    <span className="flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
                      <BedDouble aria-hidden="true" size={19} />
                    </span>
                    <h3 className="mt-4 text-lg font-bold">{item.name}</h3>
                    <p className="mt-2 text-sm leading-6 text-foreground-muted">
                      {item.description ??
                        "Accommodation details will be provided by the resort."}
                    </p>
                    <p className="mt-4 flex items-center gap-2 text-sm font-medium">
                      <UsersRound
                        aria-hidden="true"
                        size={16}
                        className="text-primary"
                      />
                      Up to {item.maxGuests} guests
                    </p>
                    {item.amenities.length > 0 && (
                      <ul
                        className="mt-4 flex flex-wrap gap-2"
                        aria-label={`${item.name} amenities`}
                      >
                        {item.amenities.map((amenity) => (
                          <li
                            key={amenity.id}
                            className="rounded-full bg-background px-2.5 py-1 text-xs text-muted-foreground"
                          >
                            {amenity.name}
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function LoadingState({ label }: { label: string }) {
  return (
    <Card>
      <p
        className="py-16 text-center text-sm text-muted-foreground"
        role="status"
      >
        {label}
      </p>
    </Card>
  );
}

function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <Card>
      <div className="flex min-h-40 flex-col items-center justify-center gap-4 px-5 text-center">
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      </div>
    </Card>
  );
}
