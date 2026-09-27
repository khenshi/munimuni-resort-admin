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
  GalleryManager,
  GalleryView,
  InitialImagePicker,
  Input,
  MediaImageView,
  PageHeader,
  StatusBadge,
  type InitialImageUpload,
} from "@/components/ui";
import { listAccommodationTypes } from "@/lib/accommodations/accommodations-api";
import type { AccommodationType } from "@/lib/accommodations/types";
import { ApiRequestError } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { formatPackagePricing } from "@/lib/catalog/public-catalog-api";
import {
  createPackage,
  deletePackage,
  getPackage,
  listPackages,
  updatePackage,
} from "@/lib/packages/packages-api";
import type {
  CreatePackageInput,
  PackageStatus,
  PackageType,
  StaffPackage,
  UpdatePackageInput,
} from "@/lib/packages/types";
import { selectPackageCoverImage, type MediaImage } from "@/lib/media/types";
import { uploadGalleryImage } from "@/lib/media/media-api";

type DialogState =
  | { type: "create" }
  | { type: "details" | "edit" | "status" | "delete"; item: StaffPackage };

const statusLabels: Record<PackageStatus, string> = {
  DRAFT: "Draft",
  ACTIVE: "Active",
  INACTIVE: "Inactive",
};

const moneyPattern = /^\d{1,10}(?:\.\d{1,2})?$/;

function sanitizeMoneyInput(value: string): string {
  const decimalIndex = value.indexOf(".");
  const integerPart = value
    .slice(0, decimalIndex === -1 ? undefined : decimalIndex)
    .replace(/\D/g, "")
    .slice(0, 10);
  if (decimalIndex === -1) return integerPart;
  const fractionPart = value
    .slice(decimalIndex + 1)
    .replace(/\D/g, "")
    .slice(0, 2);
  return `${integerPart}.${fractionPart}`;
}

function getErrorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "The request could not be completed. Please try again.";
  if (error.status === 403) return "You do not have permission to do that.";
  if (error.status === 404)
    return "This package no longer exists. Refresh the list and try again.";
  if (error.status === 409)
    return "A package with this name or package code already exists.";
  if (error.status === 429)
    return "Too many requests. Please wait before trying again.";
  if (error.status === 503)
    return "The package service is temporarily unavailable.";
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

export function PackagesView() {
  const { user } = useAuth();
  const [packages, setPackages] = useState<StaffPackage[]>([]);
  const [typeOptions, setTypeOptions] = useState<AccommodationType[]>([]);
  const [typeOptionsError, setTypeOptionsError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [packageType, setPackageType] = useState<PackageType | "">("");
  const [status, setStatus] = useState<PackageStatus | "">("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const canCreate = hasPermission(user, permissions.packagesCreate);
  const canUpdate = hasPermission(user, permissions.packagesUpdate);

  const loadPackages = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await listPackages({
        search: search || undefined,
        type: packageType || undefined,
        status: status || undefined,
        page,
        limit: 20,
      });
      setPackages(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  }, [packageType, page, search, status]);

  useEffect(() => {
    void loadPackages();
  }, [loadPackages]);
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
  async function openDetails(item: StaffPackage) {
    setError(null);
    try {
      setDialog({ type: "details", item: await getPackage(item.id) });
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    }
  }
  function afterMutation(message: string) {
    setDialog(null);
    setNotice(message);
    void loadPackages();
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
    void loadPackages();
  }

  return (
    <div>
      <PageHeader
        title="Package administration"
        description="Manage customer-facing day-tour and overnight offers. Reservations and date availability are not part of this workflow."
      >
        {canCreate && (
          <Button onClick={() => setDialog({ type: "create" })}>
            Add package
          </Button>
        )}
      </PageHeader>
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
          Accommodation choices could not be loaded: {typeOptionsError}
        </p>
      )}
      <Card className="mb-4">
        <form
          onSubmit={applySearch}
          className="grid gap-3 lg:grid-cols-[minmax(200px,1fr)_180px_180px_auto]"
        >
          <Input
            aria-label="Search packages"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            maxLength={150}
            placeholder="Search name or package code"
          />
          <select
            aria-label="Filter package type"
            value={packageType}
            onChange={(event) => {
              setPage(1);
              setPackageType(event.target.value as PackageType | "");
            }}
            className={selectClasses}
          >
            <option value="">All types</option>
            <option value="DAY_TOUR">Day tour</option>
            <option value="OVERNIGHT">Overnight</option>
          </select>
          <select
            aria-label="Filter package status"
            value={status}
            onChange={(event) => {
              setPage(1);
              setStatus(event.target.value as PackageStatus | "");
            }}
            className={selectClasses}
          >
            <option value="">All statuses</option>
            <option value="DRAFT">Draft</option>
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
          <ErrorState message={error} onRetry={() => void loadPackages()} />
        ) : isLoading ? (
          <p
            role="status"
            className="py-20 text-center text-sm text-muted-foreground"
          >
            Loading packages…
          </p>
        ) : packages.length === 0 ? (
          <EmptyState
            title="No packages found"
            description={
              search || packageType || status
                ? "No packages match the current filters."
                : "Create a draft package to begin configuring an offer."
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-200 border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="px-3 py-3 font-semibold">Package</th>
                    <th className="px-3 py-3 font-semibold">Type</th>
                    <th className="px-3 py-3 font-semibold">Price</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="w-72 px-3 py-3 text-right font-semibold whitespace-nowrap">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {packages.map((item) => (
                    <tr
                      key={item.id}
                      className="border-b border-border-soft last:border-0"
                    >
                      <td className="px-3 py-4">
                        <div className="flex items-center gap-3">
                          <MediaImageView
                            image={selectPackageCoverImage(
                              item.images,
                              item.requirements,
                            )}
                            fallbackLabel={item.name}
                            fallbackSrc="/images/accommodation-placeholder.svg"
                            className="h-12 w-16 shrink-0 rounded-lg"
                          />
                          <div>
                            <p className="font-semibold">{item.name}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              /{item.slug}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-4 text-foreground-muted">
                        {item.type === "DAY_TOUR" ? "Day tour" : "Overnight"}
                      </td>
                      <td className="px-3 py-4 text-foreground-muted">
                        {formatPackagePricing(item)}
                      </td>
                      <td className="px-3 py-4">
                        <StatusBadge
                          tone={
                            item.status === "ACTIVE" ? "success" : "neutral"
                          }
                        >
                          {statusLabels[item.status]}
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
                              onClick={() =>
                                setDialog({ type: "status", item })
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
              </table>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-soft pt-4">
              <p className="text-sm text-muted-foreground">
                {total} {total === 1 ? "package" : "packages"}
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
        <PackageFormDialog
          title="Add package"
          typeOptions={typeOptions}
          typeOptionsError={typeOptionsError}
          onClose={() => setDialog(null)}
          onSubmit={(input) => createPackage(input as CreatePackageInput)}
          onRecordCreated={() => void loadPackages()}
          onSaved={() => afterMutation("Draft package created successfully.")}
        />
      )}
      {dialog?.type === "edit" && (
        <PackageFormDialog
          title="Edit package"
          item={dialog.item}
          typeOptions={typeOptions}
          typeOptionsError={typeOptionsError}
          onClose={() => setDialog(null)}
          onSubmit={(input) => updatePackage(dialog.item.id, input)}
          onGalleryChanged={afterGalleryMutation}
          onSaved={() => afterMutation("Package updated successfully.")}
        />
      )}
      {dialog?.type === "details" && (
        <PackageDetailsDialog
          item={dialog.item}
          canUpdate={canUpdate}
          onClose={() => setDialog(null)}
          onEdit={() => setDialog({ type: "edit", item: dialog.item })}
          onDelete={() => setDialog({ type: "delete", item: dialog.item })}
        />
      )}
      {dialog?.type === "status" && (
        <PackageStatusDialog
          item={dialog.item}
          onClose={() => setDialog(null)}
          onSaved={(next) =>
            afterMutation(
              `Package status changed to ${statusLabels[next].toLowerCase()}.`,
            )
          }
        />
      )}
      {dialog?.type === "delete" && (
        <PackageDeleteDialog
          item={dialog.item}
          onClose={() => setDialog(null)}
          onSaved={() => afterMutation("Package deleted permanently.")}
        />
      )}
    </div>
  );
}

function PackageFormDialog({
  title,
  item,
  typeOptions,
  typeOptionsError,
  onClose,
  onSubmit,
  onRecordCreated,
  onGalleryChanged,
  onSaved,
}: {
  title: string;
  item?: StaffPackage;
  typeOptions: AccommodationType[];
  typeOptionsError: string | null;
  onClose: () => void;
  onSubmit: (
    input: CreatePackageInput | UpdatePackageInput,
  ) => Promise<StaffPackage>;
  onRecordCreated?: () => void;
  onGalleryChanged?: (images: MediaImage[]) => void;
  onSaved: () => void;
}) {
  const [type, setType] = useState<PackageType>(item?.type ?? "DAY_TOUR");
  const [pricingMode, setPricingMode] = useState(
    item?.pricingMode ?? "PER_PERSON",
  );
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdItem, setCreatedItem] = useState<StaffPackage | null>(null);
  const [initialImages, setInitialImages] = useState<InitialImageUpload[]>([]);
  const formId = useId();
  const [maxGuestsInput, setMaxGuestsInput] = useState<number>(
    () => item?.maxGuests ?? 0,
  );
  const [requirementQuantities, setRequirementQuantities] = useState<
    Record<string, number>
  >(() => {
    const initial: Record<string, number> = {};
    if (item?.requirements) {
      for (const req of item.requirements) {
        initial[req.accommodationType.id] = req.quantity;
      }
    }
    return initial;
  });

  const totalCapacity = typeOptions.reduce((sum, option) => {
    const qty = requirementQuantities[option.id] ?? 0;
    return sum + option.maxGuests * qty;
  }, 0);

  function updateImage(id: string, change: Partial<InitialImageUpload>): void {
    setInitialImages((current) =>
      current.map((upload) =>
        upload.id === id ? { ...upload, ...change } : upload,
      ),
    );
  }

  async function uploadInitialImages(owner: StaffPackage): Promise<boolean> {
    let failed = 0;
    for (const upload of initialImages.filter(
      ({ status }) => status !== "uploaded",
    )) {
      updateImage(upload.id, { status: "uploading", error: null });
      try {
        await uploadGalleryImage("packages", owner.id, {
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
        `The draft package was created, but ${failed} ${failed === 1 ? "image" : "images"} failed to upload. Retry to upload only the failed files.`,
      );
      return false;
    }
    return true;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    const data = new FormData(event.currentTarget);
    const inclusions = String(data.get("inclusions") || "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (
      inclusions.length > 100 ||
      inclusions.some((line) => line.length > 300)
    ) {
      setError(
        "Use at most 100 inclusions, with no more than 300 characters per line.",
      );
      return;
    }
    const requirements = typeOptions
      .map((option) => ({
        accommodationTypeId: option.id,
        quantity: Number(data.get(`requirement:${option.id}`) || 0),
      }))
      .filter(({ quantity }) => quantity > 0);
    const excessiveRequirement = requirements.find((requirement) => {
      const accommodationType = typeOptions.find(
        (option) => option.id === requirement.accommodationTypeId,
      );
      return (
        !accommodationType ||
        requirement.quantity > accommodationType.activeUnitCount
      );
    });
    if (excessiveRequirement) {
      const accommodationType = typeOptions.find(
        (option) => option.id === excessiveRequirement.accommodationTypeId,
      );
      setFieldErrors({
        requirements: accommodationType
          ? `${accommodationType.name} can require at most ${accommodationType.activeUnitCount} active ${accommodationType.activeUnitCount === 1 ? "unit" : "units"}.`
          : "One accommodation requirement is no longer available.",
      });
      return;
    }
    if (type === "OVERNIGHT") {
      if (requirements.length === 0) {
        setFieldErrors({
          requirements:
            "At least one accommodation requirement is required for overnight packages.",
        });
        return;
      }
      const maxGuests = Number(data.get("maxGuests") || 0);
      const totalCapacity = requirements.reduce((sum, req) => {
        const opt = typeOptions.find(
          (option) => option.id === req.accommodationTypeId,
        );
        return sum + (opt ? opt.maxGuests * req.quantity : 0);
      }, 0);
      if (maxGuests > totalCapacity) {
        setFieldErrors({
          maxGuests: `Maximum guests (${maxGuests}) exceeds total room capacity (${totalCapacity}). Reduce maximum guests or increase room count.`,
          requirements: `Selected rooms accommodate at most ${totalCapacity} guests, but maximum guests is set to ${maxGuests}.`,
        });
        return;
      }
    }
    const common = {
      name: String(data.get("name") || "").trim(),
      slug: String(data.get("slug") || "").trim(),
      shortDescription:
        String(data.get("shortDescription") || "").trim() || null,
      description: String(data.get("description") || "").trim() || null,
      type,
      pricingMode,
      requirements,
      inclusions,
    };
    const basePrice = String(data.get("basePrice") || "").trim();
    const weekdayPricePerGuest = String(
      data.get("weekdayPricePerGuest") || "",
    ).trim();
    const weekendPricePerGuest = String(
      data.get("weekendPricePerGuest") || "",
    ).trim();
    const pricingField =
      pricingMode === "FIXED" ? "basePrice" : "weekdayPricePerGuest";
    const pricingValues = [
      [
        pricingField,
        pricingField === "basePrice" ? basePrice : weekdayPricePerGuest,
      ],
      ...(pricingMode === "PER_PERSON"
        ? [["weekendPricePerGuest", weekendPricePerGuest]]
        : []),
    ] as const;
    const invalidPricing = pricingValues.find(
      ([, value]) => !moneyPattern.test(value),
    );
    if (invalidPricing) {
      const [field, value] = invalidPricing;
      setFieldErrors({
        [field]: value
          ? "Enter a valid non-negative amount with up to 2 decimal places."
          : "Enter a price.",
      });
      return;
    }
    const input: CreatePackageInput | UpdatePackageInput = item
      ? {
          ...common,
          basePrice: pricingMode === "FIXED" ? basePrice : null,
          weekdayPricePerGuest:
            pricingMode === "PER_PERSON" ? weekdayPricePerGuest : null,
          weekendPricePerGuest:
            pricingMode === "PER_PERSON" ? weekendPricePerGuest : null,
          includedGuests:
            type === "DAY_TOUR" && pricingMode === "FIXED"
              ? Number(data.get("includedGuests"))
              : null,
          maxGuests:
            type === "OVERNIGHT" ? Number(data.get("maxGuests")) : null,
        }
      : {
          ...common,
          ...(pricingMode === "FIXED"
            ? { basePrice }
            : { weekdayPricePerGuest, weekendPricePerGuest }),
          ...(type === "DAY_TOUR" &&
            pricingMode === "FIXED" && {
              includedGuests: Number(data.get("includedGuests")),
            }),
          ...(type === "OVERNIGHT" && {
            maxGuests: Number(data.get("maxGuests")),
          }),
        };
    setIsSubmitting(true);
    try {
      let owner = createdItem;
      if (!owner) {
        owner = await onSubmit(input);
        setCreatedItem(owner);
        onRecordCreated?.();
      }
      if (await uploadInitialImages(owner)) onSaved();
    } catch (caught: unknown) {
      const fields = getFieldErrors(caught);
      const message = getErrorMessage(caught);
      if (
        message.toLowerCase().includes("capacity") ||
        message.toLowerCase().includes("maximum guests exceed")
      ) {
        fields.maxGuests = fields.maxGuests || message;
        fields.requirements = fields.requirements || message;
      }
      setFieldErrors(fields);
      if (!Object.keys(fields).length) setError(message);
    } finally {
      setIsSubmitting(false);
    }
  }
  return (
    <Dialog
      title={title}
      onClose={onClose}
      size="xl"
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
              disabled={
                isSubmitting ||
                (type === "OVERNIGHT" && Boolean(typeOptionsError))
              }
            >
              {isSubmitting
                ? "Saving…"
                : createdItem
                  ? "Retry failed uploads"
                  : item
                    ? "Save package"
                    : "Create draft"}
            </Button>
          </div>
        </div>
      }
    >
      <form id={formId} onSubmit={submit}>
        {createdItem && (
          <p
            role="status"
            className="mb-4 rounded-lg bg-primary-soft px-3 py-2 text-sm"
          >
            Draft package created. Its details will not be submitted again;
            retry any failed image uploads below.
          </p>
        )}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Section 1: Details & Pricing */}
          <div className="space-y-4">
            <div className="border-b border-border pb-1.5">
              <h3 className="text-sm font-semibold text-foreground">
                Package Details & Pricing
              </h3>
              <p className="text-xs text-muted-foreground">
                Core information, pricing rates, and guest limits.
              </p>
            </div>
            <fieldset
              disabled={Boolean(createdItem) || isSubmitting}
              className="space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Name" required>
                  <Input
                    name="name"
                    defaultValue={item?.name}
                    minLength={1}
                    maxLength={150}
                    required
                  />
                  <FieldError message={fieldErrors.name} />
                </Field>
                <Field label="Package code" required>
                  <Input
                    name="slug"
                    defaultValue={item?.slug}
                    minLength={1}
                    maxLength={160}
                    required
                  />
                  <FieldError message={fieldErrors.slug} />
                </Field>
              </div>
              <Field label="Short description">
                <Input
                  name="shortDescription"
                  defaultValue={item?.shortDescription ?? ""}
                  maxLength={300}
                />
                <FieldError message={fieldErrors.shortDescription} />
              </Field>
              <Field label="Description">
                <textarea
                  name="description"
                  defaultValue={item?.description ?? ""}
                  maxLength={3000}
                  rows={3}
                  className={textareaClasses}
                />
                <FieldError message={fieldErrors.description} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Package type" required>
                  <select
                    value={type}
                    onChange={(event) => {
                      const nextType = event.target.value as PackageType;
                      setType(nextType);
                      if (nextType === "OVERNIGHT") setPricingMode("FIXED");
                    }}
                    className={selectClasses}
                  >
                    <option value="DAY_TOUR">Day tour</option>
                    <option value="OVERNIGHT">Overnight</option>
                  </select>
                </Field>
                <Field label="Pricing mode" required>
                  <select
                    value={pricingMode}
                    onChange={(event) =>
                      setPricingMode(
                        event.target.value as "PER_PERSON" | "FIXED",
                      )
                    }
                    disabled={type === "OVERNIGHT"}
                    className={selectClasses}
                  >
                    {type === "DAY_TOUR" && (
                      <option value="PER_PERSON">Per person</option>
                    )}
                    <option value="FIXED">Fixed package</option>
                  </select>
                </Field>
              </div>
              {pricingMode === "PER_PERSON" ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Weekday price per guest" required>
                    <Input
                      name="weekdayPricePerGuest"
                      defaultValue={item?.weekdayPricePerGuest ?? ""}
                      inputMode="decimal"
                      pattern={moneyPattern.source}
                      placeholder="0.00"
                      required
                      onChange={(event) => {
                        event.currentTarget.value = sanitizeMoneyInput(
                          event.currentTarget.value,
                        );
                      }}
                    />
                    <FieldError message={fieldErrors.weekdayPricePerGuest} />
                  </Field>
                  <Field label="Weekend price per guest" required>
                    <Input
                      name="weekendPricePerGuest"
                      defaultValue={item?.weekendPricePerGuest ?? ""}
                      inputMode="decimal"
                      pattern={moneyPattern.source}
                      placeholder="0.00"
                      required
                      onChange={(event) => {
                        event.currentTarget.value = sanitizeMoneyInput(
                          event.currentTarget.value,
                        );
                      }}
                    />
                    <FieldError message={fieldErrors.weekendPricePerGuest} />
                  </Field>
                </div>
              ) : (
                <Field label="Base price" required>
                  <Input
                    name="basePrice"
                    defaultValue={item?.basePrice ?? ""}
                    inputMode="decimal"
                    pattern={moneyPattern.source}
                    placeholder="0.00"
                    required
                    onChange={(event) => {
                      event.currentTarget.value = sanitizeMoneyInput(
                        event.currentTarget.value,
                      );
                    }}
                  />
                  <FieldError message={fieldErrors.basePrice} />
                </Field>
              )}
              {type === "OVERNIGHT" && (
                <Field label="Maximum guests" required>
                  <Input
                    name="maxGuests"
                    type="number"
                    defaultValue={item?.maxGuests ?? ""}
                    min={1}
                    max={100}
                    onChange={(event) =>
                      setMaxGuestsInput(Number(event.target.value) || 0)
                    }
                    onInput={(event) => {
                      if (event.currentTarget.valueAsNumber > 100) {
                        event.currentTarget.value = "100";
                        setMaxGuestsInput(100);
                      }
                    }}
                    required
                  />
                  <FieldError message={fieldErrors.maxGuests} />
                </Field>
              )}
              {type === "DAY_TOUR" && pricingMode === "FIXED" && (
                <Field label="Included guests (good for)" required>
                  <Input
                    name="includedGuests"
                    type="number"
                    defaultValue={item?.includedGuests ?? ""}
                    min={1}
                    max={100}
                    onInput={(event) => {
                      if (event.currentTarget.valueAsNumber > 100) {
                        event.currentTarget.value = "100";
                      }
                    }}
                    required
                  />
                  <FieldError message={fieldErrors.includedGuests} />
                </Field>
              )}
              <Field label="Inclusions">
                <textarea
                  name="inclusions"
                  defaultValue={item?.inclusions.join("\n") ?? ""}
                  rows={4}
                  className={textareaClasses}
                  placeholder="Enter one inclusion per line"
                />
                <span className="mt-1 block text-xs font-normal text-muted-foreground">
                  One inclusion per line. Saving replaces the complete inclusion
                  list.
                </span>
                <FieldError message={fieldErrors.inclusions} />
              </Field>
              {!item && (
                <p className="rounded-lg bg-background p-2.5 text-xs text-muted-foreground">
                  New packages are created as drafts. Activate only after the
                  complete configuration is valid.
                </p>
              )}
            </fieldset>
          </div>

          {/* Section 2: Accommodation & Media */}
          <div className="space-y-4">
            <div className="border-b border-border pb-1.5">
              <h3 className="text-sm font-semibold text-foreground">
                Room Requirements & Photos
              </h3>
              <p className="text-xs text-muted-foreground">
                Required accommodation units and visual media.
              </p>
            </div>
            <fieldset
              disabled={Boolean(createdItem) || isSubmitting}
              className="space-y-3"
            >
              <div>
                <label className="text-[12.5px] font-semibold text-foreground-soft">
                  Accommodation requirements
                </label>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {type === "DAY_TOUR"
                    ? "Optional for day-use accommodation such as cottages."
                    : "At least one accommodation type is required for overnight packages. Combined room capacity must be at least the maximum guests count."}
                </p>
              </div>

              {/* Live capacity meter */}
              {type === "OVERNIGHT" && (
                <div className="rounded-xl border border-border bg-background/60 p-3">
                  <div className="grid grid-cols-2 gap-2.5 pb-2.5">
                    <div className="rounded-lg border border-border bg-surface p-2.5 shadow-xs">
                      <span className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                        Total Room Capacity
                      </span>
                      <p className="mt-1 text-base font-bold text-foreground">
                        {totalCapacity}{" "}
                        <span className="text-xs font-normal text-muted-foreground">
                          {totalCapacity === 1 ? "guest" : "guests"}
                        </span>
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-surface p-2.5 shadow-xs">
                      <span className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                        Max Guests Setting
                      </span>
                      <p className="mt-1 text-base font-bold text-foreground">
                        {maxGuestsInput > 0 ? maxGuestsInput : "—"}{" "}
                        <span className="text-xs font-normal text-muted-foreground">
                          {maxGuestsInput > 0
                            ? maxGuestsInput === 1
                              ? "guest"
                              : "guests"
                            : "(not set)"}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-border pt-2.5">
                    {maxGuestsInput <= 0 ? (
                      <p className="text-xs text-muted-foreground">
                        Set the maximum guests count on the left to verify room
                        capacity.
                      </p>
                    ) : totalCapacity >= maxGuestsInput ? (
                      <div className="flex items-center gap-2 rounded-lg border border-emerald-600/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-[#064e3b] dark:text-emerald-200">
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-[10px] font-bold text-white">
                          ✓
                        </span>
                        <span className="text-[#064e3b] dark:text-emerald-200">
                          Capacity valid: Accommodates all {maxGuestsInput}{" "}
                          maximum guests.
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 rounded-lg border border-amber-600/30 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-[#78350f] dark:text-amber-200">
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-700 text-[10px] font-bold text-white">
                          !
                        </span>
                        <span className="text-[#78350f] dark:text-amber-200">
                          Capacity shortage: Short by{" "}
                          {maxGuestsInput - totalCapacity}{" "}
                          {maxGuestsInput - totalCapacity === 1
                            ? "guest"
                            : "guests"}{" "}
                          (Rooms fit {totalCapacity}, need {maxGuestsInput}).
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {typeOptionsError ? (
                <p role="alert" className="text-sm text-destructive">
                  {typeOptionsError}
                </p>
              ) : typeOptions.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No accommodation types are available.
                </p>
              ) : (
                <div className="max-h-60 space-y-2 overflow-y-auto rounded-lg border border-border p-2.5">
                  {typeOptions.map((option) => {
                    const isAvailable =
                      option.status === "ACTIVE" && option.activeUnitCount > 0;
                    const currentQuantity =
                      requirementQuantities[option.id] ?? 0;
                    const isDisabled = !isAvailable && currentQuantity === 0;

                    return (
                      <div
                        key={option.id}
                        className={`grid grid-cols-[1fr_90px] items-center gap-3 rounded-lg border p-2.5 transition-colors ${
                          isDisabled
                            ? "border-dashed border-border/60 bg-muted/20 opacity-60"
                            : "border-border bg-surface"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate font-medium text-foreground">
                              {option.name}
                            </span>
                            {option.status !== "ACTIVE" && (
                              <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-[11px] font-semibold text-destructive">
                                Inactive
                              </span>
                            )}
                            {option.activeUnitCount === 0 && (
                              <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                                0 units available
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {option.maxGuests} guests each
                            {option.activeUnitCount > 0 &&
                              ` · ${option.activeUnitCount} active ${
                                option.activeUnitCount === 1 ? "unit" : "units"
                              }`}
                          </p>
                        </div>
                        <Input
                          name={`requirement:${option.id}`}
                          type="number"
                          min={0}
                          max={option.activeUnitCount}
                          defaultValue={currentQuantity}
                          onChange={(event) => {
                            const val = Math.max(
                              0,
                              Math.min(
                                option.activeUnitCount,
                                Number(event.target.value) || 0,
                              ),
                            );
                            setRequirementQuantities((prev) => ({
                              ...prev,
                              [option.id]: val,
                            }));
                          }}
                          disabled={isDisabled}
                          aria-label={`${option.name} quantity`}
                          className={
                            isDisabled
                              ? "cursor-not-allowed bg-muted/50 opacity-60"
                              : ""
                          }
                          title={
                            isDisabled
                              ? option.status !== "ACTIVE"
                                ? "Cannot assign inactive accommodation type"
                                : "No active units available for this room type"
                              : undefined
                          }
                        />
                      </div>
                    );
                  })}
                </div>
              )}
              <FieldError message={fieldErrors.requirements} />
            </fieldset>

            {!item && (
              <InitialImagePicker
                uploads={initialImages}
                onChange={setInitialImages}
                maxImages={10}
                disabled={isSubmitting}
              />
            )}
            {item && (
              <GalleryManager
                resource="packages"
                resourceId={item.id}
                initialImages={item.images}
                maxImages={10}
                onChanged={onGalleryChanged}
              />
            )}
          </div>
        </div>
      </form>
    </Dialog>
  );
}

function PackageDetailsDialog({
  item,
  canUpdate,
  onClose,
  onEdit,
  onDelete,
}: {
  item: StaffPackage;
  canUpdate: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <Dialog title="Package details" onClose={onClose}>
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <Detail label="Name" value={item.name} />
        <Detail
          label="Status"
          value={
            <StatusBadge
              tone={item.status === "ACTIVE" ? "success" : "neutral"}
            >
              {statusLabels[item.status]}
            </StatusBadge>
          }
        />
        <Detail label="Package code" value={item.slug} />
        <Detail
          label="Type"
          value={item.type === "DAY_TOUR" ? "Day tour" : "Overnight"}
        />
        <Detail label="Price" value={formatPackagePricing(item)} />
        {item.maxGuests !== null && (
          <Detail label="Maximum guests" value={String(item.maxGuests)} />
        )}
        {item.includedGuests !== null && (
          <Detail label="Included guests" value={String(item.includedGuests)} />
        )}
        <div className="sm:col-span-2">
          <Detail
            label="Description"
            value={
              item.description || item.shortDescription || "No description"
            }
          />
        </div>
      </dl>
      <section className="mt-5">
        <h3 className="text-sm font-semibold">Accommodation requirements</h3>
        {item.requirements.length ? (
          <ul className="mt-2 space-y-1 text-sm text-foreground-muted">
            {item.requirements.map((requirement) => (
              <li key={requirement.accommodationType.id}>
                {requirement.quantity} × {requirement.accommodationType.name} (
                {requirement.accommodationType.status.toLowerCase()})
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">None</p>
        )}
      </section>
      <section className="mt-5">
        <h3 className="text-sm font-semibold">Inclusions</h3>
        {item.inclusions.length ? (
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-foreground-muted">
            {item.inclusions.map((inclusion, index) => (
              <li key={`${index}-${inclusion}`}>{inclusion}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">None</p>
        )}
      </section>
      <GalleryView images={item.images} />
      {canUpdate && (
        <div className="mt-6 flex justify-end border-t border-border-soft pt-4">
          <div className="flex flex-wrap gap-2">
            {item.status !== "ACTIVE" && (
              <Button type="button" variant="danger" onClick={onDelete}>
                Delete permanently
              </Button>
            )}
            <Button type="button" onClick={onEdit}>
              Edit package
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}

function PackageDeleteDialog({
  item,
  onClose,
  onSaved,
}: {
  item: StaffPackage;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit() {
    setError(null);
    setIsSubmitting(true);
    try {
      await deletePackage(item.id);
      onSaved();
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog title="Delete package" onClose={onClose}>
      <p className="text-sm leading-6 text-muted-foreground">
        Permanently delete <span className="font-semibold">{item.name}</span>?
        This cannot be undone. If the package is still active, deactivate it
        first.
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

function PackageStatusDialog({
  item,
  onClose,
  onSaved,
}: {
  item: StaffPackage;
  onClose: () => void;
  onSaved: (status: PackageStatus) => void;
}) {
  const [nextStatus, setNextStatus] = useState<PackageStatus>(item.status);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  async function submit() {
    if (nextStatus === item.status) return;
    setError(null);
    setIsSubmitting(true);
    try {
      await updatePackage(item.id, { status: nextStatus });
      onSaved(nextStatus);
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  }
  return (
    <Dialog title="Change package status" onClose={onClose}>
      <p className="mb-4 text-sm leading-6 text-muted-foreground">
        Activation requires valid pricing, guest coverage, active accommodation
        types, sufficient active units, and adequate combined capacity.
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
            setNextStatus(event.target.value as PackageStatus)
          }
          className={selectClasses}
        >
          <option value="DRAFT">Draft</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
      </Field>
      <div className="mt-6 flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="button"
          disabled={isSubmitting || nextStatus === item.status}
          onClick={() => void submit()}
        >
          {isSubmitting ? "Saving…" : "Change status"}
        </Button>
      </div>
    </Dialog>
  );
}

const selectClasses =
  "w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30";
const textareaClasses =
  "w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30";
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
