"use client";

import { useId, useState, type FormEvent } from "react";
import { ChevronDown, Search } from "lucide-react";
import { Button, Dialog, Field, Input } from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import { updateRolePermissions } from "@/lib/staff/staff-api";
import type {
  EditableRoleKey,
  PermissionOption,
  RoleOption,
} from "@/lib/staff/types";

const moduleNames: Record<string, string> = {
  users: "Staff accounts",
  roles: "Roles",
  permissions: "Permission catalog",
  audit: "Audit logs",
  accommodations: "Accommodations",
  packages: "Packages",
  "booking-extras": "Booking extras",
  "booking-fees": "Booking fees",
  reservations: "Bookings",
  guests: "Guests",
  payments: "Payments",
  equipment: "Equipment",
  rentals: "Equipment rentals",
  housekeeping: "Housekeeping",
  "housekeeping-inventory": "Housekeeping inventory",
  staff: "Staff profiles",
  hris: "Human resources",
  revenue: "Revenue",
  settings: "Settings",
  vouchers: "Vouchers",
};
const actionNames: Record<string, string> = {
  read: "View",
  create: "Create",
  update: "Update",
  delete: "Delete",
  assign: "Assign",
  cancel: "Cancel",
  configure: "Configure",
  manage: "Manage",
  suspend: "Suspend",
  "reset-password": "Reset passwords",
  "check-in": "Check in",
  "check-out": "Check out",
  review_requests: "Review requests",
  amend: "Amend",
  refund: "Record refunds",
  void: "Void",
  review: "Review",
  waive: "Waive",
  issue: "Issue",
  return: "Return",
  "stock-in": "Receive stock",
  adjust: "Adjust",
  charges: "Record charges",
  payments: "Record payments",
  "void-payment": "Void payments",
  schedule: "Schedule",
  attendance: "Record attendance",
  leave: "Manage leave",
  approve: "Approve",
};
function words(value: string): string {
  return value.replace(/[-_]/g, " ");
}
function moduleName(key: string): string {
  return (
    moduleNames[key] ??
    words(key).replace(/^./, (letter) => letter.toUpperCase())
  );
}
function permissionName(key: string): string {
  const labels: Record<string, string> = {
    "users:reset-password": "Reset staff passwords",
    "reservations:check-in": "Check in guests",
    "reservations:check-out": "Check out guests",
    "reservations:review_requests": "Review booking requests",
    "payments:refund": "Record refunds",
    "rentals:charges": "Record rental charges",
    "rentals:payments": "Record rental payments",
    "rentals:void-payment": "Void rental payments",
    "housekeeping-inventory:stock-in": "Receive inventory stock",
    "hris:schedule": "Manage schedules",
    "hris:attendance": "Record attendance",
    "hris:leave": "Manage leave",
    "hris:approve": "Approve HR requests",
  };
  if (labels[key]) return labels[key];
  const [namespace, action] = key.split(":");
  if (!action) return moduleName(namespace);
  return `${actionNames[action] ?? moduleName(action)} ${moduleName(namespace).toLowerCase()}`;
}

export function RolePermissionsDialog({
  roles,
  permissionOptions,
  onClose,
  onSaved,
}: {
  roles: RoleOption[];
  permissionOptions: PermissionOption[];
  onClose: () => void;
  onSaved: (role: RoleOption) => void;
}) {
  const formId = useId();
  const editableRoles = roles.filter(
    (role): role is RoleOption & { key: EditableRoleKey } =>
      role.key !== "SUPERADMIN" && role.key !== "FINANCE",
  );
  const [roleKey, setRoleKey] = useState<EditableRoleKey | "">(
    editableRoles[0]?.key ?? "",
  );
  const selectedRole = editableRoles.find((role) => role.key === roleKey);
  const [selected, setSelected] = useState<string[]>(
    selectedRole?.permissions ?? [],
  );
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const selectedKeys = new Set(selected);
  const originalKeys = new Set(selectedRole?.permissions ?? []);
  const added = selected.filter((key) => !originalKeys.has(key)).length;
  const removed = [...originalKeys].filter(
    (key) => !selectedKeys.has(key),
  ).length;
  const changed = added + removed > 0;
  const unknownAssigned = selected.filter(
    (key) => !permissionOptions.some((permission) => permission.key === key),
  );
  const groups = new Map<string, PermissionOption[]>();
  for (const permission of permissionOptions) {
    const namespace = permission.key.split(":")[0];
    const entries = groups.get(namespace) ?? [];
    entries.push(permission);
    groups.set(namespace, entries);
  }
  const query = search.trim().toLowerCase();
  const visibleGroups = [...groups]
    .sort(([a], [b]) => moduleName(a).localeCompare(moduleName(b)))
    .map(([namespace, entries]) => ({
      namespace,
      entries,
      shown: entries.filter(
        (permission) =>
          (filter === "all" ||
            selectedKeys.has(permission.key) === (filter === "enabled")) &&
          `${moduleName(namespace)} ${permissionName(permission.key)} ${permission.key} ${permission.description}`
            .toLowerCase()
            .includes(query),
      ),
    }))
    .filter((group) => group.shown.length > 0);
  const filtered = query.length > 0 || filter !== "all";

  function toggle(keys: string[], checked: boolean) {
    setSelected((current) =>
      checked
        ? [...new Set([...current, ...keys])]
        : current.filter((key) => !keys.includes(key)),
    );
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!roleKey || !selectedRole || !changed || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      onSaved(
        await updateRolePermissions(roleKey, [...new Set(selected)].sort()),
      );
    } catch (caught: unknown) {
      setError(
        caught instanceof ApiRequestError
          ? caught.message
          : "The request could not be completed. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }
  function close() {
    if (!submitting) onClose();
  }

  return (
    <Dialog
      title="Manage role permissions"
      size="lg"
      onClose={close}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="text-xs text-muted-foreground"
            role="status"
            aria-live="polite"
          >
            {changed ? (
              <span className="font-medium text-foreground">
                {added} added · {removed} removed
              </span>
            ) : (
              "No pending changes"
            )}
            <span className="mt-1 block">
              {selected.length} permissions enabled
            </span>
            <span className="mt-1 block">
              Saving signs out staff assigned to this role.
            </span>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={close} disabled={submitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              form={formId}
              loading={submitting}
              disabled={
                submitting ||
                !roleKey ||
                !changed ||
                permissionOptions.length === 0
              }
            >
              Save changes
            </Button>
          </div>
        </div>
      }
    >
      <form id={formId} className="space-y-4" onSubmit={submit}>
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive-soft p-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <Field label="Role" required>
          <select
            value={roleKey}
            required
            disabled={submitting}
            onChange={(event) => {
              const role = editableRoles.find(
                (entry) => entry.key === event.target.value,
              );
              if (!role) return;
              setRoleKey(role.key);
              setSelected(role.permissions);
              setError(null);
            }}
            className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          >
            {editableRoles.map((role) => (
              <option key={role.key} value={role.key}>
                {role.name}
              </option>
            ))}
          </select>
        </Field>
        <fieldset disabled={submitting} className="min-w-0 space-y-3">
          <legend className="mb-2 text-sm font-semibold">
            Assigned permissions
          </legend>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative min-w-0 flex-1">
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="pl-9"
                placeholder="Search permissions…"
                aria-label="Search permissions"
                type="search"
              />
            </div>
            <select
              aria-label="Filter permissions"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              className="rounded-[9px] border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            >
              <option value="all">All permissions</option>
              <option value="enabled">Enabled</option>
              <option value="disabled">Disabled</option>
            </select>
          </div>
          {filtered && (
            <p className="text-xs text-muted-foreground">
              Group controls affect only the permissions shown.
            </p>
          )}
          {visibleGroups.map(({ namespace, entries, shown }) => (
            <details
              key={namespace}
              className="group rounded-xl border border-border"
            >
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 rounded-xl bg-background px-3 py-3 text-sm focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                <ChevronDown
                  size={16}
                  aria-hidden="true"
                  className="shrink-0 -rotate-90 transition-transform group-open:rotate-0 motion-reduce:transition-none"
                />
                <span className="font-semibold">{moduleName(namespace)}</span>
                <span className="ml-auto text-xs text-muted-foreground">
                  {
                    entries.filter((entry) => selectedKeys.has(entry.key))
                      .length
                  }{" "}
                  of {entries.length} enabled
                </span>
              </summary>
              <div className="flex flex-wrap justify-end gap-1 border-t border-border px-3 py-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={
                    submitting ||
                    shown.every((entry) => selectedKeys.has(entry.key))
                  }
                  aria-label={`Select ${filtered ? "shown" : "all"} ${moduleName(namespace)} permissions`}
                  onClick={() =>
                    toggle(
                      shown.map((entry) => entry.key),
                      true,
                    )
                  }
                >
                  {filtered ? "Select shown" : "Select all"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={
                    submitting ||
                    shown.every((entry) => !selectedKeys.has(entry.key))
                  }
                  aria-label={`Clear ${filtered ? "shown" : "all"} ${moduleName(namespace)} permissions`}
                  onClick={() =>
                    toggle(
                      shown.map((entry) => entry.key),
                      false,
                    )
                  }
                >
                  {filtered ? "Clear shown" : "Clear"}
                </Button>
              </div>
              <div className="space-y-1 px-2 pb-2">
                {shown.map((permission) => (
                  <label
                    key={permission.key}
                    className="flex cursor-pointer items-start gap-3 rounded-lg px-3 py-2.5 hover:bg-background"
                  >
                    <input
                      type="checkbox"
                      checked={selectedKeys.has(permission.key)}
                      disabled={submitting}
                      onChange={(event) =>
                        toggle([permission.key], event.target.checked)
                      }
                      aria-label={permissionName(permission.key)}
                      className="mt-1 h-4 w-4 shrink-0 accent-primary"
                    />
                    <span className="min-w-0 space-y-0.5">
                      <span className="block text-sm font-medium">
                        {permissionName(permission.key)}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {permission.description}
                      </span>
                      <span className="block text-[11px] text-muted-foreground [overflow-wrap:anywhere]">
                        {permission.key}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </details>
          ))}
          {visibleGroups.length === 0 && (
            <p className="rounded-lg border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
              {permissionOptions.length === 0
                ? "No assignable permissions are available."
                : "No permissions match your search or filter."}
            </p>
          )}
          {unknownAssigned.length > 0 && (
            <div className="rounded-lg border border-border p-3 text-xs text-muted-foreground">
              <p className="mb-2 font-semibold text-foreground">
                Other assigned permissions
              </p>
              <p>
                These permissions are absent from the catalog and will be
                preserved automatically.
              </p>
              {unknownAssigned.map((key) => (
                <p key={key} className="mt-1 [overflow-wrap:anywhere]">
                  {key}
                </p>
              ))}
            </div>
          )}
        </fieldset>
      </form>
    </Dialog>
  );
}
