"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  StatusBadge,
} from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import {
  createStaff,
  deleteStaff,
  getStaff,
  listPermissions,
  listRoles,
  listStaff,
  resetStaffPassword,
  updateStaff,
  updateStaffStatus,
  updateRolePermissions,
} from "@/lib/staff/staff-api";
import type {
  CreateStaffInput,
  EditableRoleKey,
  PermissionOption,
  RoleOption,
  StaffRole,
  StaffStatus,
  StaffUser,
} from "@/lib/staff/types";

type DialogState =
  | { type: "create" }
  | {
      type: "details" | "edit" | "status" | "reset" | "delete";
      user: StaffUser;
    };

const roleLabels: Record<StaffRole, string> = {
  SUPERADMIN: "Superadmin",
  ADMIN: "Admin",
  MANAGER: "Manager",
  FRONT_DESK: "Front desk",
  HOUSEKEEPING: "Housekeeping",
  HR: "Human Resources",
  STAFF: "Staff",
};

function formatDate(value: string | null): string {
  if (!value) return "Never";
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

function getErrorMessage(error: unknown): string {
  return error instanceof ApiRequestError
    ? error.message
    : "The request could not be completed. Please try again.";
}

function getFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiRequestError)) return {};
  return Object.fromEntries(
    (error.body?.errors ?? [])
      .filter((issue) => typeof issue.path[0] === "string")
      .map((issue) => [String(issue.path[0]), issue.message]),
  );
}

function StaffTableSkeleton({ rows }: { rows: number }) {
  return (
    <div
      className="overflow-x-auto"
      role="status"
      aria-label="Loading staff accounts"
    >
      <table className="w-full min-w-180 border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-border text-xs text-muted-foreground">
            <th className="px-3 py-3 font-semibold">Staff member</th>
            <th className="px-3 py-3 font-semibold">Role</th>
            <th className="px-3 py-3 font-semibold">Status</th>
            <th className="px-3 py-3 font-semibold">Last login</th>
            <th className="px-3 py-3 text-right font-semibold">Action</th>
          </tr>
        </thead>
        <tbody aria-hidden="true">
          {Array.from({ length: rows }, (_, index) => (
            <tr
              key={index}
              className="border-b border-border-soft last:border-0"
            >
              {["w-40", "w-20", "w-20", "w-28", "ml-auto w-20"].map(
                (width, cellIndex) => (
                  <td key={cellIndex} className="px-3 py-4">
                    <span
                      className={`block h-3 animate-pulse rounded bg-border-soft ${width}`}
                    />
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function StaffAccessView() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [permissionOptions, setPermissionOptions] = useState<
    PermissionOption[]
  >([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StaffStatus | "">("");
  const [role, setRole] = useState<StaffRole | "">("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadingDetailsId, setLoadingDetailsId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [permissionsOpen, setPermissionsOpen] = useState(false);

  const canCreate = hasPermission(currentUser, permissions.usersCreate);
  const canEdit = hasPermission(currentUser, permissions.usersUpdate);
  const canSuspend = hasPermission(currentUser, permissions.usersSuspend);
  const canReset = hasPermission(currentUser, permissions.usersResetPassword);
  const canReadRoles = hasPermission(currentUser, permissions.rolesRead);
  const canReadPermissions = hasPermission(
    currentUser,
    permissions.permissionsRead,
  );
  const canUpdateRoles = hasPermission(currentUser, permissions.rolesUpdate);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await listStaff({
        page,
        limit: pageSize,
        search: search || undefined,
        status: status || undefined,
        role: role || undefined,
      });
      setUsers(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  }, [page, pageSize, role, search, status]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    if (!canReadRoles) return;
    void listRoles()
      .then(setRoles)
      .catch((caught: unknown) => setError(getErrorMessage(caught)));
  }, [canReadRoles]);

  useEffect(() => {
    if (!canReadPermissions) return;
    void listPermissions()
      .then(setPermissionOptions)
      .catch((caught: unknown) => setError(getErrorMessage(caught)));
  }, [canReadPermissions]);

  async function openDetails(user: StaffUser) {
    setError(null);
    setLoadingDetailsId(user.id);
    try {
      const detail = await getStaff(user.id);
      setDialog({ type: "details", user: detail });
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    } finally {
      setLoadingDetailsId(null);
    }
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  async function afterMutation(message: string) {
    setDialog(null);
    setNotice(message);
    await loadUsers();
  }

  return (
    <div>
      <PageHeader
        title="Staff access"
        description="Create and manage staff accounts, roles, and permissions."
      >
        {canReadRoles && canReadPermissions && canUpdateRoles && (
          <Button
            variant="secondary"
            disabled={
              permissionOptions.length === 0 ||
              roles.every((role) => role.key === "SUPERADMIN")
            }
            onClick={() => setPermissionsOpen(true)}
          >
            Manage role permissions
          </Button>
        )}
        {canCreate && canReadRoles && (
          <Button onClick={() => setDialog({ type: "create" })}>
            Add staff account
          </Button>
        )}
      </PageHeader>

      {notice && (
        <p
          role="status"
          className="mb-4 rounded-lg border border-primary/20 bg-primary-soft px-4 py-3 text-sm text-foreground"
        >
          {notice}
        </p>
      )}

      <Card className="mb-4">
        <form
          className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_180px_180px_auto]"
          onSubmit={applyFilters}
        >
          <Input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search name or email"
            aria-label="Search staff accounts"
            maxLength={200}
          />
          <Select
            value={status}
            onChange={(event) => {
              setPage(1);
              setStatus(event.target.value as StaffStatus | "");
            }}
            options={["ACTIVE", "SUSPENDED"]}
            placeholder="All statuses"
            aria-label="Filter by status"
          />
          <select
            value={role}
            onChange={(event) => {
              setPage(1);
              setRole(event.target.value as StaffRole | "");
            }}
            aria-label="Filter by role"
            className="w-full cursor-pointer rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          >
            <option value="">All roles</option>
            {roles.map((item) => (
              <option key={item.key} value={item.key}>
                {item.name}
              </option>
            ))}
          </select>
          <Button type="submit" variant="primary" className="justify-center">
            Search
          </Button>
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
            onClick={() => void loadUsers()}
          >
            Retry
          </Button>
        </div>
      )}

      <Card>
        {isLoading ? (
          <StaffTableSkeleton rows={pageSize} />
        ) : users.length === 0 ? (
          <EmptyState
            title="No staff accounts found"
            description="No visible accounts match the current filters. Privileged accounts may also be intentionally hidden by the backend."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-180 border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th className="px-3 py-3 font-semibold">Staff member</th>
                  <th className="px-3 py-3 font-semibold">Role</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 font-semibold">Last login</th>
                  <th className="px-3 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr
                    key={user.id}
                    className="border-b border-border-soft last:border-0"
                  >
                    <td className="px-3 py-3">
                      <p className="font-semibold text-foreground">
                        {user.firstName} {user.lastName}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {user.email}
                      </p>
                    </td>
                    <td className="px-3 py-3">{roleLabels[user.role]}</td>
                    <td className="px-3 py-3">
                      <StatusBadge
                        tone={user.status === "ACTIVE" ? "success" : "danger"}
                      >
                        {user.status === "ACTIVE" ? "Active" : "Suspended"}
                      </StatusBadge>
                      {user.mustChangePassword && (
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          Password change required
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">
                      {formatDate(user.lastLoginAt)}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={loadingDetailsId === user.id}
                        onClick={() => void openDetails(user)}
                      >
                        View
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!isLoading && users.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-soft pt-4 text-sm text-muted-foreground">
            <div className="flex flex-wrap items-center gap-4">
              <span>
                {total} visible account{total === 1 ? "" : "s"}
              </span>
              <label className="flex items-center gap-2">
                <span>Rows per page</span>
                <select
                  value={pageSize}
                  onChange={(event) => {
                    setPage(1);
                    setPageSize(Number(event.target.value));
                  }}
                  aria-label="Rows per page"
                  className="rounded-[9px] border border-border bg-surface px-2 py-1.5 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                >
                  {[5, 10, 20, 50].map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((value) => value - 1)}
              >
                Previous
              </Button>
              <span>
                Page {page} of {Math.max(totalPages, 1)}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((value) => value + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      {dialog?.type === "create" && (
        <StaffFormDialog
          title="Add staff account"
          roles={roles}
          onClose={() => setDialog(null)}
          onSubmit={async (input) => {
            await createStaff(input as CreateStaffInput);
            await afterMutation(
              "Staff account created. A password change will be required at first login.",
            );
          }}
        />
      )}

      {dialog?.type === "details" && (
        <StaffDetailsDialog
          user={dialog.user}
          canEdit={canEdit && canReadRoles}
          canSuspend={canSuspend}
          canReset={canReset}
          canDelete={
            canEdit &&
            dialog.user.status === "SUSPENDED" &&
            dialog.user.role !== "SUPERADMIN" &&
            dialog.user.id !== currentUser?.id
          }
          onClose={() => setDialog(null)}
          onAction={(type) => setDialog({ type, user: dialog.user })}
          onDelete={() => setDialog({ type: "delete", user: dialog.user })}
        />
      )}

      {dialog?.type === "edit" && (
        <StaffFormDialog
          title="Edit staff account"
          roles={roles}
          user={dialog.user}
          onClose={() => setDialog(null)}
          onSubmit={async (input) => {
            await updateStaff(dialog.user.id, input);
            await afterMutation("Staff account updated.");
          }}
        />
      )}

      {dialog?.type === "status" && (
        <StatusDialog
          user={dialog.user}
          onClose={() => setDialog(null)}
          onSubmit={async (nextStatus) => {
            await updateStaffStatus(dialog.user.id, nextStatus);
            await afterMutation(
              nextStatus === "ACTIVE"
                ? "Staff account reactivated."
                : "Staff account suspended.",
            );
          }}
        />
      )}

      {dialog?.type === "reset" && (
        <ResetPasswordDialog
          user={dialog.user}
          onClose={() => setDialog(null)}
          onSubmit={async (password) => {
            await resetStaffPassword(dialog.user.id, password);
            await afterMutation(
              "Temporary password assigned. Existing sessions were revoked.",
            );
          }}
        />
      )}
      {dialog?.type === "delete" && (
        <DeleteDialog
          user={dialog.user}
          onClose={() => setDialog(null)}
          onSubmit={async () => {
            await deleteStaff(dialog.user.id);
            await afterMutation("Staff account deleted permanently.");
          }}
        />
      )}
      {permissionsOpen && (
        <RolePermissionsDialog
          roles={roles}
          permissionOptions={permissionOptions}
          onClose={() => setPermissionsOpen(false)}
          onSaved={(updatedRole) => {
            setRoles((current) =>
              current.map((role) =>
                role.key === updatedRole.key ? updatedRole : role,
              ),
            );
            setPermissionsOpen(false);
            setNotice(
              `${updatedRole.name} permissions updated. Existing sessions for that role were revoked.`,
            );
          }}
        />
      )}
    </div>
  );
}

function RolePermissionsDialog({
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
  const editableRoles = roles.filter(
    (role): role is RoleOption & { key: EditableRoleKey } =>
      role.key !== "SUPERADMIN",
  );
  const [roleKey, setRoleKey] = useState<EditableRoleKey | "">(
    editableRoles[0]?.key ?? "",
  );
  const selectedRole = editableRoles.find((role) => role.key === roleKey);
  const [selected, setSelected] = useState<string[]>(
    selectedRole?.permissions ?? [],
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function selectRole(nextRoleKey: EditableRoleKey) {
    setRoleKey(nextRoleKey);
    setSelected(
      editableRoles.find((role) => role.key === nextRoleKey)?.permissions ?? [],
    );
    setError(null);
  }

  function toggle(permissionKey: string, checked: boolean) {
    setSelected((current) =>
      checked
        ? [...current, permissionKey]
        : current.filter((key) => key !== permissionKey),
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!roleKey || !selectedRole) return;
    const next = [...new Set(selected)].sort();
    const current = [...selectedRole.permissions].sort();
    if (JSON.stringify(next) === JSON.stringify(current)) {
      setError("No role permissions were changed.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      onSaved(await updateRolePermissions(roleKey, next));
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  const unknownAssigned = selected.filter(
    (key) => !permissionOptions.some((permission) => permission.key === key),
  );

  return (
    <Dialog title="Manage role permissions" onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Field label="Role" required>
          <select
            value={roleKey}
            required
            onChange={(event) =>
              selectRole(event.target.value as EditableRoleKey)
            }
            className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          >
            {editableRoles.map((role) => (
              <option key={role.key} value={role.key}>
                {role.name}
              </option>
            ))}
          </select>
        </Field>
        <fieldset>
          <legend className="text-sm font-semibold">
            Assigned permissions
          </legend>
          <p className="mt-1 text-xs text-muted-foreground">
            Saving replaces the role&apos;s complete permission set and revokes
            existing sessions for staff assigned to that role.
          </p>
          {permissionOptions.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              No assignable permissions are available.
            </p>
          ) : (
            <div className="mt-3 max-h-80 space-y-2 overflow-y-auto rounded-lg border border-border p-3">
              {permissionOptions.map((permission) => (
                <label
                  key={permission.key}
                  className="flex items-start gap-3 rounded-lg p-2 hover:bg-background"
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(permission.key)}
                    disabled={submitting}
                    onChange={(event) =>
                      toggle(permission.key, event.target.checked)
                    }
                    className="mt-1"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">
                      {permission.key}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {permission.description}
                    </span>
                  </span>
                </label>
              ))}
              {unknownAssigned.map((key) => (
                <label key={key} className="flex items-start gap-3 p-2">
                  <input type="checkbox" checked disabled className="mt-1" />
                  <span className="text-sm">
                    {key}
                    <span className="block text-xs text-muted-foreground">
                      Currently assigned but absent from the permission catalog;
                      preserved automatically.
                    </span>
                  </span>
                </label>
              ))}
            </div>
          )}
        </fieldset>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={submitting || !roleKey || permissionOptions.length === 0}
          >
            {submitting ? "Saving…" : "Replace permissions"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

interface StaffFormDialogProps {
  title: string;
  roles: RoleOption[];
  user?: StaffUser;
  onClose: () => void;
  onSubmit: (
    input: CreateStaffInput | Partial<CreateStaffInput>,
  ) => Promise<void>;
}

function StaffFormDialog({
  title,
  roles,
  user,
  onClose,
  onSubmit,
}: StaffFormDialogProps) {
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") || "").trim();
    const firstName = String(data.get("firstName") || "").trim();
    const lastName = String(data.get("lastName") || "").trim();
    const role = String(data.get("role") || "") as StaffRole;
    let input: CreateStaffInput | Partial<CreateStaffInput>;

    if (user) {
      input = {
        ...(email !== user.email && { email }),
        ...(firstName !== user.firstName && { firstName }),
        ...(lastName !== user.lastName && { lastName }),
        ...(role !== user.role && { role }),
      };

      if (Object.keys(input).length === 0) {
        setError("No account details were changed.");
        return;
      }
    } else {
      input = {
        email,
        firstName,
        lastName,
        role,
        temporaryPassword: String(data.get("temporaryPassword") || ""),
      };
    }

    setIsSubmitting(true);
    try {
      await onSubmit(input);
    } catch (caught: unknown) {
      const fields = getFieldErrors(caught);
      setFieldErrors(fields);
      if (Object.keys(fields).length === 0) setError(getErrorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog title={title} onClose={onClose}>
      <form className="space-y-4" onSubmit={handleSubmit}>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Field label="Email" required>
          <Input
            name="email"
            type="email"
            defaultValue={user?.email}
            required
          />
          <FieldError message={fieldErrors.email} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name" required>
            <Input
              name="firstName"
              defaultValue={user?.firstName}
              maxLength={100}
              required
            />
            <FieldError message={fieldErrors.firstName} />
          </Field>
          <Field label="Last name" required>
            <Input
              name="lastName"
              defaultValue={user?.lastName}
              maxLength={100}
              required
            />
            <FieldError message={fieldErrors.lastName} />
          </Field>
        </div>
        <Field label="Role" required>
          <select
            name="role"
            defaultValue={user?.role ?? ""}
            required
            className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          >
            <option value="" disabled>
              Select a role
            </option>
            {roles.map((role) => (
              <option key={role.key} value={role.key}>
                {role.name}
              </option>
            ))}
          </select>
          <FieldError message={fieldErrors.role} />
        </Field>
        {!user && (
          <Field label="Temporary password" required>
            <Input
              name="temporaryPassword"
              type="password"
              minLength={12}
              maxLength={128}
              required
            />
            <span className="mt-1.5 block text-xs font-normal text-muted-foreground">
              Use 12 to 128 characters.
            </span>
            <FieldError message={fieldErrors.temporaryPassword} />
          </Field>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function StaffDetailsDialog({
  user,
  canEdit,
  canSuspend,
  canReset,
  canDelete,
  onClose,
  onAction,
  onDelete,
}: {
  user: StaffUser;
  canEdit: boolean;
  canSuspend: boolean;
  canReset: boolean;
  canDelete: boolean;
  onClose: () => void;
  onAction: (type: "edit" | "status" | "reset") => void;
  onDelete: () => void;
}) {
  return (
    <Dialog title="Staff account details" onClose={onClose}>
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <Detail label="Name" value={`${user.firstName} ${user.lastName}`} />
        <Detail label="Email" value={user.email} />
        <Detail label="Role" value={roleLabels[user.role]} />
        <Detail
          label="Status"
          value={user.status === "ACTIVE" ? "Active" : "Suspended"}
        />
        <Detail label="Last login" value={formatDate(user.lastLoginAt)} />
        <Detail label="Created" value={formatDate(user.createdAt)} />
      </dl>
      <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-border-soft pt-4">
        {canReset && (
          <Button variant="secondary" onClick={() => onAction("reset")}>
            Reset password
          </Button>
        )}
        {canSuspend && (
          <Button variant="secondary" onClick={() => onAction("status")}>
            {user.status === "ACTIVE" ? "Suspend" : "Reactivate"}
          </Button>
        )}
        {canEdit && (
          <Button onClick={() => onAction("edit")}>Edit account</Button>
        )}
        {canDelete && (
          <Button variant="danger" onClick={onDelete}>
            Delete permanently
          </Button>
        )}
      </div>
    </Dialog>
  );
}

function DeleteDialog({
  user,
  onClose,
  onSubmit,
}: {
  user: StaffUser;
  onClose: () => void;
  onSubmit: () => Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit();
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog title="Delete staff account" onClose={onClose}>
      <p className="text-sm leading-6 text-muted-foreground">
        Permanently delete <span className="font-semibold">{user.email}</span>?
        This cannot be undone. The account should already be suspended, and
        superadmin or your own account cannot be removed here.
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="button"
          variant="danger"
          disabled={submitting}
          onClick={() => void submit()}
        >
          {submitting ? "Deleting..." : "Delete permanently"}
        </Button>
      </div>
    </Dialog>
  );
}

function StatusDialog({
  user,
  onClose,
  onSubmit,
}: {
  user: StaffUser;
  onClose: () => void;
  onSubmit: (status: StaffStatus) => Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const nextStatus: StaffStatus =
    user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
  async function submit() {
    setIsSubmitting(true);
    setError(null);
    try {
      await onSubmit(nextStatus);
    } catch (caught: unknown) {
      setError(getErrorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  }
  return (
    <Dialog
      title={nextStatus === "ACTIVE" ? "Reactivate account" : "Suspend account"}
      onClose={onClose}
    >
      <p className="text-sm leading-6 text-muted-foreground">
        {nextStatus === "ACTIVE"
          ? "Restore access for"
          : "Revoke active sessions and suspend"}{" "}
        {user.firstName} {user.lastName}?
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant={nextStatus === "ACTIVE" ? "primary" : "danger"}
          onClick={() => void submit()}
          disabled={isSubmitting}
        >
          {isSubmitting
            ? "Saving…"
            : nextStatus === "ACTIVE"
              ? "Reactivate"
              : "Suspend"}
        </Button>
      </div>
    </Dialog>
  );
}

function ResetPasswordDialog({
  user,
  onClose,
  onSubmit,
}: {
  user: StaffUser;
  onClose: () => void;
  onSubmit: (password: string) => Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(
      new FormData(event.currentTarget).get("temporaryPassword") || "",
    );
    setError(null);
    setFieldError(null);
    setIsSubmitting(true);
    try {
      await onSubmit(password);
    } catch (caught: unknown) {
      const fields = getFieldErrors(caught);
      setFieldError(fields.temporaryPassword ?? null);
      if (!fields.temporaryPassword) setError(getErrorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  }
  return (
    <Dialog title="Reset staff password" onClose={onClose}>
      <p className="mb-4 text-sm leading-6 text-muted-foreground">
        Assign a temporary password to {user.firstName} {user.lastName}. Their
        active sessions will be revoked.
      </p>
      <form onSubmit={submit} className="space-y-4">
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Field label="Temporary password" required>
          <Input
            name="temporaryPassword"
            type="password"
            minLength={12}
            maxLength={128}
            required
          />
          <span className="mt-1.5 block text-xs font-normal text-muted-foreground">
            Use 12 to 128 characters.
          </span>
          <FieldError message={fieldError ?? undefined} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Resetting…" : "Reset password"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function FieldError({ message }: { message?: string }) {
  return message ? (
    <span className="mt-1.5 block text-xs font-normal text-destructive">
      {message}
    </span>
  ) : null;
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-foreground">{value}</dd>
    </div>
  );
}
