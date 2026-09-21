"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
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
  GalleryManager,
  GalleryView,
  InitialImagePicker,
  Input,
  MediaImageView,
  PageHeader,
  StatusBadge,
  type InitialImageUpload,
} from "@/components/ui";
import {
  createAccommodationType,
  deleteAccommodationType,
  getAccommodationValidationFieldErrors,
  getAccommodationType,
  listAccommodationTypes,
  listAmenities,
  updateAccommodationType,
} from "@/lib/accommodations/accommodations-api";
import type {
  AccommodationType,
  AccommodationTypeMutationResponse,
  AccommodationTypeStatus,
  Amenity,
  CreateAccommodationTypeInput,
  UpdateAccommodationTypeInput,
} from "@/lib/accommodations/types";
import {
  buildGeneratedUnitPreview,
  suggestUnitCodePrefix,
} from "@/lib/accommodations/unit-provisioning";
import { selectCoverImage, type MediaImage } from "@/lib/media/types";
import { uploadGalleryImage } from "@/lib/media/media-api";
import { ApiRequestError } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { AccommodationSectionNav } from "./accommodation-section-nav";

type StatusFilter = "" | AccommodationTypeStatus;
type DialogState =
  | { type: "create" }
  | { type: "details" | "edit" | "status" | "delete"; item: AccommodationType };

function getErrorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "The request could not be completed. Please try again.";
  const withRequestId = (message: string) =>
    error.requestId ? `${message} Request ID: ${error.requestId}` : message;
  if (error.status === 403)
    return withRequestId("You do not have permission to do that.");
  if (error.status === 404)
    return withRequestId(
      "This accommodation type no longer exists. Refresh the list and try again.",
    );
  if (error.status === 409) return withRequestId(error.message);
  if (error.status === 429)
    return withRequestId("Too many requests. Please wait before trying again.");
  if (error.status === 503)
    return withRequestId(
      "The accommodation service is temporarily unavailable.",
    );
  return withRequestId(error.message);
}

function getFieldErrors(error: unknown): Record<string, string> {
  return getAccommodationValidationFieldErrors(error);
}

function describeGeneratedUnits(
  units: AccommodationTypeMutationResponse["generatedUnits"],
) {
  return units.map(({ name, code }) => `${name} (${code})`).join(", ");
}

export function AccommodationTypesView() {
  const { user } = useAuth();
  const [items, setItems] = useState<AccommodationType[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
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

  const loadTypes = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await listAccommodationTypes({
        search: search || undefined,
        status: status || undefined,
        page,
        limit: 20,
      });
      setItems(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    void loadTypes();
  }, [loadTypes]);

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  async function openDetails(item: AccommodationType) {
    setError(null);
    try {
      setDialog({ type: "details", item: await getAccommodationType(item.id) });
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    }
  }

  function afterMutation(message: string) {
    setDialog(null);
    setNotice(message);
    void loadTypes();
  }

  function afterGalleryMutation(images: MediaImage[]) {
    setDialog((current) => {
      if (
        !current ||
        current.type === "create" ||
        current.type === "delete" ||
        current.type === "status"
      )
        return current;
      return { ...current, item: { ...current.item, images } };
    });
    void loadTypes();
  }

  return (
    <div>
      <PageHeader
        title="Accommodation administration"
        description="Manage accommodation types, physical units, and amenities."
      >
        {canCreate && (
          <Button onClick={() => setDialog({ type: "create" })}>
            Add accommodation type
          </Button>
        )}
      </PageHeader>

      <AccommodationSectionNav active="types" />

      <div className="mb-5">
        <h2 className="text-lg font-bold">Accommodation types</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Define shared capacity, amenities, and physical-unit inventory.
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

      <Card className="mb-4">
        <form
          onSubmit={applySearch}
          className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_180px_auto]"
        >
          <Input
            aria-label="Search accommodation types"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            maxLength={100}
            placeholder="Search accommodation types"
          />
          <select
            aria-label="Filter accommodation types by status"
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
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void loadTypes()}
            >
              Retry
            </Button>
          </div>
        ) : isLoading ? (
          <p
            role="status"
            className="py-20 text-center text-sm text-muted-foreground"
          >
            Loading accommodation types…
          </p>
        ) : items.length === 0 ? (
          <EmptyState
            title="No accommodation types found"
            description={
              search || status
                ? "No accommodation types match the current filters."
                : "Create an accommodation type with its initial physical units."
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-180 border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="px-3 py-3 font-semibold">Name</th>
                    <th className="px-3 py-3 font-semibold">Capacity</th>
                    <th className="px-3 py-3 font-semibold">Units</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="w-72 px-3 py-3 text-right font-semibold whitespace-nowrap">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr
                      key={item.id}
                      className="border-b border-border-soft last:border-0"
                    >
                      <td className="px-3 py-4">
                        <div className="flex items-center gap-3">
                          <MediaImageView
                            image={selectCoverImage(item.images)}
                            fallbackLabel={item.name}
                            fallbackSrc="/images/accommodation-placeholder.svg"
                            className="h-12 w-16 shrink-0 rounded-lg"
                          />
                          <div>
                            <p className="font-semibold">{item.name}</p>
                            <p className="mt-1 max-w-md text-xs text-muted-foreground">
                              {item.description || "No description"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-4 text-foreground-muted">
                        {item.maxGuests} guests
                      </td>
                      <td className="px-3 py-4 text-foreground-muted">
                        {item.activeUnitCount} active / {item.unitCount} total
                      </td>
                      <td className="px-3 py-4">
                        <StatusBadge
                          tone={
                            item.status === "ACTIVE" ? "success" : "neutral"
                          }
                        >
                          {item.status === "ACTIVE" ? "Active" : "Inactive"}
                        </StatusBadge>
                      </td>
                      <td className="w-72 px-3 py-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => void openDetails(item)}
                          >
                            Details
                          </Button>
                          {canUpdate && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => setDialog({ type: "edit", item })}
                            >
                              Edit
                            </Button>
                          )}
                          {canUpdate && (
                            <Button
                              size="sm"
                              variant="secondary"
                              className="w-24 justify-center"
                              onClick={() =>
                                setDialog({ type: "status", item })
                              }
                            >
                              {item.status === "ACTIVE"
                                ? "Deactivate"
                                : "Activate"}
                            </Button>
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
                {total} {total === 1 ? "type" : "types"}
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
        <AccommodationTypeFormDialog
          title="Create accommodation type"
          onClose={() => setDialog(null)}
          onSubmit={(input) =>
            createAccommodationType(input as CreateAccommodationTypeInput)
          }
          onRecordCreated={() => void loadTypes()}
          onSaved={(result) =>
            afterMutation(
              `Accommodation type created as inactive with ${result.generatedUnits.length} ${result.generatedUnits.length === 1 ? "physical unit" : "physical units"}: ${describeGeneratedUnits(result.generatedUnits)}.`,
            )
          }
        />
      )}
      {dialog?.type === "edit" && (
        <AccommodationTypeFormDialog
          title="Edit accommodation type"
          item={dialog.item}
          onClose={() => setDialog(null)}
          onSubmit={(input) => updateAccommodationType(dialog.item.id, input)}
          onGalleryChanged={afterGalleryMutation}
          onSaved={(result) =>
            afterMutation(
              result.generatedUnits.length > 0
                ? `Accommodation type updated with ${result.generatedUnits.length} new ${result.generatedUnits.length === 1 ? "physical unit" : "physical units"}: ${describeGeneratedUnits(result.generatedUnits)}.`
                : "Accommodation type updated successfully.",
            )
          }
        />
      )}
      {dialog?.type === "details" && (
        <AccommodationTypeDetailsDialog
          item={dialog.item}
          canUpdate={canUpdate}
          onClose={() => setDialog(null)}
          onEdit={() => setDialog({ type: "edit", item: dialog.item })}
          onDelete={() => setDialog({ type: "delete", item: dialog.item })}
        />
      )}
      {dialog?.type === "status" && (
        <AccommodationTypeStatusDialog
          item={dialog.item}
          onClose={() => setDialog(null)}
          onSaved={() =>
            afterMutation(
              dialog.item.status === "ACTIVE"
                ? "Accommodation type deactivated."
                : "Accommodation type activated.",
            )
          }
        />
      )}
      {dialog?.type === "delete" && (
        <AccommodationTypeDeleteDialog
          item={dialog.item}
          onClose={() => setDialog(null)}
          onSaved={() =>
            afterMutation("Accommodation type deleted permanently.")
          }
        />
      )}
    </div>
  );
}

export function AccommodationTypeFormDialog({
  title,
  item,
  onClose,
  onSubmit,
  onRecordCreated,
  onGalleryChanged,
  onSaved,
}: {
  title: string;
  item?: AccommodationType;
  onClose: () => void;
  onSubmit: (
    input: CreateAccommodationTypeInput | UpdateAccommodationTypeInput,
  ) => Promise<AccommodationTypeMutationResponse>;
  onRecordCreated?: () => void;
  onGalleryChanged?: (images: MediaImage[]) => void;
  onSaved: (result: AccommodationTypeMutationResponse) => void;
}) {
  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [amenityError, setAmenityError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdItem, setCreatedItem] =
    useState<AccommodationTypeMutationResponse | null>(null);
  const [initialImages, setInitialImages] = useState<InitialImageUpload[]>([]);
  const [name, setName] = useState(item?.name ?? "");
  const [physicalUnitCount, setPhysicalUnitCount] = useState(
    String(item?.unitCount ?? 1),
  );
  const [unitCodePrefix, setUnitCodePrefix] = useState(() =>
    suggestUnitCodePrefix(item?.name ?? ""),
  );
  const [prefixWasEdited, setPrefixWasEdited] = useState(false);
  const submissionInFlight = useRef(false);
  const formId = useId();
  const isEdit = Boolean(item);

  useEffect(() => {
    void listAmenities({ isActive: true, page: 1, limit: 100 })
      .then((result) => setAmenities(result.data))
      .catch((caught: unknown) => setAmenityError(getErrorMessage(caught)));
  }, []);

  function updateImage(id: string, change: Partial<InitialImageUpload>): void {
    setInitialImages((current) =>
      current.map((upload) =>
        upload.id === id ? { ...upload, ...change } : upload,
      ),
    );
  }

  async function uploadInitialImages(
    owner: AccommodationType,
  ): Promise<boolean> {
    let failed = 0;
    for (const upload of initialImages.filter(
      ({ status }) => status !== "uploaded",
    )) {
      updateImage(upload.id, { status: "uploading", error: null });
      try {
        await uploadGalleryImage("accommodation-types", owner.id, {
          file: upload.file,
          altText: upload.altText.trim() || undefined,
          isCover: upload.isCover ? true : undefined,
        });
        updateImage(upload.id, { status: "uploaded", error: null });
      } catch (caught: unknown) {
        failed += 1;
        updateImage(upload.id, {
          status: "failed",
          error: getErrorMessage(caught),
        });
      }
    }
    if (failed > 0) {
      setError(
        `The accommodation type was created, but ${failed} ${failed === 1 ? "image" : "images"} failed to upload. Retry to upload only the failed files.`,
      );
      return false;
    }
    return true;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    if (createdItem) {
      if (submissionInFlight.current) return;
      submissionInFlight.current = true;
      setIsSubmitting(true);
      try {
        if (await uploadInitialImages(createdItem)) onSaved(createdItem);
      } finally {
        submissionInFlight.current = false;
        setIsSubmitting(false);
      }
      return;
    }
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") || "").trim();
    const description = String(data.get("description") || "").trim() || null;
    const maxGuests = Number(data.get("maxGuests"));
    const requestedUnitCount = Number(data.get("physicalUnitCount"));
    const codePrefix = String(data.get("unitCodePrefix") || "")
      .trim()
      .toUpperCase();
    const amenityIds = data.getAll("amenityIds").map(String);
    const currentActiveIds = (item?.amenities ?? [])
      .filter((amenity) => amenity.isActive)
      .map((amenity) => amenity.id)
      .sort();
    const selectedIds = [...amenityIds].sort();
    const amenitiesChanged =
      JSON.stringify(currentActiveIds) !== JSON.stringify(selectedIds);
    if (
      !Number.isInteger(requestedUnitCount) ||
      requestedUnitCount < 1 ||
      requestedUnitCount > 100
    ) {
      setFieldErrors({
        physicalUnitCount: "Enter a whole number from 1 through 100.",
      });
      return;
    }
    if (item && requestedUnitCount < item.unitCount) {
      setFieldErrors({
        physicalUnitCount:
          "Physical units cannot be removed automatically because they may have booking, availability, maintenance, or audit history. Deactivate excess units manually in the Physical Units tab.",
      });
      return;
    }
    const input: CreateAccommodationTypeInput | UpdateAccommodationTypeInput =
      item
        ? {
            ...(name !== item.name && { name }),
            ...(description !== item.description && { description }),
            ...(maxGuests !== item.maxGuests && { maxGuests }),
            ...(amenitiesChanged && { amenityIds }),
            ...(requestedUnitCount > item.unitCount && {
              unitProvisioning: {
                targetCount: requestedUnitCount,
                codePrefix,
              },
            }),
          }
        : {
            name,
            description,
            maxGuests,
            amenityIds,
            unitGeneration: { count: requestedUnitCount, codePrefix },
          };

    if (item && Object.keys(input).length === 0) {
      setError("No accommodation type details were changed.");
      return;
    }
    if (submissionInFlight.current) return;
    submissionInFlight.current = true;
    setIsSubmitting(true);
    try {
      const owner = await onSubmit(input);
      setCreatedItem(owner);
      onRecordCreated?.();
      if (await uploadInitialImages(owner)) onSaved(owner);
    } catch (caught: unknown) {
      const fields = getFieldErrors(caught);
      setFieldErrors(fields);
      if (Object.keys(fields).length === 0) setError(getErrorMessage(caught));
    } finally {
      submissionInFlight.current = false;
      setIsSubmitting(false);
    }
  }

  const inactiveAssigned =
    item?.amenities.filter((amenity) => !amenity.isActive) ?? [];
  const requestedUnitCount = Number(physicalUnitCount);
  const requestedAdditionalUnits = Number.isInteger(requestedUnitCount)
    ? item
      ? Math.max(0, requestedUnitCount - item.unitCount)
      : Math.max(0, requestedUnitCount)
    : 0;
  const isDecrease = Boolean(
    item &&
    Number.isInteger(requestedUnitCount) &&
    requestedUnitCount < item.unitCount,
  );
  const unitPreview = buildGeneratedUnitPreview({
    name,
    codePrefix: unitCodePrefix,
    startSequence: item ? item.unitCount + 1 : 1,
    count: requestedAdditionalUnits,
  });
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
            <Button
              form={formId}
              type="submit"
              disabled={isSubmitting || Boolean(amenityError)}
            >
              {isSubmitting
                ? "Saving…"
                : createdItem
                  ? "Retry failed uploads"
                  : item
                    ? "Save changes"
                    : "Create accommodation"}
            </Button>
          </div>
        </div>
      }
    >
      <form id={formId} className="space-y-4" onSubmit={submit}>
        {createdItem && (
          <p
            role="status"
            className="rounded-lg bg-primary-soft px-3 py-2 text-sm"
          >
            Inactive accommodation type and {createdItem.generatedUnits.length}{" "}
            {createdItem.generatedUnits.length === 1
              ? "physical unit"
              : "physical units"}{" "}
            created. These details will not be submitted again; retry only the
            failed image uploads below.
          </p>
        )}
        <div className="rounded-lg bg-background px-3 py-2.5 text-sm">
          <p className="font-semibold">
            {isEdit
              ? "Update accommodation configuration"
              : "Configure accommodation"}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Required fields are marked with an asterisk. You can manage images
            after the accommodation details are saved.
          </p>
        </div>
        <fieldset
          disabled={Boolean(createdItem) || isSubmitting}
          className="space-y-4"
        >
          <FormSection
            title="Accommodation details"
            description="Set the guest capacity and the information guests and staff will see."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" required>
                <Input
                  name="name"
                  value={name}
                  onChange={(event) => {
                    const nextName = event.target.value;
                    setName(nextName);
                    if (!prefixWasEdited) {
                      setUnitCodePrefix(suggestUnitCodePrefix(nextName));
                    }
                  }}
                  minLength={1}
                  maxLength={100}
                  required
                />
                <FieldError message={fieldErrors.name} />
              </Field>
              <Field label="Maximum guests" required>
                <Input
                  name="maxGuests"
                  type="number"
                  defaultValue={item?.maxGuests}
                  min={1}
                  max={100}
                  onInput={(event) => {
                    if (event.currentTarget.valueAsNumber > 100) {
                      event.currentTarget.value = "100";
                    }
                  }}
                  step={1}
                  required
                />
                <FieldError message={fieldErrors.maxGuests} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Number of Physical Units" required>
                <Input
                  name="physicalUnitCount"
                  type="number"
                  value={physicalUnitCount}
                  min={1}
                  max={100}
                  step={1}
                  required
                  onChange={(event) => {
                    const nextValue = event.target.value;
                    if (Number(nextValue) > 100) {
                      setPhysicalUnitCount("100");
                    } else {
                      setPhysicalUnitCount(nextValue);
                    }
                  }}
                />
                <span className="mt-1.5 block text-xs font-normal text-muted-foreground">
                  Total physical-unit records associated with this type.
                </span>
                <FieldError message={fieldErrors.physicalUnitCount} />
              </Field>
              <Field label="Unit code prefix" required>
                <Input
                  name="unitCodePrefix"
                  value={unitCodePrefix}
                  onChange={(event) => {
                    setPrefixWasEdited(true);
                    setUnitCodePrefix(event.target.value.toUpperCase());
                  }}
                  minLength={1}
                  maxLength={46}
                  pattern="[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*"
                  required
                />
                <span className="mt-1.5 block text-xs font-normal text-muted-foreground">
                  Suggested from the name and used only for newly generated unit
                  codes.
                </span>
                <FieldError message={fieldErrors.unitCodePrefix} />
              </Field>
            </div>
            {isDecrease ? (
              <p
                role="alert"
                className="rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2 text-xs text-destructive"
              >
                The total cannot be reduced automatically. Existing units may be
                linked to bookings, availability, maintenance, or audit history.
                Manage or deactivate excess units in the Physical Units tab.
              </p>
            ) : requestedAdditionalUnits > 0 ? (
              <div className="rounded-lg border border-border-soft bg-background px-3 py-3 text-xs">
                <p className="font-semibold text-foreground-soft">
                  Generated-unit preview
                </p>
                <ul className="mt-1.5 space-y-1 text-muted-foreground">
                  {unitPreview.map((unit) => (
                    <li key={unit.code}>
                      {unit.code} — {unit.name}
                    </li>
                  ))}
                </ul>
                {requestedAdditionalUnits > unitPreview.length && (
                  <p className="mt-1 text-muted-foreground">
                    And {requestedAdditionalUnits - unitPreview.length} more.
                  </p>
                )}
                <p className="mt-1.5 text-muted-foreground">
                  Final numbering is confirmed by the backend from current
                  physical-unit records.
                </p>
              </div>
            ) : item ? (
              <p className="rounded-lg bg-surface px-3 py-2 text-xs text-muted-foreground">
                The physical-unit total is unchanged. No units will be created.
              </p>
            ) : null}
            <Field label="Description">
              <textarea
                name="description"
                defaultValue={item?.description ?? ""}
                maxLength={1000}
                rows={3}
                className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
              />
              <FieldError message={fieldErrors.description} />
            </Field>
            {!item && (
              <p className="rounded-lg bg-surface px-3 py-2 text-xs text-muted-foreground">
                New accommodation types are created as inactive. Their generated
                physical units are active by default, so the type can be
                activated after its configuration is reviewed.
              </p>
            )}
          </FormSection>
          <FormSection
            title="Amenities"
            description="Select the active amenities available for this accommodation."
          >
            <fieldset>
              <legend className="sr-only">Active amenities</legend>
              {amenityError ? (
                <p role="alert" className="text-sm text-destructive">
                  {amenityError}
                </p>
              ) : amenities.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No active amenities are available.
                </p>
              ) : (
                <div className="grid max-h-48 gap-2 overflow-y-auto rounded-lg border border-border bg-surface p-3 sm:grid-cols-2">
                  {amenities.map((amenity) => (
                    <label
                      key={amenity.id}
                      className="flex items-center gap-2 text-sm"
                    >
                      <input
                        name="amenityIds"
                        type="checkbox"
                        value={amenity.id}
                        defaultChecked={item?.amenities.some(
                          (assigned) => assigned.id === amenity.id,
                        )}
                      />
                      {amenity.name}
                    </label>
                  ))}
                </div>
              )}
              {inactiveAssigned.length > 0 && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Inactive assignments are preserved unless you change the
                  amenity selection:{" "}
                  {inactiveAssigned.map(({ name }) => name).join(", ")}.
                </p>
              )}
              <FieldError message={fieldErrors.amenityIds} />
            </fieldset>
          </FormSection>
        </fieldset>
        {!item && (
          <FormSection
            title="Images"
            description="Optional images can be prepared now and upload after the accommodation is created."
          >
            <InitialImagePicker
              uploads={initialImages}
              onChange={setInitialImages}
              maxImages={10}
              disabled={isSubmitting}
            />
          </FormSection>
        )}
      </form>
      {item && (
        <FormSection
          title="Images"
          description="Manage the gallery, cover image, and alternative text for this accommodation."
        >
          <GalleryManager
            resource="accommodation-types"
            resourceId={item.id}
            initialImages={item.images}
            maxImages={10}
            onChanged={onGalleryChanged}
          />
        </FormSection>
      )}
    </Dialog>
  );
}

function AccommodationTypeDetailsDialog({
  item,
  canUpdate,
  onClose,
  onEdit,
  onDelete,
}: {
  item: AccommodationType;
  canUpdate: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <Dialog
      title="Accommodation type details"
      onClose={onClose}
      size="lg"
      footer={
        <div className="flex items-center justify-between gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Close
          </Button>
          {canUpdate && (
            <div className="flex items-center gap-2">
              {item.status === "INACTIVE" && (
                <Button type="button" variant="danger" onClick={onDelete}>
                  Delete permanently
                </Button>
              )}
              <Button type="button" onClick={onEdit}>
                Edit type
              </Button>
            </div>
          )}
        </div>
      }
    >
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <Detail label="Name" value={item.name} />
        <Detail
          label="Status"
          value={item.status === "ACTIVE" ? "Active" : "Inactive"}
        />
        <Detail label="Maximum guests" value={String(item.maxGuests)} />
        <Detail
          label="Physical units"
          value={`${item.activeUnitCount} active / ${item.unitCount} total`}
        />
        <div className="sm:col-span-2">
          <Detail
            label="Description"
            value={item.description || "No description"}
          />
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs font-semibold text-muted-foreground">
            Amenities
          </dt>
          <dd className="mt-2">
            {item.amenities.length ? (
              <ul className="flex flex-wrap gap-2">
                {item.amenities.map((amenity) => (
                  <li
                    key={amenity.id}
                    className="rounded-full bg-background px-2.5 py-1 text-xs"
                  >
                    {amenity.name}
                    {!amenity.isActive && " (inactive)"}
                  </li>
                ))}
              </ul>
            ) : (
              "None assigned"
            )}
          </dd>
        </div>
      </dl>
      <GalleryView images={item.images} />
    </Dialog>
  );
}

function AccommodationTypeDeleteDialog({
  item,
  onClose,
  onSaved,
}: {
  item: AccommodationType;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit() {
    setError(null);
    setIsSubmitting(true);
    try {
      await deleteAccommodationType(item.id);
      onSaved();
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog title="Delete accommodation type" onClose={onClose}>
      <p className="text-sm leading-6 text-muted-foreground">
        Permanently delete <span className="font-semibold">{item.name}</span>?
        This cannot be undone. The accommodation type should already be inactive
        before you remove it.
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
          onClick={() => void submit()}
          disabled={isSubmitting}
        >
          {isSubmitting ? "Deleting..." : "Delete permanently"}
        </Button>
      </div>
    </Dialog>
  );
}

function AccommodationTypeStatusDialog({
  item,
  onClose,
  onSaved,
}: {
  item: AccommodationType;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const nextStatus: AccommodationTypeStatus =
    item.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
  async function submit() {
    setError(null);
    setIsSubmitting(true);
    try {
      await updateAccommodationType(item.id, { status: nextStatus });
      onSaved();
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  }
  return (
    <Dialog
      title={
        nextStatus === "ACTIVE"
          ? "Activate accommodation type"
          : "Deactivate accommodation type"
      }
      onClose={onClose}
    >
      <p className="text-sm leading-6 text-muted-foreground">
        {nextStatus === "ACTIVE"
          ? `${item.name} needs at least one active physical unit before activation.`
          : `Deactivate ${item.name}? Active package dependencies may prevent this change.`}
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
          variant={nextStatus === "ACTIVE" ? "primary" : "danger"}
          disabled={isSubmitting}
          onClick={() => void submit()}
        >
          {isSubmitting
            ? "Saving…"
            : nextStatus === "ACTIVE"
              ? "Activate"
              : "Deactivate"}
        </Button>
      </div>
    </Dialog>
  );
}

function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4 rounded-xl border border-border-soft bg-background p-4">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}

function FieldError({ message }: { message?: string }) {
  return message ? (
    <span className="mt-1.5 block text-xs font-normal text-destructive">
      {message}
    </span>
  ) : null;
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-foreground">{value}</dd>
    </div>
  );
}
