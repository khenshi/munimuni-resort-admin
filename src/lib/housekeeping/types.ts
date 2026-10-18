export interface HousekeepingPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type HousekeepingTaskSource = "CHECKOUT" | "MANUAL";
export type HousekeepingTaskStatus =
  "PENDING" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
export type HousekeepingTaskPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";

export interface HousekeepingTaskActorSummary {
  id: string;
  firstName: string;
  lastName: string;
  role: string;
}

/** Account actor snapshots remain part of material-movement history. */
export type HousekeepingStaffSummary = HousekeepingTaskActorSummary;

export type HousekeepingAvailabilityWarning =
  | "APPROVED_LEAVE"
  | "DAY_OFF"
  | "NO_CURRENT_SHIFT"
  | "ABSENT_ATTENDANCE"
  | "EXCUSED_ATTENDANCE";

export interface HousekeepingAssigneeSummary {
  id: string;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  department: { id: string; name: string };
  jobTitle: { id: string; name: string };
}

export interface HousekeepingAssignee extends HousekeepingAssigneeSummary {
  openTaskCount: number;
  currentShift: { startsAt: string; endsAt: string } | null;
  availabilityWarnings: HousekeepingAvailabilityWarning[];
}

export interface HousekeepingTask {
  id: string;
  source: HousekeepingTaskSource;
  status: HousekeepingTaskStatus;
  priority: HousekeepingTaskPriority;
  notes: string | null;
  cancellationReason: string | null;
  accommodationUnit: {
    id: string;
    code: string;
    name: string;
    status: "ACTIVE" | "INACTIVE" | "MAINTENANCE";
    accommodationType: { id: string; name: string };
  };
  reservation: {
    id: string;
    bookingReference: string;
    status: string;
  } | null;
  assignedTo: HousekeepingAssigneeSummary | null;
  needsReassignment: boolean;
  createdBy: HousekeepingTaskActorSummary;
  startedAt: string | null;
  startedBy: HousekeepingTaskActorSummary | null;
  completedAt: string | null;
  completedBy: HousekeepingTaskActorSummary | null;
  cancelledAt: string | null;
  cancelledBy: HousekeepingTaskActorSummary | null;
  createdAt: string;
  updatedAt: string;
}

export interface HousekeepingTaskList {
  data: HousekeepingTask[];
  pagination: HousekeepingPagination;
}

export interface HousekeepingTaskListQuery {
  status?: HousekeepingTaskStatus;
  priority?: HousekeepingTaskPriority;
  source?: HousekeepingTaskSource;
  accommodationUnitId?: string;
  accommodationTypeId?: string;
  assignedToStaffId?: string;
  mine?: boolean;
  unassigned?: boolean;
  needsReassignment?: boolean;
  reservationId?: string;
  page?: number;
  limit?: number;
}

export interface CreateHousekeepingTaskInput {
  accommodationUnitId: string;
  priority?: HousekeepingTaskPriority;
  notes?: string | null;
}

export interface AssignHousekeepingTaskInput {
  assignedToStaffId: string | null;
}

export type HousekeepingMaterialKind = "CONSUMABLE" | "REUSABLE";
export type HousekeepingMaterialStatus = "ACTIVE" | "INACTIVE";
export type HousekeepingMaterialStockState =
  "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";
export type HousekeepingMaterialLocation =
  "ROOM" | "GENERAL_USE" | "LAUNDRY" | "MAINTENANCE";

export interface HousekeepingMaterialRoomSummary {
  id: string;
  code: string;
  name: string;
}

export interface HousekeepingMaterialHolding {
  id: string;
  originMovementId: string;
  quantity: string;
  location: HousekeepingMaterialLocation;
  accommodationUnitId: string | null;
  accommodationUnit: HousekeepingMaterialRoomSummary | null;
  housekeepingTaskId: string | null;
}

export interface HousekeepingMaterial {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  kind: HousekeepingMaterialKind;
  unitOfMeasure: string;
  lowStockThreshold: string;
  onHandQuantity: string;
  inUseQuantity: string;
  holdings: HousekeepingMaterialHolding[];
  stockState: HousekeepingMaterialStockState;
  status: HousekeepingMaterialStatus;
  createdAt: string;
  updatedAt: string;
}

export interface HousekeepingMaterialList {
  data: HousekeepingMaterial[];
  pagination: HousekeepingPagination;
}

export interface HousekeepingMaterialListQuery {
  search?: string;
  kind?: HousekeepingMaterialKind;
  status?: HousekeepingMaterialStatus;
  stockState?: HousekeepingMaterialStockState;
  page?: number;
  limit?: number;
}

export interface CreateHousekeepingMaterialInput {
  sku: string;
  name: string;
  description?: string | null;
  kind: HousekeepingMaterialKind;
  unitOfMeasure: string;
  lowStockThreshold?: string;
}

export interface UpdateHousekeepingMaterialInput {
  name?: string;
  description?: string | null;
  unitOfMeasure?: string;
  lowStockThreshold?: string;
  status?: HousekeepingMaterialStatus;
}

export type HousekeepingMaterialMovementType =
  | "STOCK_IN"
  | "ISSUE"
  | "TRANSFER"
  | "RETURN_TO_STOCK"
  | "CONSUME"
  | "DISPOSE"
  | "ADJUSTMENT_IN"
  | "ADJUSTMENT_OUT";

export interface HousekeepingMaterialMovementHoldingSnapshot {
  id: string;
  originMovementId: string;
  location: HousekeepingMaterialLocation;
  accommodationUnitId: string | null;
  accommodationUnit: HousekeepingMaterialRoomSummary | null;
  housekeepingTaskId: string | null;
}

export interface HousekeepingMaterialMovementLine {
  id: string;
  material: Pick<
    HousekeepingMaterial,
    "id" | "sku" | "name" | "kind" | "unitOfMeasure"
  >;
  quantity: string;
  beforeQuantity: string;
  afterQuantity: string;
  beforeInUseQuantity: string;
  afterInUseQuantity: string;
  sourceHolding: HousekeepingMaterialMovementHoldingSnapshot | null;
  destinationHolding: HousekeepingMaterialMovementHoldingSnapshot | null;
}

export interface HousekeepingMaterialMovement {
  id: string;
  type: HousekeepingMaterialMovementType;
  housekeepingTaskId: string | null;
  sourceMovementId: string | null;
  reference: string | null;
  reason: string | null;
  createdBy: HousekeepingStaffSummary;
  lines: HousekeepingMaterialMovementLine[];
  createdAt: string;
}

export interface HousekeepingMaterialMovementList {
  data: HousekeepingMaterialMovement[];
  pagination: HousekeepingPagination;
}

export interface HousekeepingMaterialMovementListQuery {
  type?: HousekeepingMaterialMovementType;
  materialId?: string;
  housekeepingTaskId?: string;
  createdByUserId?: string;
  sourceHoldingId?: string;
  location?: HousekeepingMaterialLocation;
  accommodationUnitId?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface CreateHousekeepingMaterialMovementInput {
  type: HousekeepingMaterialMovementType;
  idempotencyKey: string;
  housekeepingTaskId?: string | null;
  sourceMovementId?: string | null;
  reference?: string | null;
  reason?: string | null;
  destination?: {
    location: HousekeepingMaterialLocation;
    accommodationUnitId?: string;
  };
  lines: Array<{
    materialId: string;
    quantity: string;
    sourceHoldingId?: string;
  }>;
}
