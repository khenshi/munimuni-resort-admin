"use client";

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
  GalleryManager,
  GalleryView,
  InitialImagePicker,
  Input,
  MediaImageView,
  PageHeader,
  StatusBadge,
  Tabs,
  type InitialImageUpload,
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

import { listAccommodationTypes } from "@/lib/accommodations/accommodations-api";
import type { AccommodationType } from "@/lib/accommodations/types";
import { getValidationErrorMessage, ApiRequestError } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { formatPackagePricing } from "@/lib/catalog/public-catalog-api";
import {
  createPackage,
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
import { PackageSectionToolbar } from "./package-section-toolbar";
import { SeasonalPricingView } from "./seasonal-pricing-view";

type DialogState =
  | { type: "create" }
  | { type: "edit-loading"; item: StaffPackage }
  | { type: "details" | "edit" | "status"; item: StaffPackage };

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
  if (error.status === 429) return "Too many requests. Please try again later.";
  if (error.status === 503)
    return "The package service is temporarily unavailable.";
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

function hasPackageChanges(
  item: StaffPackage,
  input: UpdatePackageInput,
): boolean {
  const inputRequirements = [...(input.requirements ?? [])].sort(
    (left, right) =>
      left.accommodationTypeId.localeCompare(right.accommodationTypeId),
  );
  const savedRequirements = item.requirements
    .map(({ accommodationType, quantity }) => ({
      accommodationTypeId: accommodationType.id,
      quantity,
    }))
    .sort((left, right) =>
      left.accommodationTypeId.localeCompare(right.accommodationTypeId),
    );

  return !(
    input.name === item.name &&
    input.slug === item.slug &&
    input.shortDescription === item.shortDescription &&
    input.description === item.description &&
    input.type === item.type &&
    input.pricingMode === item.pricingMode &&
    input.basePrice === item.basePrice &&
    input.additionalGuestPrice === item.additionalGuestPrice &&
    input.includedGuests === item.includedGuests &&
    input.maxGuests === item.maxGuests &&
    inputRequirements.length === savedRequirements.length &&
    inputRequirements.every(
      (requirement, index) =>
        requirement.accommodationTypeId ===
          savedRequirements[index].accommodationTypeId &&
        requirement.quantity === savedRequirements[index].quantity,
    ) &&
    input.inclusions?.length === item.inclusions.length &&
    input.inclusions?.every(
      (inclusion, index) => inclusion === item.inclusions[index],
    )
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
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [toolbarTarget, setToolbarTarget] = useState<HTMLDivElement | null>(
    null,
  );
  const [activeTab, setActiveTab] = useState("Packages");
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
        limit: pageSize,
      });
      setPackages(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  }, [packageType, page, pageSize, search, status]);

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
  async function openEdit(item: StaffPackage) {
    setError(null);
    setDialog({ type: "edit-loading", item });
    try {
      setDialog({ type: "edit", item: await getPackage(item.id) });
    } catch (caught: unknown) {
      setDialog(null);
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
      if (!current || current.type === "create" || current.type === "status")
        return current;
      return { ...current, item: { ...current.item, images } };
    });
    void loadPackages();
  }

  const sectionTabs = (
    <Tabs
      tabs={["Packages", "Seasonal pricing"]}
      active={activeTab}
      onChange={setActiveTab}
      ariaLabel="Package administration sections"
    />
  );

  return (
    <div>
      <PageHeader
        title={
          activeTab === "Seasonal pricing" ? "Seasonal pricing" : "Packages"
        }
        description={
          activeTab === "Seasonal pricing"
            ? "Set package prices for selected dates and weekdays. Regular prices apply when no seasonal rule matches."
            : "Manage day-tour and overnight packages, pricing, and inclusions."
        }
      />
      <PackageSectionToolbar
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {activeTab === "Packages" && canCreate && (
              <Button onClick={() => setDialog({ type: "create" })}>
                Add package
              </Button>
            )}
            <div
              ref={setToolbarTarget}
              className="flex flex-wrap items-center gap-2"
            />
          </div>
        }
      >
        {sectionTabs}
      </PackageSectionToolbar>
      {dialog?.type === "edit-loading" && (
        <Dialog title="Edit package" onClose={() => setDialog(null)} size="xl">
          <p
            role="status"
            className="py-8 text-center text-sm text-muted-foreground"
          >
            Loading the latest package details…
          </p>
        </Dialog>
      )}
      {activeTab === "Seasonal pricing" ? (
        <SeasonalPricingView
          canUpdate={canUpdate}
          toolbarTarget={toolbarTarget}
        />
      ) : (
        <>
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
              <Button type="submit" variant="primary">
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
                <div className="min-w-0">
                  <Table
                    label="Packages"
                    columns={[
                      { width: 310 },
                      { width: 110 },
                      { width: 220 },
                      { width: 120 },
                      {
                        width: canUpdate ? 148 : 60,
                        mobileWidth: canUpdate ? 148 : 60,
                        fixed: true,
                      },
                    ]}
                  >
                    <TableHeader>
                      <TableRow>
                        <TableHead>Package</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead numeric>Price</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead sticky className="whitespace-nowrap">
                          Actions
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {packages.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell>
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
                                <p className="font-semibold">
                                  <TruncatedText>{item.name}</TruncatedText>
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-foreground-muted">
                            {item.type === "DAY_TOUR"
                              ? "Day tour"
                              : "Overnight"}
                          </TableCell>
                          <TableCell
                            numeric
                            wrap
                            className="text-foreground-muted"
                          >
                            {formatPackagePricing(item)}
                          </TableCell>
                          <TableCell>
                            <StatusBadge
                              tone={
                                item.status === "ACTIVE" ? "success" : "neutral"
                              }
                            >
                              {statusLabels[item.status]}
                            </StatusBadge>
                          </TableCell>
                          <TableCell sticky>
                            <RecordActions
                              name={item.name}
                              canUpdate={canUpdate}
                              onDetails={() => void openDetails(item)}
                              onEdit={() => void openEdit(item)}
                              onStatus={() =>
                                setDialog({ type: "status", item })
                              }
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
                count={packages.length}
                disabled={isLoading}
                onPageChange={setPage}
              />
            )}
          </Card>
        </>
      )}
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
          onEdit={() => void openEdit(dialog.item)}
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
    </div>
  );
}

export function PackageFormDialog({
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
    if (!moneyPattern.test(basePrice) || Number(basePrice) <= 0) {
      setFieldErrors({
        basePrice: basePrice
          ? "Enter a positive amount with up to 2 decimal places."
          : "Enter a price.",
      });
      return;
    }
    const includedGuestFieldVisible =
      (type === "DAY_TOUR" && pricingMode === "FIXED") || type === "OVERNIGHT";
    const includedGuestsRaw = String(data.get("includedGuests") || "").trim();
    const includedGuests = Number(includedGuestsRaw);
    if (
      includedGuestFieldVisible &&
      (!includedGuestsRaw ||
        !Number.isInteger(includedGuests) ||
        includedGuests < 0 ||
        includedGuests > 1000)
    ) {
      setFieldErrors({
        includedGuests: "Enter an included guest count from 0 to 1,000.",
      });
      return;
    }
    const additionalGuestPriceRaw = String(
      data.get("additionalGuestPrice") || "",
    ).trim();
    if (
      additionalGuestPriceRaw &&
      (!moneyPattern.test(additionalGuestPriceRaw) ||
        Number(additionalGuestPriceRaw) <= 0)
    ) {
      setFieldErrors({
        additionalGuestPrice:
          "Enter a positive amount with up to 2 decimal places.",
      });
      return;
    }
    const maxGuests =
      type === "OVERNIGHT" ? Number(data.get("maxGuests") || 0) : null;
    if (
      type === "OVERNIGHT" &&
      maxGuests !== null &&
      includedGuests > maxGuests
    ) {
      setFieldErrors({
        includedGuests: "Included guests cannot exceed maximum guests.",
      });
      return;
    }
    if (
      type === "OVERNIGHT" &&
      maxGuests !== null &&
      includedGuests < maxGuests &&
      !additionalGuestPriceRaw
    ) {
      setFieldErrors({
        additionalGuestPrice:
          "Enter the price charged per additional guest per night.",
      });
      return;
    }
    const input: CreatePackageInput | UpdatePackageInput = item
      ? {
          ...common,
          basePrice,
          additionalGuestPrice: additionalGuestPriceRaw || null,
          includedGuests:
            type === "DAY_TOUR" && pricingMode === "FIXED"
              ? includedGuests
              : type === "OVERNIGHT"
                ? includedGuests
                : null,
          maxGuests: type === "OVERNIGHT" ? maxGuests : null,
        }
      : {
          ...common,
          basePrice,
          ...((type === "DAY_TOUR" && pricingMode === "FIXED") ||
          type === "OVERNIGHT"
            ? {
                additionalGuestPrice: additionalGuestPriceRaw || null,
              }
            : {}),
          ...(type === "DAY_TOUR" &&
            pricingMode === "FIXED" && {
              includedGuests,
            }),
          ...(type === "OVERNIGHT" && {
            includedGuests,
            maxGuests,
          }),
        };
    if (item && !hasPackageChanges(item, input)) {
      setError("No changes were made.");
      return;
    }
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
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <div className="min-w-0 space-y-4">
            <h3 className="text-sm font-semibold">Package details</h3>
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
              <h3 className="text-sm font-semibold">Pricing & guest limits</h3>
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
              <Field
                label={
                  type === "OVERNIGHT"
                    ? "Base price per night"
                    : pricingMode === "PER_PERSON"
                      ? "Base price per guest"
                      : "Base price per package"
                }
                required
              >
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
              {type === "OVERNIGHT" && (
                <>
                  <Field label="Included guests (free entrance)" required>
                    <Input
                      name="includedGuests"
                      type="number"
                      defaultValue={item?.includedGuests ?? ""}
                      min={0}
                      max={100}
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      Guests above this count are charged the additional rate
                      per guest per night.
                    </p>
                    <FieldError message={fieldErrors.includedGuests} />
                  </Field>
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
                </>
              )}
              {type === "DAY_TOUR" && pricingMode === "FIXED" && (
                <Field label="Included guests (good for)" required>
                  <Input
                    name="includedGuests"
                    type="number"
                    defaultValue={item?.includedGuests ?? ""}
                    min={0}
                    max={1000}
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
              {((type === "DAY_TOUR" && pricingMode === "FIXED") ||
                type === "OVERNIGHT") && (
                <Field
                  label={
                    type === "OVERNIGHT"
                      ? "Additional guest price per guest per night"
                      : "Additional guest price per guest"
                  }
                >
                  <Input
                    name="additionalGuestPrice"
                    defaultValue={item?.additionalGuestPrice ?? ""}
                    inputMode="decimal"
                    pattern={moneyPattern.source}
                    placeholder={
                      type === "OVERNIGHT" ? "0.00" : "Basic Day Tour rate"
                    }
                    onChange={(event) => {
                      event.currentTarget.value = sanitizeMoneyInput(
                        event.currentTarget.value,
                      );
                    }}
                  />
                  <p className="text-xs text-muted-foreground">
                    {type === "OVERNIGHT"
                      ? "Required when maximum guests exceeds included guests."
                      : "Leave blank to use the active Basic Day Tour entrance rate."}
                  </p>
                  <FieldError message={fieldErrors.additionalGuestPrice} />
                </Field>
              )}
              <details
                open={Boolean(
                  fieldErrors.shortDescription ||
                  fieldErrors.description ||
                  fieldErrors.inclusions,
                )}
                className="space-y-4"
              >
                <summary className="cursor-pointer text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                  Descriptions & inclusions{" "}
                  <span className="font-normal text-muted-foreground">
                    (optional)
                  </span>
                </summary>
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
                <Field label="Inclusions">
                  <textarea
                    name="inclusions"
                    defaultValue={item?.inclusions.join("\n") ?? ""}
                    rows={4}
                    className={textareaClasses}
                    placeholder="Enter one inclusion per line"
                  />
                  <FieldError message={fieldErrors.inclusions} />
                </Field>
              </details>
              {!item && (
                <p className="rounded-lg bg-background p-2.5 text-xs text-muted-foreground">
                  New packages are created as drafts. Activate only after the
                  complete configuration is valid.
                </p>
              )}
            </fieldset>
          </div>

          <div className="min-w-0 space-y-4">
            <h3 className="text-sm font-semibold">Accommodations</h3>
            <fieldset
              disabled={Boolean(createdItem) || isSubmitting}
              className="space-y-3"
            >
              <div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {type === "DAY_TOUR"
                    ? "Optional for day tours."
                    : "Select at least one room type for overnight stays."}
                </p>
              </div>

              {type === "OVERNIGHT" && (
                <p
                  role="status"
                  className={
                    maxGuestsInput > totalCapacity
                      ? "text-sm text-warning"
                      : "text-sm text-muted-foreground"
                  }
                >
                  Selected rooms fit {totalCapacity} guests
                  {maxGuestsInput > 0
                    ? ` · Maximum guests: ${maxGuestsInput}`
                    : ""}
                  .
                  {maxGuestsInput > totalCapacity &&
                    ` Add capacity for ${maxGuestsInput - totalCapacity} more guests.`}
                </p>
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
                <div className="max-h-60 divide-y divide-border-soft overflow-y-auto">
                  {typeOptions.map((option) => {
                    const isAvailable =
                      option.status === "ACTIVE" && option.activeUnitCount > 0;
                    const currentQuantity =
                      requirementQuantities[option.id] ?? 0;
                    const isDisabled = !isAvailable && currentQuantity === 0;

                    return (
                      <div
                        key={option.id}
                        className={`grid grid-cols-[1fr_90px] items-center gap-3 py-3 ${
                          isDisabled ? "opacity-60" : ""
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate font-medium text-foreground">
                              {option.name}
                            </span>
                            {option.status !== "ACTIVE" && (
                              <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-xs font-semibold text-destructive">
                                Inactive
                              </span>
                            )}
                            {option.activeUnitCount === 0 && (
                              <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-semibold text-muted-foreground">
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
          </div>

          <div className="min-w-0 lg:col-span-2">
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
                title="Images"
                embedded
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
}: {
  item: StaffPackage;
  canUpdate: boolean;
  onClose: () => void;
  onEdit: () => void;
}) {
  return (
    <Dialog title="Package details" onClose={onClose} size="2xl">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.85fr)]">
        <div>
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
            {item.additionalGuestPrice !== undefined &&
              item.additionalGuestPrice !== null && (
                <Detail
                  label={
                    item.type === "OVERNIGHT"
                      ? "Additional guest / night"
                      : "Additional guest"
                  }
                  value={
                    item.type === "OVERNIGHT"
                      ? `${item.additionalGuestPrice} per guest per night`
                      : item.additionalGuestPrice
                  }
                />
              )}
            {item.maxGuests !== null && (
              <Detail label="Maximum guests" value={String(item.maxGuests)} />
            )}
            {item.includedGuests !== null && (
              <Detail
                label="Included guests"
                value={String(item.includedGuests)}
              />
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
            <h3 className="text-sm font-semibold">
              Accommodation requirements
            </h3>
            {item.requirements.length ? (
              <ul className="mt-2 space-y-1 text-sm text-foreground-muted">
                {item.requirements.map((requirement) => (
                  <li key={requirement.accommodationType.id}>
                    {requirement.quantity} ×{" "}
                    {requirement.accommodationType.name} (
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
        </div>
        <GalleryView
          images={item.images}
          className="lg:mt-0 lg:border-t-0 lg:pt-0"
        />
      </div>
      {canUpdate && (
        <div className="mt-6 flex justify-end border-t border-border-soft pt-4">
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={onEdit}>
              Edit package
            </Button>
          </div>
        </div>
      )}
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
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  async function submit() {
    if (
      isSubmitting ||
      nextStatus === item.status ||
      (nextStatus === "INACTIVE" &&
        (!reason.trim() || reason.trim().length > 1000))
    )
      return;
    setError(null);
    setIsSubmitting(true);
    try {
      await updatePackage(item.id, {
        status: nextStatus,
        ...(nextStatus === "INACTIVE" && { reason: reason.trim() }),
      });
      onSaved(nextStatus);
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  }
  return (
    <Dialog
      title="Change package status"
      onClose={() => {
        if (!isSubmitting) onClose();
      }}
    >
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
          disabled={isSubmitting}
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
      <div className="mt-6 flex justify-end gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={isSubmitting}
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button
          type="button"
          disabled={
            isSubmitting ||
            nextStatus === item.status ||
            (nextStatus === "INACTIVE" &&
              (!reason.trim() || reason.trim().length > 1000))
          }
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
