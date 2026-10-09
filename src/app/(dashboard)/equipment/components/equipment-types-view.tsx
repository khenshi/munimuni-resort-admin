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
  Input,
  MediaImageView,
  PageHeader,
  StatusBadge,
  statusTone,
} from "@/components/ui";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useAuth } from "@/components/auth/auth-provider";

import { ApiRequestError } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import {
  createEquipmentType,
  deleteEquipmentType,
  getEquipmentType,
  listEquipmentCategories,
  listEquipmentTypes,
  updateEquipmentStock,
  updateEquipmentType,
} from "@/lib/equipment/equipment-api";
import type {
  EquipmentCategory,
  EquipmentPricingMode,
  EquipmentTrackingMode,
  EquipmentType,
  EquipmentTypeInput,
} from "@/lib/equipment/types";
import { selectCoverImage } from "@/lib/media/types";
import { EquipmentSectionNav } from "./equipment-section-nav";

type DialogState =
  | { type: "create" }
  | {
      type: "details" | "edit" | "stock" | "status" | "delete";
      item: EquipmentType;
    };
const selectClass =
  "w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30";
function message(error: unknown) {
  if (!(error instanceof ApiRequestError))
    return "The request could not be completed.";
  if (error.status === 409)
    return "An equipment profile with this name already exists.";
  return error.message;
}
function fields(error: unknown) {
  return error instanceof ApiRequestError
    ? Object.fromEntries(
        (error.body?.errors ?? [])
          .filter((x) => typeof x.path[0] === "string")
          .map((x) => [String(x.path[0]), x.message]),
      )
    : {};
}

export function EquipmentTypesView() {
  const { user } = useAuth();
  const canCreate = hasPermission(user, permissions.equipmentCreate);
  const canUpdate = hasPermission(user, permissions.equipmentUpdate);
  const [items, setItems] = useState<EquipmentType[]>([]);
  const [categories, setCategories] = useState<EquipmentCategory[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [mode, setMode] = useState<EquipmentTrackingMode | "">("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [openingEditId, setOpeningEditId] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listEquipmentTypes({
        search: search || undefined,
        trackingMode: mode || undefined,
        page,
        limit: pageSize,
      });
      setItems(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (e) {
      setError(message(e));
    } finally {
      setLoading(false);
    }
  }, [mode, page, pageSize, search]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    void listEquipmentCategories({ isActive: true, limit: 100 })
      .then((x) => setCategories(x.data))
      .catch((e) => setError(message(e)));
  }, []);
  async function details(item: EquipmentType) {
    try {
      setDialog({ type: "details", item: await getEquipmentType(item.id) });
    } catch (e) {
      setError(message(e));
    }
  }
  async function edit(item: EquipmentType) {
    setOpeningEditId(item.id);
    setError(null);
    try {
      setDialog({ type: "edit", item: await getEquipmentType(item.id) });
    } catch (e) {
      setError(message(e));
    } finally {
      setOpeningEditId(null);
    }
  }
  function done(text: string) {
    setDialog(null);
    setNotice(text);
    void load();
  }
  return (
    <div>
      <PageHeader
        title="Equipment catalog"
        description="Profiles define tracking, capacity, rental policy, and calculated inventory."
      >
        {canCreate && (
          <Button
            disabled={!categories.length}
            onClick={() => setDialog({ type: "create" })}
          >
            Add equipment profile
          </Button>
        )}
      </PageHeader>
      <EquipmentSectionNav active="types" />
      {notice && (
        <p
          role="status"
          className="mb-4 rounded-lg bg-primary-soft px-4 py-3 text-sm"
        >
          {notice}
        </p>
      )}
      <Card className="mb-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setSearch(searchInput.trim());
          }}
          className="grid gap-3 md:grid-cols-[1fr_190px_auto]"
        >
          <Input
            aria-label="Search profiles"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search profiles"
            maxLength={150}
          />
          <select
            value={mode}
            onChange={(e) => {
              setPage(1);
              setMode(e.target.value as EquipmentTrackingMode | "");
            }}
            className={selectClass}
          >
            <option value="">All tracking modes</option>
            <option value="QUANTITY">Quantity</option>
            <option value="INDIVIDUAL">Individual</option>
          </select>
          <Button type="submit" variant="primary">
            Search
          </Button>
        </form>
      </Card>
      <Card>
        {error ? (
          <ErrorState text={error} retry={() => void load()} />
        ) : loading ? (
          <p className="py-20 text-center text-sm text-muted-foreground">
            Loading equipment profiles…
          </p>
        ) : !items.length ? (
          <EmptyState
            title="No equipment profiles found"
            description="Create a profile under an active category."
          />
        ) : (
          <>
            <div className="min-w-0">
              <Table
                label="Equipment profiles"
                columns={[
                  { width: 300 },
                  { width: 140 },
                  { width: 150 },
                  { width: 120 },
                  { width: canUpdate ? 148 : 60, fixed: true },
                ]}
              >
                <TableHeader>
                  <TableRow>
                    <TableHead>Profile</TableHead>
                    <TableHead>Tracking</TableHead>
                    <TableHead>Stock</TableHead>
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
                            fallbackSrc="/images/equipment-placeholder.svg"
                            className="h-12 w-16 shrink-0 rounded-lg"
                          />
                          <div>
                            <b>
                              <TruncatedText>{item.name}</TruncatedText>
                            </b>
                            <p className="text-xs text-muted-foreground">
                              <TruncatedText>
                                {item.category.name}
                              </TruncatedText>
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {item.trackingMode === "QUANTITY"
                          ? "Quantity"
                          : "Individual"}
                      </TableCell>
                      <TableCell>
                        {item.stock.available} available / {item.stock.total}{" "}
                        total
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
                            className="justify-center"
                            onClick={() => void details(item)}
                          >
                            Details
                          </ActionButton>
                          {canUpdate && (
                            <ActionButton
                              action="edit"
                              size="sm"
                              className="justify-center"
                              onClick={() => void edit(item)}
                              loading={openingEditId === item.id}
                            >
                              Edit
                            </ActionButton>
                          )}
                          {canUpdate && (
                            <>
                              {item.trackingMode === "QUANTITY" && (
                                <ActionButton
                                  action="stock"
                                  size="sm"
                                  className="w-full justify-center"
                                  onClick={() =>
                                    setDialog({ type: "stock", item })
                                  }
                                >
                                  Set stock
                                </ActionButton>
                              )}
                            </>
                          )}
                          {canUpdate && (
                            <ActionButton
                              action={
                                item.status === "ACTIVE"
                                  ? "deactivate"
                                  : "activate"
                              }
                              size="sm"
                              className="w-32 justify-center"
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
        {!loading && !error && (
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
            disabled={loading}
            onPageChange={setPage}
          />
        )}
      </Card>
      {dialog?.type === "create" && (
        <TypeForm
          categories={categories}
          onClose={() => setDialog(null)}
          onSubmit={(input) => createEquipmentType(input as EquipmentTypeInput)}
          onSaved={() => done("Equipment profile created as inactive.")}
        />
      )}
      {dialog?.type === "edit" && (
        <TypeForm
          item={dialog.item}
          categories={categories}
          onClose={() => setDialog(null)}
          onSubmit={(input) => updateEquipmentType(dialog.item.id, input)}
          onGalleryChanged={() => void load()}
          onSaved={() => done("Equipment profile updated.")}
        />
      )}
      {dialog?.type === "details" && (
        <TypeDetails
          item={dialog.item}
          canUpdate={canUpdate}
          onClose={() => setDialog(null)}
          onEdit={() => {
            setDialog(null);
            void edit(dialog.item);
          }}
          onDelete={() => setDialog({ type: "delete", item: dialog.item })}
          onGalleryChanged={() => void load()}
        />
      )}
      {dialog?.type === "stock" && (
        <StockDialog
          item={dialog.item}
          onClose={() => setDialog(null)}
          onSaved={() => done("Quantity stock updated.")}
        />
      )}
      {dialog?.type === "status" && (
        <StatusDialog
          item={dialog.item}
          onClose={() => setDialog(null)}
          onSaved={() => done("Equipment profile status updated.")}
        />
      )}
      {dialog?.type === "delete" && (
        <DeleteDialog
          item={dialog.item}
          onClose={() => setDialog(null)}
          onSaved={() => done("Equipment profile deleted permanently.")}
        />
      )}
    </div>
  );
}

function TypeForm({
  item,
  categories,
  onClose,
  onSubmit,
  onGalleryChanged,
  onSaved,
}: {
  item?: EquipmentType;
  categories: EquipmentCategory[];
  onClose: () => void;
  onSubmit: (
    input: EquipmentTypeInput | Parameters<typeof updateEquipmentType>[1],
  ) => Promise<EquipmentType>;
  onGalleryChanged?: () => void;
  onSaved: () => void;
}) {
  const [trackingMode, setTrackingMode] = useState<EquipmentTrackingMode>(
    item?.trackingMode ?? "QUANTITY",
  );
  const [rentable, setRentable] = useState(item?.isRentable ?? false);
  const [pricingMode, setPricingMode] = useState<EquipmentPricingMode>(
    item?.pricingMode ?? "PER_USE",
  );
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const categoryOptions =
    item && !categories.some((category) => category.id === item.category.id)
      ? [item.category, ...categories]
      : categories;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const input = {
      categoryId: String(d.get("categoryId")),
      name: String(d.get("name") || "").trim(),
      description: String(d.get("description") || "").trim() || null,
      ...(!item && { trackingMode }),
      capacity: d.get("capacity") ? Number(d.get("capacity")) : null,
      isRentable: rentable,
      rentalPrice: rentable ? String(d.get("rentalPrice") || "") : null,
      pricingMode: rentable ? pricingMode : null,
      rentalIntervalMinutes:
        rentable && pricingMode === "PER_INTERVAL"
          ? Number(d.get("rentalIntervalMinutes"))
          : null,
    };
    setSaving(true);
    setError(null);
    try {
      await onSubmit(input);
      onSaved();
    } catch (x) {
      const f = fields(x);
      setFieldErrors(f);
      if (!Object.keys(f).length) setError(message(x));
    } finally {
      setSaving(false);
    }
  }
  return (
    <Dialog
      title={item ? "Edit equipment profile" : "Add equipment profile"}
      onClose={onClose}
    >
      <form className="space-y-4" onSubmit={submit}>
        <div className="rounded-xl border border-border-soft bg-background/50 p-4">
          <div className="mb-4">
            <h3 className="text-sm font-semibold">Basic information</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Fields marked with <span className="text-destructive">*</span> are
              required.
            </p>
          </div>
          {error && (
            <p role="alert" className="mb-4 text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="space-y-4">
            <Field label="Category" required>
              <select
                name="categoryId"
                defaultValue={item?.category.id ?? ""}
                required
                className={selectClass}
              >
                <option value="" disabled>
                  Select category
                </option>
                {categoryOptions.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                    {!x.isActive ? " (inactive)" : ""}
                  </option>
                ))}
              </select>
              <Err value={fieldErrors.categoryId} />
            </Field>
            <Field label="Name" required>
              <Input
                name="name"
                defaultValue={item?.name}
                maxLength={150}
                required
              />
              <Err value={fieldErrors.name} />
            </Field>
            <Field label="Description">
              <textarea
                name="description"
                defaultValue={item?.description ?? ""}
                maxLength={1000}
                rows={3}
                className={selectClass}
              />
            </Field>
          </div>
        </div>
        {!item && (
          <Field label="Tracking mode" required>
            <div
              className="grid gap-2"
              role="radiogroup"
              aria-label="Tracking mode"
            >
              <label className="flex cursor-pointer gap-3 rounded-[9px] border border-border p-3 has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
                <input
                  type="radio"
                  name="trackingMode"
                  value="QUANTITY"
                  checked={trackingMode === "QUANTITY"}
                  onChange={() => setTrackingMode("QUANTITY")}
                  className="mt-1"
                />
                <span>
                  <span className="block text-sm font-medium">Quantity</span>
                  <span className="block text-xs text-muted-foreground">
                    Track total available count only.
                  </span>
                </span>
              </label>
              <label className="flex cursor-pointer gap-3 rounded-[9px] border border-border p-3 has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
                <input
                  type="radio"
                  name="trackingMode"
                  value="INDIVIDUAL"
                  checked={trackingMode === "INDIVIDUAL"}
                  onChange={() => setTrackingMode("INDIVIDUAL")}
                  className="mt-1"
                />
                <span>
                  <span className="block text-sm font-medium">
                    Individual assets
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    Track specific units, maintenance history, and serial/asset
                    numbers.
                  </span>
                </span>
              </label>
            </div>
            <span className="mt-1 block text-xs text-muted-foreground">
              Tracking mode cannot be changed later.
            </span>
          </Field>
        )}
        <div className="rounded-xl border border-border-soft bg-background/50 p-4">
          <h3 className="mb-4 text-sm font-semibold">Inventory and rental</h3>
          <div className="space-y-4">
            <Field label="Capacity per item">
              <Input
                name="capacity"
                type="number"
                min={1}
                max={1000}
                defaultValue={item?.capacity ?? ""}
              />
            </Field>
            <label className="flex gap-2 text-sm">
              <input
                type="checkbox"
                checked={rentable}
                onChange={(event) => setRentable(event.target.checked)}
              />
              Rentable
            </label>
            {rentable && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Rental price" required>
                  <Input
                    name="rentalPrice"
                    defaultValue={item?.rentalPrice ?? ""}
                    pattern="\d{1,10}(\.\d{1,2})?"
                    required
                  />
                  <Err value={fieldErrors.rentalPrice} />
                </Field>
                <Field label="Pricing mode" required>
                  <select
                    name="pricingMode"
                    value={pricingMode}
                    onChange={(event) =>
                      setPricingMode(event.target.value as EquipmentPricingMode)
                    }
                    className={selectClass}
                  >
                    <option value="PER_USE">Per use</option>
                    <option value="PER_HOUR">Per hour</option>
                    <option value="PER_DAY">Per day</option>
                    <option value="PER_INTERVAL">Per interval</option>
                  </select>
                  <Err value={fieldErrors.pricingMode} />
                </Field>
                {pricingMode === "PER_INTERVAL" && (
                  <Field label="Interval length" required>
                    <div className="flex items-center gap-2">
                      <Input
                        name="rentalIntervalMinutes"
                        type="number"
                        min={1}
                        max={1440}
                        step={1}
                        defaultValue={item?.rentalIntervalMinutes ?? ""}
                        required
                      />
                      <span className="text-sm text-muted-foreground">
                        minutes
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      One prepaid block uses this whole-minute duration.
                    </p>
                    <Err value={fieldErrors.rentalIntervalMinutes} />
                  </Field>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save profile"}
          </Button>
        </div>
      </form>
      {item && (
        <GalleryManager
          resource="equipment-types"
          resourceId={item.id}
          initialImages={item.images}
          maxImages={5}
          onChanged={onGalleryChanged}
        />
      )}
    </Dialog>
  );
}
function TypeDetails({
  item,
  canUpdate,
  onClose,
  onEdit,
  onDelete,
  onGalleryChanged,
}: {
  item: EquipmentType;
  canUpdate: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onGalleryChanged: () => void;
}) {
  return (
    <Dialog title="Equipment profile details" onClose={onClose}>
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <Detail k="Name" v={item.name} />
        <Detail k="Category" v={item.category.name} />
        <Detail k="Tracking" v={item.trackingMode} />
        <Detail
          k="Status"
          v={
            <StatusBadge tone={statusTone(item.status)}>
              {item.status}
            </StatusBadge>
          }
        />
        <Detail
          k="Stock"
          v={`${item.stock.available} available / ${item.stock.total} total`}
        />
        <Detail
          k="Rental"
          v={
            item.isRentable
              ? `${item.rentalPrice} · ${item.pricingMode}${
                  item.pricingMode === "PER_INTERVAL"
                    ? ` · ${item.rentalIntervalMinutes} minutes`
                    : ""
                }`
              : "Not rentable"
          }
        />
      </dl>
      {canUpdate && (
        <>
          <GalleryManager
            resource="equipment-types"
            resourceId={item.id}
            initialImages={item.images}
            maxImages={5}
            onChanged={onGalleryChanged}
          />
          <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-border-soft pt-4">
            <Button type="button" variant="secondary" onClick={onEdit}>
              Edit profile
            </Button>
            <div className="flex flex-wrap gap-2">
              {item.status !== "ACTIVE" && (
                <ActionButton
                  action="delete"
                  size="md"
                  type="button"
                  onClick={onDelete}
                >
                  Delete permanently
                </ActionButton>
              )}
            </div>
          </div>
        </>
      )}
    </Dialog>
  );
}

function DeleteDialog({
  item,
  onClose,
  onSaved,
}: {
  item: EquipmentType;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit() {
    setError(null);
    setIsSubmitting(true);
    try {
      await deleteEquipmentType(item.id);
      onSaved();
    } catch (caught: unknown) {
      setError(message(caught));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog title="Delete equipment profile" onClose={onClose}>
      <p className="text-sm leading-6 text-muted-foreground">
        Permanently delete <span className="font-semibold">{item.name}</span>?
        This cannot be undone. Deactivate the profile first if it is still
        active.
      </p>
      {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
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
function StockDialog({
  item,
  onClose,
  onSaved,
}: {
  item: EquipmentType;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    try {
      await updateEquipmentStock(item.id, {
        totalQuantity: Number(d.get("total")),
        unavailableQuantity: Number(d.get("unavailable")),
      });
      onSaved();
    } catch (x) {
      setError(message(x));
    }
  }
  return (
    <Dialog title="Set quantity stock" onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Field label="Total quantity" required>
          <Input
            name="total"
            type="number"
            min={0}
            defaultValue={item.stock.total}
            required
          />
        </Field>
        <Field label="Unavailable quantity" required>
          <Input
            name="unavailable"
            type="number"
            min={0}
            defaultValue={item.stock.unavailable}
            required
          />
        </Field>
        <p className="text-xs text-muted-foreground">
          Available stock is calculated by the backend.
        </p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Set stock</Button>
        </div>
      </form>
    </Dialog>
  );
}
function StatusDialog({
  item,
  onClose,
  onSaved,
}: {
  item: EquipmentType;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const next = item.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
  async function save() {
    try {
      await updateEquipmentType(item.id, { status: next });
      onSaved();
    } catch (x) {
      setError(message(x));
    }
  }
  return (
    <Dialog
      title={`${next === "ACTIVE" ? "Activate" : "Deactivate"} equipment profile`}
      onClose={onClose}
    >
      <p className="text-sm text-muted-foreground">
        Activation requires usable inventory in the profile’s tracking mode.
      </p>
      {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <ActionButton
          size="md"
          action={next === "ACTIVE" ? "activate" : "deactivate"}
          onClick={() => void save()}
        >
          {next === "ACTIVE" ? "Activate" : "Deactivate"}
        </ActionButton>
      </div>
    </Dialog>
  );
}
function ErrorState({ text, retry }: { text: string; retry: () => void }) {
  return (
    <div className="py-20 text-center">
      <p className="text-sm text-destructive">{text}</p>
      <Button className="mt-3" size="sm" variant="secondary" onClick={retry}>
        Retry
      </Button>
    </div>
  );
}
function Err({ value }: { value?: string }) {
  return value ? (
    <span className="mt-1 block text-xs text-destructive">{value}</span>
  ) : null;
}
function Detail({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{k}</dt>
      <dd className="mt-1">{v}</dd>
    </div>
  );
}
