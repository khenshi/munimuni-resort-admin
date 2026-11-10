"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Dialog, Field, Input } from "@/components/ui";
import {
  ApiRequestError,
  getIdempotencyAttempt,
  type IdempotencyAttempt,
} from "@/lib/api";
import {
  completeHousekeepingTask,
  cancelHousekeepingTask,
  previewHousekeepingTaskCompletion,
  type HousekeepingTask,
  type HousekeepingTaskAllocation,
  type HousekeepingTaskDispositionInput,
} from "@/lib/housekeeping";
import { quantitiesEqual, quantityUnits } from "@/lib/housekeeping/quantities";

type Props = {
  task: HousekeepingTask;
  onClose: () => void;
  onRun: (
    operation: () => Promise<HousekeepingTask>,
    message: string,
  ) => Promise<boolean>;
  isAdministrator?: boolean;
};
type Outcome =
  "keep" | "return" | "used" | "laundry" | "maintenance" | "dispose";
type Draft = Record<Outcome, string> & { reason: string };
const outcomeLabels: Record<Outcome, string> = {
  keep: "Keep in room",
  return: "Return unused",
  used: "Used",
  laundry: "Send to laundry",
  maintenance: "Send to maintenance",
  dispose: "Damaged or lost",
};
function outcomes(
  allocation: HousekeepingTaskAllocation,
  task: HousekeepingTask,
): Outcome[] {
  return [
    ...(allocation.location.type === "ROOM" &&
    allocation.location.accommodationUnitId === task.accommodationUnit.id
      ? ["keep" as const]
      : []),
    "return",
    ...(allocation.material.kind === "CONSUMABLE"
      ? ["used" as const]
      : ["laundry" as const, "maintenance" as const]),
    "dispose",
  ];
}
function initialDraft(allocation: HousekeepingTaskAllocation): Draft {
  return {
    keep: "",
    return: allocation.quantity,
    used: "",
    laundry: "",
    maintenance: "",
    dispose: "",
    reason: "",
  };
}

export function TaskCompletionDialog(props: Props) {
  return <TaskSettlementDialog {...props} cancel={false} />;
}
export function TaskCancelDialog(props: Props) {
  return <TaskSettlementDialog {...props} cancel />;
}

function TaskSettlementDialog({
  task,
  onClose,
  onRun,
  isAdministrator = false,
  cancel,
}: Props & { cancel: boolean }) {
  const [allocations, setAllocations] = useState<HousekeepingTaskAllocation[]>(
    [],
  );
  const [version, setVersion] = useState<number | null>(null);
  const [canComplete, setCanComplete] = useState(false);
  const [blockers, setBlockers] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [reason, setReason] = useState("");
  const [verifyRoomReady, setVerifyRoomReady] = useState(false);
  const [readinessReason, setReadinessReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const attempt = useRef<IdempotencyAttempt | null>(null);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setVersion(null);
    setCanComplete(false);
    void previewHousekeepingTaskCompletion(task.id)
      .then((preview) => {
        if (!active) return;
        setVersion(preview.version);
        setCanComplete(preview.canComplete);
        setBlockers(preview.blockers.map((blocker) => blocker.message));
        setAllocations(preview.outstandingAllocations);
        setDrafts((current) =>
          Object.fromEntries(
            preview.outstandingAllocations.map((allocation) => [
              allocation.id,
              current[allocation.id] ?? initialDraft(allocation),
            ]),
          ),
        );
      })
      .catch((caught: unknown) => {
        if (active)
          setError(
            caught instanceof ApiRequestError
              ? caught.message
              : "Task materials could not be loaded. Refresh to try again.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [task.id, refresh]);
  function change(id: string, patch: Partial<Draft>) {
    setDrafts((current) => ({
      ...current,
      [id]: { ...current[id], ...patch },
    }));
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busyRef.current || loading || version === null) return;
    setError(null);
    if (!cancel && !canComplete) {
      setError(blockers[0] ?? "This task cannot be completed yet.");
      return;
    }
    if (cancel && !reason.trim()) {
      setError("Enter a cancellation reason.");
      return;
    }
    if (cancel && verifyRoomReady && !readinessReason.trim()) {
      setError("Enter a room readiness reason.");
      return;
    }
    const dispositions: HousekeepingTaskDispositionInput[] = [];
    for (const allocation of allocations) {
      const draft = drafts[allocation.id];
      const eligible = outcomes(allocation, task);
      if (
        !draft ||
        !quantitiesEqual(
          allocation.quantity,
          eligible.map((outcome) => draft[outcome] || "0"),
        )
      ) {
        setError(
          `${allocation.material.name}: account for exactly ${allocation.quantity} ${allocation.material.unit.symbol ?? allocation.material.unit.code}.`,
        );
        return;
      }
      for (const outcome of eligible) {
        const quantity = draft[outcome] || "0";
        if (quantityUnits(quantity) === BigInt(0)) continue;
        const common = { sourceAllocationId: allocation.id, quantity };
        if (outcome === "dispose") {
          if (!draft.reason.trim()) {
            setError(
              `Enter a reason for damaged or lost ${allocation.material.name}.`,
            );
            return;
          }
          dispositions.push({
            ...common,
            type: "DISPOSE",
            reason: draft.reason.trim(),
          });
        } else if (outcome === "laundry" || outcome === "maintenance")
          dispositions.push({
            ...common,
            type: "TRANSFER",
            destinationLocation:
              outcome === "laundry" ? "LAUNDRY" : "MAINTENANCE",
          });
        else
          dispositions.push({
            ...common,
            type:
              outcome === "keep"
                ? "KEEP_IN_ROOM"
                : outcome === "used"
                  ? "CONSUME"
                  : "RETURN_TO_STOCK",
          });
      }
    }
    const payload = {
      expectedVersion: version,
      dispositions,
      ...(cancel
        ? {
            reason: reason.trim(),
            verifyRoomReady,
            ...(verifyRoomReady && { readinessReason: readinessReason.trim() }),
          }
        : {}),
    };
    attempt.current = getIdempotencyAttempt(
      attempt.current,
      JSON.stringify(payload),
    );
    const input = { ...payload, operationKey: attempt.current.key };
    busyRef.current = true;
    setBusy(true);
    try {
      const saved = await onRun(
        () =>
          cancel
            ? cancelHousekeepingTask(task.id, {
                ...input,
                reason: reason.trim(),
              })
            : completeHousekeepingTask(task.id, input),
        cancel
          ? "Task cancelled successfully."
          : "Task completed successfully.",
      );
      if (!saved) {
        setError(
          "The task was not saved. Review the task message, then refresh quantities before retrying.",
        );
        setRefresh((value) => value + 1);
      }
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The task could not be saved. Retry the same details.",
      );
      if (caught instanceof ApiRequestError && caught.status === 409)
        setRefresh((value) => value + 1);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <Dialog
      title={cancel ? "Cancel task" : "Complete task"}
      size="lg"
      onClose={() => {
        if (!busyRef.current) onClose();
      }}
    >
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Account for each material total. You can split quantities between
          outcomes. Keeping supplies in the room does not add them to room stock
          again.
        </p>
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive-soft p-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        {loading ? (
          <p role="status">Loading task materials...</p>
        ) : (
          <>
            {!cancel &&
              blockers.map((blocker) => (
                <p key={blocker} className="text-sm text-destructive">
                  {blocker}
                </p>
              ))}
            {!allocations.length && (
              <p className="rounded-lg bg-background p-3 text-sm">
                No outstanding materials need settlement.
              </p>
            )}
            <fieldset disabled={busy} className="space-y-3">
              {allocations.map((allocation) => {
                const draft = drafts[allocation.id] ?? initialDraft(allocation);
                const eligible = outcomes(allocation, task);
                const balanced = quantitiesEqual(
                  allocation.quantity,
                  eligible.map((outcome) => draft[outcome] || "0"),
                );
                return (
                  <section
                    key={allocation.id}
                    aria-label={`${allocation.material.name} settlement`}
                    className="rounded-lg border border-border bg-background p-4"
                  >
                    <h3 className="text-sm font-semibold">
                      {allocation.material.name}
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {allocation.location.name} / To account for:{" "}
                      {allocation.quantity}{" "}
                      {allocation.material.unit.symbol ??
                        allocation.material.unit.code}
                    </p>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {eligible.map((outcome) => (
                        <Field key={outcome} label={outcomeLabels[outcome]}>
                          <Input
                            inputMode="decimal"
                            placeholder="0"
                            value={draft[outcome]}
                            onChange={(event) =>
                              change(allocation.id, {
                                [outcome]: event.target.value,
                              })
                            }
                          />
                        </Field>
                      ))}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {eligible.map((outcome) => (
                        <Button
                          key={outcome}
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            change(allocation.id, {
                              keep: "",
                              return: "",
                              used: "",
                              laundry: "",
                              maintenance: "",
                              dispose: "",
                              [outcome]: allocation.quantity,
                            })
                          }
                        >
                          All: {outcomeLabels[outcome].toLowerCase()}
                        </Button>
                      ))}
                    </div>
                    {quantityUnits(draft.dispose || "0") !== BigInt(0) && (
                      <Field label="Damage or loss reason" required>
                        <Input
                          maxLength={500}
                          required
                          value={draft.reason}
                          onChange={(event) =>
                            change(allocation.id, {
                              reason: event.target.value,
                            })
                          }
                        />
                      </Field>
                    )}
                    <p
                      className={`mt-2 text-xs ${balanced ? "text-muted-foreground" : "text-destructive"}`}
                      role="status"
                    >
                      {balanced
                        ? "All quantities accounted for"
                        : "Outcome quantities must equal the total above"}
                    </p>
                  </section>
                );
              })}
              {cancel && (
                <Field label="Cancellation reason" required>
                  <Input
                    required
                    maxLength={500}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                  />
                </Field>
              )}
              {cancel && isAdministrator && (
                <>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={verifyRoomReady}
                      onChange={(event) =>
                        setVerifyRoomReady(event.target.checked)
                      }
                    />
                    Verify the room is ready after cancellation
                  </label>
                  {verifyRoomReady && (
                    <Field label="Readiness reason" required>
                      <Input
                        required
                        maxLength={500}
                        value={readinessReason}
                        onChange={(event) =>
                          setReadinessReason(event.target.value)
                        }
                      />
                    </Field>
                  )}
                </>
              )}
            </fieldset>
          </>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="ghost"
            disabled={busy || loading}
            onClick={() => setRefresh((value) => value + 1)}
          >
            Refresh quantities
          </Button>
          <Button variant="secondary" disabled={busy} onClick={onClose}>
            Close
          </Button>
          <Button
            type="submit"
            variant={cancel ? "danger" : "primary"}
            disabled={
              busy || loading || version === null || (!cancel && !canComplete)
            }
          >
            {busy ? "Saving..." : cancel ? "Cancel task" : "Complete task"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
