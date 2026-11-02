"use client";

import {
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import {
  createHousekeepingTaskType,
  getAccommodationTypeMaterialStandards,
  getAccommodationUnitMaterialAdditions,
  listHousekeepingMaterials,
  listHousekeepingTaskTypes,
  replaceAccommodationTypeMaterialStandards,
  replaceAccommodationUnitMaterialAdditions,
  replaceHousekeepingTaskTypeMaterials,
  updateHousekeepingTaskType,
  type AccommodationTypeMaterialStandards,
  type AccommodationUnitMaterialAdditions,
  type CreateHousekeepingTaskTypeInput,
  type HousekeepingMaterial,
  type HousekeepingTaskPriority,
  type HousekeepingTaskType,
  type ReplaceHousekeepingMaterialsInput,
  type UpdateHousekeepingTaskTypeInput,
} from "@/lib/housekeeping";
import {
  listAccommodationTypes,
  listAccommodationUnits,
} from "@/lib/accommodations/accommodations-api";
import type {
  AccommodationType,
  AccommodationUnit,
} from "@/lib/accommodations/types";
import { HousekeepingSectionNav } from "./housekeeping-section-nav";

type Tab = "task-types" | "standards" | "additions";
type TaskTypeDialog =
  { mode: "create" } | { mode: "edit"; taskType: HousekeepingTaskType };
type Requirement = { materialId: string; quantity: string };

const selectClass =
  "w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30";
const priorities: HousekeepingTaskPriority[] = [
  "LOW",
  "NORMAL",
  "HIGH",
  "URGENT",
];

function materialUnitLabel(unit: {
  code: string;
  symbol: string | null;
}): string {
  return unit.symbol ? `${unit.code} (${unit.symbol})` : unit.code;
}

async function allMaterials(): Promise<HousekeepingMaterial[]> {
  const first = await listHousekeepingMaterials({ page: 1, limit: 100 });
  const pages = await Promise.all(
    Array.from(
      { length: Math.max(0, first.pagination.totalPages - 1) },
      (_, index) => listHousekeepingMaterials({ page: index + 2, limit: 100 }),
    ),
  );
  return [first, ...pages].flatMap((result) => result.data);
}

function configurationError(): string {
  return "Housekeeping configuration could not be loaded. Please try again.";
}

export function HousekeepingConfigurationView() {
  const { user } = useAuth();
  const canConfigure = hasPermission(user, permissions.housekeepingConfigure);
  const canReadInventory = hasPermission(
    user,
    permissions.housekeepingInventoryRead,
  );
  const canReadAccommodations = hasPermission(
    user,
    permissions.accommodationsRead,
  );
  const [tab, setTab] = useState<Tab>("task-types");
  const [taskTypes, setTaskTypes] = useState<HousekeepingTaskType[]>([]);
  const [materials, setMaterials] = useState<HousekeepingMaterial[]>([]);
  const [accommodationTypes, setAccommodationTypes] = useState<
    AccommodationType[]
  >([]);
  const [accommodationUnits, setAccommodationUnits] = useState<
    AccommodationUnit[]
  >([]);
  const [taskTypeDialog, setTaskTypeDialog] = useState<TaskTypeDialog | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [
        types,
        materialRows,
        accommodationTypeRows,
        accommodationUnitRows,
      ] = await Promise.all([
        listHousekeepingTaskTypes({ page: 1, limit: 100 }),
        canReadInventory ? allMaterials() : Promise.resolve([]),
        canReadAccommodations
          ? listAccommodationTypes({ status: "ACTIVE", page: 1, limit: 100 })
          : Promise.resolve({ data: [] as AccommodationType[] }),
        canReadAccommodations
          ? listAccommodationUnits({ status: "ACTIVE", page: 1, limit: 100 })
          : Promise.resolve({ data: [] as AccommodationUnit[] }),
      ]);
      setTaskTypes(types.data);
      setMaterials(materialRows);
      setAccommodationTypes(accommodationTypeRows.data);
      setAccommodationUnits(accommodationUnitRows.data);
    } catch {
      setError(configurationError());
    } finally {
      setLoading(false);
    }
  }, [canReadAccommodations, canReadInventory]);

  useEffect(() => {
    void load();
  }, [load]);

  function saved(message: string) {
    setTaskTypeDialog(null);
    setNotice(message);
    void load();
  }

  return (
    <div>
      <PageHeader
        title="Housekeeping configuration"
        description="Configure task templates and room material requirements. Saving configuration never changes stock."
      />
      <HousekeepingSectionNav active="configuration" />
      {notice && (
        <p
          role="status"
          className="mb-4 rounded-lg border border-primary/20 bg-primary-soft px-4 py-3 text-sm text-foreground"
        >
          {notice}
        </p>
      )}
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
          Loading configuration…
        </p>
      ) : (
        <>
          <div
            className="mb-4 flex flex-wrap gap-2"
            role="tablist"
            aria-label="Housekeeping configuration"
          >
            {[
              ["task-types", "Task types"],
              ["standards", "Room standards"],
              ["additions", "Unit additions"],
            ].map(([value, label]) => (
              <Button
                key={value}
                size="sm"
                variant={tab === value ? "primary" : "secondary"}
                role="tab"
                aria-selected={tab === value}
                onClick={() => setTab(value as Tab)}
              >
                {label}
              </Button>
            ))}
          </div>
          {tab === "task-types" && (
            <TaskTypesPanel
              taskTypes={taskTypes}
              canConfigure={canConfigure}
              onCreate={() => setTaskTypeDialog({ mode: "create" })}
              onEdit={(taskType) =>
                setTaskTypeDialog({ mode: "edit", taskType })
              }
            />
          )}
          {tab === "standards" && (
            <RequirementsPanel
              title="Room-type material standards"
              description="Default materials applied to rooms of the selected accommodation type."
              targets={accommodationTypes.map((item) => ({
                id: item.id,
                label: item.name,
              }))}
              materials={materials}
              canConfigure={canConfigure}
              loadRequirements={getAccommodationTypeMaterialStandards}
              saveRequirements={replaceAccommodationTypeMaterialStandards}
            />
          )}
          {tab === "additions" && (
            <RequirementsPanel
              title="Physical-unit material additions"
              description="Extra materials for one physical accommodation unit."
              targets={accommodationUnits.map((item) => ({
                id: item.id,
                label: `${item.name} (${item.code})`,
              }))}
              materials={materials}
              canConfigure={canConfigure}
              loadRequirements={getAccommodationUnitMaterialAdditions}
              saveRequirements={replaceAccommodationUnitMaterialAdditions}
            />
          )}
        </>
      )}
      {taskTypeDialog && (
        <TaskTypeDialog
          state={taskTypeDialog}
          materials={materials}
          onClose={() => setTaskTypeDialog(null)}
          onSaved={saved}
        />
      )}
    </div>
  );
}

function TaskTypesPanel({
  taskTypes,
  canConfigure,
  onCreate,
  onEdit,
}: {
  taskTypes: HousekeepingTaskType[];
  canConfigure: boolean;
  onCreate: () => void;
  onEdit: (taskType: HousekeepingTaskType) => void;
}) {
  return (
    <Card title="Task types and templates">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          A task type controls the materials issued when work starts.
        </p>
        {canConfigure && (
          <Button size="sm" onClick={onCreate}>
            Add task type
          </Button>
        )}
      </div>
      {taskTypes.length ? (
        <div className="overflow-x-auto">
          <Table
            label="Housekeeping task types"
            columns={[
              { width: 220 },
              { width: 140 },
              { width: 140 },
              { width: 120 },
              { width: 120 },
              { width: 100, fixed: true },
            ]}
          >
            <TableHeader>
              <TableRow>
                <TableHead>Task type</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Room materials</TableHead>
                <TableHead>Template lines</TableHead>
                <TableHead>Status</TableHead>
                <TableHead sticky>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {taskTypes.map((taskType) => (
                <TableRow key={taskType.id}>
                  <TableCell>
                    <p className="font-semibold">{taskType.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {taskType.code}
                    </p>
                  </TableCell>
                  <TableCell>{taskType.defaultPriority}</TableCell>
                  <TableCell>
                    {taskType.includeRoomMaterials
                      ? "Included"
                      : "Not included"}
                  </TableCell>
                  <TableCell>{taskType.materials.length}</TableCell>
                  <TableCell>
                    <StatusBadge
                      tone={taskType.isActive ? "success" : "neutral"}
                    >
                      {taskType.isActive ? "Active" : "Inactive"}
                    </StatusBadge>
                  </TableCell>
                  <TableCell sticky>
                    {canConfigure && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => onEdit(taskType)}
                      >
                        Edit
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState
          title="No task types"
          description="Create a task type to define a reusable material template."
        />
      )}
      <p className="mt-4 text-xs text-muted-foreground">
        Materials come from the Inventory catalog. Manage units and catalog
        records in Inventory → Materials.
      </p>
    </Card>
  );
}

function TaskTypeDialog({
  state,
  materials,
  onClose,
  onSaved,
}: {
  state: TaskTypeDialog;
  materials: HousekeepingMaterial[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const current = state.mode === "edit" ? state.taskType : undefined;
  const [code, setCode] = useState(current?.code ?? "");
  const [name, setName] = useState(current?.name ?? "");
  const [description, setDescription] = useState(current?.description ?? "");
  const [priority, setPriority] = useState<HousekeepingTaskPriority>(
    current?.defaultPriority ?? "NORMAL",
  );
  const [includeRoomMaterials, setIncludeRoomMaterials] = useState(
    current?.includeRoomMaterials ?? false,
  );
  const [isActive, setIsActive] = useState(current?.isActive ?? true);
  const [lines, setLines] = useState<Requirement[]>(
    current?.materials.map(({ material, quantity }) => ({
      materialId: material.id,
      quantity,
    })) ?? [],
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function updateLine(index: number, patch: Partial<Requirement>) {
    setLines((currentLines) =>
      currentLines.map((line, lineIndex) =>
        lineIndex === index ? { ...line, ...patch } : line,
      ),
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || (!current && !code.trim())) {
      setError("Code and name are required for a new task type.");
      return;
    }
    if (
      lines.some(
        (line) =>
          !line.materialId ||
          materials.find((material) => material.id === line.materialId)
            ?.status !== "ACTIVE" ||
          !/^\d{1,11}(?:\.\d{1,3})?$/.test(line.quantity) ||
          Number(line.quantity) <= 0,
      )
    ) {
      setError(
        "Every template line needs an active material and a positive quantity.",
      );
      return;
    }
    if (new Set(lines.map((line) => line.materialId)).size !== lines.length) {
      setError("A material can appear only once in a template.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const input:
        CreateHousekeepingTaskTypeInput | UpdateHousekeepingTaskTypeInput =
        current
          ? {
              name: name.trim(),
              description: description.trim() || null,
              defaultPriority: priority,
              includeRoomMaterials,
              isActive,
            }
          : {
              code: code.trim(),
              name: name.trim(),
              description: description.trim() || null,
              defaultPriority: priority,
              includeRoomMaterials,
            };
      const saved = current
        ? await updateHousekeepingTaskType(
            current.id,
            input as UpdateHousekeepingTaskTypeInput,
          )
        : await createHousekeepingTaskType(
            input as CreateHousekeepingTaskTypeInput,
          );
      await replaceHousekeepingTaskTypeMaterials(saved.id, {
        materials: lines,
      });
      onSaved(`Task type ${current ? "updated" : "created"} successfully.`);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The task type could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      title={current ? "Edit task type" : "Add task type"}
      onClose={onClose}
      size="lg"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="task-type-form" disabled={saving}>
            {saving ? "Saving…" : "Save task type"}
          </Button>
        </div>
      }
    >
      <form id="task-type-form" onSubmit={submit} className="grid gap-4">
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {!current && (
          <Field label="Code" required>
            <Input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              maxLength={64}
            />
          </Field>
        )}
        {current && (
          <p className="text-sm text-muted-foreground">
            Code:{" "}
            <span className="font-medium text-foreground">{current.code}</span>
          </p>
        )}
        <Field label="Name" required>
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={150}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Default priority">
            <select
              value={priority}
              onChange={(event) =>
                setPriority(event.target.value as HousekeepingTaskPriority)
              }
              className={selectClass}
            >
              {priorities.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </Field>
          {current && (
            <label className="flex items-center gap-2 self-end pb-2 text-sm">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(event) => setIsActive(event.target.checked)}
              />{" "}
              Active
            </label>
          )}
          <label className="flex items-center gap-2 self-end pb-2 text-sm">
            <input
              type="checkbox"
              checked={includeRoomMaterials}
              onChange={(event) =>
                setIncludeRoomMaterials(event.target.checked)
              }
            />
            Include room standards and unit additions
          </label>
        </div>
        <Field label="Description">
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            maxLength={1000}
            className="w-full rounded-[9px] border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          />
        </Field>
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Material template</h3>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() =>
                setLines((currentLines) => [
                  ...currentLines,
                  { materialId: "", quantity: "1" },
                ])
              }
            >
              Add line
            </Button>
          </div>
          {lines.length ? (
            <div className="space-y-2">
              {lines.map((line, index) => (
                <div
                  key={`${index}-${line.materialId}`}
                  className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_120px_auto]"
                >
                  <select
                    aria-label={`Template material ${index + 1}`}
                    value={line.materialId}
                    onChange={(event) =>
                      updateLine(index, { materialId: event.target.value })
                    }
                    className={selectClass}
                  >
                    <option value="">Select material</option>
                    {materials.map((material) => (
                      <option key={material.id} value={material.id}>
                        {material.name} ({materialUnitLabel(material.unit)})
                        {material.status === "ACTIVE" ? "" : " — inactive"}
                      </option>
                    ))}
                  </select>
                  <Input
                    aria-label={`Template quantity ${index + 1}`}
                    value={line.quantity}
                    onChange={(event) =>
                      updateLine(index, { quantity: event.target.value })
                    }
                    inputMode="decimal"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setLines((currentLines) =>
                        currentLines.filter(
                          (_, lineIndex) => lineIndex !== index,
                        ),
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
              No materials. Starting this task type will issue nothing.
            </p>
          )}
        </div>
      </form>
    </Dialog>
  );
}

function RequirementsPanel({
  title,
  description,
  targets,
  materials,
  canConfigure,
  loadRequirements,
  saveRequirements,
}: {
  title: string;
  description: string;
  targets: Array<{ id: string; label: string }>;
  materials: HousekeepingMaterial[];
  canConfigure: boolean;
  loadRequirements: (
    id: string,
  ) => Promise<
    AccommodationTypeMaterialStandards | AccommodationUnitMaterialAdditions
  >;
  saveRequirements: (
    id: string,
    input: ReplaceHousekeepingMaterialsInput,
  ) => Promise<
    AccommodationTypeMaterialStandards | AccommodationUnitMaterialAdditions
  >;
}) {
  const [targetId, setTargetId] = useState(targets[0]?.id ?? "");
  const [lines, setLines] = useState<Requirement[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!targetId) return;
    setLoading(true);
    setError(null);
    void loadRequirements(targetId)
      .then((result) =>
        setLines(
          result.materials.map(({ material, quantity }) => ({
            materialId: material.id,
            quantity,
          })),
        ),
      )
      .catch(() => setError("Requirements could not be loaded."))
      .finally(() => setLoading(false));
  }, [loadRequirements, targetId]);

  async function save() {
    if (!targetId) return;
    if (
      lines.some(
        (line) =>
          !line.materialId ||
          materials.find((material) => material.id === line.materialId)
            ?.status !== "ACTIVE" ||
          !/^\d{1,11}(?:\.\d{1,3})?$/.test(line.quantity) ||
          Number(line.quantity) <= 0,
      )
    ) {
      setError("Every line needs an active material and a positive quantity.");
      return;
    }
    if (new Set(lines.map((line) => line.materialId)).size !== lines.length) {
      setError("A material can appear only once.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveRequirements(targetId, { materials: lines });
      setNotice("Requirements saved successfully.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Requirements could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card title={title}>
      <p className="mb-4 text-sm text-muted-foreground">{description}</p>
      {!targets.length ? (
        <EmptyState
          title="No active rooms"
          description="Create an active accommodation record before configuring requirements."
        />
      ) : (
        <>
          <Field label="Target">
            <select
              value={targetId}
              onChange={(event) => setTargetId(event.target.value)}
              className={selectClass}
            >
              {targets.map((target) => (
                <option key={target.id} value={target.id}>
                  {target.label}
                </option>
              ))}
            </select>
          </Field>
          {notice && (
            <p role="status" className="mt-3 text-sm text-foreground">
              {notice}
            </p>
          )}
          {error && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {error}
            </p>
          )}
          {loading ? (
            <p className="py-8 text-sm text-muted-foreground">
              Loading requirements…
            </p>
          ) : (
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold">Materials</h3>
                {canConfigure && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setLines((current) => [
                        ...current,
                        { materialId: "", quantity: "1" },
                      ])
                    }
                  >
                    Add line
                  </Button>
                )}
              </div>
              {lines.length ? (
                <div className="space-y-2">
                  {lines.map((line, index) => (
                    <div
                      key={`${index}-${line.materialId}`}
                      className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_120px_auto]"
                    >
                      <select
                        aria-label={`Requirement material ${index + 1}`}
                        value={line.materialId}
                        onChange={(event) =>
                          setLines((current) =>
                            current.map((item, itemIndex) =>
                              itemIndex === index
                                ? { ...item, materialId: event.target.value }
                                : item,
                            ),
                          )
                        }
                        disabled={!canConfigure}
                        className={selectClass}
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
                        aria-label={`Requirement quantity ${index + 1}`}
                        value={line.quantity}
                        onChange={(event) =>
                          setLines((current) =>
                            current.map((item, itemIndex) =>
                              itemIndex === index
                                ? { ...item, quantity: event.target.value }
                                : item,
                            ),
                          )
                        }
                        disabled={!canConfigure}
                        inputMode="decimal"
                      />
                      {canConfigure && (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            setLines((current) =>
                              current.filter(
                                (_, itemIndex) => itemIndex !== index,
                              ),
                            )
                          }
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No requirements configured. An empty list removes existing
                  requirements.
                </p>
              )}
              {canConfigure && (
                <div className="mt-4 flex justify-end">
                  <Button onClick={() => void save()} disabled={saving}>
                    {saving ? "Saving…" : "Save requirements"}
                  </Button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </Card>
  );
}
