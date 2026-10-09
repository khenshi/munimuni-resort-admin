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

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useAuth } from "@/components/auth/auth-provider";

import {
  getValidationErrorMessage,
  ApiRequestError,
  getIdempotencyAttempt,
  type IdempotencyAttempt,
} from "@/lib/api";
import { permissions } from "@/lib/auth/permissions";
import {
  adjustHousekeepingMaterials,
  getHousekeepingMaterialMovement,
  issueHousekeepingMaterials,
  listHousekeepingMaterialMovements,
  listHousekeepingTasks,
  returnHousekeepingMaterials,
  stockInHousekeepingMaterials,
  type CreateHousekeepingMaterialMovementInput,
  type HousekeepingMaterial,
  type HousekeepingMaterialMovement,
  type HousekeepingMaterialMovementType,
  type HousekeepingTask,
} from "@/lib/housekeeping";

type MovementAction =
  "stock-in" | "issue" | "return" | "adjustment-in" | "adjustment-out";

const movementLabels: Record<HousekeepingMaterialMovementType, string> = {
  STOCK_IN: "Stock in",
  ISSUE: "Issue",
  RETURN_TO_STOCK: "Return to stock",
  ADJUSTMENT_IN: "Adjustment in",
  ADJUSTMENT_OUT: "Adjustment out",
};

function actionType(action: MovementAction): HousekeepingMaterialMovementType {
  return action === "stock-in"
    ? "STOCK_IN"
    : action === "issue"
      ? "ISSUE"
      : action === "return"
        ? "RETURN_TO_STOCK"
        : action === "adjustment-in"
          ? "ADJUSTMENT_IN"
          : "ADJUSTMENT_OUT";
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

function dateTime(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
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
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [action, setAction] = useState<MovementAction | null>(null);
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
  }, [materialId, page, pageSize, type]);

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
      action: "return",
      label: "Return",
      permission: permissions.housekeepingInventoryReturn,
    },
    {
      action: "adjustment-in",
      label: "Adjust stock",
      permission: permissions.housekeepingInventoryAdjust,
    },
  ];

  return (
    <section className="mt-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-[-0.02em] text-foreground">
            Material movements
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Immutable inventory history. Quantities are changed only through
            authorized movements.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {actions
            .filter(({ permission }) => user?.permissions.includes(permission))
            .map(({ action: nextAction, label }) => (
              <Button
                key={nextAction}
                size="sm"
                variant={nextAction === "stock-in" ? "primary" : "secondary"}
                onClick={() => setAction(nextAction)}
              >
                {label}
              </Button>
            ))}
        </div>
      </div>
      {notice && (
        <p
          role="status"
          className="mb-4 rounded-lg border border-primary/20 bg-primary-soft px-4 py-3 text-sm text-foreground"
        >
          {notice}
        </p>
      )}
      <Card className="mb-4">
        <div className="grid gap-3 sm:grid-cols-2">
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
          <select
            aria-label="Filter material movements by material"
            value={materialId}
            onChange={(event) => {
              setPage(1);
              setMaterialId(event.target.value);
            }}
            className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          >
            <option value="">All materials on this catalog page</option>
            {materials.map((material) => (
              <option key={material.id} value={material.id}>
                {material.name} ({material.sku})
              </option>
            ))}
          </select>
        </div>
      </Card>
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
                          <p key={line.id} className="flex items-center gap-2">
                            <TruncatedText className="min-w-0 max-w-56">
                              {line.material.name}
                            </TruncatedText>
                            <span className="shrink-0 font-medium tabular-nums">
                              {line.quantity} {line.material.unitOfMeasure}
                            </span>
                          </p>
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
      <div className="mt-6 min-w-0">
        <Table
          label="Material movements details"
          columns={[
            { width: 260 },
            { width: 140 },
            { width: 110 },
            { width: 110 },
          ]}
        >
          <TableHeader>
            <TableRow>
              <TableHead>Material</TableHead>
              <TableHead numeric>Quantity</TableHead>
              <TableHead numeric>Before</TableHead>
              <TableHead numeric>After</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {movement.lines.map((line) => (
              <TableRow key={line.id}>
                <TableCell>
                  <TruncatedText>{line.material.name}</TruncatedText>
                  <span className="block text-xs text-muted-foreground">
                    <TruncatedText>{line.material.sku}</TruncatedText>
                  </span>
                </TableCell>
                <TableCell numeric>
                  {line.quantity} {line.material.unitOfMeasure}
                </TableCell>
                <TableCell numeric>{line.beforeQuantity}</TableCell>
                <TableCell numeric>{line.afterQuantity}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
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
  const [materialId, setMaterialId] = useState(materials[0]?.id ?? "");
  const [quantity, setQuantity] = useState("");
  const [taskId, setTaskId] = useState("");
  const [sourceMovementId, setSourceMovementId] = useState("");
  const [reference, setReference] = useState("");
  const [reason, setReason] = useState("");
  const [taskOptions, setTaskOptions] = useState<HousekeepingTask[]>([]);
  const [sourceIssueOptions, setSourceIssueOptions] = useState<
    HousekeepingMaterialMovement[]
  >([]);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [adjustmentType, setAdjustmentType] =
    useState<HousekeepingMaterialMovementType>("ADJUSTMENT_IN");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const attempt = useRef<IdempotencyAttempt | null>(null);
  const type = action === "adjustment-in" ? adjustmentType : actionType(action);
  const title =
    action === "adjustment-in" || action === "adjustment-out"
      ? "Adjust stock"
      : movementLabels[type];

  useEffect(() => {
    let active = true;
    async function loadOptions() {
      setLookupError(null);
      try {
        if (action === "issue") {
          const [pending, inProgress] = await Promise.all([
            listHousekeepingTasks({ status: "PENDING", page: 1, limit: 100 }),
            listHousekeepingTasks({
              status: "IN_PROGRESS",
              page: 1,
              limit: 100,
            }),
          ]);
          if (active) setTaskOptions([...pending.data, ...inProgress.data]);
        }
        if (action === "return" && materialId) {
          const result = await listHousekeepingMaterialMovements({
            type: "ISSUE",
            materialId,
            page: 1,
            limit: 100,
          });
          if (active) setSourceIssueOptions(result.data);
        }
      } catch {
        if (active)
          setLookupError(
            "Related options could not be loaded. Check your permissions and try again.",
          );
      }
    }
    void loadOptions();
    return () => {
      active = false;
    };
  }, [action, materialId]);

  function validate() {
    const next: Record<string, string> = {};
    if (!materialId)
      next.materialId = "Select a material from the catalog page.";
    if (!/^\d{1,11}(\.\d{1,3})?$/.test(quantity) || Number(quantity) <= 0)
      next.quantity = "Enter a positive amount with up to three decimals.";
    if (action === "return" && !sourceMovementId.trim())
      next.sourceMovementId =
        "A source issue movement ID is required for a return.";
    if (
      (action === "adjustment-in" || action === "adjustment-out") &&
      !reason.trim()
    )
      next.reason = "A reason is required for an adjustment.";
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
      materialId,
      quantity,
      housekeepingTaskId: taskId.trim() || null,
      sourceMovementId: sourceMovementId.trim() || null,
      reference: reference.trim() || null,
      reason: reason.trim() || null,
    };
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
        lines: [{ materialId, quantity }],
      };
      if (action === "stock-in") await stockInHousekeepingMaterials(input);
      else if (action === "issue") await issueHousekeepingMaterials(input);
      else if (action === "return") await returnHousekeepingMaterials(input);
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
      description="The backend validates available stock and records an immutable movement."
      onClose={onClose}
      size="md"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="material-movement-form"
            disabled={saving || !materials.length}
          >
            {saving ? "Recording…" : "Record movement"}
          </Button>
        </div>
      }
    >
      <form
        id="material-movement-form"
        onSubmit={submit}
        className="grid gap-4 sm:grid-cols-2"
      >
        {error && (
          <p role="alert" className="sm:col-span-2 text-sm text-destructive">
            {error}
          </p>
        )}
        {lookupError && (
          <p
            role="status"
            className="sm:col-span-2 text-xs text-muted-foreground"
          >
            {lookupError}
          </p>
        )}
        {!materials.length && (
          <p role="alert" className="sm:col-span-2 text-sm text-destructive">
            No materials are available on the current catalog page. Clear
            catalog filters or add a material first.
          </p>
        )}
        <Field label="Material" required error={errors.materialId}>
          <select
            value={materialId}
            onChange={(event) => setMaterialId(event.target.value)}
            disabled={!materials.length}
            className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          >
            <option value="">Select material</option>
            {materials.map((material) => (
              <option key={material.id} value={material.id}>
                {material.name} ({material.sku})
              </option>
            ))}
          </select>
        </Field>
        <Field label="Quantity" required error={errors.quantity}>
          <Input
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            inputMode="decimal"
            placeholder="0"
          />
        </Field>
        {action === "adjustment-in" && (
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
        {action === "issue" && (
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
                  {task.assignedTo
                    ? ` — ${task.assignedTo.firstName} ${task.assignedTo.lastName}`
                    : " — Unassigned"}
                </option>
              ))}
            </select>
          </Field>
        )}
        {action === "return" && (
          <Field
            label="Source issue movement"
            required
            error={errors.sourceMovementId}
          >
            <select
              value={sourceMovementId}
              onChange={(event) => setSourceMovementId(event.target.value)}
              className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            >
              <option value="">Select a prior issue</option>
              {sourceIssueOptions.map((movement) => (
                <option key={movement.id} value={movement.id}>
                  {movement.lines
                    .map(
                      (line) =>
                        `${line.material.name}: ${line.quantity} ${line.material.unitOfMeasure}`,
                    )
                    .join(", ")}{" "}
                  — {dateTime(movement.createdAt)}
                </option>
              ))}
            </select>
          </Field>
        )}
        {(action === "stock-in" || action === "issue") && (
          <Field label="Reference" error={errors.reference}>
            <Input
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              maxLength={150}
              placeholder="Optional reference"
            />
          </Field>
        )}
        {action === "adjustment-in" && (
          <div className="sm:col-span-2">
            <Field label="Reason" required error={errors.reason}>
              <textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={500}
                rows={3}
                className="w-full rounded-[9px] border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
              />
            </Field>
          </div>
        )}
      </form>
    </Dialog>
  );
}
