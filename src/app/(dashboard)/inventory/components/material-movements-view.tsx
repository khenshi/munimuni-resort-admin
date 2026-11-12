"use client";
import { ChevronDown } from "lucide-react";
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
} from "@/components/ui";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { InventorySectionNav } from "./inventory-section-nav";
import { useAuth } from "@/components/auth/auth-provider";
import { InventoryMovementDialog as MovementDialog } from "./inventory-movement-dialog";

import { ApiRequestError } from "@/lib/api";
import { permissions } from "@/lib/auth/permissions";
import {
  getHousekeepingMaterialMovement,
  listHousekeepingMaterialMovements,
  listInventoryLocations,
  type HousekeepingInventoryLocation,
  type HousekeepingMaterial,
  type HousekeepingMaterialLocation,
  type HousekeepingMaterialMovement,
  type HousekeepingMaterialMovementType,
} from "@/lib/housekeeping";

type MovementAction =
  | "stock-in"
  | "issue"
  | "transfer"
  | "return"
  | "consume"
  | "dispose"
  | "adjustment";

const movementLabels: Record<HousekeepingMaterialMovementType, string> = {
  STOCK_IN: "Stock in",
  ISSUE: "Issue",
  TRANSFER: "Transfer",
  RETURN_TO_STOCK: "Return to stock",
  CONSUME: "Consume",
  DISPOSE: "Dispose",
  ADJUSTMENT_IN: "Adjustment in",
  ADJUSTMENT_OUT: "Adjustment out",
};

const locationLabels: Record<HousekeepingMaterialLocation, string> = {
  STOCKROOM: "Stockroom",
  ROOM: "Room",
  GENERAL_USE: "General use",
  LAUNDRY: "Laundry",
  MAINTENANCE: "Maintenance",
};

const locationOptions: HousekeepingMaterialLocation[] = [
  "STOCKROOM",
  "ROOM",
  "GENERAL_USE",
  "LAUNDRY",
  "MAINTENANCE",
];

function movementError(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "The material movement could not be completed. Please try again.";
  if (error.status === 403)
    return "You do not have permission for this movement.";
  if (error.status === 404)
    return "A referenced material, task, or source movement no longer exists.";
  if (error.status === 409)
    return `${error.message} Material and movement data have been refreshed.`;
  if (error.status === 429)
    return "Too many requests. Please wait before trying again.";
  if (error.status === 503)
    return "The inventory service is temporarily unavailable.";
  return error.message;
}

// Related movements share a color family, with shade distinguishing each type.
const movementColors: Record<HousekeepingMaterialMovementType, string> = {
  STOCK_IN:
    "border-green-200 bg-green-50 text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-200",
  RETURN_TO_STOCK:
    "border-green-200 bg-green-100/50 text-green-800 dark:border-green-900 dark:bg-green-900/30 dark:text-green-200",
  ADJUSTMENT_IN:
    "border-green-200 bg-green-100/70 text-green-800 dark:border-green-900 dark:bg-green-900/45 dark:text-green-200",
  ISSUE:
    "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200",
  TRANSFER:
    "border-blue-200 bg-blue-100/60 text-blue-800 dark:border-blue-900 dark:bg-blue-900/35 dark:text-blue-200",
  CONSUME:
    "border-amber-200 bg-amber-100/50 text-amber-800 dark:border-amber-900 dark:bg-amber-900/30 dark:text-amber-200",
  ADJUSTMENT_OUT:
    "border-amber-200 bg-amber-100/70 text-amber-800 dark:border-amber-900 dark:bg-amber-900/45 dark:text-amber-200",
  DISPOSE:
    "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200",
};

function materialUnitLabel(unit: {
  code: string;
  symbol: string | null;
}): string {
  return unit.symbol ? `${unit.code} (${unit.symbol})` : unit.code;
}

function dateTime(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

function locationLabel(location: HousekeepingInventoryLocation | null): string {
  if (!location) return "None";
  return location.accommodationUnit
    ? location.accommodationUnit.name +
        " (" +
        location.accommodationUnit.code +
        ")"
    : location.name;
}

export function MaterialMovementsView({
  materials,
  onMovementRecorded,
}: {
  materials: HousekeepingMaterial[];
  onMovementRecorded: () => Promise<void>;
}) {
  const { user } = useAuth();
  const [movements, setMovements] = useState<HousekeepingMaterialMovement[]>(
    [],
  );
  const [type, setType] = useState<"" | HousekeepingMaterialMovementType>("");
  const [materialId, setMaterialId] = useState("");
  const [location, setLocation] = useState<"" | HousekeepingMaterialLocation>(
    "",
  );
  const [accommodationUnitId, setAccommodationUnitId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [housekeepingTaskId, setHousekeepingTaskId] = useState("");
  const [createdByName, setCreatedByName] = useState("");
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);
  const moreFiltersId = useId();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [action, setAction] = useState<MovementAction | null>(null);
  const [actionsOpen, setActionsOpen] = useState(false);
  const actionMenuRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<HousekeepingMaterialMovement | null>(
    null,
  );
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listHousekeepingMaterialMovements({
        type: type || undefined,
        materialId: materialId || undefined,
        location: location || undefined,
        accommodationUnitId: accommodationUnitId || undefined,
        locationId: locationId || undefined,
        housekeepingTaskId: housekeepingTaskId.trim() || undefined,
        createdByName: createdByName.trim() || undefined,
        from: from
          ? new Date(`${from}T00:00:00+08:00`).toISOString()
          : undefined,
        to: to ? new Date(`${to}T23:59:59.999+08:00`).toISOString() : undefined,
        page,
        limit: pageSize,
      });
      setMovements(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (caught) {
      setError(movementError(caught));
    } finally {
      setLoading(false);
    }
  }, [
    accommodationUnitId,
    createdByName,
    from,
    housekeepingTaskId,
    location,
    materialId,
    page,
    pageSize,
    locationId,
    to,
    type,
  ]);

  useEffect(() => {
    void load();
  }, [load]);

  async function openDetails(movement: HousekeepingMaterialMovement) {
    setLoadingId(movement.id);
    setError(null);
    try {
      setSelected(await getHousekeepingMaterialMovement(movement.id));
    } catch (caught) {
      setError(movementError(caught));
    } finally {
      setLoadingId(null);
    }
  }

  const actions: Array<{
    action: MovementAction;
    label: string;
    permission: string;
  }> = [
    {
      action: "stock-in",
      label: "Stock in",
      permission: permissions.housekeepingInventoryStockIn,
    },
    {
      action: "issue",
      label: "Issue",
      permission: permissions.housekeepingInventoryIssue,
    },
    {
      action: "transfer",
      label: "Transfer",
      permission: permissions.housekeepingInventoryIssue,
    },
    {
      action: "return",
      label: "Return",
      permission: permissions.housekeepingInventoryReturn,
    },
    {
      action: "consume",
      label: "Consume",
      permission: permissions.housekeepingInventoryIssue,
    },
    {
      action: "dispose",
      label: "Dispose",
      permission: permissions.housekeepingInventoryAdjust,
    },
    {
      action: "adjustment",
      label: "Adjust stock",
      permission: permissions.housekeepingInventoryAdjust,
    },
  ];

  const [inventoryLocations, setInventoryLocations] = useState<
    HousekeepingInventoryLocation[]
  >([]);
  useEffect(() => {
    let active = true;
    void listInventoryLocations()
      .then((locations) => {
        if (active) setInventoryLocations(locations);
      })
      .catch(() => {
        if (active)
          setError(
            "Locations could not be loaded. Refresh inventory to try again.",
          );
      });
    return () => {
      active = false;
    };
  }, []);
  const roomOptions = inventoryLocations.flatMap((location) =>
    location.accommodationUnit ? [location.accommodationUnit] : [],
  );

  const uniqueRooms = [
    ...new Map(roomOptions.map((room) => [room.id, room])).values(),
  ];
  const hasActiveMaterials = materials.some(
    (material) => material.status === "ACTIVE",
  );
  const visibleActions = actions.filter(({ permission }) =>
    user?.permissions.includes(permission),
  );
  const stockInAction = visibleActions.find(
    ({ action: nextAction }) => nextAction === "stock-in",
  );
  const otherActions = visibleActions.filter(
    ({ action: nextAction }) => nextAction !== "stock-in",
  );

  useEffect(() => {
    if (!actionsOpen) return;
    function closeOnOutsideClick(event: MouseEvent) {
      if (
        actionMenuRef.current &&
        !actionMenuRef.current.contains(event.target as Node)
      )
        setActionsOpen(false);
    }
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, [actionsOpen]);

  const advancedFilterCount = [
    location,
    accommodationUnitId,
    locationId,
    housekeepingTaskId.trim(),
    createdByName.trim(),
  ].filter(Boolean).length;
  const activeFilterCount =
    advancedFilterCount + [type, materialId, from, to].filter(Boolean).length;

  function clearFilters() {
    setPage(1);
    setType("");
    setMaterialId("");
    setLocation("");
    setAccommodationUnitId("");
    setLocationId("");
    setHousekeepingTaskId("");
    setCreatedByName("");
    setFrom("");
    setTo("");
  }

  const movementFilters = (
    <div className="space-y-4 [&_button]:font-normal [&_label]:font-normal">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Field label="Material">
          <select
            aria-label="Filter material movements by material"
            value={materialId}
            onChange={(event) => {
              setPage(1);
              setMaterialId(event.target.value);
            }}
            className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          >
            <option value="">All materials</option>
            {materials.map((material) => (
              <option key={material.id} value={material.id}>
                {material.name} ({material.sku})
              </option>
            ))}
          </select>
        </Field>
        <Field label="Movement type">
          <select
            aria-label="Filter material movements by type"
            value={type}
            onChange={(event) => {
              setPage(1);
              setType(
                event.target.value as "" | HousekeepingMaterialMovementType,
              );
            }}
            className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          >
            <option value="">All movement types</option>
            {Object.entries(movementLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="From date">
          <Input
            aria-label="Filter material movements from date"
            type="date"
            value={from}
            onChange={(event) => {
              setPage(1);
              setFrom(event.target.value);
            }}
          />
        </Field>
        <Field label="To date">
          <Input
            aria-label="Filter material movements to date"
            type="date"
            value={to}
            onChange={(event) => {
              setPage(1);
              setTo(event.target.value);
            }}
          />
        </Field>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="secondary"
          size="sm"
          aria-expanded={moreFiltersOpen}
          aria-controls={moreFiltersId}
          onClick={() => setMoreFiltersOpen((open) => !open)}
        >
          More filters
          {advancedFilterCount > 0 ? ` (${advancedFilterCount})` : ""}
          <ChevronDown
            aria-hidden="true"
            size={14}
            className={`transition-transform duration-150 ${moreFiltersOpen ? "rotate-180" : ""}`}
          />
        </Button>
        <div className="flex items-center gap-3">
          {activeFilterCount > 0 && (
            <span className="text-xs text-muted-foreground">
              {activeFilterCount} active{" "}
              {activeFilterCount === 1 ? "filter" : "filters"}
            </span>
          )}
          <Button
            variant="ghost"
            size="sm"
            disabled={activeFilterCount === 0}
            onClick={clearFilters}
          >
            Clear filters
          </Button>
        </div>
      </div>
      <div id={moreFiltersId} hidden={!moreFiltersOpen}>
        <div className="grid gap-3 border-t border-border-soft pt-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Location">
            <select
              aria-label="Filter material movements by location"
              value={location}
              onChange={(event) => {
                setPage(1);
                setLocation(
                  event.target.value as "" | HousekeepingMaterialLocation,
                );
              }}
              className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            >
              <option value="">All locations</option>
              {locationOptions.map((value) => (
                <option key={value} value={value}>
                  {locationLabels[value]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Room">
            <select
              aria-label="Filter material movements by room"
              value={accommodationUnitId}
              onChange={(event) => {
                setPage(1);
                setAccommodationUnitId(event.target.value);
              }}
              className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            >
              <option value="">All rooms</option>
              {uniqueRooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name} ({room.code})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Specific location">
            <select
              aria-label="Filter material movements by specific location"
              value={locationId}
              onChange={(event) => {
                setPage(1);
                setLocationId(event.target.value);
              }}
              className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-sm"
            >
              <option value="">All locations</option>
              {inventoryLocations.map((location) => (
                <option key={location.id} value={location.id}>
                  {locationLabel(location)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Recorded by">
            <Input
              aria-label="Filter material movements by created by user name"
              value={createdByName}
              onChange={(event) => {
                setPage(1);
                setCreatedByName(event.target.value);
              }}
              placeholder="User name"
            />
          </Field>
          <Field label="Housekeeping task ID">
            <Input
              aria-label="Filter material movements by housekeeping task"
              value={housekeepingTaskId}
              onChange={(event) => {
                setPage(1);
                setHousekeepingTaskId(event.target.value);
              }}
              placeholder="Housekeeping task ID"
            />
          </Field>
        </div>
      </div>
    </div>
  );

  return (
    <section aria-label="Inventory movements">
      <InventorySectionNav
        active="movements"
        actions={
          visibleActions.length > 0 && (
            <div
              ref={actionMenuRef}
              className="relative flex flex-wrap items-center gap-2"
            >
              {stockInAction && (
                <Button
                  size="md"
                  variant="primary"
                  disabled={!hasActiveMaterials}
                  onClick={() => setAction("stock-in")}
                >
                  {stockInAction.label}
                </Button>
              )}
              {otherActions.length > 0 && (
                <>
                  <Button
                    size={stockInAction ? "icon" : "md"}
                    variant="secondary"
                    aria-label={
                      stockInAction
                        ? "Show other movement actions"
                        : "Movement actions"
                    }
                    aria-haspopup="menu"
                    aria-expanded={actionsOpen}
                    disabled={!hasActiveMaterials}
                    onClick={() => setActionsOpen((open) => !open)}
                  >
                    {!stockInAction && "Actions"}
                    <ChevronDown aria-hidden="true" className="h-4 w-4" />
                  </Button>
                  {actionsOpen && (
                    <div
                      role="menu"
                      aria-label="Other movement actions"
                      className="absolute right-0 top-full z-20 mt-2 min-w-48 rounded-xl border border-border bg-surface p-1 shadow-lg"
                    >
                      {otherActions.map(({ action: nextAction, label }) => (
                        <Button
                          key={nextAction}
                          role="menuitem"
                          size="sm"
                          variant="action-menu"
                          onClick={() => {
                            setActionsOpen(false);
                            setAction(nextAction);
                          }}
                        >
                          {label}
                        </Button>
                      ))}
                    </div>
                  )}
                </>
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
      <Card className="mb-4">{movementFilters}</Card>
      <Card>
        {error ? (
          <div className="flex min-h-44 flex-col items-center justify-center gap-4 text-center">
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
            className="py-16 text-center text-sm text-muted-foreground"
          >
            Loading material movements…
          </p>
        ) : movements.length === 0 ? (
          <EmptyState
            title="No material movements found"
            description="Recorded stock activity will appear here."
          />
        ) : (
          <>
            <div className="min-w-0">
              <Table
                label="Material movements"
                columns={[
                  { width: 220 },
                  { width: 300 },
                  { width: 190 },
                  { width: 200 },
                  { width: 60, fixed: true },
                ]}
              >
                <TableHeader>
                  <TableRow>
                    <TableHead>Movement</TableHead>
                    <TableHead>Materials</TableHead>
                    <TableHead>By</TableHead>
                    <TableHead>When</TableHead>
                    <TableHead sticky>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movements.map((movement) => (
                    <TableRow key={movement.id}>
                      <TableCell>
                        <span
                          className={`inline-flex w-fit items-center rounded-full border px-2.5 py-1 text-xs font-semibold leading-none ${movementColors[movement.type]}`}
                        >
                          {movementLabels[movement.type]}
                        </span>
                        <p className="mt-2 text-xs text-muted-foreground">
                          <TruncatedText>
                            {movement.reference ||
                              movement.reason ||
                              movement.id}
                          </TruncatedText>
                        </p>
                      </TableCell>
                      <TableCell>
                        {movement.lines.map((line) => (
                          <div key={line.id} className="mb-2 last:mb-0">
                            <p className="flex items-center gap-2">
                              <TruncatedText className="min-w-0 max-w-56">
                                {line.material.name}
                              </TruncatedText>
                              <span className="shrink-0 font-medium tabular-nums">
                                {line.quantity}{" "}
                                {materialUnitLabel(line.material.unit)}
                              </span>
                            </p>
                            {(line.sourceLocation ||
                              line.destinationLocation) && (
                              <p className="mt-1 text-xs text-muted-foreground">
                                {line.destinationLocation
                                  ? `To ${locationLabel(line.destinationLocation)}`
                                  : `From ${locationLabel(line.sourceLocation)}`}
                              </p>
                            )}
                          </div>
                        ))}
                      </TableCell>
                      <TableCell>
                        <TruncatedText>
                          {movement.createdBy.firstName}{" "}
                          {movement.createdBy.lastName}
                        </TruncatedText>
                      </TableCell>
                      <TableCell>{dateTime(movement.createdAt)}</TableCell>
                      <TableCell sticky>
                        <ActionPill>
                          <ActionButton
                            action="view"
                            size="sm"
                            loading={loadingId === movement.id}
                            onClick={() => void openDetails(movement)}
                          >
                            View
                          </ActionButton>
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
            count={movements.length}
            disabled={loading}
            onPageChange={setPage}
          />
        )}
      </Card>
      {action && (
        <MovementDialog
          action={action}
          materials={materials}
          onClose={() => setAction(null)}
          onSaved={async (label) => {
            setAction(null);
            setNotice(`${label} recorded successfully.`);
            await Promise.all([load(), onMovementRecorded()]);
          }}
          onConflict={async () => {
            await Promise.all([load(), onMovementRecorded()]);
          }}
        />
      )}
      {selected && (
        <MovementDetailsDialog
          movement={selected}
          onClose={() => setSelected(null)}
        />
      )}
    </section>
  );
}

function MovementDetailsDialog({
  movement,
  onClose,
}: {
  movement: HousekeepingMaterialMovement;
  onClose: () => void;
}) {
  return (
    <Dialog
      title="Material movement"
      onClose={onClose}
      size="md"
      footer={
        <div className="flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <dl className="grid gap-4 sm:grid-cols-2">
        <MovementDetail label="Type" value={movementLabels[movement.type]} />
        <MovementDetail label="Recorded" value={dateTime(movement.createdAt)} />
        <MovementDetail
          label="Recorded by"
          value={`${movement.createdBy.firstName} ${movement.createdBy.lastName}`}
        />
        <MovementDetail
          label="Reference"
          value={movement.reference || "None"}
        />
        <MovementDetail label="Reason" value={movement.reason || "None"} />
        <MovementDetail
          label="Housekeeping task ID"
          value={movement.housekeepingTaskId || "None"}
        />
      </dl>
      <section className="mt-6 space-y-3" aria-label="Materials moved">
        <h3 className="text-sm font-semibold">Materials moved</h3>
        <ul className="divide-y divide-border rounded-xl border border-border px-4">
          {movement.lines.map((line) => (
            <li key={line.id} className="py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="break-words text-sm font-semibold">
                    {line.material.name}
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      {line.material.sku}
                    </span>
                  </h4>
                  <p className="mt-1 break-words text-xs text-muted-foreground">
                    {line.sourceLocation && line.destinationLocation ? (
                      <>
                        From {locationLabel(line.sourceLocation)} → To{" "}
                        {locationLabel(line.destinationLocation)}
                      </>
                    ) : line.sourceLocation ? (
                      <>From {locationLabel(line.sourceLocation)}</>
                    ) : line.destinationLocation ? (
                      <>To {locationLabel(line.destinationLocation)}</>
                    ) : (
                      "No location context"
                    )}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-semibold tabular-nums">
                  <span className="sr-only">Quantity moved: </span>
                  {line.quantity} {materialUnitLabel(line.material.unit)}
                </span>
              </div>
              <details className="group mt-2">
                <summary className="flex w-fit cursor-pointer list-none items-center gap-1 rounded text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                  Stock changes
                  <span className="sr-only"> for {line.material.name}</span>
                  <ChevronDown
                    aria-hidden="true"
                    size={13}
                    className="transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
                  />
                </summary>
                <dl className="mt-3 grid grid-cols-2 gap-3 rounded-lg bg-background p-3">
                  <MovementDetail
                    label="Available before"
                    value={line.beforeQuantity}
                  />
                  <MovementDetail
                    label="Available after"
                    value={line.afterQuantity}
                  />
                  <MovementDetail
                    label="In use before"
                    value={line.beforeInUseQuantity}
                  />
                  <MovementDetail
                    label="In use after"
                    value={line.afterInUseQuantity}
                  />
                </dl>
              </details>
            </li>
          ))}
        </ul>
      </section>
    </Dialog>
  );
}

function MovementDetail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-all text-sm text-foreground">{value}</dd>
    </div>
  );
}
