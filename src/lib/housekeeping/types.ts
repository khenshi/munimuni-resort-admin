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

export interface HousekeepingStaffSummary {
  id: string;
  firstName: string;
  lastName: string;
  role: string;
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
  assignedTo: HousekeepingStaffSummary | null;
  createdBy: HousekeepingStaffSummary;
  startedAt: string | null;
  startedBy: HousekeepingStaffSummary | null;
  completedAt: string | null;
  completedBy: HousekeepingStaffSummary | null;
  cancelledAt: string | null;
  cancelledBy: HousekeepingStaffSummary | null;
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
  assignedToUserId?: string;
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
  assignedToUserId: string | null;
}

export type HousekeepingMaterialKind = "CONSUMABLE" | "LINEN";
export type HousekeepingMaterialStatus = "ACTIVE" | "INACTIVE";
export type HousekeepingMaterialStockState =
  "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";

export interface HousekeepingMaterial {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  kind: HousekeepingMaterialKind;
  unitOfMeasure: string;
  lowStockThreshold: string;
  onHandQuantity: string;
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
  "STOCK_IN" | "ISSUE" | "RETURN_TO_STOCK" | "ADJUSTMENT_IN" | "ADJUSTMENT_OUT";

export interface HousekeepingMaterialMovementLine {
  id: string;
  material: Pick<
    HousekeepingMaterial,
    "id" | "sku" | "name" | "kind" | "unitOfMeasure"
  >;
  quantity: string;
  beforeQuantity: string;
  afterQuantity: string;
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
  lines: Array<{ materialId: string; quantity: string }>;
}
