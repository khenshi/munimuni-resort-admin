"use client";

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
  createAccommodationUnit,
  deleteAccommodationUnit,
  getAccommodationUnit,
  listAccommodationTypes,
  listAccommodationUnits,
  updateAccommodationUnit,
} from "@/lib/accommodations/accommodations-api";
import type {
  AccommodationType,
  AccommodationUnit,
  AccommodationUnitStatus,
  CreateAccommodationUnitInput,
  UpdateAccommodationUnitInput,
} from "@/lib/accommodations/types";
import { ApiRequestError } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { AccommodationSectionNav } from "./accommodation-section-nav";

type StatusFilter = "" | AccommodationUnitStatus;
type DialogState =
  | { type: "create" }
  | { type: "details" | "edit" | "status" | "delete"; unit: AccommodationUnit };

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

function getErrorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "The request could not be completed. Please try again.";
  if (error.status === 403) return "You do not have permission to do that.";
  if (error.status === 404)
    return "This accommodation unit no longer exists. Refresh the list and try again.";
  if (error.status === 409)
    return "An accommodation unit with this code already exists.";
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
      .map((issue) => [String(issue.path[0]), issue.message]),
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
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const canCreate = hasPermission(user, permissions.accommodationsCreate);
  const canUpdate = hasPermission(user, permissions.accommodationsUpdate);
  const unitGroups = Array.from(
    units
      .reduce<
        Map<
          string,
          {
            accommodationType: AccommodationUnit["accommodationType"];
            units: AccommodationUnit[];
          }
        >
      >((groups, unit) => {
        const existing = groups.get(unit.accommodationType.id);
        if (existing) existing.units.push(unit);
        else {
          groups.set(unit.accommodationType.id, {
            accommodationType: unit.accommodationType,
            units: [unit],
          });
        }
        return groups;
      }, new Map())
      .values(),
  );

  const loadUnits = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await listAccommodationUnits({
        search: search || undefined,
        accommodationTypeId: typeId || undefined,
        status: status || undefined,
        page,
        limit: 20,
      });
      setUnits(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  }, [page, search, status, typeId]);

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
      setDialog({ type: "details", unit: await getAccommodationUnit(unit.id) });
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
      >
        {canCreate && (
          <Button
            disabled={Boolean(typeOptionsError) || typeOptions.length === 0}
            onClick={() => setDialog({ type: "create" })}
          >
            Add physical unit
          </Button>
        )}
      </PageHeader>
      <AccommodationSectionNav active="units" />

      <div className="mb-5">
        <h2 className="text-lg font-bold">Physical units</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage the individually identified rooms, cottages, and other
          accommodation units.
        </p>
      </div>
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
          <Button type="submit" variant="secondary">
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
            <div className="overflow-x-auto">
              <table className="w-full min-w-180 border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="px-3 py-3 font-semibold">Code</th>
                    <th className="px-3 py-3 font-semibold">Name</th>
                    <th className="px-3 py-3 font-semibold">Type</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="w-72 px-3 py-3 text-right font-semibold whitespace-nowrap">
                      Actions
                    </th>
                  </tr>
                </thead>
                {unitGroups.map(({ accommodationType, units: groupUnits }) => (
                  <tbody key={accommodationType.id}>
                    <tr className="border-b border-border bg-background/70">
                      <th
                        scope="rowgroup"
                        colSpan={5}
                        className="px-3 py-2.5 text-sm font-semibold text-foreground"
                      >
                        {accommodationType.name}
                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                          {groupUnits.length} on this page
                        </span>
                      </th>
                    </tr>
                    {groupUnits.map((unit) => (
                      <tr
                        key={unit.id}
                        className="border-b border-border-soft last:border-0"
                      >
                        <td className="px-3 py-4 font-semibold">{unit.code}</td>
                        <td className="px-3 py-4">
                          <p className="font-medium">{unit.name}</p>
                          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                            {unit.description || "No description"}
                          </p>
                        </td>
                        <td className="px-3 py-4 text-foreground-muted">
                          {unit.accommodationType.name}
                        </td>
                        <td className="px-3 py-4">
                          <StatusBadge tone={statusTone(unit.status)}>
                            {statusLabels[unit.status]}
                          </StatusBadge>
                        </td>
                        <td className="w-72 px-3 py-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => void openDetails(unit)}
                            >
                              Details
                            </Button>
                            {canUpdate && (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() =>
                                  setDialog({ type: "edit", unit })
                                }
                              >
                                Edit
                              </Button>
                            )}
                            {canUpdate && (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() =>
                                  setDialog({ type: "status", unit })
                                }
                              >
                                Change status
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-soft pt-4">
              <p className="text-sm text-muted-foreground">
                {total} {total === 1 ? "unit" : "units"}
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
  canUpdate,
  onClose,
  onEdit,
  onDelete,
}: {
  unit: AccommodationUnit;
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
                <Button type="button" variant="danger" onClick={onDelete}>
                  Delete permanently
                </Button>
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
    </Dialog>
  );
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
        <Button
          type="button"
          variant="danger"
          disabled={isSubmitting}
          onClick={() => void submit()}
        >
          {isSubmitting ? "Deleting..." : "Delete permanently"}
        </Button>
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
  const [nextStatus, setNextStatus] = useState<AccommodationUnitStatus>(
    unit.status,
  );
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  async function submit() {
    if (nextStatus === unit.status) return;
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
  return (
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
          <option value="INACTIVE">Inactive</option>
          <option value="MAINTENANCE">Maintenance</option>
        </select>
      </Field>
      <div className="mt-6 flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="button"
          disabled={isSubmitting || nextStatus === unit.status}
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
