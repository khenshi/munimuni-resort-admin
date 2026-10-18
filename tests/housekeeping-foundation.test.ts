import { afterEach, describe, expect, it, vi } from "vitest";
import { getAccommodationUnit } from "@/lib/accommodations/accommodations-api";
import {
  assignHousekeepingTask,
  cancelHousekeepingTask,
  completeHousekeepingTask,
  createHousekeepingMaterial,
  createHousekeepingTask,
  issueHousekeepingMaterials,
  listHousekeepingAssignees,
  listHousekeepingMaterialMovements,
  listHousekeepingMaterials,
  parseHousekeepingMaterialMovement,
  returnHousekeepingMaterials,
  listHousekeepingTasks,
  parseHousekeepingMaterial,
  parseHousekeepingTask,
  startHousekeepingTask,
  stockInHousekeepingMaterials,
  adjustHousekeepingMaterials,
  consumeHousekeepingMaterials,
  disposeHousekeepingMaterials,
  transferHousekeepingMaterials,
  updateHousekeepingMaterial,
} from "@/lib/housekeeping";
import { parseStayReadiness } from "@/lib/reservations/reservations-api";

const task = {
  id: "task-1",
  source: "MANUAL",
  status: "PENDING",
  priority: "NORMAL",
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
  unitOfMeasure: "piece",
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
        unitOfMeasure: material.unitOfMeasure,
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

afterEach(() => vi.unstubAllGlobals());

describe("housekeeping foundation", () => {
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
      page: 1,
      limit: 20,
    });

    expect(response.data[0]?.accommodationUnit.code).toBe("VILLA-01");
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "/api/backend/housekeeping/tasks?status=PENDING&priority=NORMAL&page=1&limit=20",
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
      priority: "HIGH",
      notes: "Refresh rooms",
    });
    await assignHousekeepingTask("task-1", { assignedToStaffId: "staff-1" });
    await startHousekeepingTask("task-1");
    await completeHousekeepingTask("task-1");
    await cancelHousekeepingTask("task-1", "Duplicate task");

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/backend/housekeeping/tasks",
      "/api/backend/housekeeping/tasks/task-1/assignee",
      "/api/backend/housekeeping/tasks/task-1/start",
      "/api/backend/housekeeping/tasks/task-1/complete",
      "/api/backend/housekeeping/tasks/task-1/cancel",
    ]);
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({
      accommodationUnitId: "unit-1",
      priority: "HIGH",
      notes: "Refresh rooms",
    });
    expect(JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body))).toEqual({
      assignedToStaffId: "staff-1",
    });
    expect(JSON.parse(String(fetchMock.mock.calls[4]?.[1]?.body))).toEqual({
      reason: "Duplicate task",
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
      unitOfMeasure: "piece",
      lowStockThreshold: "3",
    });
    await updateHousekeepingMaterial("material-1", {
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
      unitOfMeasure: "piece",
      lowStockThreshold: "3",
    });
    expect(JSON.parse(String(fetchMock.mock.calls[2]?.[1]?.body))).toEqual({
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
      page: 1,
      limit: 20,
    });
    await issueHousekeepingMaterials({
      type: "ISSUE",
      idempotencyKey: "00000000-0000-0000-0000-000000000000",
      housekeepingTaskId: "task-1",
      lines: [{ materialId: material.id, quantity: "2" }],
    });

    expect(result.data[0]?.lines[0]?.afterQuantity).toBe("10");
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/backend/housekeeping/material-movements?type=ISSUE&materialId=material-1&page=1&limit=20",
      "/api/backend/housekeeping/material-movements/issue",
    ]);
    expect(JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body))).toEqual({
      type: "ISSUE",
      idempotencyKey: "00000000-0000-0000-0000-000000000000",
      housekeepingTaskId: "task-1",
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
