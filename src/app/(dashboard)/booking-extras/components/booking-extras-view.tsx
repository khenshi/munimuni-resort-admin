"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  StatusBadge,
} from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import {
  createBookingExtra,
  getBookingExtra,
  listBookingExtras,
  updateBookingExtra,
  type BookingExtra,
  type BookingExtraEffect,
  type BookingExtraPackageType,
  type BookingExtraPricingMode,
  type BookingExtraStatus,
  type CreateBookingExtraInput,
  type UpdateBookingExtraInput,
} from "@/lib/booking-extras";
import { hasPermission, permissions } from "@/lib/auth/permissions";

type StatusFilter = "" | BookingExtraStatus;
type PackageTypeFilter = "" | BookingExtraPackageType;

const pricingLabels: Record<BookingExtraPricingMode, string> = {
  FLAT: "Flat",
  PER_GUEST: "Per guest",
  PER_NIGHT: "Per night",
  PER_QUANTITY: "Per quantity",
};

const packageTypeLabels: Record<BookingExtraPackageType, string> = {
  DAY_TOUR: "Day tour",
  OVERNIGHT: "Overnight",
};

function money(value: string): string {
  const [whole, decimals = "00"] = value.split(".");
  return `₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decimals.padEnd(2, "0")}`;
}

function errorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "Booking extras could not be loaded. Please try again.";
  if (error.status === 403)
    return "You do not have permission to view booking extras.";
  if (error.status === 404)
    return "This booking extra no longer exists. Refresh the catalog and try again.";
  if (error.status === 429)
    return "Too many requests. Please wait before trying again.";
  if (error.status === 503)
    return "The booking extras service is temporarily unavailable.";
  return error.message;
}

function mutationErrorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "The booking extra could not be saved. Please try again.";
  if (error.status === 403)
    return "You do not have permission to change booking extras.";
  if (error.status === 404)
    return "This booking extra no longer exists. Close the dialog and refresh the catalog.";
  if (error.status === 409)
    return `${error.message} The catalog has been refreshed.`;
  if (error.status === 429)
    return "Too many requests. Please wait before trying again.";
  if (error.status === 503)
    return "The booking extras service is temporarily unavailable.";
  return error.message;
}

function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiRequestError)) return {};
  return Object.fromEntries(
    (error.body?.errors ?? [])
      .filter((issue) => typeof issue.path[0] === "string")
      .map((issue) => [String(issue.path[0]), issue.message]),
  );
}

function normalizeMoney(value: string): string {
  const [whole, decimals = ""] = value.split(".");
  return `${whole}.${decimals.padEnd(2, "0")}`;
}

export function BookingExtrasView() {
  const { user } = useAuth();
  const [extras, setExtras] = useState<BookingExtra[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("");
  const [packageType, setPackageType] = useState<PackageTypeFilter>("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selected, setSelected] = useState<BookingExtra | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<BookingExtra | null>(null);
  const [changingStatus, setChangingStatus] = useState<BookingExtra | null>(
    null,
  );
  const canCreate = hasPermission(user, permissions.bookingExtrasCreate);
  const canUpdate = hasPermission(user, permissions.bookingExtrasUpdate);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listBookingExtras({
        search: search || undefined,
        status: status || undefined,
        packageType: packageType || undefined,
        page,
        limit: 20,
      });
      setExtras(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [packageType, page, search, status]);

  useEffect(() => {
    void load();
  }, [load]);

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  async function openDetails(extra: BookingExtra) {
    setLoadingId(extra.id);
    setError(null);
    try {
      setSelected(await getBookingExtra(extra.id));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <div>
      <PageHeader
        title="Booking extras"
        description="Manage optional extras offered with future bookings. Historical booking values remain unchanged."
      >
        {canCreate && (
          <Button onClick={() => setCreating(true)}>Add booking extra</Button>
        )}
      </PageHeader>

      {notice && (
        <p
          role="status"
          className="mb-4 rounded-lg border border-primary/20 bg-primary-soft px-4 py-3 text-sm text-foreground"
        >
          {notice}
        </p>
      )}

      <Card className="mb-4">
        <form
          onSubmit={applySearch}
          className="grid gap-3 lg:grid-cols-[minmax(220px,1fr)_180px_180px_auto]"
        >
          <Input
            aria-label="Search booking extras"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            maxLength={150}
            placeholder="Search name or slug"
          />
          <select
            aria-label="Filter booking extras by status"
            value={status}
            onChange={(event) => {
              setPage(1);
              setStatus(event.target.value as StatusFilter);
            }}
            className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
          <select
            aria-label="Filter booking extras by package type"
            value={packageType}
            onChange={(event) => {
              setPage(1);
              setPackageType(event.target.value as PackageTypeFilter);
            }}
            className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          >
            <option value="">All package types</option>
            <option value="DAY_TOUR">Day tour</option>
            <option value="OVERNIGHT">Overnight</option>
          </select>
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </form>
      </Card>

      <Card>
        {error ? (
          <div className="flex min-h-52 flex-col items-center justify-center gap-4 text-center">
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
            <Button size="sm" variant="secondary" onClick={() => void load()}>
              Retry
            </Button>
          </div>
        ) : loading ? (
          <p
            role="status"
            className="py-20 text-center text-sm text-muted-foreground"
          >
            Loading booking extras…
          </p>
        ) : extras.length === 0 ? (
          <EmptyState
            title="No booking extras found"
            description={
              search || status || packageType
                ? "No extras match the current filters."
                : "Configured booking extras will appear here."
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-220 border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="px-3 py-3 font-semibold">Extra</th>
                    <th className="px-3 py-3 font-semibold">Price</th>
                    <th className="px-3 py-3 font-semibold">Pricing</th>
                    <th className="px-3 py-3 font-semibold">Applies to</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="px-3 py-3 text-right font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {extras.map((extra) => (
                    <tr
                      key={extra.id}
                      className="border-b border-border-soft last:border-0"
                    >
                      <td className="px-3 py-4">
                        <p className="font-semibold text-foreground">
                          {extra.name}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          /{extra.slug}
                        </p>
                      </td>
                      <td className="px-3 py-4 font-medium tabular-nums">
                        {money(extra.price)}
                      </td>
                      <td className="px-3 py-4">
                        {pricingLabels[extra.pricingMode]}
                      </td>
                      <td className="px-3 py-4 text-foreground-muted">
                        {extra.applicablePackageTypes
                          .map((type) => packageTypeLabels[type])
                          .join(", ")}
                      </td>
                      <td className="px-3 py-4">
                        <StatusBadge
                          tone={
                            extra.status === "ACTIVE" ? "success" : "neutral"
                          }
                        >
                          {extra.status === "ACTIVE" ? "Active" : "Inactive"}
                        </StatusBadge>
                      </td>
                      <td className="px-3 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={loadingId === extra.id}
                            onClick={() => void openDetails(extra)}
                          >
                            {loadingId === extra.id ? "Loading…" : "View"}
                          </Button>
                          {canUpdate && (
                            <>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => setEditing(extra)}
                              >
                                Edit
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => setChangingStatus(extra)}
                              >
                                {extra.status === "ACTIVE"
                                  ? "Inactivate"
                                  : "Activate"}
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-soft pt-4">
              <p className="text-sm text-muted-foreground">
                {total} {total === 1 ? "extra" : "extras"}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((value) => value - 1)}
                >
                  Previous
                </Button>
                <span className="text-sm text-muted-foreground">
                  Page {page} of {Math.max(totalPages, 1)}
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page >= totalPages}
                  onClick={() => setPage((value) => value + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      {selected && (
        <BookingExtraDetails
          extra={selected}
          onClose={() => setSelected(null)}
        />
      )}
      {creating && (
        <BookingExtraFormDialog
          title="Add booking extra"
          onClose={() => setCreating(false)}
          onSubmit={(input) =>
            createBookingExtra(input as CreateBookingExtraInput)
          }
          onConflict={load}
          onSaved={() => {
            setCreating(false);
            setNotice("Booking extra created successfully.");
            if (page === 1) void load();
            else setPage(1);
          }}
        />
      )}
      {editing && (
        <BookingExtraFormDialog
          title="Edit booking extra"
          extra={editing}
          onClose={() => setEditing(null)}
          onSubmit={(input) => updateBookingExtra(editing.id, input)}
          onConflict={load}
          onSaved={() => {
            setEditing(null);
            setNotice("Booking extra updated successfully.");
            void load();
          }}
        />
      )}
      {changingStatus && (
        <BookingExtraStatusDialog
          extra={changingStatus}
          onClose={() => setChangingStatus(null)}
          onConflict={load}
          onSaved={() => {
            const wasActive = changingStatus.status === "ACTIVE";
            setChangingStatus(null);
            setNotice(
              `Booking extra ${wasActive ? "inactivated" : "activated"} successfully.`,
            );
            void load();
          }}
        />
      )}
    </div>
  );
}

interface BookingExtraFormDialogProps {
  title: string;
  extra?: BookingExtra;
  onClose: () => void;
  onSubmit: (
    input: CreateBookingExtraInput | UpdateBookingExtraInput,
  ) => Promise<BookingExtra>;
  onConflict: () => Promise<void>;
  onSaved: () => void;
}

function BookingExtraFormDialog({
  title,
  extra,
  onClose,
  onSubmit,
  onConflict,
  onSaved,
}: BookingExtraFormDialogProps) {
  const [name, setName] = useState(extra?.name ?? "");
  const [slug, setSlug] = useState(extra?.slug ?? "");
  const [description, setDescription] = useState(extra?.description ?? "");
  const [status, setStatus] = useState<BookingExtraStatus>(
    extra?.status ?? "INACTIVE",
  );
  const [applicablePackageTypes, setApplicablePackageTypes] = useState<
    BookingExtraPackageType[]
  >(extra?.applicablePackageTypes ?? []);
  const [pricingMode, setPricingMode] = useState<BookingExtraPricingMode>(
    extra?.pricingMode ?? "FLAT",
  );
  const [price, setPrice] = useState(extra?.price ?? "");
  const [maxQuantity, setMaxQuantity] = useState(
    extra?.maxQuantity === null || extra?.maxQuantity === undefined
      ? ""
      : String(extra.maxQuantity),
  );
  const [effect, setEffect] = useState<BookingExtraEffect>(
    extra?.effect ?? "NONE",
  );
  const [earlyCheckInTime, setEarlyCheckInTime] = useState(
    extra?.earlyCheckInTime ?? "",
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function togglePackageType(type: BookingExtraPackageType) {
    setApplicablePackageTypes((current) =>
      current.includes(type)
        ? current.filter((item) => item !== type)
        : [...current, type],
    );
  }

  function validate(): Record<string, string> {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "Name is required.";
    if (!slug.trim()) next.slug = "Slug is required.";
    else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug.trim()))
      next.slug = "Use lowercase letters, numbers, and single hyphens only.";
    if (!applicablePackageTypes.length)
      next.applicablePackageTypes = "Select at least one package type.";
    if (!/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/.test(price.trim()))
      next.price = "Enter a valid amount with no more than two decimals.";
    if (pricingMode === "PER_QUANTITY") {
      const quantity = Number(maxQuantity);
      if (
        !maxQuantity ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 100
      )
        next.maxQuantity = "Enter a maximum quantity from 1 to 100.";
    }
    if (effect === "EARLY_CHECK_IN") {
      if (
        applicablePackageTypes.length !== 1 ||
        applicablePackageTypes[0] !== "OVERNIGHT"
      )
        next.applicablePackageTypes =
          "Early check-in must apply only to overnight packages.";
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(earlyCheckInTime))
        next.earlyCheckInTime = "Choose a valid early check-in time.";
    }
    return next;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validate();
    setErrors(validation);
    setError(null);
    if (Object.keys(validation).length) return;

    const input: CreateBookingExtraInput | UpdateBookingExtraInput = {
      name: name.trim(),
      slug: slug.trim(),
      description: description.trim() || null,
      status,
      applicablePackageTypes,
      pricingMode,
      price: normalizeMoney(price.trim()),
      maxQuantity: pricingMode === "PER_QUANTITY" ? Number(maxQuantity) : null,
      effect,
      earlyCheckInTime: effect === "EARLY_CHECK_IN" ? earlyCheckInTime : null,
    };

    setSaving(true);
    try {
      await onSubmit(input);
      onSaved();
    } catch (caught) {
      setErrors(fieldErrors(caught));
      setError(mutationErrorMessage(caught));
      if (caught instanceof ApiRequestError && caught.status === 409)
        await onConflict();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog title={title} onClose={onClose} size="lg">
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" required error={errors.name}>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={150}
              required
            />
          </Field>
          <Field label="Slug" required error={errors.slug}>
            <Input
              value={slug}
              onChange={(event) => setSlug(event.target.value.toLowerCase())}
              maxLength={160}
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              placeholder="early-check-in"
              required
            />
          </Field>
        </div>

        <Field label="Description" error={errors.description}>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={1000}
            rows={3}
            className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          />
        </Field>

        <fieldset>
          <legend className="mb-2 text-[12.5px] font-semibold text-foreground-soft">
            Applicable package types
            <span aria-hidden="true" className="ml-[3px] text-destructive">
              *
            </span>
          </legend>
          <div className="flex flex-wrap gap-4">
            {(["DAY_TOUR", "OVERNIGHT"] as const).map((type) => (
              <label
                key={type}
                className="flex items-center gap-2 text-sm text-foreground"
              >
                <input
                  type="checkbox"
                  checked={applicablePackageTypes.includes(type)}
                  disabled={effect === "EARLY_CHECK_IN" && type === "DAY_TOUR"}
                  onChange={() => togglePackageType(type)}
                />
                {packageTypeLabels[type]}
              </label>
            ))}
          </div>
          {errors.applicablePackageTypes && (
            <p role="alert" className="mt-1.5 text-xs text-destructive">
              {errors.applicablePackageTypes}
            </p>
          )}
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Pricing mode" required error={errors.pricingMode}>
            <select
              value={pricingMode}
              onChange={(event) => {
                const next = event.target.value as BookingExtraPricingMode;
                setPricingMode(next);
                if (next !== "PER_QUANTITY") setMaxQuantity("");
              }}
              className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            >
              {Object.entries(pricingLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Price" required error={errors.price}>
            <Input
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              inputMode="decimal"
              placeholder="500.00"
              required
            />
          </Field>
        </div>

        {pricingMode === "PER_QUANTITY" && (
          <Field label="Maximum quantity" required error={errors.maxQuantity}>
            <Input
              type="number"
              value={maxQuantity}
              onChange={(event) => setMaxQuantity(event.target.value)}
              min={1}
              max={100}
              step={1}
              required
            />
          </Field>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Effect" required error={errors.effect}>
            <select
              value={effect}
              onChange={(event) => {
                const next = event.target.value as BookingExtraEffect;
                setEffect(next);
                if (next === "EARLY_CHECK_IN")
                  setApplicablePackageTypes(["OVERNIGHT"]);
                else setEarlyCheckInTime("");
              }}
              className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            >
              <option value="NONE">No schedule change</option>
              <option value="EARLY_CHECK_IN">Early check-in</option>
            </select>
          </Field>
          {effect === "EARLY_CHECK_IN" && (
            <Field
              label="Early check-in time"
              required
              error={errors.earlyCheckInTime}
            >
              <Input
                type="time"
                value={earlyCheckInTime}
                onChange={(event) => setEarlyCheckInTime(event.target.value)}
                required
              />
            </Field>
          )}
        </div>

        <Field label="Status" required error={errors.status}>
          <select
            value={status}
            onChange={(event) =>
              setStatus(event.target.value as BookingExtraStatus)
            }
            className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          >
            <option value="INACTIVE">Inactive</option>
            <option value="ACTIVE">Active</option>
          </select>
        </Field>

        <p className="text-xs leading-5 text-muted-foreground">
          Catalog changes apply only to future quotes. Saved payment requests
          and reservations keep their historical values.
        </p>
        <div className="flex justify-end gap-2 border-t border-border-soft pt-4">
          <Button variant="secondary" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : extra ? "Save changes" : "Create extra"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function BookingExtraStatusDialog({
  extra,
  onClose,
  onConflict,
  onSaved,
}: {
  extra: BookingExtra;
  onClose: () => void;
  onConflict: () => Promise<void>;
  onSaved: () => void;
}) {
  const activating = extra.status === "INACTIVE";
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setSaving(true);
    setError(null);
    try {
      await updateBookingExtra(extra.id, {
        status: activating ? "ACTIVE" : "INACTIVE",
      });
      onSaved();
    } catch (caught) {
      setError(mutationErrorMessage(caught));
      if (caught instanceof ApiRequestError && caught.status === 409)
        await onConflict();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      title={`${activating ? "Activate" : "Inactivate"} booking extra`}
      onClose={onClose}
    >
      <p className="text-sm leading-6 text-foreground-muted">
        {activating
          ? `Make ${extra.name} available for future eligible quotes?`
          : `Remove ${extra.name} from future discovery and quotes? Existing payment requests and reservations will not change.`}
      </p>
      {error && (
        <p
          role="alert"
          className="mt-4 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-2 border-t border-border-soft pt-4">
        <Button variant="secondary" disabled={saving} onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant={activating ? "primary" : "danger"}
          disabled={saving}
          onClick={() => void submit()}
        >
          {saving ? "Saving…" : activating ? "Activate" : "Inactivate"}
        </Button>
      </div>
    </Dialog>
  );
}

function BookingExtraDetails({
  extra,
  onClose,
}: {
  extra: BookingExtra;
  onClose: () => void;
}) {
  const quantity =
    extra.pricingMode === "PER_QUANTITY"
      ? `Maximum ${extra.maxQuantity ?? "not configured"}`
      : "Determined by pricing mode";
  const effect =
    extra.effect === "EARLY_CHECK_IN"
      ? `Early check-in at ${extra.earlyCheckInTime ?? "not configured"}`
      : "No schedule change";

  return (
    <Dialog
      title={extra.name}
      description={
        <>
          <span>/{extra.slug}</span>
          <StatusBadge tone={extra.status === "ACTIVE" ? "success" : "neutral"}>
            {extra.status === "ACTIVE" ? "Active" : "Inactive"}
          </StatusBadge>
        </>
      }
      onClose={onClose}
      size="lg"
    >
      <p className="text-sm leading-6 text-foreground-muted">
        {extra.description || "No description provided."}
      </p>
      <dl className="mt-5 grid gap-5 border-t border-border-soft pt-5 text-sm sm:grid-cols-2">
        <Detail label="Price" value={money(extra.price)} />
        <Detail label="Pricing mode" value={pricingLabels[extra.pricingMode]} />
        <Detail
          label="Applicable packages"
          value={extra.applicablePackageTypes
            .map((type) => packageTypeLabels[type])
            .join(", ")}
        />
        <Detail label="Quantity" value={quantity} />
        <Detail label="Effect" value={effect} />
        <Detail label="Catalog ID" value={extra.id} />
      </dl>
      <p className="mt-5 border-t border-border-soft pt-4 text-xs leading-5 text-muted-foreground">
        Changes to this catalog entry affect future quotes only. Existing
        payment requests and reservations keep their saved snapshot values.
      </p>
    </Dialog>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-foreground">{value}</dd>
    </div>
  );
}
