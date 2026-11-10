"use client";

import {
  ActionButton,
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  StatusBadge,
  TablePagination,
} from "@/components/ui";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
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

type RequirementsSection = "standards" | "additions";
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

async function allPages<T>(
  fetchPage: (
    page: number,
  ) => Promise<{ data: T[]; pagination: { totalPages: number } }>,
): Promise<T[]> {
  const first = await fetchPage(1);
  const rest = await Promise.all(
    Array.from(
      { length: Math.max(0, first.pagination.totalPages - 1) },
      (_, index) => fetchPage(index + 2),
    ),
  );
  return [first, ...rest].flatMap((page) => page.data);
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
  const [requirementsSection, setRequirementsSection] =
    useState<RequirementsSection | null>(null);
  const [requirementsTarget, setRequirementsTarget] = useState<
    string | undefined
  >();
  const [requirementsRevision, setRequirementsRevision] = useState({
    standards: 0,
    additions: 0,
  });
  function openRequirements(section: RequirementsSection, targetId?: string) {
    setRequirementsTarget(targetId);
    setRequirementsSection(section);
  }
  const [taskTypesOpen, setTaskTypesOpen] = useState(false);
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
  const accommodationTypeTargets = useMemo(
    () =>
      accommodationTypes.map((item) => ({
        id: item.id,
        label: item.name,
      })),
    [accommodationTypes],
  );
  const accommodationUnitTargets = useMemo(
    () =>
      accommodationUnits.map((item) => ({
        id: item.id,
        label: item.name,
      })),
    [accommodationUnits],
  );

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
        allPages((page) => listHousekeepingTaskTypes({ page, limit: 100 })),
        canReadInventory ? allMaterials() : Promise.resolve([]),
        canReadAccommodations
          ? allPages((page) =>
              listAccommodationTypes({ status: "ACTIVE", page, limit: 100 }),
            )
          : Promise.resolve([] as AccommodationType[]),
        canReadAccommodations
          ? allPages((page) =>
              listAccommodationUnits({ status: "ACTIVE", page, limit: 100 }),
            )
          : Promise.resolve([] as AccommodationUnit[]),
      ]);
      setTaskTypes(types);
      setMaterials(materialRows);
      setAccommodationTypes(accommodationTypeRows);
      setAccommodationUnits(accommodationUnitRows);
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
        title="Housekeeping"
        description="Configure cleaning templates and material requirements for rooms."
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
        <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Card
            title="Cleaning task templates"
            className="flex flex-col [&>header]:min-h-16"
            bodyClassName="flex flex-1 flex-col gap-4"
            action={
              canConfigure ? (
                <Button
                  size="sm"
                  onClick={() => setTaskTypeDialog({ mode: "create" })}
                >
                  Add task type
                </Button>
              ) : undefined
            }
          >
            <p className="text-sm leading-6 text-muted-foreground">
              Choose a cleaning job, its priority, and whether it uses room
              materials or task-specific supplies.
            </p>
            <TaskTypeList
              taskTypes={taskTypes.slice(0, 5)}
              compact
              canConfigure={canConfigure}
              onEdit={(taskType) =>
                setTaskTypeDialog({ mode: "edit", taskType })
              }
            />
            <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border-soft pt-3">
              <p className="text-xs text-muted-foreground">
                {Math.min(5, taskTypes.length)} of {taskTypes.length} shown
              </p>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setTaskTypesOpen(true)}
              >
                View all ({taskTypes.length})
              </Button>
            </div>
          </Card>
          <RequirementsOverview
            title="Room-type materials"
            description="Set the materials every room of the same type should have."
            targets={accommodationTypeTargets}
            targetLabel="active room types"
            editorOpen={requirementsSection !== null}
            canConfigure={canConfigure}
            loadRequirements={getAccommodationTypeMaterialStandards}
            refreshVersion={requirementsRevision.standards}
            onManage={(targetId) => openRequirements("standards", targetId)}
          />
          <RequirementsOverview
            title="Room-specific extras"
            description="Add materials for one specific room, on top of its room-type list."
            targets={accommodationUnitTargets}
            targetLabel="active rooms"
            editorOpen={requirementsSection !== null}
            canConfigure={canConfigure}
            loadRequirements={getAccommodationUnitMaterialAdditions}
            refreshVersion={requirementsRevision.additions}
            onManage={(targetId) => openRequirements("additions", targetId)}
          />
        </div>
      )}
      {taskTypesOpen && !taskTypeDialog && (
        <TaskTypesManagement
          taskTypes={taskTypes}
          canConfigure={canConfigure}
          onClose={() => setTaskTypesOpen(false)}
          onCreate={() => setTaskTypeDialog({ mode: "create" })}
          onEdit={(taskType) => setTaskTypeDialog({ mode: "edit", taskType })}
        />
      )}
      {requirementsSection && (
        <Dialog
          title={
            requirementsSection === "standards"
              ? "Room-type materials"
              : "Room-specific extras"
          }
          size="lg"
          onClose={() => setRequirementsSection(null)}
        >
          {requirementsSection === "standards" ? (
            <RequirementsPanel
              key={`standards-${requirementsTarget ?? "first"}`}
              initialTargetId={requirementsTarget}
              onSaved={() =>
                setRequirementsRevision((current) => ({
                  ...current,
                  standards: current.standards + 1,
                }))
              }
              title="Room-type material standards"
              targetLabel="Room type"
              description="Default materials applied to rooms of the selected accommodation type. Saving configuration does not change stock."
              targets={accommodationTypeTargets}
              materials={materials}
              canConfigure={canConfigure}
              loadRequirements={getAccommodationTypeMaterialStandards}
              saveRequirements={replaceAccommodationTypeMaterialStandards}
            />
          ) : (
            <RequirementsPanel
              key={`additions-${requirementsTarget ?? "first"}`}
              initialTargetId={requirementsTarget}
              onSaved={() =>
                setRequirementsRevision((current) => ({
                  ...current,
                  additions: current.additions + 1,
                }))
              }
              title="Physical-unit material additions"
              targetLabel="Room"
              description="Extra materials for the selected physical unit. Saving configuration does not change stock."
              targets={accommodationUnitTargets}
              materials={materials}
              canConfigure={canConfigure}
              loadRequirements={getAccommodationUnitMaterialAdditions}
              saveRequirements={replaceAccommodationUnitMaterialAdditions}
            />
          )}
        </Dialog>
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

function TaskTypeList({
  taskTypes,
  canConfigure,
  onEdit,
  compact = false,
}: {
  taskTypes: HousekeepingTaskType[];
  canConfigure: boolean;
  onEdit: (taskType: HousekeepingTaskType) => void;
  compact?: boolean;
}) {
  return taskTypes.length ? (
    <ul className="divide-y divide-border-soft" aria-label="Task types">
      {taskTypes.map((taskType) => (
        <li
          key={taskType.id}
          className="flex min-h-14 flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"
        >
          <div className="min-w-0 flex-1 basis-36">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className="break-words text-sm font-medium">{taskType.name}</p>
              <StatusBadge tone={taskType.isActive ? "success" : "neutral"}>
                {taskType.isActive ? "Active" : "Inactive"}
              </StatusBadge>
            </div>
            <p className="mt-1 break-words text-xs leading-5 text-muted-foreground">
              {!compact && (
                <>
                  {taskType.code} · {taskType.defaultPriority} priority ·{" "}
                </>
              )}
              {taskType.materials.length} task-specific{" "}
              {taskType.materials.length === 1 ? "material" : "materials"}
              {" · "}
              {taskType.includeRoomMaterials
                ? "Includes room materials"
                : "Does not include room materials"}
            </p>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {canConfigure && (
              <ActionButton
                action="edit"
                size="sm"
                onClick={() => onEdit(taskType)}
              >
                Edit
              </ActionButton>
            )}
          </div>
        </li>
      ))}
    </ul>
  ) : (
    <EmptyState
      title="No task types"
      description="No task types match this view."
    />
  );
}

function TaskTypesManagement({
  taskTypes,
  canConfigure,
  onClose,
  onCreate,
  onEdit,
}: {
  taskTypes: HousekeepingTaskType[];
  canConfigure: boolean;
  onClose: () => void;
  onCreate: () => void;
  onEdit: (taskType: HousekeepingTaskType) => void;
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const filtered = taskTypes.filter(
    (item) =>
      (status === "all" || item.isActive === (status === "active")) &&
      `${item.name} ${item.code}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const totalPages = Math.ceil(filtered.length / 5);
  const currentPage = Math.min(page, Math.max(1, totalPages));
  const visible = filtered.slice((currentPage - 1) * 5, currentPage * 5);
  return (
    <Dialog
      title="Task types"
      size="lg"
      onClose={onClose}
      footer={
        <div className="flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <div className="mb-4 flex flex-wrap gap-3">
        <Input
          aria-label="Search task types"
          placeholder="Search name or code"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          className="min-w-0 flex-1"
        />
        <select
          aria-label="Task type status"
          className={selectClass + " sm:w-auto"}
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        {canConfigure && (
          <Button size="sm" onClick={onCreate}>
            Add task type
          </Button>
        )}
      </div>
      <TaskTypeList
        taskTypes={visible}
        canConfigure={canConfigure}
        onEdit={onEdit}
      />
      <TablePagination
        pageSize={5}
        page={currentPage}
        totalPages={totalPages}
        total={filtered.length}
        count={visible.length}
        onPageChange={setPage}
      />
    </Dialog>
  );
}

type SavedRequirements =
  AccommodationTypeMaterialStandards | AccommodationUnitMaterialAdditions;
type RequirementsPreview =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; materials: SavedRequirements["materials"] };

type RequirementsListProps = {
  title: string;
  targets: Array<{ id: string; label: string }>;
  targetLabel: string;
  onManage: (targetId?: string) => void;
  canConfigure: boolean;
  loadRequirements: (id: string) => Promise<SavedRequirements>;
  refreshVersion: number;
};

function RequirementsOverview({
  description,
  editorOpen,
  ...props
}: RequirementsListProps & { description: string; editorOpen: boolean }) {
  const [managementOpen, setManagementOpen] = useState(false);
  return (
    <>
      <Card
        title={props.title}
        action={
          props.canConfigure ? (
            <Button
              size="sm"
              aria-label={`Configure ${props.title.toLowerCase()}`}
              disabled={!props.targets.length}
              onClick={() => props.onManage()}
            >
              Configure requirements
            </Button>
          ) : undefined
        }
        className="flex flex-col [&>header]:min-h-16 [&>header]:flex-wrap"
        bodyClassName="flex flex-col gap-4"
      >
        <p className="text-sm leading-6 text-muted-foreground">{description}</p>
        <RequirementsList {...props} pageSize={5} paginate={false} />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-soft pt-3">
          <p className="text-xs text-muted-foreground">
            {Math.min(5, props.targets.length)} of {props.targets.length} shown
          </p>
          <Button
            size="sm"
            variant="ghost"
            aria-label={`View all ${props.title.toLowerCase()}`}
            onClick={() => setManagementOpen(true)}
          >
            View all ({props.targets.length})
          </Button>
        </div>
      </Card>
      {managementOpen && !editorOpen && (
        <RequirementsManagement
          {...props}
          onClose={() => setManagementOpen(false)}
        />
      )}
    </>
  );
}

function RequirementsManagement({
  onClose,
  ...props
}: RequirementsListProps & { onClose: () => void }) {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const targets = useMemo(
    () =>
      props.targets.filter((target) =>
        target.label.toLowerCase().includes(search.toLowerCase()),
      ),
    [props.targets, search],
  );
  return (
    <Dialog
      title={`All ${props.title.toLowerCase()}`}
      size="lg"
      onClose={onClose}
      footer={
        <div className="flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <Input
        className="mb-4"
        aria-label="Search rooms"
        placeholder="Search room name or code"
        value={searchInput}
        onChange={(event) => setSearchInput(event.target.value)}
      />
      <RequirementsList
        key={search}
        {...props}
        targets={targets}
        pageSize={5}
        paginate
      />
    </Dialog>
  );
}

function RequirementsList({
  title,
  targets,
  targetLabel,
  onManage,
  canConfigure,
  loadRequirements,
  refreshVersion,
  pageSize,
  paginate,
}: RequirementsListProps & { pageSize: number; paginate: boolean }) {
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [previews, setPreviews] = useState<Record<string, RequirementsPreview>>(
    {},
  );
  const totalPages = Math.ceil(targets.length / pageSize);
  const currentPage = Math.min(page, Math.max(1, totalPages));
  const visible = targets.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  useEffect(() => {
    let active = true;
    const currentTargets = targets.slice(
      (currentPage - 1) * pageSize,
      currentPage * pageSize,
    );
    setPreviews(
      Object.fromEntries(
        currentTargets.map((target) => [target.id, { status: "loading" }]),
      ),
    );
    // Read only this preview or management page.
    for (const target of currentTargets) {
      void loadRequirements(target.id)
        .then((result) => {
          if (active)
            setPreviews((current) => ({
              ...current,
              [target.id]: { status: "ready", materials: result.materials },
            }));
        })
        .catch(() => {
          if (active)
            setPreviews((current) => ({
              ...current,
              [target.id]: { status: "error" },
            }));
        });
    }
    return () => {
      active = false;
    };
  }, [
    targets,
    currentPage,
    loadRequirements,
    refreshVersion,
    reload,
    pageSize,
  ]);

  return (
    <>
      {visible.length ? (
        <ul aria-label={title} className="divide-y divide-border-soft">
          {visible.map((target) => {
            const preview = previews[target.id];
            return (
              <li
                key={target.id}
                className="flex items-start gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  <h4 className="break-words text-sm font-medium">
                    {target.label}
                  </h4>
                  {!preview || preview.status === "loading" ? (
                    <p role="status" className="text-xs text-muted-foreground">
                      Loading requirements…
                    </p>
                  ) : preview.status === "error" ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <p role="alert" className="text-xs text-destructive">
                        Requirements unavailable.
                      </p>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setReload((value) => value + 1)}
                      >
                        Retry
                      </Button>
                    </div>
                  ) : preview.materials.length ? (
                    <p className="mt-1 line-clamp-2 break-words text-xs leading-5 text-muted-foreground">
                      {preview.materials
                        .slice(0, 3)
                        .map(
                          ({ material, quantity }) =>
                            `${material.name} × ${quantity} ${material.unit.symbol ?? material.unit.code}`,
                        )
                        .join(" · ")}
                      {preview.materials.length > 3 &&
                        ` · +${preview.materials.length - 3} more`}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      No requirements configured
                    </p>
                  )}
                </div>
                <ActionButton
                  action={canConfigure ? "edit" : "view"}
                  size="sm"
                  aria-label={`${canConfigure ? "Edit" : "View"} requirements for ${target.label}`}
                  onClick={() => onManage(target.id)}
                >
                  {canConfigure ? "Edit requirements" : "View requirements"}
                </ActionButton>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          No {targetLabel} available.
        </p>
      )}
      {paginate && targets.length > pageSize && (
        <TablePagination
          pageSize={pageSize}
          page={currentPage}
          totalPages={totalPages}
          total={targets.length}
          count={visible.length}
          onPageChange={setPage}
        />
      )}
    </>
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
            <div className="max-h-72 space-y-2 overflow-y-auto pr-2">
              {lines.map((line, index) => (
                <div
                  key={index}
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
  initialTargetId,
  onSaved,
  targetLabel,
  description,
  targets,
  materials,
  canConfigure,
  loadRequirements,
  saveRequirements,
}: {
  title: string;
  initialTargetId?: string;
  onSaved: () => void;
  targetLabel: string;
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
  const [targetId, setTargetId] = useState(
    initialTargetId ?? targets[0]?.id ?? "",
  );
  const [lines, setLines] = useState<Requirement[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [requirementsLoaded, setRequirementsLoaded] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!targetId) return;
    let active = true;
    setLoading(true);
    setRequirementsLoaded(false);
    setError(null);
    setNotice(null);
    void loadRequirements(targetId)
      .then((result) => {
        if (!active) return;
        setLines(
          result.materials.map(({ material, quantity }) => ({
            materialId: material.id,
            quantity,
          })),
        );
        setRequirementsLoaded(true);
      })
      .catch(() => {
        if (active)
          setError("Requirements could not be loaded. Please try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadRequirements, targetId, reload]);

  async function save() {
    if (!targetId || !requirementsLoaded || saving) return;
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
      onSaved();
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
    <section aria-label={title}>
      <p className="mb-4 text-sm text-muted-foreground">{description}</p>
      {!targets.length ? (
        <EmptyState
          title="No active rooms"
          description="Create an active accommodation record before configuring requirements."
        />
      ) : (
        <>
          <Field label={targetLabel}>
            <select
              value={targetId}
              disabled={saving}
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
              {!requirementsLoaded && (
                <Button
                  className="ml-3"
                  variant="secondary"
                  size="sm"
                  onClick={() => setReload((value) => value + 1)}
                >
                  Retry
                </Button>
              )}
            </p>
          )}
          {loading ? (
            <p className="py-8 text-sm text-muted-foreground">
              Loading requirements…
            </p>
          ) : requirementsLoaded ? (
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
                <div
                  className="max-h-72 space-y-2 overflow-y-auto pr-2"
                  role="region"
                  aria-label="Requirement materials"
                  tabIndex={0}
                >
                  {lines.map((line, index) => (
                    <div
                      key={index}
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
          ) : null}
        </>
      )}
    </section>
  );
}
