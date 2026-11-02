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

export interface HousekeepingTaskTypeSummary {
  id: string;
  code: string;
  name: string;
}

export type HousekeepingTaskDispositionType =
  "CONSUME" | "RETURN_TO_STOCK" | "KEEP_IN_ROOM" | "TRANSFER" | "DISPOSE";

export interface HousekeepingTaskDisposition {
  id: string;
  sourceHoldingId: string;
  materialId: string;
  type: HousekeepingTaskDispositionType;
  quantity: string;
  destinationLocation: HousekeepingMaterialLocation | null;
  reason: string | null;
  createdByUserId: string;
  createdAt: string;
}

export type HousekeepingTaskDispositionInput = {
  sourceHoldingId: string;
  quantity: string;
} & (
  | {
      type: "TRANSFER";
      destinationLocation: "LAUNDRY" | "MAINTENANCE";
      reason?: string | null;
    }
  | { type: "DISPOSE"; destinationLocation?: never; reason: string }
  | {
      type: "CONSUME" | "RETURN_TO_STOCK" | "KEEP_IN_ROOM";
      destinationLocation?: never;
      reason?: string | null;
    }
);

export interface CompleteHousekeepingTaskInput {
  operationKey: string;
  expectedVersion: number;
  dispositions: HousekeepingTaskDispositionInput[];
}

export interface CancelHousekeepingTaskInput {
  operationKey: string;
  expectedVersion: number;
  reason: string;
  dispositions: HousekeepingTaskDispositionInput[];
  verifyRoomReady?: boolean;
  readinessReason?: string;
}

export interface StartHousekeepingTaskInput {
  operationKey: string;
  expectedVersion: number;
  inspection: HousekeepingRoomInspectionInput[];
}

export interface HousekeepingRoomInspectionInput {
  materialId: string;
  usableQuantity: string;
  missingQuantity: string;
  damagedQuantity: string;
  note?: string | null;
}

export interface AmendHousekeepingTaskRequirementsInput {
  materials: Array<{ materialId: string; quantity: string }>;
  reason: string;
  expectedVersion: number;
}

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
  version: number;
  source: HousekeepingTaskSource;
  status: HousekeepingTaskStatus;
  priority: HousekeepingTaskPriority;
  taskType: HousekeepingTaskTypeSummary | null;
  materials: HousekeepingTaskMaterialRequirement[];
  roomMaterialTargets: HousekeepingRoomMaterialTarget[];
  roomInspections: HousekeepingRoomInspection[];
  dispositions: HousekeepingTaskDisposition[];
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
  taskTypeId?: string;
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
  taskTypeId?: string;
  priority?: HousekeepingTaskPriority;
  notes?: string | null;
  additionalMaterials?: Array<{ materialId: string; quantity: string }>;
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

export interface HousekeepingTaskMaterialSummary extends HousekeepingCatalogMaterialSummary {
  isActive: boolean;
}

export interface HousekeepingTaskMaterialRequirement {
  material: HousekeepingTaskMaterialSummary;
  quantity: string;
}

export interface HousekeepingRoomMaterialTarget {
  materialId: string;
  quantity: string;
}

export interface HousekeepingRoomInspection {
  materialId: string;
  usableQuantity: string;
  missingQuantity: string;
  damagedQuantity: string;
  note: string | null;
  createdByUserId: string;
  createdAt: string;
}

export interface HousekeepingPreviewHolding {
  id: string;
  material: HousekeepingTaskMaterialSummary;
  quantity: string;
  location: HousekeepingMaterialLocation;
  accommodationUnitId: string | null;
  housekeepingTaskId: string | null;
}

export interface HousekeepingTaskStartPreviewMaterial {
  material: HousekeepingTaskMaterialSummary;
  required: string;
  available: string;
  shortage: string;
  issueQuantity: string;
}

export interface HousekeepingTaskStartPreview {
  taskId: string;
  version: number;
  status: HousekeepingTaskStatus;
  canStart: boolean;
  requiresInspection: boolean;
  blockers: Array<{ code: string; message: string }>;
  materials: HousekeepingTaskStartPreviewMaterial[];
  roomTargets: Array<{
    materialId: string;
    targetQuantity: string;
    currentRoomQuantity: string;
  }>;
  roomHoldings: HousekeepingPreviewHolding[];
}

export interface HousekeepingTaskCompletionPreview {
  taskId: string;
  version: number;
  status: HousekeepingTaskStatus;
  canComplete: boolean;
  blockers: Array<{ code: string; message: string }>;
  outstandingHoldings: HousekeepingPreviewHolding[];
}

export interface HousekeepingRoomInventoryMaterial {
  material: HousekeepingTaskMaterialSummary;
  standardQuantity: string;
  additionQuantity: string;
  targetQuantity: string;
  roomQuantity: string;
  shortage: string;
  excess: string;
  holdings: HousekeepingPreviewHolding[];
}

export interface HousekeepingRoomInventory {
  accommodationUnit: HousekeepingTask["accommodationUnit"];
  materials: HousekeepingRoomInventoryMaterial[];
}

export interface HousekeepingMaterialHoldingTaskSummary {
  id: string;
  source: HousekeepingTaskSource;
  status: HousekeepingTaskStatus;
  priority: HousekeepingTaskPriority;
  taskType: HousekeepingTaskTypeSummary | null;
}

export interface HousekeepingMaterialHoldingListItem {
  id: string;
  originMovementId: string;
  material: HousekeepingCatalogMaterialSummary;
  quantity: string;
  location: HousekeepingMaterialLocation;
  accommodationUnitId: string | null;
  accommodationUnit: HousekeepingMaterialRoomSummary | null;
  housekeepingTaskId: string | null;
  housekeepingTask: HousekeepingMaterialHoldingTaskSummary | null;
}

export interface HousekeepingMaterialHoldingList {
  data: HousekeepingMaterialHoldingListItem[];
  pagination: HousekeepingPagination;
}

export interface HousekeepingMaterialHoldingListQuery {
  materialId?: string;
  location?: HousekeepingMaterialLocation;
  accommodationUnitId?: string;
  housekeepingTaskId?: string;
  page?: number;
  limit?: number;
}

export interface HousekeepingMaterial {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  kind: HousekeepingMaterialKind;
  unit: HousekeepingMaterialUnitSummary;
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
  unitId: string;
  lowStockThreshold?: string;
}

export interface UpdateHousekeepingMaterialInput {
  name?: string;
  description?: string | null;
  unitId?: string;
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
  material: HousekeepingCatalogMaterialSummary;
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
  createdByName?: string;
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
    accommodationUnitId?: string | null;
  };
  lines: Array<{
    materialId: string;
    quantity: string;
    sourceHoldingId?: string;
  }>;
}

export interface HousekeepingMaterialUnitReference {
  id: string;
  code: string;
  symbol: string | null;
}

export interface HousekeepingMaterialUnitSummary extends HousekeepingMaterialUnitReference {
  isActive: boolean;
}

export interface HousekeepingMaterialUnit extends HousekeepingMaterialUnitSummary {
  createdAt?: string;
  updatedAt?: string;
}

export interface HousekeepingMaterialUnitList {
  data: HousekeepingMaterialUnit[];
  pagination: HousekeepingPagination;
}

export interface HousekeepingMaterialUnitListQuery {
  search?: string;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

export interface CreateHousekeepingMaterialUnitInput {
  code: string;
  symbol?: string | null;
}

export interface UpdateHousekeepingMaterialUnitInput {
  symbol?: string | null;
  isActive?: boolean;
}

export interface HousekeepingCatalogMaterialSummary {
  id: string;
  sku: string;
  name: string;
  kind: HousekeepingMaterialKind;
  unit: HousekeepingMaterialUnitReference;
}

export interface HousekeepingTaskTypeMaterial {
  material: HousekeepingCatalogMaterialSummary;
  quantity: string;
}

export interface HousekeepingTaskType extends HousekeepingTaskTypeSummary {
  description: string | null;
  defaultPriority: HousekeepingTaskPriority;
  includeRoomMaterials: boolean;
  isActive: boolean;
  isSystem: boolean;
  materials: HousekeepingTaskTypeMaterial[];
  createdAt: string;
  updatedAt: string;
}

export interface HousekeepingTaskTypeList {
  data: HousekeepingTaskType[];
  pagination: HousekeepingPagination;
}

export interface HousekeepingTaskTypeListQuery {
  isActive?: boolean;
  page?: number;
  limit?: number;
}

export interface CreateHousekeepingTaskTypeInput {
  code: string;
  name: string;
  description?: string | null;
  defaultPriority?: HousekeepingTaskPriority;
  includeRoomMaterials?: boolean;
}

export interface UpdateHousekeepingTaskTypeInput {
  name?: string;
  description?: string | null;
  defaultPriority?: HousekeepingTaskPriority;
  includeRoomMaterials?: boolean;
  isActive?: boolean;
}

export interface ReplaceHousekeepingMaterialsInput {
  materials: Array<{ materialId: string; quantity: string }>;
}

export interface HousekeepingRoomMaterial extends HousekeepingTaskTypeMaterial {
  unit: HousekeepingMaterialUnitReference | null;
}

export interface AccommodationTypeMaterialStandards {
  accommodationTypeId: string;
  materials: HousekeepingRoomMaterial[];
}

export interface AccommodationUnitMaterialAdditions {
  accommodationUnitId: string;
  materials: HousekeepingRoomMaterial[];
}
