import { afterEach, describe, expect, it, vi } from "vitest";
import { getAccommodationUnit } from "@/lib/accommodations/accommodations-api";
import { permissions } from "@/lib/auth/permissions";
import {
  createHousekeepingMaterialUnit,
  claimHousekeepingTask,
  getHousekeepingTask,
  getHousekeepingRoomInventory,
  getHousekeepingMaterial,
  getHousekeepingMaterialMovement,
  getHousekeepingMaterialUnit,
  listHousekeepingMaterialUnits,
  updateHousekeepingMaterialUnit,
  parseHousekeepingMaterialUnit,
  parseHousekeepingMaterialUnitList,
  createHousekeepingTaskType,
  getHousekeepingTaskType,
  listHousekeepingTaskTypes,
  updateHousekeepingTaskType,
  replaceHousekeepingTaskTypeMaterials,
  parseHousekeepingTaskType,
  parseHousekeepingTaskTypeList,
  getAccommodationTypeMaterialStandards,
  replaceAccommodationTypeMaterialStandards,
  getAccommodationUnitMaterialAdditions,
  replaceAccommodationUnitMaterialAdditions,
  parseAccommodationTypeMaterialStandards,
  parseAccommodationUnitMaterialAdditions,
  assignHousekeepingTask,
  cancelHousekeepingTask,
  completeHousekeepingTask,
  createHousekeepingMaterial,
  createHousekeepingTask,
  issueHousekeepingMaterials,
  listHousekeepingAssignees,
  listHousekeepingMaterialMovements,
  listHousekeepingMaterialHoldings,
  listHousekeepingMaterials,
  parseHousekeepingMaterialMovement,
  returnHousekeepingMaterials,
  listHousekeepingTasks,
  parseHousekeepingMaterial,
  parseHousekeepingTask,
  previewHousekeepingTaskCompletion,
  previewStartHousekeepingTask,
  replaceHousekeepingTaskMaterials,
  amendHousekeepingTaskRequirements,
  startHousekeepingTask,
  stockInHousekeepingMaterials,
  adjustHousekeepingMaterials,
  consumeHousekeepingMaterials,
  disposeHousekeepingMaterials,
  transferHousekeepingMaterials,
  updateHousekeepingMaterial,
  type HousekeepingTaskDispositionInput,
} from "@/lib/housekeeping";
import { parseStayReadiness } from "@/lib/reservations/reservations-api";

const task = {
  id: "task-1",
  version: 1,
  source: "MANUAL",
  status: "PENDING",
  priority: "NORMAL",
  taskType: { id: "task-type-1", code: "GENERAL", name: "General" },
  materials: [],
  roomMaterialTargets: [],
  roomInspections: [],
  dispositions: [],
  notes: null,
  cancellationReason: null,
  accommodationUnit: {
    id: "unit-1",
    code: "VILLA-01",
    name: "Villa 1",
    status: "ACTIVE",
    accommodationType: { id: "type-1", name: "Villa" },
  },
  reservation: null,
  assignedTo: null,
  needsReassignment: false,
  createdBy: {
    id: "user-1",
    firstName: "A",
    lastName: "User",
    role: "MANAGER",
  },
  startedAt: null,
  startedBy: null,
  completedAt: null,
  completedBy: null,
  cancelledAt: null,
  cancelledBy: null,
  createdAt: "2026-09-27T00:00:00.000Z",
  updatedAt: "2026-09-27T00:00:00.000Z",
};

const material = {
  id: "material-1",
  sku: "TOWEL-001",
  name: "Bath towel",
  description: "White cotton towel",
  kind: "REUSABLE",
  unit: {
    id: "material-unit-1",
    code: "PIECE",
    symbol: "pc",
    isActive: true,
  },
  lowStockThreshold: "5",
  onHandQuantity: "12",
  inUseQuantity: "2",
  holdings: [
    {
      id: "holding-1",
      originMovementId: "movement-1",
      quantity: "2",
      location: "ROOM",
      accommodationUnitId: "unit-1",
      accommodationUnit: { id: "unit-1", code: "VILLA-01", name: "Villa 1" },
      housekeepingTaskId: "task-1",
    },
  ],
  stockState: "IN_STOCK",
  status: "ACTIVE",
  createdAt: "2026-09-27T00:00:00.000Z",
  updatedAt: "2026-09-27T00:00:00.000Z",
};

const catalogUnit = {
  id: material.unit.id,
  code: material.unit.code,
  symbol: material.unit.symbol,
};

const movement = {
  id: "movement-1",
  type: "ISSUE",
  housekeepingTaskId: "task-1",
  sourceMovementId: null,
  reference: "HK-001",
  reason: null,
  createdBy: task.createdBy,
  lines: [
    {
      id: "movement-line-1",
      material: {
        id: material.id,
        sku: material.sku,
        name: material.name,
        kind: material.kind,
        unit: catalogUnit,
      },
      quantity: "2",
      beforeQuantity: "12",
      afterQuantity: "10",
      beforeInUseQuantity: "0",
      afterInUseQuantity: "2",
      sourceHolding: null,
      destinationHolding: {
        id: "holding-1",
        originMovementId: "movement-1",
        location: "ROOM",
        accommodationUnitId: "unit-1",
        accommodationUnit: {
          id: "unit-1",
          code: "VILLA-01",
          name: "Villa 1",
        },
        housekeepingTaskId: "task-1",
      },
    },
  ],
  createdAt: "2026-09-27T00:00:00.000Z",
};

const pagination = { page: 1, limit: 20, total: 1, totalPages: 1 };
const materialUnit = {
  ...material.unit,
  createdAt: material.createdAt,
  updatedAt: material.updatedAt,
};
const requirement = {
  material: { ...movement.lines[0]!.material, unit: catalogUnit },
  quantity: "4.125",
};
const taskType = {
  ...task.taskType,
  description: null,
  defaultPriority: "NORMAL",
  includeRoomMaterials: false,
  isActive: true,
  isSystem: true,
  materials: [requirement],
  createdAt: task.createdAt,
  updatedAt: task.updatedAt,
};
const standard = {
  accommodationTypeId: "type-1",
  materials: [{ ...requirement, unit: catalogUnit }],
};
const addition = {
  accommodationUnitId: "unit-1",
  materials: [{ ...requirement, unit: null }],
};

afterEach(() => vi.unstubAllGlobals());

describe("housekeeping foundation", () => {
  it("exposes the independent configure permission", () => {
    expect(permissions.housekeepingConfigure).toBe("housekeeping:configure");
  });

  it("loads individual tasks, materials, movements and claims through the proxy", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(task))
      .mockResolvedValueOnce(jsonResponse(material))
      .mockResolvedValueOnce(jsonResponse(movement))
      .mockResolvedValueOnce(jsonResponse(task));
    vi.stubGlobal("fetch", fetchMock);
    await getHousekeepingTask("task/1");
    await getHousekeepingMaterial("material/1");
    await getHousekeepingMaterialMovement("movement/1");
    await claimHousekeepingTask("task/1");
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/backend/housekeeping/tasks/task%2F1",
      "/api/backend/housekeeping/materials/material%2F1",
      "/api/backend/housekeeping/material-movements/movement%2F1",
      "/api/backend/housekeeping/tasks/task%2F1/claim",
    ]);
    expect(fetchMock.mock.calls[3]?.[1]?.method).toBe("POST");
    expect(fetchMock.mock.calls[3]?.[1]?.body).toBeUndefined();
  });

  it("loads and manages material units including inactive results and nullable symbols", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          data: [{ ...materialUnit, isActive: false }],
          pagination,
        }),
      )
      .mockResolvedValueOnce(jsonResponse(materialUnit))
      .mockResolvedValueOnce(jsonResponse(materialUnit, 201))
      .mockResolvedValueOnce(
        jsonResponse({ ...materialUnit, symbol: null, isActive: false }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const result = await listHousekeepingMaterialUnits({
      search: " piece ",
      isActive: false,
      page: 1,
      limit: 20,
    });
    await getHousekeepingMaterialUnit("unit/1");
    const input = { code: "PIECE", symbol: "pc" };
    await createHousekeepingMaterialUnit(input);
    const update = { symbol: null, isActive: false };
    const updated = await updateHousekeepingMaterialUnit("unit/1", update);
    expect(result.data[0]?.isActive).toBe(false);
    expect(result.pagination).toEqual(pagination);
    expect(updated.symbol).toBeNull();
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/backend/housekeeping/material-units?search=piece&isActive=false&page=1&limit=20",
      "/api/backend/housekeeping/material-units/unit%2F1",
      "/api/backend/housekeeping/material-units",
      "/api/backend/housekeeping/material-units/unit%2F1",
    ]);
    expect(
      fetchMock.mock.calls
        .slice(2)
        .map(([, options]) => [options.method, JSON.parse(options.body)]),
    ).toEqual([
      ["POST", input],
      ["PATCH", update],
    ]);
  });

  it("accepts material units without optional timestamps", () => {
    expect(
      parseHousekeepingMaterialUnit({
        ...materialUnit,
        createdAt: undefined,
        updatedAt: undefined,
      }),
    ).toEqual({
      id: materialUnit.id,
      code: materialUnit.code,
      symbol: materialUnit.symbol,
      isActive: materialUnit.isActive,
    });
  });

  it("loads, manages and replaces task-type material templates", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ data: [taskType], pagination }))
      .mockResolvedValueOnce(jsonResponse(taskType))
      .mockResolvedValueOnce(jsonResponse(taskType, 201))
      .mockResolvedValueOnce(jsonResponse({ ...taskType, isActive: false }))
      .mockResolvedValueOnce(jsonResponse(taskType))
      .mockResolvedValueOnce(jsonResponse({ ...taskType, materials: [] }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await listHousekeepingTaskTypes({
      isActive: false,
      page: 1,
      limit: 20,
    });
    await getHousekeepingTaskType("type/1");
    const input = {
      code: "GENERAL",
      name: "General",
      description: null,
      defaultPriority: "HIGH" as const,
      includeRoomMaterials: true,
    };
    await createHousekeepingTaskType(input);
    const update = {
      name: "General work",
      description: null,
      defaultPriority: "LOW" as const,
      includeRoomMaterials: false,
      isActive: false,
    };
    await updateHousekeepingTaskType("type/1", update);
    const template = {
      materials: [{ materialId: material.id, quantity: "4.125" }],
    };
    await replaceHousekeepingTaskTypeMaterials("type/1", template);
    const cleared = await replaceHousekeepingTaskTypeMaterials("type/1", {
      materials: [],
    });
    expect(result.data[0]?.materials[0]?.quantity).toBe("4.125");
    expect(result.data[0]?.materials[0]?.material.unit).toEqual(catalogUnit);
    expect(result.pagination).toEqual(pagination);
    expect(cleared.materials).toEqual([]);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/backend/housekeeping/task-types?isActive=false&page=1&limit=20",
      "/api/backend/housekeeping/task-types/type%2F1",
      "/api/backend/housekeeping/task-types",
      "/api/backend/housekeeping/task-types/type%2F1",
      "/api/backend/housekeeping/task-types/type%2F1/materials",
      "/api/backend/housekeeping/task-types/type%2F1/materials",
    ]);
    expect(
      fetchMock.mock.calls
        .slice(2)
        .map(([, options]) => [options.method, JSON.parse(options.body)]),
    ).toEqual([
      ["POST", input],
      ["PATCH", update],
      ["PUT", template],
      ["PUT", { materials: [] }],
    ]);
  });

  it("reads and replaces room standards and additions without converting quantities", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(standard))
      .mockResolvedValueOnce(jsonResponse(standard))
      .mockResolvedValueOnce(jsonResponse(addition))
      .mockResolvedValueOnce(jsonResponse({ ...addition, materials: [] }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await getAccommodationTypeMaterialStandards("type/1");
    const input = {
      materials: [{ materialId: material.id, quantity: "4.125" }],
    };
    await replaceAccommodationTypeMaterialStandards("type/1", input);
    const additions = await getAccommodationUnitMaterialAdditions("room/1");
    await replaceAccommodationUnitMaterialAdditions("room/1", {
      materials: [],
    });
    expect(result.materials[0]?.quantity).toBe("4.125");
    expect(result.materials[0]?.unit).toEqual(catalogUnit);
    expect(additions.materials[0]?.unit).toBeNull();
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/backend/accommodation-types/type%2F1/material-standards",
      "/api/backend/accommodation-types/type%2F1/material-standards",
      "/api/backend/accommodation-units/room%2F1/material-additions",
      "/api/backend/accommodation-units/room%2F1/material-additions",
    ]);
    expect(fetchMock.mock.calls[1]?.[1]?.method).toBe("PUT");
    expect(JSON.parse(fetchMock.mock.calls[1]?.[1]?.body)).toEqual(input);
    expect(fetchMock.mock.calls[3]?.[1]?.method).toBe("PUT");
    expect(JSON.parse(fetchMock.mock.calls[3]?.[1]?.body)).toEqual({
      materials: [],
    });
  });

  it("sends every completion disposition and preserves returned history", async () => {
    const dispositions: HousekeepingTaskDispositionInput[] = [
      { sourceHoldingId: "holding-1", type: "CONSUME", quantity: "1.125" },
      { sourceHoldingId: "holding-2", type: "RETURN_TO_STOCK", quantity: "2" },
      { sourceHoldingId: "holding-3", type: "KEEP_IN_ROOM", quantity: "3" },
      {
        sourceHoldingId: "holding-4",
        type: "TRANSFER",
        quantity: "4",
        destinationLocation: "LAUNDRY",
      },
      {
        sourceHoldingId: "holding-5",
        type: "DISPOSE",
        quantity: "5",
        reason: "Damaged",
      },
      {
        sourceHoldingId: "holding-6",
        type: "TRANSFER",
        quantity: "6",
        destinationLocation: "MAINTENANCE",
      },
    ];
    const history = dispositions.map((item, index) => ({
      ...item,
      id: `disposition-${index}`,
      materialId: material.id,
      destinationLocation:
        item.type === "TRANSFER"
          ? item.destinationLocation
          : item.type === "KEEP_IN_ROOM"
            ? "ROOM"
            : null,
      reason: item.reason ?? null,
      createdByUserId: task.createdBy.id,
      createdAt: task.createdAt,
    }));
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ ...task, status: "COMPLETED", dispositions: history }),
      )
      .mockResolvedValueOnce(jsonResponse(task));
    vi.stubGlobal("fetch", fetchMock);
    const result = await completeHousekeepingTask("task/1", {
      operationKey: "00000000-0000-0000-0000-000000000001",
      expectedVersion: 1,
      dispositions,
    });
    await completeHousekeepingTask("task/1", {
      operationKey: "00000000-0000-0000-0000-000000000002",
      expectedVersion: 1,
      dispositions: [],
    });
    expect(result.dispositions).toEqual(history);
    expect(result.dispositions[0]?.quantity).toBe("1.125");
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "/api/backend/housekeeping/tasks/task%2F1/complete",
    );
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe("POST");
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1]?.body)).toEqual({
      operationKey: "00000000-0000-0000-0000-000000000001",
      expectedVersion: 1,
      dispositions,
    });
    expect(JSON.parse(fetchMock.mock.calls[1]?.[1]?.body)).toEqual({
      operationKey: "00000000-0000-0000-0000-000000000002",
      expectedVersion: 1,
      dispositions: [],
    });
    expect(
      parseHousekeepingTask({ ...task, taskType: null }).taskType,
    ).toBeNull();
  });

  it.each([
    [
      "missing task type",
      () => parseHousekeepingTask({ ...task, taskType: undefined }),
    ],
    [
      "malformed task type",
      () => parseHousekeepingTask({ ...task, taskType: { id: "type-1" } }),
    ],
    [
      "missing dispositions",
      () => parseHousekeepingTask({ ...task, dispositions: undefined }),
    ],
    [
      "malformed disposition",
      () => parseHousekeepingTask({ ...task, dispositions: [{}] }),
    ],
    [
      "retired material unit",
      () =>
        parseHousekeepingMaterial({
          ...material,
          unit: undefined,
          unitOfMeasure: "piece",
        }),
    ],
    [
      "missing unit active state",
      () => parseHousekeepingMaterial({ ...material, unit: catalogUnit }),
    ],
    [
      "malformed unit symbol",
      () => parseHousekeepingMaterialUnit({ ...materialUnit, symbol: 1 }),
    ],
    [
      "malformed unit timestamp",
      () => parseHousekeepingMaterialUnit({ ...materialUnit, updatedAt: 1 }),
    ],
    [
      "missing unit pagination",
      () => parseHousekeepingMaterialUnitList({ data: [materialUnit] }),
    ],
    [
      "malformed task-type priority",
      () =>
        parseHousekeepingTaskType({ ...taskType, defaultPriority: "INVALID" }),
    ],
    [
      "missing task-type active state",
      () => parseHousekeepingTaskType({ ...taskType, isActive: undefined }),
    ],
    [
      "missing task-type pagination",
      () => parseHousekeepingTaskTypeList({ data: [taskType] }),
    ],
    [
      "numeric template quantity",
      () =>
        parseHousekeepingTaskType({
          ...taskType,
          materials: [{ ...requirement, quantity: 4 }],
        }),
    ],
    [
      "zero template quantity",
      () =>
        parseHousekeepingTaskType({
          ...taskType,
          materials: [{ ...requirement, quantity: "0.000" }],
        }),
    ],
    [
      "malformed template unit",
      () =>
        parseHousekeepingTaskType({
          ...taskType,
          materials: [
            {
              ...requirement,
              material: {
                ...requirement.material,
                unit: { ...catalogUnit, symbol: undefined },
              },
            },
          ],
        }),
    ],
    [
      "missing standards parent",
      () =>
        parseAccommodationTypeMaterialStandards({
          ...standard,
          accommodationTypeId: undefined,
        }),
    ],
    [
      "missing standard unit",
      () =>
        parseAccommodationTypeMaterialStandards({
          ...standard,
          materials: [requirement],
        }),
    ],
    [
      "malformed additions",
      () =>
        parseAccommodationUnitMaterialAdditions({
          ...addition,
          materials: [null],
        }),
    ],
    [
      "missing additions parent",
      () =>
        parseAccommodationUnitMaterialAdditions({
          ...addition,
          accommodationUnitId: undefined,
        }),
    ],
    [
      "malformed movement unit",
      () =>
        parseHousekeepingMaterialMovement({
          ...movement,
          lines: [
            {
              ...movement.lines[0],
              material: {
                ...movement.lines[0]!.material,
                unit: { ...catalogUnit, symbol: 1 },
              },
            },
          ],
        }),
    ],
  ])("rejects %s at the boundary", (_name, parse) => {
    expect(parse).toThrow("Something went wrong. Try again.");
  });

  it.each([
    { type: "ISSUE" },
    { quantity: 1 },
    { destinationLocation: ["ROOM"] },
    { destinationLocation: "WAREHOUSE" },
    { reason: {} },
    { createdByUserId: undefined },
    { createdAt: undefined },
  ])("rejects malformed disposition fields: %j", (override) => {
    expect(() =>
      parseHousekeepingTask({
        ...task,
        dispositions: [
          {
            id: "disposition-1",
            sourceHoldingId: "holding-1",
            materialId: material.id,
            type: "KEEP_IN_ROOM",
            quantity: "2.000",
            destinationLocation: "ROOM",
            reason: null,
            createdByUserId: task.createdBy.id,
            createdAt: task.createdAt,
            ...override,
          },
        ],
      }),
    ).toThrow("Something went wrong. Try again.");
  });

  it("preserves server conflicts, identifiers and request IDs", async () => {
    const response = jsonResponse(
      {
        statusCode: 409,
        message: "Material is inactive",
        code: "MATERIAL_INACTIVE",
        assignmentIds: ["holding-1"],
      },
      409,
    );
    response.headers.set("x-request-id", "request-1");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
    await expect(
      replaceHousekeepingTaskTypeMaterials("type-1", { materials: [] }),
    ).rejects.toMatchObject({
      status: 409,
      message: "Material is inactive",
      requestId: "request-1",
      body: { code: "MATERIAL_INACTIVE", assignmentIds: ["holding-1"] },
    });
  });

  it("validates a live-shaped task and sends supported list filters", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        data: [task],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await listHousekeepingTasks({
      status: "PENDING",
      priority: "NORMAL",
      taskTypeId: "task-type-1",
      page: 1,
      limit: 20,
    });

    expect(response.data[0]?.accommodationUnit.code).toBe("VILLA-01");
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "/api/backend/housekeeping/tasks?status=PENDING&priority=NORMAL&taskTypeId=task-type-1&page=1&limit=20",
    );
  });

  it("rejects a malformed housekeeping task response", () => {
    expect(() =>
      parseHousekeepingTask({ ...task, priority: "IMMEDIATE" }),
    ).toThrow("Something went wrong. Try again.");
  });

  it("loads eligible HRIS staff profiles for task assignment", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        data: [
          {
            id: "staff-1",
            employeeNumber: "MM-001",
            firstName: "A",
            lastName: "Staff",
            department: { id: "department-1", name: "Housekeeping" },
            jobTitle: { id: "title-1", name: "Attendant" },
            openTaskCount: 2,
            currentShift: null,
            availabilityWarnings: ["DAY_OFF"],
          },
        ],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await listHousekeepingAssignees({
      page: 1,
      limit: 20,
      departmentId: "department-1",
    });

    expect(result.data[0]?.availabilityWarnings).toEqual(["DAY_OFF"]);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "/api/backend/housekeeping/assignees?page=1&limit=20&departmentId=department-1",
    );
  });

  it("sends the documented task lifecycle payloads to their dedicated routes", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(task, 201))
      .mockResolvedValueOnce(
        jsonResponse({
          ...task,
          assignedTo: {
            id: "staff-1",
            employeeNumber: "MM-001",
            firstName: "A",
            lastName: "Staff",
            department: { id: "department-1", name: "Housekeeping" },
            jobTitle: { id: "title-1", name: "Attendant" },
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          ...task,
          status: "IN_PROGRESS",
          assignedTo: {
            id: "staff-1",
            employeeNumber: "MM-001",
            firstName: "A",
            lastName: "Staff",
            department: { id: "department-1", name: "Housekeeping" },
            jobTitle: { id: "title-1", name: "Attendant" },
          },
          startedAt: "2026-09-27T01:00:00.000Z",
          startedBy: task.createdBy,
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          ...task,
          status: "COMPLETED",
          completedAt: "2026-09-27T02:00:00.000Z",
          completedBy: task.createdBy,
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          ...task,
          status: "CANCELLED",
          cancellationReason: "Duplicate task",
          cancelledAt: "2026-09-27T02:00:00.000Z",
          cancelledBy: task.createdBy,
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    await createHousekeepingTask({
      accommodationUnitId: "unit-1",
      taskTypeId: "task-type-1",
      priority: "HIGH",
      notes: "Refresh rooms",
    });
    await assignHousekeepingTask("task-1", { assignedToStaffId: "staff-1" });
    await startHousekeepingTask("task-1", {
      operationKey: "00000000-0000-0000-0000-000000000003",
      expectedVersion: 1,
      inspection: [],
    });
    await completeHousekeepingTask("task-1", {
      operationKey: "00000000-0000-0000-0000-000000000004",
      expectedVersion: 2,
      dispositions: [],
    });
    await cancelHousekeepingTask("task-1", {
      operationKey: "00000000-0000-0000-0000-000000000005",
      expectedVersion: 3,
      reason: "Duplicate task",
      dispositions: [],
    });

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/backend/housekeeping/tasks",
      "/api/backend/housekeeping/tasks/task-1/assignee",
      "/api/backend/housekeeping/tasks/task-1/start",
      "/api/backend/housekeeping/tasks/task-1/complete",
      "/api/backend/housekeeping/tasks/task-1/cancel",
    ]);
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({
      accommodationUnitId: "unit-1",
      taskTypeId: "task-type-1",
      priority: "HIGH",
      notes: "Refresh rooms",
    });
    expect(JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body))).toEqual({
      assignedToStaffId: "staff-1",
    });
    expect(JSON.parse(String(fetchMock.mock.calls[2]?.[1]?.body))).toEqual({
      operationKey: "00000000-0000-0000-0000-000000000003",
      expectedVersion: 1,
      inspection: [],
    });
    expect(JSON.parse(String(fetchMock.mock.calls[3]?.[1]?.body))).toEqual({
      operationKey: "00000000-0000-0000-0000-000000000004",
      expectedVersion: 2,
      dispositions: [],
    });
    expect(JSON.parse(String(fetchMock.mock.calls[4]?.[1]?.body))).toEqual({
      reason: "Duplicate task",
      operationKey: "00000000-0000-0000-0000-000000000005",
      expectedVersion: 3,
      dispositions: [],
    });
  });

  it("uses the task snapshot, preview, holdings, and room inventory contracts", async () => {
    const previewMaterial = { ...material, isActive: true };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          taskId: "task-1",
          version: 1,
          status: "PENDING",
          canStart: true,
          requiresInspection: false,
          blockers: [],
          materials: [
            {
              material: previewMaterial,
              required: "1",
              available: "2",
              shortage: "0",
              issueQuantity: "1",
            },
          ],
          roomTargets: [],
          roomHoldings: [],
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          taskId: "task-1",
          version: 2,
          status: "IN_PROGRESS",
          canComplete: true,
          blockers: [],
          outstandingHoldings: [
            {
              id: "holding-1",
              material: previewMaterial,
              quantity: "1",
              location: "ROOM",
              accommodationUnitId: "unit-1",
              housekeepingTaskId: "task-1",
            },
          ],
        }),
      )
      .mockResolvedValueOnce(jsonResponse(task))
      .mockResolvedValueOnce(jsonResponse(task))
      .mockResolvedValueOnce(
        jsonResponse({
          accommodationUnit: task.accommodationUnit,
          materials: [
            {
              material: previewMaterial,
              standardQuantity: "1",
              additionQuantity: "0",
              targetQuantity: "1",
              roomQuantity: "1",
              shortage: "0",
              excess: "0",
              holdings: [],
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: [],
          pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    await previewStartHousekeepingTask("task-1");
    await previewHousekeepingTaskCompletion("task-1");
    await replaceHousekeepingTaskMaterials("task-1", {
      materials: [{ materialId: material.id, quantity: "1" }],
    });
    await amendHousekeepingTaskRequirements("task-1", {
      materials: [],
      reason: "Remove unavailable supply",
      expectedVersion: 1,
    });
    await getHousekeepingRoomInventory("unit-1");
    await listHousekeepingMaterialHoldings({
      housekeepingTaskId: "task-1",
      page: 1,
      limit: 20,
    });

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/backend/housekeeping/tasks/task-1/start-preview",
      "/api/backend/housekeeping/tasks/task-1/completion-preview",
      "/api/backend/housekeeping/tasks/task-1/materials",
      "/api/backend/housekeeping/tasks/task-1/requirements",
      "/api/backend/housekeeping/rooms/unit-1/inventory",
      "/api/backend/housekeeping/material-holdings?housekeepingTaskId=task-1&page=1&limit=20",
    ]);
    expect(JSON.parse(String(fetchMock.mock.calls[2]?.[1]?.body))).toEqual({
      materials: [{ materialId: material.id, quantity: "1" }],
    });
    expect(JSON.parse(String(fetchMock.mock.calls[3]?.[1]?.body))).toEqual({
      materials: [],
      reason: "Remove unavailable supply",
      expectedVersion: 1,
    });
  });

  it("accepts unit cleanliness and its optional open task summary", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          id: "unit-1",
          code: "VILLA-01",
          name: "Villa 1",
          description: null,
          status: "ACTIVE",
          housekeepingStatus: "DIRTY",
          housekeepingTask: {
            id: "task-1",
            source: "CHECKOUT",
            status: "PENDING",
            priority: "NORMAL",
            reservationId: "reservation-1",
            assignedToStaffId: null,
            createdAt: "2026-09-27T00:00:00.000Z",
          },
          accommodationType: {
            id: "type-1",
            name: "Villa",
            maxGuests: 4,
            status: "ACTIVE",
          },
          images: [],
          createdAt: "2026-09-27T00:00:00.000Z",
          updatedAt: "2026-09-27T00:00:00.000Z",
        }),
      ),
    );

    const unit = await getAccommodationUnit("unit-1");
    expect(unit.housekeepingStatus).toBe("DIRTY");
    expect(unit.housekeepingTask?.source).toBe("CHECKOUT");
  });

  it.each([
    "UNIT_NOT_CLEAN",
    "BOOKING_REQUEST_PENDING",
    "AWAITING_CONTACT",
    "REFUND_PAYOUT_DUE",
  ])("accepts the backend %s readiness blocker", (blocker) => {
    const readiness = parseStayReadiness({
      reservationId: "reservation-1",
      status: "CONFIRMED",
      evaluatedAt: "2026-09-27T00:00:00.000Z",
      schedule: {
        checkInTime: "14:00",
        checkOutTime: "12:00",
        timezone: "Asia/Manila",
        scheduledCheckInAt: "2026-09-27T06:00:00.000Z",
        scheduledCheckOutAt: "2026-09-28T04:00:00.000Z",
      },
      overdue: false,
      occupantRegistration: {
        expectedCount: 1,
        registeredCount: 1,
        complete: true,
      },
      paymentSummary: {
        paidAmount: "100.00",
        refundedAmount: "0.00",
        netPaidAmount: "100.00",
        balanceDue: "0.00",
        state: "PAID",
      },
      checkIn: { eligible: false, blockers: [blocker] },
      checkOut: { eligible: false, blockers: [blocker] },
    });

    expect(readiness.checkIn.blockers).toEqual([blocker]);
    expect(readiness.checkOut.blockers).toEqual([blocker]);
  });

  it("validates materials and sends documented catalog requests", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          data: [material],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
        }),
      )
      .mockResolvedValueOnce(jsonResponse(material, 201))
      .mockResolvedValueOnce(jsonResponse({ ...material, status: "INACTIVE" }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await listHousekeepingMaterials({
      search: "towel",
      kind: "REUSABLE",
      stockState: "IN_STOCK",
      page: 1,
      limit: 20,
    });
    await createHousekeepingMaterial({
      sku: "TOWEL-002",
      name: "Hand towel",
      description: null,
      kind: "REUSABLE",
      unitId: material.unit.id,
      lowStockThreshold: "3",
    });
    await updateHousekeepingMaterial("material-1", {
      unitId: material.unit.id,
      status: "INACTIVE",
    });

    expect(result.data[0]?.onHandQuantity).toBe("12");
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/backend/housekeeping/materials?search=towel&kind=REUSABLE&stockState=IN_STOCK&page=1&limit=20",
      "/api/backend/housekeeping/materials",
      "/api/backend/housekeeping/materials/material-1",
    ]);
    expect(JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body))).toEqual({
      sku: "TOWEL-002",
      name: "Hand towel",
      description: null,
      kind: "REUSABLE",
      unitId: material.unit.id,
      lowStockThreshold: "3",
    });
    expect(JSON.parse(String(fetchMock.mock.calls[2]?.[1]?.body))).toEqual({
      unitId: material.unit.id,
      status: "INACTIVE",
    });
  });

  it("rejects a material response with an unknown stock state", () => {
    expect(() =>
      parseHousekeepingMaterial({ ...material, stockState: "RUNNING_LOW" }),
    ).toThrow("Something went wrong. Try again.");
  });

  it("validates movement history and sends idempotent movement requests", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          data: [movement],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
        }),
      )
      .mockResolvedValueOnce(jsonResponse(movement, 201));
    vi.stubGlobal("fetch", fetchMock);

    const result = await listHousekeepingMaterialMovements({
      type: "ISSUE",
      materialId: material.id,
      housekeepingTaskId: "task-1",
      createdByName: "Juan Dela Cruz",
      page: 1,
      limit: 20,
    });
    await issueHousekeepingMaterials({
      type: "ISSUE",
      idempotencyKey: "00000000-0000-0000-0000-000000000000",
      housekeepingTaskId: "task-1",
      destination: { location: "ROOM" },
      lines: [{ materialId: material.id, quantity: "2" }],
    });

    expect(result.data[0]?.lines[0]?.afterQuantity).toBe("10");
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/backend/housekeeping/material-movements?type=ISSUE&materialId=material-1&housekeepingTaskId=task-1&createdByName=Juan+Dela+Cruz&page=1&limit=20",
      "/api/backend/housekeeping/material-movements/issue",
    ]);
    expect(JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body))).toEqual({
      type: "ISSUE",
      idempotencyKey: "00000000-0000-0000-0000-000000000000",
      housekeepingTaskId: "task-1",
      destination: { location: "ROOM" },
      lines: [{ materialId: "material-1", quantity: "2" }],
    });
  });

  it("rejects a material movement with an unknown movement type", () => {
    expect(() =>
      parseHousekeepingMaterialMovement({ ...movement, type: "INVALID" }),
    ).toThrow("Something went wrong. Try again.");
  });

  it("uses the dedicated endpoint and supported movement type for every stock action", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ ...movement, type: "STOCK_IN" }, 201),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            ...movement,
            type: "RETURN_TO_STOCK",
            sourceMovementId: movement.id,
          },
          201,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            ...movement,
            type: "ADJUSTMENT_OUT",
            reason: "Damaged during handling",
          },
          201,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({ ...movement, type: "TRANSFER" }, 201),
      )
      .mockResolvedValueOnce(
        jsonResponse({ ...movement, type: "CONSUME" }, 201),
      )
      .mockResolvedValueOnce(
        jsonResponse({ ...movement, type: "DISPOSE", reason: "Damaged" }, 201),
      );
    vi.stubGlobal("fetch", fetchMock);
    const base = {
      idempotencyKey: "00000000-0000-0000-0000-000000000000",
      lines: [{ materialId: material.id, quantity: "1" }],
    };

    await stockInHousekeepingMaterials({ ...base, type: "STOCK_IN" });
    await returnHousekeepingMaterials({
      ...base,
      type: "RETURN_TO_STOCK",
      sourceMovementId: movement.id,
      lines: [
        {
          materialId: material.id,
          quantity: "1",
          sourceHoldingId: "holding-1",
        },
      ],
    });
    await adjustHousekeepingMaterials({
      ...base,
      type: "ADJUSTMENT_OUT",
      reason: "Damaged during handling",
    });
    await transferHousekeepingMaterials({
      ...base,
      type: "TRANSFER",
      destination: { location: "LAUNDRY" },
      lines: [
        {
          materialId: material.id,
          quantity: "1",
          sourceHoldingId: "holding-1",
        },
      ],
    });
    await consumeHousekeepingMaterials({
      ...base,
      type: "CONSUME",
      lines: [
        {
          materialId: material.id,
          quantity: "1",
          sourceHoldingId: "holding-1",
        },
      ],
    });
    await disposeHousekeepingMaterials({
      ...base,
      type: "DISPOSE",
      reason: "Damaged",
      lines: [
        {
          materialId: material.id,
          quantity: "1",
          sourceHoldingId: "holding-1",
        },
      ],
    });

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/backend/housekeeping/material-movements/stock-in",
      "/api/backend/housekeeping/material-movements/return",
      "/api/backend/housekeeping/material-movements/adjustment",
      "/api/backend/housekeeping/material-movements/transfer",
      "/api/backend/housekeeping/material-movements/consume",
      "/api/backend/housekeeping/material-movements/dispose",
    ]);
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)).type).toBe(
      "STOCK_IN",
    );
    expect(JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body)).type).toBe(
      "RETURN_TO_STOCK",
    );
    expect(JSON.parse(String(fetchMock.mock.calls[2]?.[1]?.body)).type).toBe(
      "ADJUSTMENT_OUT",
    );
  });
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}
