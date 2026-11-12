"use client";

import { ActionButton } from "@/components/ui";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
  TruncatedText,
  RecordActions,
  TablePagination,
  DEFAULT_PAGE_SIZE,
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  StatusBadge,
  statusTone,
} from "@/components/ui";

import {
  useCallback,
  useEffect,
  useId,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useAuth } from "@/components/auth/auth-provider";

import {
  createAccommodationUnit,
  deleteAccommodationUnit,
  getAccommodationUnit,
  getAccommodationUnitBookings,
  listAccommodationTypes,
  listAccommodationUnits,
  updateAccommodationUnit,
} from "@/lib/accommodations/accommodations-api";
import type {
  AccommodationType,
  AccommodationUnitBooking,
  AccommodationUnit,
  AccommodationUnitStatus,
  CreateAccommodationUnitInput,
  UpdateAccommodationUnitInput,
} from "@/lib/accommodations/types";
import { getValidationErrorMessage, ApiRequestError } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { AccommodationSectionNav } from "./accommodation-section-nav";
import { UnitDeactivationDialog } from "./unit-deactivation-dialog";
import { DescriptionPreview } from "./description-preview";

type StatusFilter = "" | AccommodationUnitStatus;
type DialogState =
  | { type: "create" }
  | {
      type: "details";
      unit: AccommodationUnit;
      bookings: AccommodationUnitBooking[];
    }
  | { type: "edit" | "status" | "delete"; unit: AccommodationUnit };

const statusLabels: Record<AccommodationUnitStatus, string> = {
  ACTIVE: "Active",
  INACTIVE: "Inactive",
  MAINTENANCE: "Maintenance",
};

const housekeepingStatusLabels: Record<
  AccommodationUnit["housekeepingStatus"],
  string
> = {
  CLEAN: "Clean",
  DIRTY: "Dirty",
  CLEANING: "Cleaning",
};

const housekeepingStatusTones: Record<
  AccommodationUnit["housekeepingStatus"],
  "success" | "warning" | "danger"
> = {
  CLEAN: "success",
  DIRTY: "danger",
  CLEANING: "warning",
};

export function getErrorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "The request could not be completed. Please try again.";
  if (error.status === 403) return "You do not have permission to do that.";
  if (error.status === 404)
    return "This accommodation unit no longer exists. Refresh the list and try again.";
  if (error.status === 409) return error.message;
  if (error.status === 429)
    return "Too many requests. Please wait before trying again.";
  if (error.status === 503)
    return "The accommodation service is temporarily unavailable.";
  return error.message;
}

function getFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiRequestError)) return {};
  return Object.fromEntries(
    (error.body?.errors ?? [])
      .filter((issue) => typeof issue.path[0] === "string")
      .map((issue) => [
        String(issue.path[0]),
        getValidationErrorMessage(issue),
      ]),
  );
}

export function AccommodationUnitsView() {
  const { user } = useAuth();
  const [units, setUnits] = useState<AccommodationUnit[]>([]);
  const [typeOptions, setTypeOptions] = useState<AccommodationType[]>([]);
  const [typeOptionsError, setTypeOptionsError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [typeId, setTypeId] = useState("");
  const [status, setStatus] = useState<StatusFilter>("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const canCreate = hasPermission(user, permissions.accommodationsCreate);
  const canUpdate = hasPermission(user, permissions.accommodationsUpdate);

  const loadUnits = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await listAccommodationUnits({
        search: search || undefined,
        accommodationTypeId: typeId || undefined,
        status: status || undefined,
        page,
        limit: pageSize,
      });
      setUnits(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  }, [page, pageSize, search, status, typeId]);

  useEffect(() => {
    void loadUnits();
  }, [loadUnits]);

  useEffect(() => {
    void listAccommodationTypes({ page: 1, limit: 100 })
      .then((result) => setTypeOptions(result.data))
      .catch((caught: unknown) => setTypeOptionsError(getErrorMessage(caught)));
  }, []);

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  async function openDetails(unit: AccommodationUnit) {
    setError(null);
    try {
      const [details, bookings] = await Promise.all([
        getAccommodationUnit(unit.id),
        getAccommodationUnitBookings(unit.id),
      ]);
      setDialog({ type: "details", unit: details, bookings });
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    }
  }

  function afterMutation(message: string) {
    setDialog(null);
    setNotice(message);
    void loadUnits();
  }

  return (
    <div>
      <PageHeader
        title="Accommodation administration"
        description="Manage accommodation types, physical units, and amenities."
      />
      <AccommodationSectionNav
        active="units"
        actions={
          canCreate && (
            <Button
              disabled={Boolean(typeOptionsError) || typeOptions.length === 0}
              onClick={() => setDialog({ type: "create" })}
            >
              Add physical unit
            </Button>
          )
        }
      />

      {notice && (
        <p
          role="status"
          className="mb-4 rounded-lg border border-primary/20 bg-primary-soft px-4 py-3 text-sm"
        >
          {notice}
        </p>
      )}
      {typeOptionsError && (
        <p
          role="alert"
          className="mb-4 rounded-lg border border-destructive/20 px-4 py-3 text-sm text-destructive"
        >
          Accommodation type options could not be loaded: {typeOptionsError}
        </p>
      )}

      <Card className="mb-4">
        <form
          onSubmit={applySearch}
          className="grid gap-3 lg:grid-cols-[minmax(200px,1fr)_220px_180px_auto]"
        >
          <Input
            aria-label="Search physical units"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            maxLength={100}
            placeholder="Search by code or name"
          />
          <select
            aria-label="Filter units by accommodation type"
            value={typeId}
            onChange={(event) => {
              setPage(1);
              setTypeId(event.target.value);
            }}
            className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          >
            <option value="">All accommodation types</option>
            {typeOptions.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter units by status"
            value={status}
            onChange={(event) => {
              setPage(1);
              setStatus(event.target.value as StatusFilter);
            }}
            className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
            <option value="MAINTENANCE">Maintenance</option>
          </select>
          <Button type="submit" variant="primary">
            Search
          </Button>
        </form>
      </Card>

      <Card>
        {error ? (
          <ErrorState message={error} onRetry={() => void loadUnits()} />
        ) : isLoading ? (
          <p
            role="status"
            className="py-20 text-center text-sm text-muted-foreground"
          >
            Loading physical units…
          </p>
        ) : units.length === 0 ? (
          <EmptyState
            title="No physical units found"
            description={
              search || typeId || status
                ? "No units match the current filters."
                : "Create a physical unit under an accommodation type to begin tracking inventory."
            }
          />
        ) : (
          <>
            <div className="min-w-0">
              <Table
                label="Physical units"
                columns={[
                  { width: 150 },
                  { width: 240 },
                  { width: 210 },
                  { width: 130 },
                  {
                    width: canUpdate ? 148 : 60,
                    mobileWidth: canUpdate ? 148 : 60,
                    fixed: true,
                  },
                ]}
              >
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead sticky className="whitespace-nowrap">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {units.map((unit) => (
                    <TableRow key={unit.id}>
                      <TableCell className="font-semibold">
                        <TruncatedText>{unit.code}</TruncatedText>
                      </TableCell>
                      <TableCell>
                        <p className="font-medium">
                          <TruncatedText>{unit.name}</TruncatedText>
                        </p>
                        <div className="mt-1 text-xs text-muted-foreground">
                          <DescriptionPreview description={unit.description} />
                        </div>
                      </TableCell>
                      <TableCell className="text-foreground-muted">
                        <TruncatedText>
                          {unit.accommodationType.name}
                        </TruncatedText>
                      </TableCell>
                      <TableCell>
                        <StatusBadge tone={statusTone(unit.status)}>
                          {statusLabels[unit.status]}
                        </StatusBadge>
                      </TableCell>
                      <TableCell sticky>
                        <RecordActions
                          name={unit.name}
                          canUpdate={canUpdate}
                          onDetails={() => void openDetails(unit)}
                          onEdit={() => setDialog({ type: "edit", unit })}
                          onStatus={() => setDialog({ type: "status", unit })}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
        {!isLoading && !error && (
          <TablePagination
            pageSize={pageSize}
            onPageSizeChange={(size) => {
              setPage(1);
              setPageSize(size);
            }}
            page={page}
            totalPages={totalPages}
            total={total}
            count={units.length}
            disabled={isLoading}
            onPageChange={setPage}
          />
        )}
      </Card>

      {dialog?.type === "create" && (
        <AccommodationUnitFormDialog
          title="Add physical unit"
          typeOptions={typeOptions}
          onClose={() => setDialog(null)}
          onSubmit={(input) =>
            createAccommodationUnit(input as CreateAccommodationUnitInput)
          }
          onSaved={() => afterMutation("Physical unit created successfully.")}
        />
      )}
      {dialog?.type === "edit" && (
        <AccommodationUnitFormDialog
          title="Edit physical unit"
          unit={dialog.unit}
          typeOptions={typeOptions}
          onClose={() => setDialog(null)}
          onSubmit={(input) => updateAccommodationUnit(dialog.unit.id, input)}
          onSaved={() => afterMutation("Physical unit updated successfully.")}
        />
      )}
      {dialog?.type === "details" && (
        <AccommodationUnitDetailsDialog
          unit={dialog.unit}
          bookings={dialog.bookings}
          canUpdate={canUpdate}
          onClose={() => setDialog(null)}
          onEdit={() => setDialog({ type: "edit", unit: dialog.unit })}
          onDelete={() => setDialog({ type: "delete", unit: dialog.unit })}
        />
      )}
      {dialog?.type === "status" && (
        <AccommodationUnitStatusDialog
          unit={dialog.unit}
          onClose={() => setDialog(null)}
          onSaved={(nextStatus) =>
            afterMutation(
              `Unit status changed to ${statusLabels[nextStatus].toLowerCase()}.`,
            )
          }
        />
      )}
      {dialog?.type === "delete" && (
        <AccommodationUnitDeleteDialog
          unit={dialog.unit}
          onClose={() => setDialog(null)}
          onSaved={() =>
            afterMutation("Accommodation unit deleted permanently.")
          }
        />
      )}
    </div>
  );
}

function AccommodationUnitFormDialog({
  title,
  unit,
  typeOptions,
  onClose,
  onSubmit,
  onSaved,
}: {
  title: string;
  unit?: AccommodationUnit;
  typeOptions: AccommodationType[];
  onClose: () => void;
  onSubmit: (
    input: CreateAccommodationUnitInput | UpdateAccommodationUnitInput,
  ) => Promise<AccommodationUnit>;
  onSaved: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedTypeId, setSelectedTypeId] = useState(
    unit?.accommodationType.id ?? "",
  );
  const formId = useId();
  const selectedType = typeOptions.find((type) => type.id === selectedTypeId);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    const data = new FormData(event.currentTarget);
    const accommodationTypeId = String(data.get("accommodationTypeId") || "");
    const code = String(data.get("code") || "").trim();
    const name = String(data.get("name") || "").trim();
    const description = String(data.get("description") || "").trim() || null;
    const status = String(
      data.get("status") || "ACTIVE",
    ) as AccommodationUnitStatus;
    const input: CreateAccommodationUnitInput | UpdateAccommodationUnitInput =
      unit
        ? {
            ...(accommodationTypeId !== unit.accommodationType.id && {
              accommodationTypeId,
            }),
            ...(code !== unit.code && { code }),
            ...(name !== unit.name && { name }),
            ...(description !== unit.description && { description }),
          }
        : { accommodationTypeId, code, name, description, status };
    if (unit && Object.keys(input).length === 0) {
      setError("No physical unit details were changed.");
      return;
    }
    setIsSubmitting(true);
    try {
      await onSubmit(input);
      onSaved();
    } catch (caught: unknown) {
      const fields = getFieldErrors(caught);
      setFieldErrors(fields);
      if (!Object.keys(fields).length) setError(getErrorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  }
  return (
    <Dialog
      title={title}
      onClose={onClose}
      size="lg"
      footer={
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            {error && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button form={formId} type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving…" : unit ? "Save changes" : "Create unit"}
            </Button>
          </div>
        </div>
      }
    >
      <form id={formId} className="space-y-4" onSubmit={submit}>
        <Field label="Accommodation type" required>
          <select
            name="accommodationTypeId"
            value={selectedTypeId}
            onChange={(event) => setSelectedTypeId(event.target.value)}
            required
            className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          >
            <option value="" disabled>
              Select a type
            </option>
            {typeOptions.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name} ({type.status === "ACTIVE" ? "active" : "inactive"})
              </option>
            ))}
          </select>
          <FieldError message={fieldErrors.accommodationTypeId} />
        </Field>
        {selectedType && (
          <div className="rounded-lg border border-border-soft bg-background px-3 py-3">
            <p className="text-xs font-semibold text-foreground-soft">
              Accommodation type description
            </p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              {selectedType.description ||
                "This accommodation type has no description."}
            </p>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Unit code" required>
            <Input
              name="code"
              defaultValue={unit?.code}
              minLength={1}
              maxLength={50}
              required
            />
            <span className="mt-1.5 block text-xs font-normal text-muted-foreground">
              The backend normalizes codes to uppercase.
            </span>
            <FieldError message={fieldErrors.code} />
          </Field>
          <Field label="Unit name" required>
            <Input
              name="name"
              defaultValue={unit?.name}
              minLength={1}
              maxLength={100}
              required
            />
            <FieldError message={fieldErrors.name} />
          </Field>
        </div>
        <Field label="Unit-specific description">
          <textarea
            name="description"
            defaultValue={unit?.description ?? ""}
            maxLength={1000}
            rows={4}
            className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          />
          <span className="mt-1.5 block text-xs font-normal text-muted-foreground">
            Add details unique to this room, such as its floor, location, view,
            or nearby facilities. The accommodation-type description remains
            inherited separately.
          </span>
          <FieldError message={fieldErrors.description} />
        </Field>
        {!unit && (
          <Field label="Initial status" required>
            <select
              name="status"
              defaultValue="ACTIVE"
              className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            >
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="MAINTENANCE">Maintenance</option>
            </select>
            <FieldError message={fieldErrors.status} />
          </Field>
        )}
      </form>
    </Dialog>
  );
}

function AccommodationUnitDetailsDialog({
  unit,
  bookings,
  canUpdate,
  onClose,
  onEdit,
  onDelete,
}: {
  unit: AccommodationUnit;
  bookings: AccommodationUnitBooking[];
  canUpdate: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <Dialog
      title="Physical unit details"
      onClose={onClose}
      size="lg"
      footer={
        <div className="flex items-center justify-between gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Close
          </Button>
          {canUpdate && (
            <div className="flex items-center gap-2">
              {unit.status !== "ACTIVE" && (
                <ActionButton
                  action="delete"
                  size="md"
                  type="button"
                  onClick={onDelete}
                >
                  Delete permanently
                </ActionButton>
              )}
              <Button type="button" onClick={onEdit}>
                Edit unit
              </Button>
            </div>
          )}
        </div>
      }
    >
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <Detail label="Code" value={unit.code} />
        <Detail label="Unit ID" value={unit.id} />
        <Detail
          label="Status"
          value={
            <StatusBadge tone={statusTone(unit.status)}>
              {statusLabels[unit.status]}
            </StatusBadge>
          }
        />
        <Detail label="Name" value={unit.name} />
        <Detail
          label="Housekeeping"
          value={
            <div className="space-y-1.5">
              <StatusBadge
                tone={housekeepingStatusTones[unit.housekeepingStatus]}
              >
                {housekeepingStatusLabels[unit.housekeepingStatus]}
              </StatusBadge>
              {unit.housekeepingTask && (
                <p className="text-xs text-muted-foreground">
                  Open {unit.housekeepingTask.source.toLowerCase()} task ·{" "}
                  {unit.housekeepingTask.status.toLowerCase().replace("_", " ")}
                </p>
              )}
            </div>
          }
        />
        <Detail
          label="Accommodation type"
          value={unit.accommodationType.name}
        />
        <Detail
          label="Guest capacity"
          value={String(unit.accommodationType.maxGuests)}
        />
        <div className="sm:col-span-2">
          <Detail
            label="Description"
            value={unit.description || "No description"}
          />
        </div>
      </dl>
      <section className="mt-6 border-t border-border pt-5">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Bookings</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Upcoming and currently checked-in bookings for this unit.
          </p>
        </div>
        {bookings.length === 0 ? (
          <p className="mt-4 rounded-lg border border-border-soft bg-background px-4 py-3 text-sm text-muted-foreground">
            No upcoming or checked-in bookings.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-border rounded-xl border border-border">
            {bookings.map((booking) => (
              <li
                key={booking.id}
                className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-foreground">
                      {booking.bookingReference}
                    </span>
                    <StatusBadge
                      tone={
                        booking.status === "CHECKED_IN" ? "info" : "success"
                      }
                    >
                      {booking.status === "CHECKED_IN"
                        ? "Checked in"
                        : "Upcoming"}
                    </StatusBadge>
                  </div>
                  <p className="mt-1 text-sm text-foreground-soft">
                    {booking.guestName} · {booking.guestCount} guest
                    {booking.guestCount === 1 ? "" : "s"}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {booking.packageName}
                  </p>
                </div>
                <p className="shrink-0 text-sm text-muted-foreground sm:text-right">
                  {formatBookingDate(booking.startDate)} to{" "}
                  {formatBookingDate(booking.endDate)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Dialog>
  );
}

function formatBookingDate(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Manila",
  }).format(new Date(`${value}T00:00:00+08:00`));
}

function AccommodationUnitDeleteDialog({
  unit,
  onClose,
  onSaved,
}: {
  unit: AccommodationUnit;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit() {
    setError(null);
    setIsSubmitting(true);
    try {
      await deleteAccommodationUnit(unit.id);
      onSaved();
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog title="Delete accommodation unit" onClose={onClose}>
      <p className="text-sm leading-6 text-muted-foreground">
        Permanently delete <span className="font-semibold">{unit.name}</span>?
        This cannot be undone. Deactivate the unit first if it is still active.
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <ActionButton
          action="delete"
          size="md"
          type="button"

          disabled={isSubmitting}
          onClick={() => void submit()}
        >
          {isSubmitting ? "Deleting..." : "Delete permanently"}
        </ActionButton>
      </div>
    </Dialog>
  );
}

function AccommodationUnitStatusDialog({
  unit,
  onClose,
  onSaved,
}: {
  unit: AccommodationUnit;
  onClose: () => void;
  onSaved: (status: AccommodationUnitStatus) => void;
}) {
  const { user } = useAuth();
  const canDeactivate = [
    permissions.accommodationsRead,
    permissions.accommodationsUpdate,
    permissions.reservationsRead,
    permissions.reservationsAssign,
  ].every((permission) => hasPermission(user, permission));
  const [reviewing, setReviewing] = useState(false);
  const [nextStatus, setNextStatus] = useState<AccommodationUnitStatus>(
    unit.status,
  );
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  async function submit() {
    if (nextStatus === unit.status || isSubmitting) return;
    if (nextStatus === "INACTIVE") {
      if (canDeactivate) setReviewing(true);
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      await updateAccommodationUnit(unit.id, { status: nextStatus });
      onSaved(nextStatus);
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  }
  return reviewing ? (
    <UnitDeactivationDialog
      unitId={unit.id}
      onClose={() => setReviewing(false)}
      onSaved={() => onSaved("INACTIVE")}
    />
  ) : (
    <Dialog title="Change unit status" onClose={onClose}>
      <p className="mb-4 text-sm text-muted-foreground">
        Package capacity rules may prevent taking an active unit out of service.
      </p>
      {error && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {error}
        </p>
      )}
      <Field label="Status" required>
        <select
          value={nextStatus}
          onChange={(event) =>
            setNextStatus(event.target.value as AccommodationUnitStatus)
          }
          className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
        >
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE" disabled={!canDeactivate}>
            Inactive
          </option>
          <option value="MAINTENANCE">Maintenance</option>
        </select>
      </Field>
      <div className="mt-6 flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="button"
          disabled={
            isSubmitting ||
            nextStatus === unit.status ||
            (nextStatus === "INACTIVE" && !canDeactivate)
          }
          onClick={() => void submit()}
        >
          {isSubmitting ? "Saving…" : "Change status"}
        </Button>
      </div>
    </Dialog>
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
    <div className="flex min-h-52 flex-col items-center justify-center gap-4 text-center">
      <p role="alert" className="text-sm text-destructive">
        {message}
      </p>
      <Button size="sm" variant="secondary" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}
function FieldError({ message }: { message?: string }) {
  return message ? (
    <span className="mt-1.5 block text-xs font-normal text-destructive">
      {message}
    </span>
  ) : null;
}
function Detail({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-foreground">{value}</dd>
    </div>
  );
}
