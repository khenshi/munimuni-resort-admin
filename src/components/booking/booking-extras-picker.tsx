"use client";

import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui";
import type {
  BookingExtraSelection,
  BookingExtraPricingMode,
  PublicBookingExtra,
} from "@/lib/booking-extras";

const pricingLabels: Record<BookingExtraPricingMode, string> = {
  FLAT: "per booking",
  PER_GUEST: "per guest",
  PER_NIGHT: "per night",
  PER_QUANTITY: "per item",
};

function money(value: string): string {
  const [whole, decimals = "00"] = value.split(".");
  return `₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decimals.padEnd(2, "0")}`;
}

export function BookingExtrasPicker({
  extras,
  selected,
  loading,
  error,
  disabled,
  onRetry,
  onChange,
}: {
  extras: PublicBookingExtra[];
  selected: BookingExtraSelection[];
  loading: boolean;
  error: string | null;
  disabled: boolean;
  onRetry: () => void;
  onChange: (selected: BookingExtraSelection[]) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const [listHeight, setListHeight] = useState<number>();

  useEffect(() => {
    const list = listRef.current;
    if (!list || extras.length <= 5) return;
    const rows = Array.from(list.children).slice(0, 5);
    const measure = () => {
      const spacing = parseFloat(getComputedStyle(list).rowGap) || 0;
      const height = rows.reduce(
        (total, row) => total + row.getBoundingClientRect().height,
        0,
      );
      setListHeight(Math.ceil(height + spacing * (rows.length - 1)));
    };
    const observer = new ResizeObserver(measure);
    rows.forEach((row) => observer.observe(row));
    observer.observe(list);
    measure();
    return () => observer.disconnect();
  }, [extras, loading, error]);

  return (
    <section
      aria-label="Optional booking extras"
      className="space-y-3 rounded-xl border border-border bg-background p-4"
    >
      <div>
        <h3 className="text-sm font-semibold">Optional extras</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Choose any available extras. The server will calculate their final
          price with the booking quote.
        </p>
      </div>
      {loading ? (
        <p role="status" className="text-sm text-muted-foreground">
          Loading optional extras…
        </p>
      ) : error ? (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
          <button
            type="button"
            className="text-sm font-semibold text-primary underline-offset-2 hover:underline"
            onClick={onRetry}
            disabled={disabled}
          >
            Retry extras
          </button>
        </div>
      ) : extras.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No optional extras are currently available.
        </p>
      ) : (
        <div
          ref={listRef}
          role="region"
          aria-label="Available optional extras"
          tabIndex={extras.length > 5 ? 0 : undefined}
          style={
            extras.length > 5 && listHeight
              ? { maxHeight: listHeight }
              : undefined
          }
          className="flex flex-col gap-2 overflow-y-auto overscroll-contain focus-visible:rounded-lg focus-visible:outline-2 focus-visible:outline-primary"
        >
          {extras.map((extra) => {
            const selection = selected.find(
              (item) => item.extraId === extra.id,
            );
            return (
              <div
                key={extra.id}
                className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-3 rounded-lg border border-border-soft bg-surface p-3"
              >
                <label className="flex min-w-0 items-start gap-3">
                  <input
                    type="checkbox"
                    aria-label={`Add ${extra.name}`}
                    checked={!!selection}
                    disabled={disabled}
                    onChange={(event) => {
                      if (event.target.checked) {
                        onChange([
                          ...selected,
                          {
                            extraId: extra.id,
                            ...(extra.pricingMode === "PER_QUANTITY" && {
                              quantity: 1,
                            }),
                          },
                        ]);
                      } else {
                        onChange(
                          selected.filter((item) => item.extraId !== extra.id),
                        );
                      }
                    }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">
                      {extra.name}
                    </span>
                    {extra.description && (
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {extra.description}
                      </span>
                    )}
                  </span>
                </label>
                <div className="max-w-40 text-right">
                  <p className="text-sm font-semibold tabular-nums text-primary">
                    {money(extra.price)} {pricingLabels[extra.pricingMode]}
                  </p>
                  {selection && extra.pricingMode === "PER_QUANTITY" && (
                    <label className="mt-2 flex items-center justify-end gap-2 text-xs text-foreground-muted">
                      Quantity
                      <span className="block w-20 shrink-0">
                        <Input
                          type="number"
                          aria-label={`${extra.name} quantity`}
                          required
                          min={1}
                          max={extra.maxQuantity ?? 100}
                          step={1}
                          value={selection.quantity ?? 1}
                          disabled={disabled}
                          onChange={(event) => {
                            const quantity = Math.max(
                              1,
                              Math.min(
                                extra.maxQuantity ?? 100,
                                Math.trunc(Number(event.target.value) || 1),
                              ),
                            );
                            onChange(
                              selected.map((item) =>
                                item.extraId === extra.id
                                  ? { ...item, quantity }
                                  : item,
                              ),
                            );
                          }}
                        />
                      </span>
                    </label>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
