"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { Button, Dialog, Field, Input } from "@/components/ui";
import {
  ApiRequestError,
  getIdempotencyAttempt,
  getValidationErrorMessage,
  type IdempotencyAttempt,
} from "@/lib/api";
import {
  addReservationCharge,
  listReservationCharges,
  type ReservationCharge,
} from "@/lib/payments/additional-charges-api";
import {
  formatMoneyInput,
  sanitizeMoneyInput,
} from "@/lib/payments/payment-rules";

function money(value: string) {
  const [whole, decimals = "00"] = value.split(".");
  return `₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decimals}`;
}
function message(error: unknown) {
  if (error instanceof ApiRequestError) {
    if (error.status === 403)
      return "You do not have permission to manage booking charges.";
    if (error.status === 404 || error.status === 410)
      return "Additional charges are unavailable for this booking.";
    return error.message;
  }
  return "The charge request could not be completed. Please retry.";
}

export function ReservationCharges({
  reservationId,
  reference,
  actorId,
  canAdd,
  visible,
  open,
  onOpen,
  onClose,
  onBusyChange,
  onAdded,
  refreshKey,
  showAddButton = true,
}: {
  reservationId: string;
  reference: string;
  actorId: string;
  canAdd: boolean;
  visible: boolean;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onBusyChange: (busy: boolean) => void;
  onAdded: () => Promise<void>;
  refreshKey: number;
  showAddButton?: boolean;
}) {
  const [charges, setCharges] = useState<ReservationCharge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!visible) return;
    let active = true;
    setLoading(true);
    setError(null);
    void listReservationCharges(reservationId)
      .then((rows) => {
        if (active) setCharges(rows);
      })
      .catch((caught) => {
        if (active) setError(message(caught));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reservationId, visible, refreshKey, retry]);

  return (
    <section
      hidden={!visible}
      className="mt-5 border-t border-border-soft pt-5"
      aria-label="Additional booking charges"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">Additional charges</h3>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setRetry((value) => value + 1)}
            disabled={loading}
          >
            Refresh
          </Button>
          {showAddButton && canAdd && (
            <Button size="sm" variant="secondary" onClick={onOpen}>
              <Plus size={15} aria-hidden="true" /> Add charge
            </Button>
          )}
        </div>
      </div>
      {loading ? (
        <p role="status" className="mt-3 text-sm text-muted-foreground">
          Loading charges…
        </p>
      ) : error ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      ) : charges.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          No additional charges.
        </p>
      ) : (
        <ul className="mt-3 max-h-80 divide-y divide-border-soft overflow-y-auto overscroll-contain">
          {charges.map((charge) => (
            <li
              key={charge.id}
              className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium break-words">{charge.name}</p>
                {charge.description && (
                  <p className="mt-1 text-xs break-words text-foreground-muted">
                    {charge.description}
                  </p>
                )}
                <p className="mt-1 text-xs text-muted-foreground">
                  {charge.quantity} × {money(charge.unitPrice)} ·{" "}
                  {new Intl.DateTimeFormat("en-PH", {
                    dateStyle: "medium",
                    timeZone: "Asia/Manila",
                  }).format(new Date(charge.createdAt))}{" "}
                  · {charge.recordedBy.firstName} {charge.recordedBy.lastName}
                </p>
              </div>
              <p className="shrink-0 text-sm font-semibold tabular-nums">
                {money(charge.subtotal)}
              </p>
            </li>
          ))}
        </ul>
      )}
      {open && (
        <AddChargeDialog
          reservationId={reservationId}
          reference={reference}
          actorId={actorId}
          canAdd={canAdd}
          onClose={onClose}
          onBusyChange={onBusyChange}
          onSaved={async (charge) => {
            setCharges((current) =>
              current.some((item) => item.id === charge.id)
                ? current
                : [...current, charge],
            );
            await onAdded();
          }}
        />
      )}
    </section>
  );
}

function AddChargeDialog({
  reservationId,
  reference,
  actorId,
  canAdd,
  onClose,
  onBusyChange,
  onSaved,
}: {
  reservationId: string;
  reference: string;
  actorId: string;
  canAdd: boolean;
  onClose: () => void;
  onBusyChange: (busy: boolean) => void;
  onSaved: (charge: ReservationCharge) => Promise<void>;
}) {
  const formId = useId();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [price, setPrice] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [saved, setSaved] = useState<ReservationCharge | null>(null);
  const attempt = useRef<IdempotencyAttempt | null>(null);
  const inFlight = useRef(false);
  const locked = submitting || uncertain;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (inFlight.current || (!canAdd && !saved)) return;
    const input = {
      name: name.trim(),
      description: description.trim() || null,
      quantity: Number(quantity),
      unitPrice: formatMoneyInput(price),
    };
    const fields: Record<string, string> = {};
    if (!input.name || input.name.length > 150)
      fields.name = "Enter a charge name of 1–150 characters.";
    if (
      !Number.isInteger(input.quantity) ||
      input.quantity < 1 ||
      input.quantity > 1000
    )
      fields.quantity = "Use a whole quantity from 1 to 1000.";
    if (
      !/^(?:0|[1-9]\d{0,9})\.\d{2}$/.test(input.unitPrice) ||
      input.unitPrice === "0.00"
    )
      fields.unitPrice = "Enter a positive price with at most 10 whole digits.";
    if (description.length > 1000)
      fields.description = "Use 1000 characters or fewer.";
    setErrors(fields);
    if (Object.keys(fields).length && !saved) return;
    inFlight.current = true;
    setSubmitting(true);
    onBusyChange(true);
    setError(null);
    setRequestId(null);
    let unconfirmed = false;
    let confirmed = saved;
    try {
      if (!confirmed) {
        attempt.current = getIdempotencyAttempt(
          attempt.current,
          JSON.stringify({ actorId, reservationId, ...input }),
        );
        confirmed = await addReservationCharge(reservationId, {
          ...input,
          idempotencyKey: attempt.current.key,
        });
        setSaved(confirmed);
        setUncertain(false);
      }
      await onSaved(confirmed);
      onClose();
    } catch (caught) {
      unconfirmed =
        !confirmed &&
        (!(caught instanceof ApiRequestError) ||
          caught.status === 0 ||
          caught.status >= 500 ||
          uncertain);
      setUncertain(unconfirmed);
      setError(
        confirmed
          ? "Charge saved. Booking details could not be refreshed; retry refresh before recording payment."
          : unconfirmed
            ? "The result could not be confirmed. Retry to recover this charge before adding another."
            : message(caught),
      );
      if (caught instanceof ApiRequestError) {
        setRequestId(caught.requestId);
        if (!unconfirmed && !confirmed)
          setErrors(
            Object.fromEntries(
              (caught.body?.errors ?? []).map((issue) => [
                issue.path.join("."),
                getValidationErrorMessage(issue),
              ]),
            ),
          );
      }
    } finally {
      inFlight.current = false;
      setSubmitting(false);
      onBusyChange(unconfirmed);
    }
  }

  return (
    <Dialog
      title="Add charge"
      onClose={() => {
        if (!locked) onClose();
      }}
      size="md"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" disabled={locked} onClick={onClose}>
            {saved ? "Close" : "Cancel"}
          </Button>
          <Button
            form={formId}
            type="submit"
            loading={submitting}
            disabled={!canAdd && !saved}
          >
            {saved
              ? "Refresh booking"
              : uncertain
                ? "Retry charge"
                : "Add charge"}
          </Button>
        </div>
      }
    >
      <p className="mb-4 text-sm font-semibold break-all">{reference}</p>
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-destructive-border bg-destructive-soft p-3 text-sm text-destructive"
        >
          <p>{error}</p>
          {requestId && <p className="mt-1 text-xs">Request ID: {requestId}</p>}
        </div>
      )}
      <form id={formId} onSubmit={submit}>
        <fieldset disabled={locked || Boolean(saved)} className="space-y-4">
          <Field label="Charge name" required error={errors.name}>
            <Input
              required
              maxLength={150}
              placeholder="e.g. Damaged towel"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Quantity" required error={errors.quantity}>
              <Input
                type="number"
                min={1}
                max={1000}
                step={1}
                required
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
              />
            </Field>
            <Field label="Unit price (₱)" required error={errors.unitPrice}>
              <Input
                inputMode="decimal"
                required
                maxLength={13}
                placeholder="0.00"
                value={price}
                onChange={(event) =>
                  setPrice(sanitizeMoneyInput(event.target.value))
                }
              />
            </Field>
          </div>
          <Field label="Description (optional)" error={errors.description}>
            <textarea
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm focus-visible:outline-primary"
              rows={3}
              maxLength={1000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </Field>
        </fieldset>
      </form>
    </Dialog>
  );
}
