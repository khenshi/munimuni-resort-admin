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
  Input,
  StatusBadge,
} from "@/components/ui";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/auth-provider";

import { getValidationErrorMessage, ApiRequestError } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import {
  createHousekeepingMaterial,
  createHousekeepingMaterialUnit,
  getHousekeepingMaterial,
  listHousekeepingMaterials,
  listHousekeepingMaterialUnits,
  updateHousekeepingMaterial,
  updateHousekeepingMaterialUnit,
  type CreateHousekeepingMaterialInput,
  type HousekeepingMaterial,
  type HousekeepingMaterialKind,
  type HousekeepingMaterialPurpose,
  type HousekeepingMaterialStatus,
  type HousekeepingMaterialStockState,
  type HousekeepingMaterialUnit,
  type CreateHousekeepingMaterialUnitInput,
  type UpdateHousekeepingMaterialUnitInput,
  type UpdateHousekeepingMaterialInput,
} from "@/lib/housekeeping";
import { InventoryHeader } from "./inventory-header";
import { InventorySectionNav } from "./inventory-section-nav";

type MaterialDialog =
  | { mode: "create" }
  | { mode: "details"; material: HousekeepingMaterial }
  | { mode: "edit"; material: HousekeepingMaterial };
type UnitDialog =
  { mode: "create" } | { mode: "edit"; unit: HousekeepingMaterialUnit };
type StatusFilter = "" | HousekeepingMaterialStatus;
type KindFilter = "" | HousekeepingMaterialKind;
type StockStateFilter = "" | HousekeepingMaterialStockState;

const stockStateLabels: Record<HousekeepingMaterialStockState, string> = {
  IN_STOCK: "In stock",
  LOW_STOCK: "Low stock",
  OUT_OF_STOCK: "Out of stock",
};

function materialKindLabel(kind: HousekeepingMaterialKind): string {
  return kind === "REUSABLE" ? "Reusable" : "Consumable";
}

function materialPurposeLabel(purpose: HousekeepingMaterialPurpose): string {
  return purpose === "LINEN" ? "Linen" : "Work supply";
}

function materialUnitLabel(unit: {
  code: string;
  symbol: string | null;
}): string {
  return unit.symbol ? `${unit.code} (${unit.symbol})` : unit.code;
}

function errorMessage(error: unknown, mutation = false): string {
  if (!(error instanceof ApiRequestError))
    return mutation
      ? "The material could not be saved. Please try again."
      : "Materials could not be loaded. Please try again.";
  if (error.status === 403)
    return mutation
      ? "You do not have permission to manage materials."
      : "You do not have permission to view materials.";
  if (error.status === 404)
    return "This material no longer exists. Refresh the catalog and try again.";
  if (error.status === 409)
    return `${error.message} The material catalog has been refreshed.`;
  if (error.status === 429)
    return "Too many requests. Please wait before trying again.";
  if (error.status === 503)
    return "The inventory service is temporarily unavailable.";
  return error.message;
}

function validationErrors(error: unknown): Record<string, string> {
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

function stockTone(state: HousekeepingMaterialStockState) {
  if (state === "IN_STOCK") return "success" as const;
  if (state === "LOW_STOCK") return "warning" as const;
  return "danger" as const;
}

export function InventoryView() {
  const { user } = useAuth();
  const [materials, setMaterials] = useState<HousekeepingMaterial[]>([]);
  const [units, setUnits] = useState<HousekeepingMaterialUnit[]>([]);
  const [unitOptions, setUnitOptions] = useState<HousekeepingMaterialUnit[]>(
    [],
  );
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<KindFilter>("");
  const [status, setStatus] = useState<StatusFilter>("");
  const [stockState, setStockState] = useState<StockStateFilter>("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [unitPage, setUnitPage] = useState(1);
  const [unitPageSize, setUnitPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [unitTotal, setUnitTotal] = useState(0);
  const [unitTotalPages, setUnitTotalPages] = useState(0);
  const [unitLoading, setUnitLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialog, setDialog] = useState<MaterialDialog | null>(null);
  const [unitsOpen, setUnitsOpen] = useState(false);
  const [unitError, setUnitError] = useState<string | null>(null);
  const [unitDialog, setUnitDialog] = useState<UnitDialog | null>(null);
  const canManage = hasPermission(
    user,
    permissions.housekeepingInventoryManage,
  );
  const canConfigure = hasPermission(user, permissions.housekeepingConfigure);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listHousekeepingMaterials({
        search: search || undefined,
        kind: kind || undefined,
        status: status || undefined,
        stockState: stockState || undefined,
        page,
        limit: pageSize,
      });
      setMaterials(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [kind, page, pageSize, search, status, stockState]);

  const loadUnits = useCallback(async () => {
    setUnitLoading(true);
    setUnitError(null);
    try {
      const result = await listHousekeepingMaterialUnits({
        isActive: undefined,
        page: unitPage,
        limit: unitPageSize,
      });
      setUnits(result.data);
      setUnitTotal(result.pagination.total);
      setUnitTotalPages(result.pagination.totalPages);
    } catch (caught) {
      setUnitError(errorMessage(caught));
    } finally {
      setUnitLoading(false);
    }
  }, [unitPage, unitPageSize]);

  const loadUnitOptions = useCallback(async () => {
    try {
      const first = await listHousekeepingMaterialUnits({
        isActive: undefined,
        page: 1,
        limit: 100,
      });
      const remaining = await Promise.all(
        Array.from(
          { length: Math.max(0, first.pagination.totalPages - 1) },
          (_, index) =>
            listHousekeepingMaterialUnits({
              isActive: undefined,
              page: index + 2,
              limit: 100,
            }),
        ),
      );
      setUnitOptions([first, ...remaining].flatMap((page) => page.data));
    } catch {
      setUnitOptions([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (unitsOpen && canConfigure) void loadUnits();
  }, [canConfigure, loadUnits, unitsOpen]);
  useEffect(() => {
    void loadUnitOptions();
  }, [loadUnitOptions]);

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  async function openDetails(material: HousekeepingMaterial) {
    setLoadingId(material.id);
    setError(null);
    try {
      setDialog({
        mode: "details",
        material: await getHousekeepingMaterial(material.id),
      });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <div>
      <InventoryHeader tab="materials" />
      <InventorySectionNav
        active="materials"
        actions={
          (canConfigure || canManage) && (
            <div className="flex flex-wrap items-center gap-2">
              {canConfigure && (
                <Button variant="secondary" onClick={() => setUnitsOpen(true)}>
                  Manage units
                </Button>
              )}
              {canManage && (
                <Button onClick={() => setDialog({ mode: "create" })}>
                  Add material
                </Button>
              )}
            </div>
          )
        }
      />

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
          className="grid gap-3 lg:grid-cols-[minmax(200px,1fr)_150px_150px_170px_auto]"
        >
          <Input
            aria-label="Search materials"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            maxLength={150}
            placeholder="Search name or SKU"
          />
          <select
            aria-label="Filter materials by kind"
            value={kind}
            onChange={(event) => {
              setPage(1);
              setKind(event.target.value as KindFilter);
            }}
            className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          >
            <option value="">All kinds</option>
            <option value="CONSUMABLE">Consumable</option>
            <option value="REUSABLE">Reusable</option>
          </select>
          <select
            aria-label="Filter materials by status"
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
            aria-label="Filter materials by stock state"
            value={stockState}
            onChange={(event) => {
              setPage(1);
              setStockState(event.target.value as StockStateFilter);
            }}
            className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          >
            <option value="">All stock states</option>
            <option value="IN_STOCK">In stock</option>
            <option value="LOW_STOCK">Low stock</option>
            <option value="OUT_OF_STOCK">Out of stock</option>
          </select>
          <Button type="submit" variant="primary">
            Search
          </Button>
        </form>
      </Card>

      <Card className="mb-4">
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
            Loading materials…
          </p>
        ) : materials.length === 0 ? (
          <EmptyState
            title="No materials found"
            description={
              search || kind || status || stockState
                ? "No materials match the current filters."
                : "Configured consumables and reusable supplies will appear here."
            }
          />
        ) : (
          <>
            <div className="min-w-0">
              <Table
                label="Materials"
                columns={[
                  { width: 260 },
                  { width: 130 },
                  { width: 120 },
                  { width: 120 },
                  { width: 120 },
                  { width: 130 },
                  { width: 120 },
                  { width: 104, fixed: true },
                ]}
              >
                <TableHeader>
                  <TableRow>
                    <TableHead>Material</TableHead>
                    <TableHead>Kind</TableHead>
                    <TableHead>Purpose</TableHead>
                    <TableHead numeric>On hand</TableHead>
                    <TableHead numeric>In use</TableHead>
                    <TableHead>Stock state</TableHead>
                    <TableHead>Catalog status</TableHead>
                    <TableHead sticky>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {materials.map((material) => (
                    <TableRow key={material.id}>
                      <TableCell>
                        <p className="font-semibold text-foreground">
                          <TruncatedText>{material.name}</TruncatedText>
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          <TruncatedText>{material.sku}</TruncatedText>
                        </p>
                      </TableCell>
                      <TableCell>{materialKindLabel(material.kind)}</TableCell>
                      <TableCell>
                        {materialPurposeLabel(material.purpose)}
                      </TableCell>
                      <TableCell numeric className="font-medium tabular-nums">
                        {material.onHandQuantity}{" "}
                        {materialUnitLabel(material.unit)}
                      </TableCell>
                      <TableCell numeric className="font-medium tabular-nums">
                        {material.inUseQuantity}{" "}
                        {materialUnitLabel(material.unit)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge tone={stockTone(material.stockState)}>
                          {stockStateLabels[material.stockState]}
                        </StatusBadge>
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          tone={
                            material.status === "ACTIVE" ? "success" : "neutral"
                          }
                        >
                          {material.status === "ACTIVE" ? "Active" : "Inactive"}
                        </StatusBadge>
                      </TableCell>
                      <TableCell sticky>
                        <ActionPill name={material.name}>
                          <ActionButton
                            action="view"
                            size="sm"
                            loading={loadingId === material.id}
                            onClick={() => void openDetails(material)}
                          >
                            View
                          </ActionButton>
                          {canManage && (
                            <ActionButton
                              action="edit"
                              size="sm"
                              onClick={() =>
                                setDialog({ mode: "edit", material })
                              }
                            >
                              Edit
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
            count={materials.length}
            disabled={loading}
            onPageChange={setPage}
          />
        )}
      </Card>

      {canConfigure && unitsOpen && !unitDialog && (
        <Dialog
          title="Material units"
          description="Configure the units used for material quantities."
          size="lg"
          onClose={() => setUnitsOpen(false)}
          footer={
            <div className="flex justify-end">
              <Button variant="secondary" onClick={() => setUnitsOpen(false)}>
                Close
              </Button>
            </div>
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            {canConfigure && (
              <Button
                size="sm"
                onClick={() => setUnitDialog({ mode: "create" })}
              >
                Add unit
              </Button>
            )}
          </div>
          {unitError ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <p role="alert" className="text-sm text-destructive">
                {unitError}
              </p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void loadUnits()}
              >
                Retry
              </Button>
            </div>
          ) : unitLoading ? (
            <p role="status" className="mt-4 text-sm text-muted-foreground">
              Loading material units…
            </p>
          ) : units.length ? (
            <div className="mt-4 overflow-x-auto">
              <Table
                label="Material units"
                columns={[
                  { width: 180 },
                  { width: 120 },
                  { width: 120 },
                  { width: 104, fixed: true },
                ]}
              >
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Symbol</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead sticky>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {units.map((unit) => (
                    <TableRow key={unit.id}>
                      <TableCell>{unit.code}</TableCell>
                      <TableCell>{unit.symbol ?? "—"}</TableCell>
                      <TableCell>
                        <StatusBadge
                          tone={unit.isActive ? "success" : "neutral"}
                        >
                          {unit.isActive ? "Active" : "Inactive"}
                        </StatusBadge>
                      </TableCell>
                      <TableCell sticky>
                        {canConfigure && (
                          <ActionPill name={unit.code}>
                            <ActionButton
                              action="edit"
                              size="sm"
                              onClick={() =>
                                setUnitDialog({ mode: "edit", unit })
                              }
                            >
                              Edit
                            </ActionButton>
                          </ActionPill>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">
              No material units are available in your configuration scope.
            </p>
          )}
          {!unitLoading && !unitError && unitTotal > 0 && (
            <TablePagination
              pageSize={unitPageSize}
              onPageSizeChange={(size) => {
                setUnitPage(1);
                setUnitPageSize(size);
              }}
              page={unitPage}
              totalPages={unitTotalPages}
              total={unitTotal}
              count={units.length}
              disabled={unitLoading}
              onPageChange={setUnitPage}
            />
          )}
        </Dialog>
      )}

      {dialog?.mode === "details" && (
        <MaterialDetailsDialog
          material={dialog.material}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.mode === "create" && (
        <MaterialFormDialog
          title="Add material"
          onClose={() => setDialog(null)}
          onSubmit={(input) =>
            createHousekeepingMaterial(input as CreateHousekeepingMaterialInput)
          }
          units={unitOptions}
          onConflict={load}
          onSaved={() => {
            setDialog(null);
            setNotice("Material created successfully.");
            if (page === 1) void load();
            else setPage(1);
          }}
        />
      )}
      {dialog?.mode === "edit" && (
        <MaterialFormDialog
          title="Edit material"
          material={dialog.material}
          onClose={() => setDialog(null)}
          onSubmit={(input) =>
            updateHousekeepingMaterial(dialog.material.id, input)
          }
          units={unitOptions}
          onConflict={load}
          onSaved={() => {
            setDialog(null);
            setNotice("Material updated successfully.");
            void load();
          }}
        />
      )}
      {canConfigure && unitsOpen && unitDialog && (
        <MaterialUnitDialog
          title={
            unitDialog.mode === "create"
              ? "Add material unit"
              : "Edit material unit"
          }
          unit={unitDialog.mode === "edit" ? unitDialog.unit : undefined}
          onClose={() => setUnitDialog(null)}
          onSubmit={(input) =>
            unitDialog.mode === "create"
              ? createHousekeepingMaterialUnit(
                  input as CreateHousekeepingMaterialUnitInput,
                )
              : updateHousekeepingMaterialUnit(
                  unitDialog.unit.id,
                  input as UpdateHousekeepingMaterialUnitInput,
                )
          }
          onSaved={() => {
            setUnitDialog(null);
            void loadUnits();
            void loadUnitOptions();
            void load();
          }}
        />
      )}
    </div>
  );
}

function MaterialDetailsDialog({
  material,
  onClose,
}: {
  material: HousekeepingMaterial;
  onClose: () => void;
}) {
  return (
    <Dialog
      title="Material details"
      onClose={onClose}
      footer={
        <div className="flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <dl className="grid gap-4 sm:grid-cols-2">
        <Detail label="Name" value={material.name} />
        <Detail label="SKU" value={material.sku} />
        <Detail label="Kind" value={materialKindLabel(material.kind)} />
        <Detail
          label="Purpose"
          value={materialPurposeLabel(material.purpose)}
        />
        <Detail
          label="Unit of measure"
          value={materialUnitLabel(material.unit)}
        />
        <Detail
          label="On hand"
          value={`${material.onHandQuantity} ${materialUnitLabel(material.unit)}`}
        />
        <Detail
          label="In use"
          value={`${material.inUseQuantity} ${materialUnitLabel(material.unit)}`}
        />
        <Detail
          label="Low-stock threshold"
          value={material.lowStockThreshold}
        />
        <Detail
          label="Stock state"
          value={stockStateLabels[material.stockState]}
        />
        <Detail
          label="Catalog status"
          value={material.status === "ACTIVE" ? "Active" : "Inactive"}
        />
        <Detail
          label="Description"
          value={material.description || "No description"}
        />
      </dl>
      <div className="mt-6 border-t border-border-soft pt-4">
        <h3 className="text-sm font-semibold">Stock by location</h3>
        {material.balances.length ? (
          <ul className="mt-3 space-y-2 text-sm">
            {material.balances
              .filter((balance) => Number(balance.quantity) > 0)
              .map((balance) => (
                <li
                  key={balance.id}
                  className="rounded-lg border border-border-soft bg-background p-3"
                >
                  <div className="flex justify-between gap-3">
                    <span className="font-medium">{balance.location.name}</span>
                    <span className="tabular-nums">
                      {balance.quantity} {materialUnitLabel(material.unit)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Available for new actions: {balance.availableQuantity}{" "}
                    {materialUnitLabel(material.unit)}
                  </p>
                </li>
              ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            No stock recorded at any location.
          </p>
        )}
      </div>
    </Dialog>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm text-foreground">{value}</dd>
    </div>
  );
}

interface MaterialFormDialogProps {
  title: string;
  material?: HousekeepingMaterial;
  units: HousekeepingMaterialUnit[];
  onClose: () => void;
  onSubmit: (
    input: CreateHousekeepingMaterialInput | UpdateHousekeepingMaterialInput,
  ) => Promise<HousekeepingMaterial>;
  onConflict: () => Promise<void>;
  onSaved: () => void;
}

function MaterialFormDialog({
  title,
  material,
  units,
  onClose,
  onSubmit,
  onConflict,
  onSaved,
}: MaterialFormDialogProps) {
  const [sku, setSku] = useState(material?.sku ?? "");
  const [name, setName] = useState(material?.name ?? "");
  const [description, setDescription] = useState(material?.description ?? "");
  const [kind, setKind] = useState<HousekeepingMaterialKind>(
    material?.kind ?? "CONSUMABLE",
  );
  const [purpose, setPurpose] = useState<HousekeepingMaterialPurpose>(
    material?.purpose ?? "WORK_SUPPLY",
  );
  const [unitId, setUnitId] = useState(material?.unit.id ?? "");
  const [lowStockThreshold, setLowStockThreshold] = useState(
    material?.lowStockThreshold ?? "0",
  );
  const [status, setStatus] = useState<HousekeepingMaterialStatus>(
    material?.status ?? "ACTIVE",
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function validate() {
    const next: Record<string, string> = {};
    if (!material && !sku.trim()) next.sku = "SKU is required.";
    else if (!material && sku.trim().length > 64)
      next.sku = "SKU must be 64 characters or fewer.";
    if (!name.trim()) next.name = "Name is required.";
    if (purpose === "LINEN" && (material?.kind ?? kind) !== "REUSABLE")
      next.purpose = "Linen materials must be reusable.";
    const selectedUnit = units.find((unit) => unit.id === unitId);
    if (!selectedUnit || !selectedUnit.isActive)
      next.unitId = "Select an active unit of measure.";
    if (!/^\d{1,11}(\.\d{1,3})?$/.test(lowStockThreshold.trim()))
      next.lowStockThreshold =
        "Enter a non-negative amount with up to three decimals.";
    return next;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    setError(null);
    if (Object.keys(nextErrors).length) return;
    setSaving(true);
    try {
      const input = material
        ? {
            name: name.trim(),
            description: description.trim() || null,
            unitId,
            lowStockThreshold: lowStockThreshold.trim(),
            status,
            purpose,
          }
        : {
            sku: sku.trim(),
            name: name.trim(),
            description: description.trim() || null,
            kind,
            purpose,
            unitId,
            lowStockThreshold: lowStockThreshold.trim(),
          };
      await onSubmit(input);
      onSaved();
    } catch (caught) {
      setErrors(validationErrors(caught));
      setError(errorMessage(caught, true));
      if (caught instanceof ApiRequestError && caught.status === 409)
        void onConflict();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      title={title}
      onClose={onClose}
      size="md"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="material-form" disabled={saving}>
            {saving ? "Saving…" : material ? "Save changes" : "Add material"}
          </Button>
        </div>
      }
    >
      <form
        id="material-form"
        onSubmit={submit}
        className="grid gap-4 sm:grid-cols-2"
      >
        {error && (
          <p role="alert" className="sm:col-span-2 text-sm text-destructive">
            {error}
          </p>
        )}
        {material ? (
          <>
            <Detail label="SKU" value={material.sku} />
            <Detail label="Kind" value={materialKindLabel(material.kind)} />
          </>
        ) : (
          <>
            <Field label="SKU" required error={errors.sku}>
              <Input
                value={sku}
                onChange={(event) => setSku(event.target.value)}
                maxLength={64}
              />
            </Field>
            <Field label="Kind" required error={errors.kind}>
              <select
                value={kind}
                onChange={(event) =>
                  setKind(event.target.value as HousekeepingMaterialKind)
                }
                className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
              >
                <option value="CONSUMABLE">Consumable</option>
                <option value="REUSABLE">Reusable</option>
              </select>
            </Field>
          </>
        )}
        <Field label="Name" required error={errors.name}>
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={150}
          />
        </Field>
        <Field label="Purpose" required error={errors.purpose}>
          <select
            value={purpose}
            onChange={(event) =>
              setPurpose(event.target.value as HousekeepingMaterialPurpose)
            }
            className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          >
            <option value="WORK_SUPPLY">Work supply</option>
            <option value="LINEN">Linen (issued to rooms)</option>
          </select>
        </Field>
        <Field label="Unit of measure" required error={errors.unitId}>
          <select
            aria-label="Unit of measure"
            value={unitId}
            onChange={(event) => setUnitId(event.target.value)}
            className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          >
            <option value="">Select a unit</option>
            {units.map((unit) => (
              <option key={unit.id} value={unit.id} disabled={!unit.isActive}>
                {materialUnitLabel(unit)}
                {unit.isActive ? "" : " — inactive"}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Low-stock threshold"
          required
          error={errors.lowStockThreshold}
        >
          <Input
            value={lowStockThreshold}
            onChange={(event) => setLowStockThreshold(event.target.value)}
            inputMode="decimal"
            placeholder="0"
          />
        </Field>
        {material && (
          <Field label="Catalog status" required error={errors.status}>
            <select
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as HousekeepingMaterialStatus)
              }
              className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            >
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </Field>
        )}
        <div className="sm:col-span-2">
          <Field label="Description" error={errors.description}>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={1000}
              rows={4}
              className="w-full rounded-[9px] border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            />
          </Field>
        </div>
      </form>
    </Dialog>
  );
}

function MaterialUnitDialog({
  title,
  unit,
  onClose,
  onSubmit,
  onSaved,
}: {
  title: string;
  unit?: HousekeepingMaterialUnit;
  onClose: () => void;
  onSubmit: (
    input:
      CreateHousekeepingMaterialUnitInput | UpdateHousekeepingMaterialUnitInput,
  ) => Promise<HousekeepingMaterialUnit>;
  onSaved: () => void;
}) {
  const [code, setCode] = useState(unit?.code ?? "");
  const [symbol, setSymbol] = useState(unit?.symbol ?? "");
  const [isActive, setIsActive] = useState(unit?.isActive ?? true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!unit && !/^[A-Za-z0-9 _-]{1,32}$/.test(code.trim()))
      next.code = "Use 1–32 letters, numbers, spaces, underscores, or hyphens.";
    setErrors(next);
    setError(null);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      await onSubmit(
        unit
          ? { symbol: symbol.trim() || null, isActive }
          : { code: code.trim(), symbol: symbol.trim() || null },
      );
      onSaved();
    } catch (caught) {
      setError(errorMessage(caught, true));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      title={title}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="material-unit-form" disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      }
    >
      <form id="material-unit-form" onSubmit={submit} className="grid gap-4">
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {unit ? (
          <Detail label="Code" value={unit.code} />
        ) : (
          <Field label="Code" required error={errors.code}>
            <Input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              maxLength={32}
            />
          </Field>
        )}
        <Field label="Symbol" error={errors.symbol}>
          <Input
            value={symbol}
            onChange={(event) => setSymbol(event.target.value)}
            maxLength={16}
            placeholder="pcs"
          />
        </Field>
        {unit && (
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
            />
            Active
          </label>
        )}
      </form>
    </Dialog>
  );
}
