"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Dialog, Field, Input, Select } from "@/components/ui";
import {
  ApiRequestError,
  getIdempotencyAttempt,
  type IdempotencyAttempt,
} from "@/lib/api";
import {
  listInventoryLocations,
  listHousekeepingTasks,
  previewHousekeepingTaskCompletion,
  type HousekeepingTaskAllocation,
  stockInHousekeepingMaterials,
  issueHousekeepingMaterials,
  transferHousekeepingMaterials,
  returnHousekeepingMaterials,
  consumeHousekeepingMaterials,
  disposeHousekeepingMaterials,
  adjustHousekeepingMaterials,
  type HousekeepingMaterial,
  type HousekeepingInventoryLocation,
  type HousekeepingMaterialMovementType,
  type HousekeepingTask,
} from "@/lib/housekeeping";
import {
  quantityUnits,
  quantityExceeds,
  addQuantities,
} from "@/lib/housekeeping/quantities";

type Action =
  | "stock-in"
  | "issue"
  | "transfer"
  | "return"
  | "consume"
  | "dispose"
  | "adjustment";
const actions = {
  "stock-in": {
    type: "STOCK_IN",
    label: "Receive stock",
    run: stockInHousekeepingMaterials,
  },
  issue: {
    type: "ISSUE",
    label: "Issue supplies",
    run: issueHousekeepingMaterials,
  },
  transfer: {
    type: "TRANSFER",
    label: "Move supplies",
    run: transferHousekeepingMaterials,
  },
  return: {
    type: "RETURN_TO_STOCK",
    label: "Return to stockroom",
    run: returnHousekeepingMaterials,
  },
  consume: {
    type: "CONSUME",
    label: "Record used supplies",
    run: consumeHousekeepingMaterials,
  },
  dispose: {
    type: "DISPOSE",
    label: "Record damaged or lost items",
    run: disposeHousekeepingMaterials,
  },
  adjustment: {
    type: "ADJUSTMENT_IN",
    label: "Adjust stock",
    run: adjustHousekeepingMaterials,
  },
} as const;
const selectClass =
  "w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-sm";
function label(location: HousekeepingInventoryLocation) {
  return location.accommodationUnit
    ? `${location.name} (${location.accommodationUnit.code})`
    : location.name;
}

export function InventoryMovementDialog({
  action,
  materials,
  onClose,
  onSaved,
  onConflict,
  initialLocationId = "",
  initialMaterialId = "",
}: {
  action: Action;
  materials: HousekeepingMaterial[];
  onClose: () => void;
  onSaved: (label: string) => Promise<void>;
  onConflict: () => Promise<void>;
  initialLocationId?: string;
  initialMaterialId?: string;
}) {
  const config = actions[action];
  const [locations, setLocations] = useState<HousekeepingInventoryLocation[]>(
    [],
  );
  const [tasks, setTasks] = useState<HousekeepingTask[]>([]);
  const [taskLookupError, setTaskLookupError] = useState<string | null>(null);
  const [taskAllocations, setTaskAllocations] = useState<
    HousekeepingTaskAllocation[]
  >([]);
  const [allocationsLoading, setAllocationsLoading] = useState(false);
  const [allocationsError, setAllocationsError] = useState<string | null>(null);
  const [sourceId, setSourceId] = useState(
    action === "issue" ? "" : initialLocationId,
  );
  const [destinationId, setDestinationId] = useState("");
  const [taskId, setTaskId] = useState("");
  const [direction, setDirection] =
    useState<HousekeepingMaterialMovementType>("ADJUSTMENT_IN");
  const [lines, setLines] = useState([
    { id: "first", materialId: initialMaterialId, quantity: "" },
  ]);
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const attempt = useRef<IdempotencyAttempt | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const type = action === "adjustment" ? direction : config.type;
  const needsSource = [
    "TRANSFER",
    "RETURN_TO_STOCK",
    "CONSUME",
    "DISPOSE",
  ].includes(type);
  const needsDestination = type === "ISSUE" || type === "TRANSFER";
  const stockroom = locations.find((location) => location.type === "STOCKROOM");
  const from =
    locations.find((location) => location.id === sourceId) ??
    (type === "ISSUE" || type === "ADJUSTMENT_OUT" ? stockroom : undefined);
  const to =
    locations.find((location) => location.id === destinationId) ??
    (["RETURN_TO_STOCK", "STOCK_IN", "ADJUSTMENT_IN"].includes(type)
      ? stockroom
      : undefined);
  const activeMaterials = materials.filter(
    (material) =>
      material.status === "ACTIVE" &&
      (type !== "CONSUME" || material.kind === "CONSUMABLE") &&
      (type !== "TRANSFER" || material.kind === "REUSABLE"),
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void listInventoryLocations()
      .then((result) => {
        if (active) setLocations(result);
      })
      .catch((caught: unknown) => {
        if (active)
          setError(
            caught instanceof ApiRequestError
              ? caught.message
              : "Locations could not be loaded. Try again.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [retry]);

  useEffect(() => {
    if (action === "stock-in" || action === "adjustment") return;
    let active = true;
    async function loadTasks() {
      const results = await Promise.allSettled(
        (["PENDING", "IN_PROGRESS"] as const).map(async (status) => {
          const first = await listHousekeepingTasks({
            status,
            page: 1,
            limit: 100,
          });
          const rest = await Promise.all(
            Array.from(
              { length: Math.max(0, first.pagination.totalPages - 1) },
              (_, index) =>
                listHousekeepingTasks({ status, page: index + 2, limit: 100 }),
            ),
          );
          return [first, ...rest].flatMap((page) => page.data);
        }),
      );
      if (active) {
        setTasks(
          results.flatMap((result) =>
            result.status === "fulfilled" ? result.value : [],
          ),
        );
        setTaskLookupError(
          results.some((result) => result.status === "rejected")
            ? "Some task choices could not be loaded. Refresh the page before linking this movement to a task."
            : null,
        );
      }
    }
    void loadTasks();
    return () => {
      active = false;
    };
  }, [action]);

  useEffect(() => {
    let active = true;
    setTaskAllocations([]);
    setAllocationsError(null);
    setAllocationsLoading(!!taskId);
    if (taskId)
      void previewHousekeepingTaskCompletion(taskId)
        .then((preview) => {
          if (active) setTaskAllocations(preview.outstandingAllocations);
        })
        .catch(() => {
          if (active)
            setAllocationsError(
              "Task supply availability could not be loaded. Choose the task again to retry.",
            );
        })
        .finally(() => {
          if (active) setAllocationsLoading(false);
        });
    return () => {
      active = false;
    };
  }, [taskId, retry]);

  function available(material: HousekeepingMaterial) {
    const free =
      material.balances.find((balance) => balance.location.id === from?.id)
        ?.availableQuantity ?? "0";
    const own =
      taskAllocations.find(
        (allocation) =>
          allocation.material.id === material.id &&
          allocation.location.id === from?.id,
      )?.quantity ?? "0";
    return addQuantities(free, own);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busyRef.current || loading || allocationsLoading || allocationsError)
      return;
    setError(null);
    if (!stockroom || (needsSource && !from) || (needsDestination && !to)) {
      setError("Choose the source and destination locations.");
      return;
    }
    if (needsDestination && from?.id === to?.id) {
      setError("Choose a different destination location.");
      return;
    }
    if ((type === "DISPOSE" || action === "adjustment") && !reason.trim()) {
      setError("Enter a reason for this stock change.");
      return;
    }
    const selectedTask = tasks.find((task) => task.id === taskId);
    if (
      selectedTask &&
      to?.type === "ROOM" &&
      to.accommodationUnitId !== selectedTask.accommodationUnit.id
    ) {
      setError("Choose the room assigned to the linked task.");
      return;
    }
    const used = new Set<string>();
    for (const line of lines) {
      const material = activeMaterials.find(
        (item) => item.id === line.materialId,
      );
      if (!material || used.has(line.materialId)) {
        setError("Select a different active material for each row.");
        return;
      }
      used.add(line.materialId);
      const units = quantityUnits(line.quantity);
      if (units === null || units <= BigInt(0)) {
        setError("Enter a positive quantity with up to three decimal places.");
        return;
      }
      if (
        (needsSource || type === "ISSUE" || type === "ADJUSTMENT_OUT") &&
        quantityExceeds(line.quantity, available(material))
      ) {
        setError(
          `${material.name}: quantity exceeds the available stock at this location. Refresh if stock has changed.`,
        );
        return;
      }
      if (
        material.kind === "CONSUMABLE" &&
        (to?.type === "LAUNDRY" || to?.type === "MAINTENANCE")
      ) {
        setError(
          "Consumable supplies cannot be sent to laundry or maintenance.",
        );
        return;
      }
    }
    if (!reviewing) {
      setReviewing(true);
      return;
    }
    const payload = {
      type,
      housekeepingTaskId: taskId || null,
      ...(needsSource && { sourceLocationId: sourceId }),
      ...(needsDestination && { destinationLocationId: destinationId }),
      reference: reference.trim() || null,
      reason: reason.trim() || null,
      lines: lines.map(({ materialId, quantity }) => ({
        materialId,
        quantity,
      })),
    };
    attempt.current = getIdempotencyAttempt(
      attempt.current,
      JSON.stringify(payload),
    );
    busyRef.current = true;
    setBusy(true);
    try {
      await config.run({ ...payload, idempotencyKey: attempt.current.key });
      await onSaved(config.label);
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError
          ? caught.message
          : "The stock change could not be confirmed. Retry the same details.",
      );
      if (caught instanceof ApiRequestError && caught.status === 409) {
        await onConflict().catch(() => undefined);
        setRetry((value) => value + 1);
        setReviewing(false);
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <Dialog
      title={config.label}
      size="lg"
      onClose={() => {
        if (!busyRef.current) onClose();
      }}
    >
      <form onSubmit={submit} className="space-y-4">
        {loading && <p role="status">Loading locations...</p>}
        {error && (
          <div
            role="alert"
            className="rounded-lg bg-destructive-soft p-3 text-sm text-destructive"
          >
            {error}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setRetry((value) => value + 1);
                void onConflict();
              }}
            >
              Refresh availability
            </Button>
          </div>
        )}
        {reviewing ? (
          <section className="space-y-2 rounded-lg border border-border bg-background p-4 text-sm">
            <p className="font-semibold">Review stock change</p>
            <p>
              {from ? `From ${label(from)}` : ""}
              {to ? ` to ${label(to)}` : ""}
            </p>
            <ul>
              {lines.map((line) => {
                const material = materials.find(
                  (item) => item.id === line.materialId,
                );
                return (
                  <li key={line.id}>
                    {line.quantity}{" "}
                    {material?.unit.symbol ?? material?.unit.code} -{" "}
                    {material?.name}
                  </li>
                );
              })}
            </ul>
            {reason && <p>Reason: {reason}</p>}
          </section>
        ) : (
          <fieldset disabled={busy || loading} className="space-y-4">
            {action === "adjustment" && (
              <Field label="Adjustment direction">
                <Select
                  value={direction}
                  onChange={(e) =>
                    setDirection(e.target.value as typeof direction)
                  }
                >
                  <option value="ADJUSTMENT_IN">
                    Increase stockroom quantity
                  </option>
                  <option value="ADJUSTMENT_OUT">
                    Decrease stockroom quantity
                  </option>
                </Select>
              </Field>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              {needsSource ? (
                <Field label="From location" required>
                  <select
                    className={selectClass}
                    value={sourceId}
                    required
                    onChange={(e) => setSourceId(e.target.value)}
                  >
                    <option value="">Choose location</option>
                    {locations
                      .filter((location) => location.type !== "STOCKROOM")
                      .map((location) => (
                        <option key={location.id} value={location.id}>
                          {label(location)}
                        </option>
                      ))}
                  </select>
                </Field>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {type === "STOCK_IN" || type === "ADJUSTMENT_IN"
                    ? "Stock is added to the stockroom."
                    : "Stock is taken from the stockroom."}
                </p>
              )}
              {needsDestination && (
                <Field label="To location" required>
                  <select
                    className={selectClass}
                    required
                    value={destinationId}
                    onChange={(e) => setDestinationId(e.target.value)}
                  >
                    <option value="">Choose destination</option>
                    {locations
                      .filter(
                        (location) =>
                          location.type !== "STOCKROOM" &&
                          location.id !== sourceId,
                      )
                      .map((location) => (
                        <option key={location.id} value={location.id}>
                          {label(location)}
                        </option>
                      ))}
                  </select>
                </Field>
              )}
            </div>
            {lines.map((line) => {
              const material = activeMaterials.find(
                (item) => item.id === line.materialId,
              );
              return (
                <div
                  key={line.id}
                  className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-2"
                >
                  <Field label="Material" required>
                    <select
                      className={selectClass}
                      required
                      value={line.materialId}
                      onChange={(e) =>
                        setLines((rows) =>
                          rows.map((row) =>
                            row.id === line.id
                              ? { ...row, materialId: e.target.value }
                              : row,
                          ),
                        )
                      }
                    >
                      <option value="">Choose material</option>
                      {activeMaterials.map((item) => (
                        <option
                          key={item.id}
                          value={item.id}
                          disabled={lines.some(
                            (row) =>
                              row.id !== line.id && row.materialId === item.id,
                          )}
                        >
                          {item.name} ({item.sku})
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Quantity" required>
                    <Input
                      inputMode="decimal"
                      required
                      value={line.quantity}
                      onChange={(e) =>
                        setLines((rows) =>
                          rows.map((row) =>
                            row.id === line.id
                              ? { ...row, quantity: e.target.value }
                              : row,
                          ),
                        )
                      }
                    />
                  </Field>
                  {material && from && (
                    <p className="text-xs text-muted-foreground">
                      Available: {available(material)}{" "}
                      {material.unit.symbol ?? material.unit.code} at{" "}
                      {label(from)}
                    </p>
                  )}
                  <div className="flex gap-2">
                    {material && (needsSource || type === "ISSUE") && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setLines((rows) =>
                            rows.map((row) =>
                              row.id === line.id
                                ? { ...row, quantity: available(material) }
                                : row,
                            ),
                          )
                        }
                      >
                        All available
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={lines.length === 1}
                      onClick={() =>
                        setLines((rows) =>
                          rows.filter((row) => row.id !== line.id),
                        )
                      }
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              );
            })}
            <Button
              size="sm"
              variant="secondary"
              disabled={
                lines.length >= activeMaterials.length || lines.length >= 100
              }
              onClick={() =>
                setLines((rows) => [
                  ...rows,
                  { id: crypto.randomUUID(), materialId: "", quantity: "" },
                ])
              }
            >
              Add material
            </Button>
            {taskLookupError && (
              <p role="status" className="text-sm text-destructive">
                {taskLookupError}
              </p>
            )}
            {allocationsError && (
              <p role="alert" className="text-sm text-destructive">
                {allocationsError}
              </p>
            )}
            {allocationsLoading && (
              <p role="status" className="text-sm text-muted-foreground">
                Loading task supply availability...
              </p>
            )}
            {action !== "stock-in" && action !== "adjustment" && (
              <Field label="Housekeeping task (optional)">
                <Select
                  value={taskId}
                  onChange={(e) => setTaskId(e.target.value)}
                >
                  <option value="">No linked task</option>
                  {tasks.map((task) => (
                    <option key={task.id} value={task.id}>
                      {task.accommodationUnit.name} -{" "}
                      {task.taskType?.name ?? "Housekeeping"} (
                      {task.status.replaceAll("_", " ")})
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label="Reference">
              <Input
                maxLength={150}
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </Field>
            <Field
              label="Reason"
              required={type === "DISPOSE" || action === "adjustment"}
            >
              <Input
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required={type === "DISPOSE" || action === "adjustment"}
              />
            </Field>
          </fieldset>
        )}
        <div className="flex justify-end gap-2">
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => (reviewing ? setReviewing(false) : onClose())}
          >
            {reviewing ? "Edit" : "Cancel"}
          </Button>
          <Button
            type="submit"
            disabled={
              busy ||
              loading ||
              allocationsLoading ||
              !!allocationsError ||
              !locations.length
            }
          >
            {busy
              ? "Recording..."
              : reviewing
                ? "Confirm stock change"
                : "Review stock change"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
