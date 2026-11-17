export interface HrisPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface HrisDepartment {
  id: string;
  name: string;
  active: boolean;
  housekeepingEnabled: boolean;
}

export interface HrisCatalogItem {
  id: string;
  name: string;
  active: boolean;
}

export interface HrisShiftTemplate extends HrisCatalogItem {
  startTime: string;
  endTime: string;
  overnight: boolean;
}

export interface DepartmentManager {
  departmentId: string;
  userId: string;
}

export interface HrisUserOption {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  status: string;
  staffId: string | null;
}

export interface HrisUserOptionList {
  data: HrisUserOption[];
  pagination: HrisPagination;
}

export interface DepartmentInput {
  name: string;
  active: boolean;
  housekeepingEnabled: boolean;
}

export interface CatalogInput {
  name: string;
  active: boolean;
}

export interface ShiftTemplateInput extends CatalogInput {
  startTime: string;
  endTime: string;
  overnight: boolean;
}

export type EmploymentType =
  "REGULAR" | "PROBATIONARY" | "CONTRACT" | "SEASONAL" | "PART_TIME";

export type EmploymentStatus = "ACTIVE" | "ENDED";

/** A personnel record. Private contact fields can be omitted for scoped viewers. */
export interface StaffProfile {
  id: string;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  email?: string | null;
  phone?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  departmentId: string;
  jobTitleId: string;
  employmentType: EmploymentType;
  startDate: string;
  status: EmploymentStatus;
  endDate: string | null;
  userId: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface StaffProfileList {
  data: StaffProfile[];
  pagination: HrisPagination;
}

export interface CreateStaffProfileInput {
  employeeNumber: string;
  firstName: string;
  lastName: string;
  email?: string | null;
  phone?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  departmentId: string;
  jobTitleId: string;
  employmentType: EmploymentType;
  startDate: string;
}

export interface UpdateStaffProfileInput extends CreateStaffProfileInput {
  version: number;
  reason: string;
}

export interface StaffEmploymentInput {
  status: EmploymentStatus;
  endDate: string | null;
  version: number;
  reason: string;
}

export interface StaffAccountLinkInput {
  userId: string | null;
  version: number;
  reason: string;
}

export type RosterEntry =
  | { staffId: string; date: string; kind: "DAY_OFF" }
  | {
      staffId: string;
      date: string;
      kind: "SHIFT";
      startsAt: string;
      endsAt: string;
      templateId?: string;
    };

export interface HrisRoster {
  id: string;
  departmentId: string;
  weekStart: string;
  version: number;
  publishedVersion: number;
  draft: RosterEntry[];
}

export interface SaveRosterInput {
  departmentId: string;
  weekStart: string;
  version: number;
  entries: RosterEntry[];
}

export type AttendanceOutcome = "PRESENT" | "ABSENT" | "EXCUSED";
export interface AttendanceRecord {
  id: string;
  dutyId: string;
  version: number;
  outcome: AttendanceOutcome;
  actualStart: string | null;
  actualEnd: string | null;
  breakMinutes: number;
  workedMinutes: number;
  lateMinutes: number;
  undertimeMinutes: number;
}
export interface HrisDuty {
  id: string;
  staffId: string;
  rosterId: string;
  date: string;
  kind: string;
  startsAt: string | null;
  endsAt: string | null;
  released: boolean;
  attendance: AttendanceRecord | null;
  attendanceState: "PENDING" | "INCOMPLETE" | "RECORDED" | "NOT_REQUIRED";
}
export interface AttendanceInput {
  outcome: AttendanceOutcome;
  actualStart: string | null;
  actualEnd: string | null;
  breakMinutes: number;
}
export interface AttendanceCorrection {
  id: string;
  attendanceId: string;
  baseVersion: number;
  requestedBy: string;
  proposal: AttendanceInput;
  reason: string;
  status: string;
  reviewedBy: string | null;
  reviewReason: string | null;
  createdAt: string;
}
export interface AttendanceHistoryEntry {
  version: number;
  actorId: string;
  reason: string | null;
  createdAt: string;
  snapshot: Record<string, unknown>;
}
export interface StaffHistoryEntry {
  version: number;
  actorId: string;
  actor: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  reason: string | null;
  createdAt: string;
  snapshot: Record<string, unknown>;
}
export interface HrisLeave {
  id: string;
  staffId: string;
  from: string;
  to: string;
  reason: string;
  requestedBy: string;
  status: string;
  reviewedBy: string | null;
  reviewReason: string | null;
  createdAt: string;
}
export interface HrisSummary {
  scheduled: number;
  pending: number;
  incomplete: number;
  present: number;
  absent: number;
  excused: number;
  dayOffs: number;
  leaveDays: number;
  workedMinutes: number;
  lateMinutes: number;
  undertimeMinutes: number;
}
