"use client";

import { useId, useRef, useState } from "react";
import { BedDouble, Plus, Search, X } from "lucide-react";
import { Button, Input } from "@/components/ui";
import type { AccommodationType } from "@/lib/accommodations/types";

const PAGE_SIZE = 5;
const isAvailable = (option: AccommodationType) =>
  option.status === "ACTIVE" && option.activeUnitCount > 0;

export function PackageAccommodationsEditor({
  options,
  quantities,
  onChange,
}: {
  options: AccommodationType[];
  quantities: Record<string, number>;
  onChange: (id: string, quantity: number) => void;
}) {
  const [isBrowsing, setIsBrowsing] = useState(false);
  const [search, setSearch] = useState("");
  const [showUnavailable, setShowUnavailable] = useState(false);
  const [page, setPage] = useState(1);
  const browserId = useId();
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const selected = options.filter((option) => quantities[option.id] > 0);
  const matches = options.filter(
    (option) =>
      !quantities[option.id] &&
      (showUnavailable || isAvailable(option)) &&
      option.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const totalPages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const roomCount = selected.reduce(
    (sum, option) => sum + quantities[option.id],
    0,
  );

  function closeBrowser() {
    setIsBrowsing(false);
    addButtonRef.current?.focus();
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p
          className="text-xs font-medium text-muted-foreground"
          aria-live="polite"
        >
          {selected.length === 0
            ? "No accommodations included"
            : `${selected.length} ${selected.length === 1 ? "type" : "types"} included · ${roomCount} ${roomCount === 1 ? "unit" : "units"}`}
        </p>
        <Button
          ref={addButtonRef}
          variant="secondary"
          size="sm"
          aria-expanded={isBrowsing}
          aria-controls={browserId}
          onClick={() => setIsBrowsing((current) => !current)}
        >
          <Plus size={14} aria-hidden="true" /> Add accommodation
        </Button>
      </div>

      {selected.length > 0 ? (
        <div className="overflow-hidden rounded-xl border border-border">
          <ul
            aria-label="Included accommodations"
            tabIndex={0}
            className="max-h-80 divide-y divide-border-soft overflow-y-auto overscroll-contain [scrollbar-gutter:stable] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30 focus-visible:ring-inset"
          >
            {selected.map((option) => (
              <li
                key={option.id}
                className="flex flex-wrap items-center gap-3 p-3 sm:px-4"
              >
                <BedDouble
                  size={18}
                  className="hidden shrink-0 text-muted-foreground sm:block"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1 basis-40">
                  <p className="break-words text-sm font-medium">
                    {option.name}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {option.maxGuests} guests per unit ·{" "}
                    {option.activeUnitCount} active units
                  </p>
                  {!isAvailable(option) && (
                    <p className="mt-1 text-xs text-warning">
                      {option.status !== "ACTIVE"
                        ? "Inactive accommodation"
                        : "No active units"}{" "}
                      · Remove or replace before activating.
                    </p>
                  )}
                </div>
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  Units
                  <Input
                    type="number"
                    min={1}
                    max={Math.max(
                      1,
                      option.activeUnitCount,
                      quantities[option.id],
                    )}
                    value={quantities[option.id]}
                    onChange={(event) =>
                      onChange(
                        option.id,
                        Math.max(
                          1,
                          Math.min(
                            Math.max(1, option.activeUnitCount),
                            Math.floor(Number(event.target.value) || 1),
                          ),
                        ),
                      )
                    }
                    aria-label={`${option.name} quantity`}
                    className="w-20 tabular-nums"
                  />
                </label>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${option.name}`}
                  onClick={() => onChange(option.id, 0)}
                >
                  <X size={16} aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-border bg-background p-4 text-sm text-muted-foreground">
          Add a room type, then set how many units this package includes.
        </p>
      )}

      {isBrowsing && (
        <div
          id={browserId}
          className="space-y-3 rounded-xl border border-border bg-background p-4"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              closeBrowser();
            }
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <h4 className="text-sm font-semibold">Add accommodations</h4>
            <Button variant="ghost" size="sm" onClick={closeBrowser}>
              Done
            </Button>
          </div>
          <div className="relative">
            <Search
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute top-3 left-3 text-muted-foreground"
            />
            <Input
              autoFocus
              type="search"
              aria-label="Search accommodations"
              placeholder="Search by accommodation name…"
              className="pl-9"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.preventDefault();
              }}
            />
          </div>
          <label className="flex w-fit cursor-pointer items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={showUnavailable}
              onChange={(event) => {
                setShowUnavailable(event.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 accent-primary"
            />
            Show inactive and unavailable types
          </label>
          <ul className="divide-y divide-border-soft">
            {matches.slice(start, start + PAGE_SIZE).map((option) => (
              <li
                key={option.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <p className="break-words text-sm font-medium">
                    {option.name}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {option.maxGuests} guests per unit ·{" "}
                    {option.activeUnitCount} active units
                    {!isAvailable(option) &&
                      (option.status !== "ACTIVE"
                        ? " · Inactive"
                        : " · Unavailable")}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!isAvailable(option)}
                  aria-label={`Add ${option.name}`}
                  onClick={() => onChange(option.id, 1)}
                >
                  <Plus size={14} aria-hidden="true" /> Add
                </Button>
              </li>
            ))}
          </ul>
          {matches.length === 0 && (
            <p className="py-3 text-sm text-muted-foreground">
              {search.trim()
                ? "No accommodations match your search."
                : "No more accommodation types available to add."}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-soft pt-3">
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {matches.length > 0
                ? `${start + 1}–${Math.min(start + PAGE_SIZE, matches.length)} of ${matches.length} types`
                : "0 types"}
            </p>
            {totalPages > 1 && (
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentPage === 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentPage === totalPages}
                  onClick={() => setPage(currentPage + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
