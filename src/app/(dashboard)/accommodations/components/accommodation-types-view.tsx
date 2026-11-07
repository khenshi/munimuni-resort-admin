"use client";
import {
  ActionPill,
  ActionButton,
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
  TruncatedText,
  TablePagination,
  DEFAULT_PAGE_SIZE,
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
  createAccommodationType,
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
import {
  getAccommodationTypeMaterialStandards,
  listHousekeepingMaterials,
  replaceAccommodationTypeMaterialStandards,
  type AccommodationTypeMaterialStandards,
  type HousekeepingMaterial,
} from "@/lib/housekeeping";
import { AccommodationSectionNav } from "./accommodation-section-nav";
import { DescriptionPreview } from "./description-preview";

type StatusFilter = "" | AccommodationTypeStatus;
type MaterialRequirement = { materialId: string; quantity: string };

function materialUnitLabel(unit: {
  code: string;
  symbol: string | null;
}): string {
  return unit.symbol ? `${unit.code} (${unit.symbol})` : unit.code;
}
type DialogState =
  | { type: "create" }
  | { type: "details" | "edit" | "status"; item: AccommodationType };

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

const MAX_NOTICE_UNIT_NAMES = 5;
const PHYSICAL_UNIT_REDUCTION_ERROR =
  "Physical units cannot be removed automatically because they may have booking, availability, maintenance, or audit history. Deactivate excess units manually in the Physical Units tab.";

export function describeGeneratedUnits(
  units: AccommodationTypeMutationResponse["generatedUnits"],
) {
  const visibleUnits = units
    .slice(0, MAX_NOTICE_UNIT_NAMES)
    .map(({ name, code }) => `${name} (${code})`);
  const remainingCount = units.length - visibleUnits.length;
  return remainingCount > 0
    ? `${visibleUnits.join(", ")}, and ${remainingCount} more`
    : visibleUnits.join(", ");
}

export function AccommodationTypesView() {
  const { user } = useAuth();
  const [items, setItems] = useState<AccommodationType[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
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

  const loadTypes = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await listAccommodationTypes({
        search: search || undefined,
        status: status || undefined,
        page,
        limit: pageSize,
      });
      setItems(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  }, [page, pageSize, search, status]);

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
      />
      <AccommodationSectionNav
        active="types"
        actions={
          canCreate && (
            <Button onClick={() => setDialog({ type: "create" })}>
              Add accommodation type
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
          <Button type="submit" variant="primary">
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
            <div className="min-w-0">
              <Table
                label="Accommodation types"
                columns={[
                  { width: 310 },
                  { width: 110 },
                  { width: 130 },
                  { width: 100 },
                  { width: canUpdate ? 148 : 60, fixed: true },
                ]}
              >
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Capacity</TableHead>
                    <TableHead>Units</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead sticky className="whitespace-nowrap">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <MediaImageView
                            image={selectCoverImage(item.images)}
                            fallbackLabel={item.name}
                            fallbackSrc="/images/accommodation-placeholder.svg"
                            className="h-12 w-16 shrink-0 rounded-lg"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold">
                              <TruncatedText>{item.name}</TruncatedText>
                            </p>
                            <div className="mt-1 text-xs text-muted-foreground">
                              <DescriptionPreview
                                description={item.description}
                              />
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-foreground-muted">
                        {item.maxGuests} guests
                      </TableCell>
                      <TableCell className="text-foreground-muted">
                        {item.activeUnitCount} active / {item.unitCount} total
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          tone={
                            item.status === "ACTIVE" ? "success" : "neutral"
                          }
                        >
                          {item.status === "ACTIVE" ? "Active" : "Inactive"}
                        </StatusBadge>
                      </TableCell>
                      <TableCell sticky>
                        <ActionPill name={item.name}>
                          <ActionButton
                            action="details"
                            size="sm"
                            onClick={() => void openDetails(item)}
                          >
                            Details
                          </ActionButton>
                          {canUpdate && (
                            <ActionButton
                              action="edit"
                              size="sm"
                              onClick={() => setDialog({ type: "edit", item })}
                            >
                              Edit
                            </ActionButton>
                          )}
                          {canUpdate && (
                            <ActionButton
                              action={
                                item.status === "ACTIVE"
                                  ? "deactivate"
                                  : "activate"
                              }
                              size="sm"
                              className="w-24 justify-center"
                              onClick={() =>
                                setDialog({ type: "status", item })
                              }
                            >
                              {item.status === "ACTIVE"
                                ? "Deactivate"
                                : "Activate"}
                            </ActionButton>
                          )}
                        </ActionPill>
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
            count={items.length}
            disabled={isLoading}
            onPageChange={setPage}
          />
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
  const { user } = useAuth();
  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [amenityError, setAmenityError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdItem, setCreatedItem] =
    useState<AccommodationTypeMutationResponse | null>(null);
  const [initialImages, setInitialImages] = useState<InitialImageUpload[]>([]);
  const [standardMaterials, setStandardMaterials] = useState<
    HousekeepingMaterial[]
  >([]);
  const [standardLines, setStandardLines] = useState<MaterialRequirement[]>([]);
  const [standardsError, setStandardsError] = useState<string | null>(null);
  const [standardsLoaded, setStandardsLoaded] = useState(!item);
  const initialStandards = useRef("");
  const [standardsSaved, setStandardsSaved] = useState(false);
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

  useEffect(() => {
    void listAmenities({ isActive: true, page: 1, limit: 100 })
      .then((result) => setAmenities(result.data))
      .catch((caught: unknown) => setAmenityError(getErrorMessage(caught)));
  }, []);

  useEffect(() => {
    let active = true;
    async function loadStandards() {
      if (!item) return;
      setStandardsLoaded(false);
      setStandardsError(null);
      try {
        const result = await getAccommodationTypeMaterialStandards(item.id);
        if (!active) return;
        const lines = result.materials.map(({ material, quantity }) => ({
          materialId: material.id,
          quantity,
        }));
        setStandardLines(lines);
        initialStandards.current = JSON.stringify(lines);
      } catch (caught) {
        if (active) setStandardsError(getErrorMessage(caught));
      } finally {
        if (active) setStandardsLoaded(true);
      }
    }
    void loadStandards();
    return () => {
      active = false;
    };
  }, [item]);

  useEffect(() => {
    if (!hasPermission(user, permissions.housekeepingInventoryRead)) return;
    void listHousekeepingMaterials({ page: 1, limit: 100 })
      .then((result) => setStandardMaterials(result.data))
      .catch((caught: unknown) => {
        setStandardsError(getErrorMessage(caught));
      });
  }, [user]);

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

  function validateStandards(): string | null {
    if (!hasPermission(user, permissions.housekeepingConfigure)) return null;
    if (!standardsLoaded) return "Room standard materials are still loading.";
    if (standardsError) return "Room standard materials could not be loaded.";
    if (
      standardLines.some(
        (line) =>
          !line.materialId ||
          standardMaterials.find((material) => material.id === line.materialId)
            ?.status !== "ACTIVE" ||
          !/^\d{1,11}(?:\.\d{1,3})?$/.test(line.quantity) ||
          Number(line.quantity) <= 0,
      )
    )
      return "Each room-standard line needs an active material and a positive quantity.";
    if (
      new Set(standardLines.map((line) => line.materialId)).size !==
      standardLines.length
    )
      return "A material can appear only once in room standards.";
    return null;
  }

  async function saveStandards(owner: AccommodationTypeMutationResponse) {
    if (!hasPermission(user, permissions.housekeepingConfigure)) return true;
    if (item && JSON.stringify(standardLines) === initialStandards.current)
      return true;
    try {
      await replaceAccommodationTypeMaterialStandards(owner.id, {
        materials: standardLines,
      });
      setStandardsSaved(true);
      return true;
    } catch (caught) {
      setStandardsError(getErrorMessage(caught));
      setError(
        `The accommodation type was saved, but its room-standard materials could not be saved. ${getErrorMessage(caught)}`,
      );
      return false;
    }
  }

  async function finalize(owner: AccommodationTypeMutationResponse) {
    if (!standardsSaved && !(await saveStandards(owner))) return;
    if (await uploadInitialImages(owner)) onSaved(owner);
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
        await finalize(createdItem);
      } finally {
        submissionInFlight.current = false;
        setIsSubmitting(false);
      }
      return;
    }
    const data = new FormData(event.currentTarget);
    const standardsValidationError = validateStandards();
    if (standardsValidationError) {
      setError(standardsValidationError);
      return;
    }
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
        physicalUnitCount: PHYSICAL_UNIT_REDUCTION_ERROR,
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

    const detailsChanged = Object.keys(input).length > 0;
    const standardsChanged =
      JSON.stringify(standardLines) !== initialStandards.current;
    if (item && !detailsChanged && !standardsChanged) {
      setError("No accommodation type details were changed.");
      return;
    }
    if (submissionInFlight.current) return;
    submissionInFlight.current = true;
    setIsSubmitting(true);
    try {
      const owner =
        item && !detailsChanged
          ? { ...item, generatedUnits: [] }
          : await onSubmit(input);
      setCreatedItem(owner);
      onRecordCreated?.();
      await finalize(owner);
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
      size="xl"
      description={
        item
          ? "Update room details, physical units, amenities, and housekeeping requirements."
          : "Define an accommodation type and its physical rooms."
      }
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
      <div className="space-y-6">
        <form id={formId} className="space-y-6" onSubmit={submit}>
          {createdItem && (
            <p
              role="status"
              className="rounded-lg bg-primary-soft px-3 py-2 text-sm"
            >
              Inactive accommodation type and{" "}
              {createdItem.generatedUnits.length}{" "}
              {createdItem.generatedUnits.length === 1
                ? "physical unit"
                : "physical units"}{" "}
              created. These details will not be submitted again; retry only the
              failed image uploads below.
            </p>
          )}
          <fieldset
            disabled={Boolean(createdItem) || isSubmitting}
            className="grid items-start gap-6 lg:grid-cols-2"
          >
            <div className="min-w-0 space-y-6">
              <FormSection
                title="Accommodation details"
                description="Guest-facing information for this accommodation type."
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
                    New accommodation types are created as inactive. Their
                    generated physical units are active by default, so the type
                    can be activated after its configuration is reviewed.
                  </p>
                )}
              </FormSection>
              <FormSection
                title="Amenities"
                description="Choose the features included with this accommodation type."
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
                    <div className="grid max-h-48 gap-1 overflow-y-auto rounded-lg border border-border bg-surface p-2 sm:grid-cols-2">
                      {amenities.map((amenity) => (
                        <label
                          key={amenity.id}
                          className="flex cursor-pointer items-start gap-2 rounded-md px-2 py-2 text-sm hover:bg-background"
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
            </div>
            <div className="min-w-0 space-y-6">
              <FormSection
                title="Physical units"
                description="Set the total room count and the codes used for newly generated units."
              >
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
                    <FieldError
                      message={
                        fieldErrors.physicalUnitCount ===
                        PHYSICAL_UNIT_REDUCTION_ERROR
                          ? undefined
                          : fieldErrors.physicalUnitCount
                      }
                    />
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
                    <FieldError message={fieldErrors.unitCodePrefix} />
                  </Field>
                </div>
                {isDecrease ? (
                  <p
                    role="alert"
                    className="rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2 text-xs text-destructive"
                  >
                    The total cannot be reduced automatically. Existing units
                    may be linked to bookings, availability, maintenance, or
                    audit history. Manage or deactivate excess units in the
                    Physical Units tab.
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
                        And {requestedAdditionalUnits - unitPreview.length}{" "}
                        more.
                      </p>
                    )}
                    <p className="mt-1.5 text-muted-foreground">
                      Final numbering is confirmed by the backend from current
                      physical-unit records.
                    </p>
                  </div>
                ) : null}
              </FormSection>
              <FormSection title="Room standard materials">
                <RoomStandardMaterialsSection
                  materials={standardMaterials}
                  lines={standardLines}
                  canConfigure={hasPermission(
                    user,
                    permissions.housekeepingConfigure,
                  )}
                  loading={!standardsLoaded}
                  error={standardsError}
                  onChange={setStandardLines}
                />
              </FormSection>
            </div>
          </fieldset>
          {!item && (
            <FormSection title="Images">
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
          <section className="border-t border-border-soft pt-6">
            <GalleryManager
              title="Images"
              embedded
              resource="accommodation-types"
              resourceId={item.id}
              initialImages={item.images}
              maxImages={10}
              onChanged={onGalleryChanged}
            />
          </section>
        )}
      </div>
    </Dialog>
  );
}

function AccommodationTypeDetailsDialog({
  item,
  canUpdate,
  onClose,
  onEdit,
}: {
  item: AccommodationType;
  canUpdate: boolean;
  onClose: () => void;
  onEdit: () => void;
}) {
  const [standards, setStandards] = useState<
    AccommodationTypeMaterialStandards | null
  >(null);
  const [standardsError, setStandardsError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setStandards(null);
    setStandardsError(null);
    void getAccommodationTypeMaterialStandards(item.id)
      .then((result) => {
        if (active) setStandards(result);
      })
      .catch((caught: unknown) => {
        if (active) setStandardsError(getErrorMessage(caught));
      });
    return () => {
      active = false;
    };
  }, [item.id]);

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
        <RoomStandardMaterialsSummary
          standards={standards}
          loading={!standards && !standardsError}
          error={standardsError}
        />
      </dl>
      <GalleryView images={item.images} />
    </Dialog>
  );
}

function RoomStandardMaterialsSummary({
  standards,
  loading,
  error,
}: {
  standards: AccommodationTypeMaterialStandards | null;
  loading: boolean;
  error: string | null;
}) {
  return (
    <div className="sm:col-span-2">
      <dt className="text-xs font-semibold text-muted-foreground">
        Room standard materials
      </dt>
      <dd className="mt-2">
        {loading ? (
          <p role="status" className="text-sm text-muted-foreground">
            Loading room-standard materials…
          </p>
        ) : error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : standards?.materials.length ? (
          <ul className="space-y-2 text-sm">
            {standards.materials.map(({ material, quantity }) => (
              <li
                key={material.id}
                className="flex items-center justify-between gap-3 rounded-lg bg-background px-3 py-2"
              >
                <span>
                  {material.name} ({materialUnitLabel(material.unit)})
                </span>
                <span className="shrink-0 font-semibold text-foreground-soft">
                  {quantity}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            No room-standard materials configured.
          </p>
        )}
      </dd>
    </div>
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
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const nextStatus: AccommodationTypeStatus =
    item.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
  async function submit() {
    if (
      isSubmitting ||
      (nextStatus === "INACTIVE" &&
        (!reason.trim() || reason.trim().length > 1000))
    )
      return;
    setError(null);
    setIsSubmitting(true);
    try {
      await updateAccommodationType(item.id, {
        status: nextStatus,
        ...(nextStatus === "INACTIVE" && { reason: reason.trim() }),
      });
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
      onClose={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <p className="text-sm leading-6 text-muted-foreground">
        {nextStatus === "ACTIVE"
          ? `${item.name} needs at least one active physical unit before activation.`
          : `Deactivate ${item.name}? Active package dependencies may prevent this change.`}
      </p>
      {nextStatus === "INACTIVE" && (
        <Field label="Deactivation reason" required>
          <textarea
            aria-label="Deactivation reason"
            className="mt-3 w-full rounded-lg border border-border bg-surface p-2"
            value={reason}
            maxLength={1000}
            required
            disabled={isSubmitting}
            onChange={(event) => setReason(event.target.value)}
          />
        </Field>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={isSubmitting}
          onClick={onClose}
        >
          Cancel
        </Button>
        <ActionButton
          size="md"
          action={nextStatus === "ACTIVE" ? "activate" : "deactivate"}
          type="button"
          disabled={
            isSubmitting ||
            (nextStatus === "INACTIVE" &&
              (!reason.trim() || reason.trim().length > 1000))
          }
          onClick={() => void submit()}
        >
          {isSubmitting
            ? "Saving…"
            : nextStatus === "ACTIVE"
              ? "Activate"
              : "Deactivate"}
        </ActionButton>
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
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        {description && (
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {children}
    </section>
  );
}

function RoomStandardMaterialsSection({
  materials,
  lines,
  canConfigure,
  loading,
  error,
  onChange,
}: {
  materials: HousekeepingMaterial[];
  lines: MaterialRequirement[];
  canConfigure: boolean;
  loading: boolean;
  error: string | null;
  onChange: (lines: MaterialRequirement[]) => void;
}) {
  if (!canConfigure)
    return (
      <p className="text-sm text-muted-foreground">
        Room-standard materials require housekeeping configuration permission.
      </p>
    );
  if (loading)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Loading room-standard materials…
      </p>
    );
  if (!materials.length)
    return (
      <p className="text-sm text-muted-foreground">
        No material catalog records are available. Create an active material in
        Inventory first.
      </p>
    );

  return (
    <div className="space-y-3">
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        These materials are the baseline for every physical unit of this
        accommodation type. Add only unit-specific extras in the physical-unit
        additions workflow.
      </p>
      {lines.length ? (
        <div
          className="max-h-64 space-y-2 overflow-y-auto pr-2"
          role="region"
          aria-label="Room standard material lines"
          tabIndex={0}
        >
          {lines.map((line, index) => (
            <div
              key={index}
              className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_88px_auto]"
            >
              <select
                aria-label={`Room standard material ${index + 1}`}
                value={line.materialId}
                onChange={(event) =>
                  onChange(
                    lines.map((current, currentIndex) =>
                      currentIndex === index
                        ? { ...current, materialId: event.target.value }
                        : current,
                    ),
                  )
                }
                className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
              >
                <option value="">Select material</option>
                {materials.map((material) => (
                  <option
                    key={material.id}
                    value={material.id}
                    disabled={
                      material.status !== "ACTIVE" &&
                      material.id !== line.materialId
                    }
                  >
                    {material.name} ({materialUnitLabel(material.unit)})
                    {material.status === "ACTIVE" ? "" : " — inactive"}
                  </option>
                ))}
              </select>
              <Input
                aria-label={`Room standard quantity ${index + 1}`}
                value={line.quantity}
                onChange={(event) => {
                  const [whole, ...fraction] = event.target.value
                    .replace(/[^\d.]/g, "")
                    .split(".");
                  const quantity = fraction.length
                    ? `${whole}.${fraction.join("")}`
                    : whole;
                  onChange(
                    lines.map((current, currentIndex) =>
                      currentIndex === index
                        ? { ...current, quantity }
                        : current,
                    ),
                  );
                }}
                inputMode="decimal"
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() =>
                  onChange(
                    lines.filter((_, currentIndex) => currentIndex !== index),
                  )
                }
              >
                Remove
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          No room-standard materials configured.
        </p>
      )}
      <Button
        type="button"
        size="sm"
        variant="secondary"
        onClick={() => onChange([...lines, { materialId: "", quantity: "1" }])}
      >
        Add standard material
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

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-foreground">{value}</dd>
    </div>
  );
}
