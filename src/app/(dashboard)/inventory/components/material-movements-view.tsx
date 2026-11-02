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
  StatusBadge,
} from "@/components/ui";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { InventorySectionNav } from "./inventory-section-nav";
import { useAuth } from "@/components/auth/auth-provider";
import { listAccommodationUnits } from "@/lib/accommodations/accommodations-api";

import {
  getValidationErrorMessage,
  ApiRequestError,
  getIdempotencyAttempt,
  type IdempotencyAttempt,
} from "@/lib/api";
import { permissions } from "@/lib/auth/permissions";
import {
  adjustHousekeepingMaterials,
  consumeHousekeepingMaterials,
  disposeHousekeepingMaterials,
  getHousekeepingMaterialMovement,
  issueHousekeepingMaterials,
  listHousekeepingMaterialMovements,
  listHousekeepingTasks,
  returnHousekeepingMaterials,
  stockInHousekeepingMaterials,
  transferHousekeepingMaterials,
  type CreateHousekeepingMaterialMovementInput,
  type HousekeepingMaterial,
  type HousekeepingMaterialLocation,
  type HousekeepingMaterialMovement,
  type HousekeepingMaterialMovementType,
  type HousekeepingTask,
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

function actionType(action: MovementAction): HousekeepingMaterialMovementType {
  if (action === "stock-in") return "STOCK_IN";
  if (action === "issue") return "ISSUE";
  if (action === "transfer") return "TRANSFER";
  if (action === "return") return "RETURN_TO_STOCK";
  if (action === "consume") return "CONSUME";
  if (action === "dispose") return "DISPOSE";
  return "ADJUSTMENT_IN";
}

const locationLabels: Record<HousekeepingMaterialLocation, string> = {
  ROOM: "Room",
  GENERAL_USE: "General use",
  LAUNDRY: "Laundry",
  MAINTENANCE: "Maintenance",
};

const locationOptions: HousekeepingMaterialLocation[] = [
  "ROOM",
  "GENERAL_USE",
  "LAUNDRY",
  "MAINTENANCE",
];

function validQuantity(value: string): boolean {
  return /^\d{1,20}(?:\.\d{1,3})?$/.test(value) && Number(value) > 0;
}

function isHoldingAction(action: MovementAction): boolean {
  return ["transfer", "return", "consume", "dispose"].includes(action);
}

function isDestinationAction(action: MovementAction): boolean {
  return action === "issue" || action === "transfer";
}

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

function movementTone(type: HousekeepingMaterialMovementType) {
  if (
    type === "STOCK_IN" ||
    type === "RETURN_TO_STOCK" ||
    type === "ADJUSTMENT_IN"
  )
    return "success" as const;
  if (type === "ISSUE") return "info" as const;
  return "warning" as const;
}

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

function holdingLabel(
  holding: HousekeepingMaterialMovement["lines"][number]["sourceHolding"],
): string {
  if (!holding) return "None";
  const room = holding.accommodationUnit
    ? `${holding.accommodationUnit.name} (${holding.accommodationUnit.code})`
    : null;
  return `${locationLabels[holding.location]}${room ? ` · ${room}` : ""}`;
}

function holdingOptionLabel(
  holding: HousekeepingMaterial["holdings"][number],
  unit: HousekeepingMaterial["unit"],
): string {
  const accommodationUnit = holding.accommodationUnit
    ? `${holding.accommodationUnit.name} (${holding.accommodationUnit.code})`
    : "None";
  return [
    `Origin movement: ${holding.originMovementId}`,
    `Location: ${locationLabels[holding.location]}`,
    `Accommodation unit: ${accommodationUnit}`,
    `Quantity: ${holding.quantity} ${materialUnitLabel(unit)}`,
    `Housekeeping task: ${holding.housekeepingTaskId ?? "None"}`,
  ].join(" · ");
}

function compactHoldingLabel(
  holding: HousekeepingMaterial["holdings"][number],
  unit: HousekeepingMaterial["unit"],
): string {
  return [
    holding.accommodationUnit?.code ?? locationLabels[holding.location],
    `${holding.quantity} ${materialUnitLabel(unit)}`,
    `#${holding.id.slice(0, 8)}`,
  ].join(" · ");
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
  const [sourceHoldingId, setSourceHoldingId] = useState("");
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
        sourceHoldingId: sourceHoldingId || undefined,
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
    sourceHoldingId,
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

  const holdingOptions = materials.flatMap((material) =>
    material.holdings.map((holding) => ({
      id: holding.id,
      label: `${material.name} · ${compactHoldingLabel(holding, material.unit)}`,
      details: `${material.name} · ${holdingOptionLabel(holding, material.unit)}`,
    })),
  );
  const roomOptions = materials.flatMap((material) =>
    material.holdings.flatMap((holding) =>
      holding.accommodationUnit ? [holding.accommodationUnit] : [],
    ),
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
    sourceHoldingId,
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
    setSourceHoldingId("");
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
          <Field label="Stock holding">
            <select
              aria-label="Filter material movements by stock holding"
              value={sourceHoldingId}
              onChange={(event) => {
                setPage(1);
                setSourceHoldingId(event.target.value);
              }}
              className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            >
              <option value="">All stock holdings</option>
              {holdingOptions.map((holding) => (
                <option
                  key={holding.id}
                  value={holding.id}
                  title={holding.details}
                >
                  {holding.label}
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
                        <StatusBadge tone={movementTone(movement.type)}>
                          {movementLabels[movement.type]}
                        </StatusBadge>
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
                            {(line.sourceHolding ||
                              line.destinationHolding) && (
                              <p className="mt-1 text-xs text-muted-foreground">
                                {line.destinationHolding
                                  ? `To ${holdingLabel(line.destinationHolding)}`
                                  : `From ${holdingLabel(line.sourceHolding)}`}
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
        <MovementDetail
          label="Source movement ID"
          value={movement.sourceMovementId || "None"}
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
                    {line.sourceHolding && line.destinationHolding ? (
                      <>
                        From {holdingLabel(line.sourceHolding)} → To{" "}
                        {holdingLabel(line.destinationHolding)}
                      </>
                    ) : line.sourceHolding ? (
                      <>From {holdingLabel(line.sourceHolding)}</>
                    ) : line.destinationHolding ? (
                      <>To {holdingLabel(line.destinationHolding)}</>
                    ) : (
                      "No holding context"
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

function MovementDialog({
  action,
  materials,
  onClose,
  onSaved,
  onConflict,
}: {
  action: MovementAction;
  materials: HousekeepingMaterial[];
  onClose: () => void;
  onSaved: (label: string) => Promise<void>;
  onConflict: () => Promise<void>;
}) {
  type LineDraft = {
    id: string;
    materialId: string;
    quantity: string;
    sourceHoldingId: string;
  };
  type RoomOption = { id: string; code: string; name: string };

  const activeMaterials = materials.filter(
    (material) => material.status === "ACTIVE",
  );
  const [lines, setLines] = useState<LineDraft[]>([
    {
      id: "line-1",
      materialId: activeMaterials[0]?.id ?? "",
      quantity: "",
      sourceHoldingId: "",
    },
  ]);
  const [taskId, setTaskId] = useState("");
  const [destinationLocation, setDestinationLocation] =
    useState<HousekeepingMaterialLocation>("ROOM");
  const [destinationUnitId, setDestinationUnitId] = useState("");
  const [reference, setReference] = useState("");
  const [reason, setReason] = useState("");
  const [taskOptions, setTaskOptions] = useState<HousekeepingTask[]>([]);
  const [roomOptions, setRoomOptions] = useState<RoomOption[]>([]);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [adjustmentType, setAdjustmentType] =
    useState<HousekeepingMaterialMovementType>("ADJUSTMENT_IN");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const attempt = useRef<IdempotencyAttempt | null>(null);
  const type = action === "adjustment" ? adjustmentType : actionType(action);
  const title = action === "adjustment" ? "Adjust stock" : movementLabels[type];
  const holdingAction = isHoldingAction(action);
  const destinationAction = isDestinationAction(action);

  useEffect(() => {
    let active = true;
    async function loadOptions() {
      setLookupError(null);
      if (action === "stock-in" || action === "adjustment") {
        if (active) {
          setTaskOptions([]);
          setRoomOptions([]);
        }
        return;
      }

      const [pendingResult, inProgressResult] = await Promise.allSettled([
        listHousekeepingTasks({ status: "PENDING", page: 1, limit: 100 }),
        listHousekeepingTasks({
          status: "IN_PROGRESS",
          page: 1,
          limit: 100,
        }),
      ]);
      const taskList = [pendingResult, inProgressResult].flatMap((result) =>
        result.status === "fulfilled" ? result.value.data : [],
      );
      const lookupMessages =
        pendingResult.status === "rejected" ||
        inProgressResult.status === "rejected"
          ? ["Housekeeping tasks are unavailable."]
          : [];
      let rooms: RoomOption[] = [];
      if (destinationAction) {
        try {
          const units = await listAccommodationUnits({
            status: "ACTIVE",
            page: 1,
            limit: 100,
          });
          rooms = units.data.map(({ id, code, name }) => ({ id, code, name }));
        } catch {
          lookupMessages.push("Accommodation units are unavailable.");
        }
      }
      if (active) {
        setTaskOptions(taskList);
        setRoomOptions(rooms);
        setLookupError(
          lookupMessages.length
            ? `${lookupMessages.join(" ")} You can still enter IDs when the backend allows it.`
            : null,
        );
      }
    }
    void loadOptions();
    return () => {
      active = false;
    };
  }, [action, destinationAction]);

  const rooms = [
    ...new Map(
      [
        ...roomOptions,
        ...taskOptions.map(({ accommodationUnit }) => accommodationUnit),
      ].map((room) => [room.id, room]),
    ).values(),
  ];

  function selectedMaterial(materialId: string) {
    return activeMaterials.find((material) => material.id === materialId);
  }

  function updateLine(id: string, patch: Partial<LineDraft>) {
    setLines((current) =>
      current.map((line) => (line.id === id ? { ...line, ...patch } : line)),
    );
  }

  function addLine() {
    if (lines.length >= 100) return;
    const usedIds = new Set(lines.map((line) => line.materialId));
    const nextMaterial = activeMaterials.find(
      (material) => !usedIds.has(material.id),
    );
    setLines((current) => [
      ...current,
      {
        id: `line-${Date.now()}-${current.length}`,
        materialId: nextMaterial?.id ?? "",
        quantity: "",
        sourceHoldingId: "",
      },
    ]);
  }

  function validate() {
    const next: Record<string, string> = {};
    const materialIds = new Set<string>();

    if (!lines.length) next.lines = "Add at least one material line.";
    lines.forEach((line, index) => {
      const prefix = `lines.${index}`;
      if (!line.materialId) next[`${prefix}.materialId`] = "Select a material.";
      if (line.materialId && materialIds.has(line.materialId))
        next[`${prefix}.materialId`] =
          "Each material can appear only once per movement.";
      if (line.materialId) materialIds.add(line.materialId);
      if (!validQuantity(line.quantity))
        next[`${prefix}.quantity`] =
          "Enter a positive amount with up to three decimals.";

      const material = selectedMaterial(line.materialId);
      if (holdingAction) {
        const holding = material?.holdings.find(
          (candidate) => candidate.id === line.sourceHoldingId,
        );
        if (!line.sourceHoldingId)
          next[`${prefix}.sourceHoldingId`] =
            "Select where the material is currently held.";
        else if (!holding)
          next[`${prefix}.sourceHoldingId`] =
            "Select a holding belonging to this material.";
      }
      if (action === "transfer" && material?.kind !== "REUSABLE")
        next[`${prefix}.materialId`] =
          "Only reusable materials can be transferred.";
      if (action === "consume" && material?.kind !== "CONSUMABLE")
        next[`${prefix}.materialId`] =
          "Only consumable materials can be consumed.";
    });

    if (destinationAction) {
      if (destinationLocation === "ROOM") {
        const selectedTask = taskOptions.find((task) => task.id === taskId);
        if (!destinationUnitId && !selectedTask)
          next.destination = "Select a destination room or linked task.";
        if (
          destinationUnitId &&
          selectedTask &&
          destinationUnitId !== selectedTask.accommodationUnit.id
        )
          next.destination =
            "The destination room must match the linked housekeeping task.";
      } else if (destinationUnitId) {
        next.destination = "A room is only used with the Room location.";
      }
      if (
        action === "issue" &&
        (destinationLocation === "LAUNDRY" ||
          destinationLocation === "MAINTENANCE") &&
        lines.some(
          (line) => selectedMaterial(line.materialId)?.kind === "CONSUMABLE",
        )
      )
        next.destination =
          "Consumables can only be issued to a room or general use location.";
    }
    if (reference.length > 150)
      next.reference = "Reference must be 150 characters or fewer.";
    if (reason.length > 500)
      next.reason = "Reason must be 500 characters or fewer.";
    if ((action === "dispose" || action === "adjustment") && !reason.trim())
      next.reason = "A reason is required for this movement.";
    return next;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    setError(null);
    if (Object.keys(nextErrors).length) return;

    const payload = {
      type,
      housekeepingTaskId: taskId.trim() || null,
      reference: reference.trim() || null,
      reason: reason.trim() || null,
      ...(destinationAction
        ? {
            destination: {
              location: destinationLocation,
              ...(destinationLocation === "ROOM" && destinationUnitId
                ? { accommodationUnitId: destinationUnitId }
                : {}),
            },
          }
        : {}),
      lines: lines.map(({ materialId, quantity, sourceHoldingId }) => ({
        materialId,
        quantity,
        ...(holdingAction ? { sourceHoldingId } : {}),
      })),
    } satisfies Omit<CreateHousekeepingMaterialMovementInput, "idempotencyKey">;
    const nextAttempt = getIdempotencyAttempt(
      attempt.current,
      JSON.stringify(payload),
    );
    attempt.current = nextAttempt;
    setSaving(true);
    try {
      const input: CreateHousekeepingMaterialMovementInput = {
        ...payload,
        idempotencyKey: nextAttempt.key,
      };
      if (action === "stock-in") await stockInHousekeepingMaterials(input);
      else if (action === "issue") await issueHousekeepingMaterials(input);
      else if (action === "transfer")
        await transferHousekeepingMaterials(input);
      else if (action === "return") await returnHousekeepingMaterials(input);
      else if (action === "consume") await consumeHousekeepingMaterials(input);
      else if (action === "dispose") await disposeHousekeepingMaterials(input);
      else await adjustHousekeepingMaterials(input);
      attempt.current = null;
      await onSaved(title);
    } catch (caught) {
      setErrors(validationErrors(caught));
      setError(movementError(caught));
      if (caught instanceof ApiRequestError && caught.status === 409)
        void onConflict();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      title={title}
      description="The backend validates stock, holdings, and destinations before recording an immutable movement."
      onClose={onClose}
      size="lg"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="material-movement-form"
            disabled={saving || !activeMaterials.length}
          >
            {saving ? "Recording…" : "Record movement"}
          </Button>
        </div>
      }
    >
      <form
        id="material-movement-form"
        onSubmit={submit}
        className="grid gap-4"
      >
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {lookupError && (
          <p role="status" className="text-xs text-muted-foreground">
            {lookupError}
          </p>
        )}
        {!activeMaterials.length && (
          <p role="alert" className="text-sm text-destructive">
            No active materials are available.
          </p>
        )}

        <div className="grid gap-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[12.5px] font-semibold text-foreground-soft">
                Material lines
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Each material can be included once per movement.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={addLine}
              disabled={
                lines.length >= 100 || lines.length >= activeMaterials.length
              }
            >
              Add line
            </Button>
          </div>
          <div className="grid gap-3">
            {lines.map((line, index) => {
              const material = selectedMaterial(line.materialId);
              const lineError = (field: string) =>
                errors[`lines.${index}.${field}`];
              return (
                <div
                  key={line.id}
                  className="grid gap-3 rounded-xl border border-border bg-background p-3 sm:grid-cols-[minmax(0,1fr)_140px_auto] sm:items-end"
                >
                  <Field
                    label="Material"
                    required
                    error={lineError("materialId")}
                  >
                    <select
                      value={line.materialId}
                      onChange={(event) =>
                        updateLine(line.id, {
                          materialId: event.target.value,
                          sourceHoldingId: "",
                        })
                      }
                      className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                    >
                      <option value="">Select material</option>
                      {activeMaterials.map((candidate) => (
                        <option
                          key={candidate.id}
                          value={candidate.id}
                          disabled={lines.some(
                            (other) =>
                              other.id !== line.id &&
                              other.materialId === candidate.id,
                          )}
                        >
                          {candidate.name} ({candidate.sku})
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field
                    label="Quantity"
                    required
                    error={lineError("quantity")}
                  >
                    <Input
                      value={line.quantity}
                      onChange={(event) =>
                        updateLine(line.id, { quantity: event.target.value })
                      }
                      inputMode="decimal"
                      placeholder="0"
                    />
                  </Field>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setLines((current) =>
                        current.filter((candidate) => candidate.id !== line.id),
                      )
                    }
                    disabled={lines.length === 1}
                  >
                    Remove
                  </Button>
                  {holdingAction && (
                    <div className="min-w-0 sm:col-span-full">
                      <Field
                        label="Stock holding"
                        required
                        error={lineError("sourceHoldingId")}
                      >
                        <select
                          value={line.sourceHoldingId}
                          onChange={(event) =>
                            updateLine(line.id, {
                              sourceHoldingId: event.target.value,
                            })
                          }
                          className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                        >
                          <option value="">Select stock holding</option>
                          {material?.holdings.map((holding) => (
                            <option
                              key={holding.id}
                              value={holding.id}
                              title={holdingOptionLabel(holding, material.unit)}
                            >
                              {compactHoldingLabel(holding, material.unit)}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {errors.lines && (
            <p role="alert" className="text-sm text-destructive">
              {errors.lines}
            </p>
          )}
        </div>

        {destinationAction && (
          <div className="grid gap-3 rounded-xl border border-border bg-background p-3 sm:grid-cols-2">
            <Field
              label="Destination location"
              required
              error={errors.destination}
            >
              <select
                value={destinationLocation}
                onChange={(event) => {
                  setDestinationLocation(
                    event.target.value as HousekeepingMaterialLocation,
                  );
                  if (event.target.value !== "ROOM") setDestinationUnitId("");
                }}
                className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
              >
                {locationOptions.map((location) => (
                  <option key={location} value={location}>
                    {locationLabels[location]}
                  </option>
                ))}
              </select>
            </Field>
            {destinationLocation === "ROOM" && (
              <Field label="Destination room" error={errors.destination}>
                <select
                  value={destinationUnitId}
                  onChange={(event) => setDestinationUnitId(event.target.value)}
                  className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                >
                  <option value="">Use linked task room</option>
                  {rooms.map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.name} ({room.code})
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </div>
        )}

        {action !== "stock-in" && action !== "adjustment" && (
          <Field label="Housekeeping task" error={errors.housekeepingTaskId}>
            <select
              value={taskId}
              onChange={(event) => setTaskId(event.target.value)}
              className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            >
              <option value="">No linked task</option>
              {taskOptions.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.accommodationUnit.name} ({task.accommodationUnit.code})
                  — {task.status.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </Field>
        )}

        {action === "adjustment" && (
          <Field label="Adjustment direction" required error={errors.type}>
            <select
              value={adjustmentType}
              onChange={(event) =>
                setAdjustmentType(
                  event.target.value as HousekeepingMaterialMovementType,
                )
              }
              className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            >
              <option value="ADJUSTMENT_IN">Increase stock</option>
              <option value="ADJUSTMENT_OUT">Decrease stock</option>
            </select>
          </Field>
        )}

        <Field label="Reference" error={errors.reference}>
          <Input
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            maxLength={150}
            placeholder="Optional reference"
          />
        </Field>

        {(action === "dispose" || action === "adjustment") && (
          <Field label="Reason" required error={errors.reason}>
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={500}
              rows={3}
              className="w-full rounded-[9px] border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            />
          </Field>
        )}
      </form>
    </Dialog>
  );
}
