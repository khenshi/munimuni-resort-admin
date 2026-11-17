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
  Input,
  PageHeader,
} from "@/components/ui";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import { ApiRequestError } from "@/lib/api";
import { listAuditLogs } from "@/lib/audit/audit-api";
import {
  auditActions,
  auditTargetTypes,
  type AuditAction,
  type AuditLogEntry,
  type AuditTargetType,
} from "@/lib/audit/types";

const actionLabels: Record<AuditAction, string> = {
  "payment_account.created": "Payment account created",
  "payment_account.updated": "Payment account updated",
  "payment_account.qr_updated": "Payment account QR updated",
  "payment_account.qr_removed": "Payment account QR removed",
  BOOKING_CHANGE_RECORDED: "Booking change recorded",
  DEMO_DATA_SEEDED: "Demo data seeded",
  HRIS_CHANGED: "HRIS record changed",
  AUTH_LOGIN_SUCCEEDED: "Login succeeded",
  AUTH_LOGIN_FAILED: "Login failed",
  AUTH_LOGOUT: "Logged out",
  AUTH_LOGOUT_ALL: "Logged out all sessions",
  AUTH_PASSWORD_CHANGED: "Password changed",
  AUTH_PASSWORD_RECOVERED: "Password recovered",
  USER_CREATED: "Staff account created",
  USER_PROFILE_UPDATED: "Staff profile updated",
  USER_UPDATED: "Staff account updated",
  USER_STATUS_CHANGED: "Staff status changed",
  USER_PASSWORD_RESET: "Staff password reset",
  ROLE_PERMISSIONS_UPDATED: "Role permissions updated",
  RESORT_SETTINGS_UPDATED: "Resort settings updated",
  BOOKING_DATE_BLOCK_CREATED: "Booking date block created",
  BOOKING_DATE_BLOCK_DEACTIVATED: "Booking date block reopened",
  ACCOMMODATION_TYPE_CREATED: "Accommodation type created",
  ACCOMMODATION_TYPE_UPDATED: "Accommodation type updated",
  "accommodation_type.image_uploaded": "Accommodation type image uploaded",
  "accommodation_type.image_updated": "Accommodation type image updated",
  "accommodation_type.images_reordered": "Accommodation type images reordered",
  "accommodation_type.image_deleted": "Accommodation type image deleted",
  ACCOMMODATION_UNIT_CREATED: "Accommodation unit created",
  ACCOMMODATION_UNIT_UPDATED: "Accommodation unit updated",
  ACCOMMODATION_UNIT_DEACTIVATED: "Accommodation unit deactivated",
  "booking_payment_request.units_reassigned":
    "Booking payment request units reassigned",
  "checkout_hold.created": "Checkout hold created",
  "checkout_hold.cancelled": "Checkout hold cancelled",
  "checkout_hold.staff_completed": "Checkout hold completed by staff",
  ACCOMMODATION_UNIT_DELETED: "Accommodation unit deleted",
  AMENITY_CREATED: "Amenity created",
  AMENITY_UPDATED: "Amenity updated",
  PACKAGE_CREATED: "Package created",
  PACKAGE_UPDATED: "Package updated",
  PACKAGE_PRICE_RULE_CREATED: "Package price rule created",
  PACKAGE_PRICE_RULE_UPDATED: "Package price rule updated",
  PACKAGE_PRICE_RULE_DEACTIVATED: "Package price rule deactivated",
  PACKAGE_PRICE_RULE_REACTIVATED: "Package price rule reactivated",
  VOUCHER_CREATED: "Voucher created",
  VOUCHER_UPDATED: "Voucher updated",
  VOUCHER_DEACTIVATED: "Voucher deactivated",
  VOUCHER_REACTIVATED: "Voucher reactivated",
  BOOKING_EXTRA_CREATED: "Booking Extra created",
  BOOKING_EXTRA_UPDATED: "Booking Extra updated",
  "package.image_uploaded": "Package image uploaded",
  "package.image_updated": "Package image updated",
  "package.images_reordered": "Package images reordered",
  "package.image_deleted": "Package image deleted",
  EQUIPMENT_TYPE_CREATED: "Equipment type created",
  EQUIPMENT_TYPE_UPDATED: "Equipment type updated",
  "equipment_type.image_uploaded": "Equipment type image uploaded",
  "equipment_type.image_updated": "Equipment type image updated",
  "equipment_type.images_reordered": "Equipment type images reordered",
  "equipment_type.image_deleted": "Equipment type image deleted",
  EQUIPMENT_ASSET_CREATED: "Equipment asset created",
  EQUIPMENT_ASSET_UPDATED: "Equipment asset updated",
  EQUIPMENT_STOCK_UPDATED: "Equipment stock updated",
  RESERVATION_CREATED: "Reservation created",
  RESERVATION_STATUS_UPDATED: "Reservation status updated",
  RESERVATION_NOTES_UPDATED: "Reservation notes updated",
  RESERVATION_UNITS_ASSIGNED: "Reservation units assigned",
  "equipment_rental.issued": "Equipment rental issued",
  "equipment_rental.returned": "Equipment rental returned",
  "equipment_rental.charge_added": "Equipment rental charge added",
  "equipment_rental.payment_recorded": "Equipment rental payment recorded",
  "equipment_rental.payment_voided": "Equipment rental payment voided",
  "equipment_rental.extended": "Equipment rental extended",
  "reservation.checked_in": "Reservation checked in",
  "reservation.checked_out": "Reservation checked out",
  "reservation.auto_confirmation_blocked":
    "Reservation auto-confirmation blocked",
  "reservation.auto_confirmed": "Reservation auto-confirmed",
  "guest.profile_created": "Guest profile created",
  "guest.profile_updated": "Guest profile updated",
  "reservation.occupants_replaced": "Reservation occupants replaced",
  "payment.recorded": "Payment recorded",
  "payment.voided": "Payment voided",
  "payment.refund_recorded": "Payment refund recorded",
  "payment.refund_voided": "Payment refund voided",
  "payment_submission.created": "Payment proof submitted",
  "payment_submission.approved": "Payment proof approved",
  "payment_submission.rejected": "Payment proof rejected",
  "booking_payment_request.submitted": "Booking payment request submitted",
  "booking_payment_request.approved": "Booking payment request approved",
  "booking_payment_request.rejected": "Booking payment request rejected",
  "reservation.additional_charge_added": "Reservation charge added",
  "reservation.additional_charge_declined": "Reservation charge declined",
  HOUSEKEEPING_TASK_CREATED: "Housekeeping task created",
  HOUSEKEEPING_TASK_CLAIMED: "Housekeeping task claimed",
  HOUSEKEEPING_TASK_ASSIGNED: "Housekeeping task assigned",
  HOUSEKEEPING_TASK_STARTED: "Housekeeping task started",
  HOUSEKEEPING_TASK_COMPLETED: "Housekeeping task completed",
  HOUSEKEEPING_TASK_CANCELLED: "Housekeeping task cancelled",
  HOUSEKEEPING_MATERIAL_CREATED: "Housekeeping material created",
  HOUSEKEEPING_MATERIAL_UPDATED: "Housekeeping material updated",
  HOUSEKEEPING_MATERIAL_UNIT_CREATED: "Housekeeping material unit created",
  HOUSEKEEPING_MATERIAL_UNIT_UPDATED: "Housekeeping material unit updated",
  HOUSEKEEPING_TASK_TYPE_CREATED: "Housekeeping task type created",
  HOUSEKEEPING_TASK_TYPE_UPDATED: "Housekeeping task type updated",
  HOUSEKEEPING_TASK_TYPE_MATERIALS_UPDATED:
    "Housekeeping task type materials updated",
  HOUSEKEEPING_TASK_MATERIALS_UPDATED: "Housekeeping task materials updated",
  HOUSEKEEPING_TASK_REQUIREMENTS_AMENDED:
    "Housekeeping task requirements amended",
  ACCOMMODATION_TYPE_MATERIAL_STANDARDS_UPDATED:
    "Accommodation type material standards updated",
  ACCOMMODATION_UNIT_MATERIAL_ADDITIONS_UPDATED:
    "Accommodation unit material additions updated",
  HOUSEKEEPING_MATERIAL_MOVEMENT_POSTED:
    "Housekeeping material movement posted",
};

const targetTypeLabels: Record<AuditTargetType, string> = {
  SYSTEM: "System",
  PAYMENT_ACCOUNT: "Payment account",
  HRIS: "HRIS",
  ACCOMMODATION_TYPE: "Accommodation type",
  ACCOMMODATION_UNIT: "Accommodation unit",
  AMENITY: "Amenity",
  PACKAGE: "Package",
  VOUCHER: "Voucher",
  BOOKING_EXTRA: "Booking Extra",
  EQUIPMENT_TYPE: "Equipment type",
  EQUIPMENT_ASSET: "Equipment asset",
  AUTH_SESSION: "Authentication session",
  ROLE: "Role",
  RESORT_SETTINGS: "Resort settings",
  BOOKING_DATE_BLOCK: "Booking date block",
  USER: "Staff account",
  RESERVATION: "Reservation",
  GUEST_PROFILE: "Guest profile",
  PAYMENT: "Payment",
  PAYMENT_REFUND: "Payment refund",
  PAYMENT_SUBMISSION: "Payment proof submission",
  EQUIPMENT_RENTAL: "Equipment rental",
  BOOKING_PAYMENT_REQUEST: "Booking payment request",
  CHECKOUT_HOLD: "Checkout hold",
  RESERVATION_ADDITIONAL_CHARGE: "Reservation charge",
  HOUSEKEEPING_TASK: "Housekeeping task",
  HOUSEKEEPING_MATERIAL: "Housekeeping material",
  HOUSEKEEPING_MATERIAL_UNIT: "Housekeeping material unit",
  HOUSEKEEPING_TASK_TYPE: "Housekeeping task type",
  ACCOMMODATION_TYPE_MATERIAL_STANDARD: "Accommodation type material standard",
  ACCOMMODATION_UNIT_MATERIAL_ADDITION: "Accommodation unit material addition",
  HOUSEKEEPING_MATERIAL_MOVEMENT: "Housekeeping material movement",
};

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function humanizeLabel(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase())
    .replace(/\bId\b/g, "ID");
}

function humanizeDetailLabel(
  key: string,
  path: string,
  detailLabels: Record<string, string>,
): string {
  if (detailLabels[path]) {
    if (key === "id") return "Record";
    if (key.endsWith("Ids")) return humanizeLabel(key.slice(0, -3));
    if (key.endsWith("Id")) return humanizeLabel(key.slice(0, -2));
  }
  if (key === "id") return "Record reference";
  if (key.endsWith("Ids"))
    return `${humanizeLabel(key.slice(0, -3))} references`;
  if (key.endsWith("Id")) return `${humanizeLabel(key.slice(0, -2))} reference`;
  return humanizeLabel(key);
}

function formatAuditValue(value: unknown): string {
  if (value === null) return "None";
  if (typeof value === "string") {
    if (/^\d{4}-\d{2}-\d{2}T.*Z$/.test(value)) {
      const date = new Date(value);
      if (!Number.isNaN(date.valueOf())) return formatDate(value);
    }
    if (
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        value,
      )
    )
      return "Unresolved record";
    return value || "Empty";
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return value.toLocaleString("en-PH");
  return "Unavailable";
}

function AuditValue({
  value,
  path = "",
  detailLabels = {},
}: {
  value: unknown;
  path?: string;
  detailLabels?: Record<string, string>;
}) {
  const label = detailLabels[path];
  if (label) return <span>{label}</span>;

  if (Array.isArray(value)) {
    if (value.length === 0) return <span>None</span>;
    const simple = value.every(
      (item) =>
        item === null ||
        typeof item === "string" ||
        typeof item === "number" ||
        typeof item === "boolean",
    );
    if (simple) return <span>{value.map(formatAuditValue).join(", ")}</span>;
    return (
      <ul className="space-y-2">
        {value.map((item, index) => (
          <li
            key={index}
            className="rounded-md border border-border-soft bg-surface px-2.5 py-2"
          >
            <AuditValue
              value={item}
              path={`${path}[${index}]`}
              detailLabels={detailLabels}
            />
          </li>
        ))}
      </ul>
    );
  }

  if (isRecord(value)) {
    const entries = Object.entries(value);
    if (entries.length === 0) return <span>None</span>;
    return (
      <dl className="space-y-2 rounded-md border border-border-soft bg-surface p-2.5">
        {entries.map(([key, nestedValue]) => {
          const nestedPath = path ? `${path}.${key}` : key;
          return (
            <div
              key={nestedPath}
              className="grid gap-1 sm:grid-cols-[minmax(110px,0.7fr)_minmax(0,1.3fr)] sm:gap-3"
            >
              <dt className="text-xs font-medium text-muted-foreground">
                {humanizeDetailLabel(key, nestedPath, detailLabels)}
              </dt>
              <dd className="min-w-0 break-words text-sm text-foreground">
                <AuditValue
                  value={nestedValue}
                  path={nestedPath}
                  detailLabels={detailLabels}
                />
              </dd>
            </div>
          );
        })}
      </dl>
    );
  }

  return <span>{formatAuditValue(value)}</span>;
}

function AuditDetails({
  details,
  detailLabels,
}: {
  details: Record<string, unknown> | null;
  detailLabels: Record<string, string>;
}) {
  if (!details || Object.keys(details).length === 0) {
    return (
      <p className="rounded-lg border border-border-soft bg-background px-3 py-4 text-sm text-muted-foreground">
        No additional details
      </p>
    );
  }

  return (
    <dl className="max-h-72 overflow-auto rounded-lg border border-border-soft bg-background divide-y divide-border-soft">
      {Object.entries(details).map(([key, value]) => (
        <div
          key={key}
          className="grid gap-1 px-3 py-3 sm:grid-cols-[minmax(140px,0.7fr)_minmax(0,1.3fr)] sm:gap-4"
        >
          <dt className="text-sm font-medium text-muted-foreground">
            {humanizeDetailLabel(key, key, detailLabels)}
          </dt>
          <dd className="min-w-0 break-words text-sm text-foreground">
            <AuditValue value={value} path={key} detailLabels={detailLabels} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function errorMessage(error: unknown): string {
  return error instanceof ApiRequestError
    ? error.message
    : "Audit history could not be loaded. Please try again.";
}

export function AuditLogsView() {
  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [action, setAction] = useState<AuditAction | "">("");
  const [targetType, setTargetType] = useState<AuditTargetType | "">("");
  const [actorIdInput, setActorIdInput] = useState("");
  const [targetIdInput, setTargetIdInput] = useState("");
  const [fromInput, setFromInput] = useState("");
  const [toInput, setToInput] = useState("");
  const [filters, setFilters] = useState({
    actorId: "",
    targetId: "",
    from: "",
    to: "",
  });
  const [selected, setSelected] = useState<AuditLogEntry | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadEntries = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await listAuditLogs({
        page,
        limit: pageSize,
        action: action || undefined,
        targetType: targetType || undefined,
        actorId: filters.actorId || undefined,
        targetId: filters.targetId || undefined,
        from: filters.from || undefined,
        to: filters.to || undefined,
      });
      setEntries(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (caught: unknown) {
      setError(errorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  }, [action, filters, page, pageSize, targetType]);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setFilters({
      actorId: actorIdInput.trim(),
      targetId: targetIdInput.trim(),
      from: fromInput ? new Date(`${fromInput}T00:00:00`).toISOString() : "",
      to: toInput ? new Date(`${toInput}T23:59:59.999`).toISOString() : "",
    });
  }

  function clearFilters() {
    setPage(1);
    setAction("");
    setTargetType("");
    setActorIdInput("");
    setTargetIdInput("");
    setFromInput("");
    setToInput("");
    setFilters({ actorId: "", targetId: "", from: "", to: "" });
  }

  return (
    <div>
      <PageHeader
        title="Audit logs"
        description="Review staff actions recorded by the backend."
      />

      <Card className="mb-4">
        <form className="space-y-3" onSubmit={applyFilters}>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <select
              value={action}
              onChange={(event) => {
                setPage(1);
                setAction(event.target.value as AuditAction | "");
              }}
              aria-label="Filter by action"
              className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            >
              <option value="">All actions</option>
              {auditActions.map((value) => (
                <option key={value} value={value}>
                  {actionLabels[value]}
                </option>
              ))}
            </select>
            <select
              value={targetType}
              onChange={(event) => {
                setPage(1);
                setTargetType(event.target.value as AuditTargetType | "");
              }}
              aria-label="Filter by target type"
              className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            >
              <option value="">All target types</option>
              {auditTargetTypes.map((value) => (
                <option key={value} value={value}>
                  {targetTypeLabels[value]}
                </option>
              ))}
            </select>
            <Input
              value={fromInput}
              onChange={(event) => setFromInput(event.target.value)}
              type="date"
              aria-label="From date"
            />
            <Input
              value={toInput}
              min={fromInput || undefined}
              onChange={(event) => setToInput(event.target.value)}
              type="date"
              aria-label="To date"
            />
          </div>
          <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto_auto]">
            <Input
              value={actorIdInput}
              onChange={(event) => setActorIdInput(event.target.value)}
              placeholder="Actor UUID"
              aria-label="Filter by actor UUID"
            />
            <Input
              value={targetIdInput}
              onChange={(event) => setTargetIdInput(event.target.value)}
              placeholder="Target UUID"
              aria-label="Filter by target UUID"
            />
            <Button type="submit" variant="primary" className="justify-center">
              Search
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="justify-center"
              onClick={clearFilters}
            >
              Clear
            </Button>
          </div>
        </form>
      </Card>

      {error && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive-soft px-4 py-3 text-sm text-destructive"
        >
          <span>{error}</span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadEntries()}
          >
            Retry
          </Button>
        </div>
      )}

      <Card>
        {isLoading ? (
          <p
            className="py-16 text-center text-sm text-muted-foreground"
            role="status"
          >
            Loading audit history&hellip;
          </p>
        ) : entries.length === 0 ? (
          <EmptyState
            title="No audit events found"
            description="No security or administrative events match the current filters."
          />
        ) : (
          <div className="min-w-0">
            <Table
              label="Audit logs"
              columns={[
                { width: 190 },
                { width: 260 },
                { width: 220 },
                { width: 280 },
                { width: 60, fixed: true },
              ]}
            >
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Target</TableHead>
                  <TableHead sticky>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="text-muted-foreground">
                      {formatDate(entry.createdAt)}
                    </TableCell>
                    <TableCell>
                      {entry.actor ? (
                        <>
                          <p className="font-medium">
                            <TruncatedText>
                              {entry.actor.firstName} {entry.actor.lastName}
                            </TruncatedText>
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            <TruncatedText>{entry.actor.email}</TruncatedText>
                          </p>
                        </>
                      ) : (
                        <span className="text-muted-foreground">
                          System or unavailable actor
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="font-medium">
                      <TruncatedText>
                        {actionLabels[entry.action]}
                      </TruncatedText>
                    </TableCell>
                    <TableCell>
                      <p className="font-medium">
                        {entry.targetLabel ??
                          targetTypeLabels[entry.targetType]}
                      </p>
                      {entry.targetLabel && (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {targetTypeLabels[entry.targetType]}
                        </p>
                      )}
                    </TableCell>
                    <TableCell sticky>
                      <ActionPill>
                        <ActionButton
                          action="view"
                          onClick={() => setSelected(entry)}
                        >
                          Inspect
                        </ActionButton>
                      </ActionPill>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {!isLoading && !error && (
          <TablePagination
            pageSize={pageSize}
            onPageSizeChange={(size) => {
              setPage(1);
              setPageSize(size);
            }}
            page={page}
            totalPages={totalPages}
            total={total}
            count={entries.length}
            disabled={isLoading}
            onPageChange={setPage}
          />
        )}
      </Card>

      {selected && (
        <Dialog title="Audit event details" onClose={() => setSelected(null)}>
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <Detail label="Action" value={actionLabels[selected.action]} />
            <Detail label="Date" value={formatDate(selected.createdAt)} />
            <Detail
              label="IP address"
              value={selected.ipAddress ?? "Unavailable"}
            />
            <Detail
              label="Target"
              value={
                selected.targetLabel
                  ? `${selected.targetLabel} (${targetTypeLabels[selected.targetType]})`
                  : targetTypeLabels[selected.targetType]
              }
            />
          </dl>
          <div className="mt-5">
            <p className="text-xs font-semibold text-muted-foreground">
              Client
            </p>
            <p className="mt-1 break-words text-sm">
              {selected.userAgent ?? "Unavailable"}
            </p>
          </div>
          <div className="mt-5">
            <p className="text-xs font-semibold text-muted-foreground">
              Recorded details
            </p>
            <div className="mt-2">
              <AuditDetails
                details={selected.details}
                detailLabels={selected.detailLabels}
              />
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-all text-foreground">{value}</dd>
    </div>
  );
}
