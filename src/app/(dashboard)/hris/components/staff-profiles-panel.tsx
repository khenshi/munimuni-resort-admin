"use client";
import { HrisToolbarActions } from "./hris-toolbar-actions";
import { useAutoDismissNotice } from "./use-auto-dismiss-notice";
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
  Field,
  Input,
  Select,
  StatusBadge,
} from "@/components/ui";

import { useCallback, useEffect, useMemo, useState, useRef } from "react";

import { ApiRequestError } from "@/lib/api";
import {
  createStaffProfile,
  getStaffProfile,
  getStaffSummary,
  listLeaves,
  listStaffHistory,
  listStaffProfiles,
  updateStaffAccountLink,
  updateStaffEmployment,
  updateStaffProfile,
} from "@/lib/hris";
import { hrisErrorMessage, hrisFieldErrors } from "@/lib/hris/error-messages";
import { formatHrisDate, formatHrisDateRange } from "./hris-date";
import { dateRangeForPreset, manilaToday } from "./hris-filter-controls";
import { HrisStatus } from "./hris-status";
import type {
  CreateStaffProfileInput,
  EmploymentStatus,
  EmploymentType,
  HrisCatalogItem,
  HrisDepartment,
  HrisLeave,
  HrisSummary,
  StaffHistoryEntry,
  HrisUserOption,
  StaffProfile,
} from "@/lib/hris";

const employmentTypes: EmploymentType[] = [
  "REGULAR",
  "PROBATIONARY",
  "CONTRACT",
  "SEASONAL",
  "PART_TIME",
];

function labelFor(items: HrisCatalogItem[] | HrisDepartment[], id: string) {
  return items.find((item) => item.id === id)?.name ?? "Unavailable";
}

function historyTime(value: string) {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

function snapshotValue(value: unknown) {
  if (value === null) return "Not set";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean")
    return String(value);
  return JSON.stringify(value);
}

function formatMinutes(value: number) {
  return `${Math.floor(value / 60)}h ${value % 60}m`;
}

function SummaryMetric({
  label,
  value,
}: {
  label: string;
  value: number | string;
}) {
  return (
    <div className="border-b border-border-soft pb-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-base font-semibold tabular-nums text-foreground">
        {value}
      </dd>
    </div>
  );
}

export function StaffProfilesPanel({
  departments,
  jobTitles,
  users,
  canManage,
  canViewSummary,
  toolbarTarget,
}: {
  departments: HrisDepartment[];
  jobTitles: HrisCatalogItem[];
  users: HrisUserOption[];
  canManage: boolean;
  canViewSummary: boolean;
  toolbarTarget?: HTMLElement | null;
}) {
  const [profiles, setProfiles] = useState<StaffProfile[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [status, setStatus] = useState<"" | EmploymentStatus>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [dialogFieldErrors, setDialogFieldErrors] = useState<
    Record<string, string>
  >({});
  const [dialog, setDialog] = useState<
    | { kind: "create" }
    | {
        kind: "edit" | "account" | "employment" | "history";
        profile: StaffProfile;
      }
    | null
  >(null);

  const loadSequence = useRef(0);
  useAutoDismissNotice(notice, () => setNotice(null));
  const load = useCallback(async () => {
    const sequence = ++loadSequence.current;
    setLoading(true);
    setError(null);
    try {
      const response = await listStaffProfiles({
        page,
        limit: pageSize,
        search,
        departmentId: departmentId || undefined,
        status: status || undefined,
      });
      if (sequence !== loadSequence.current) return;
      setProfiles(response.data);
      setTotal(response.pagination.total);
      setTotalPages(Math.max(1, response.pagination.totalPages));
    } catch (caught) {
      if (sequence !== loadSequence.current) return;
      setError(
        hrisErrorMessage(
          caught,
          "Staff profiles could not be loaded. Check your connection and try again.",
          "staff profiles",
        ),
      );
    } finally {
      if (sequence === loadSequence.current) setLoading(false);
    }
  }, [departmentId, page, pageSize, search, status]);

  useEffect(() => {
    void load();
    return () => {
      loadSequence.current += 1;
    };
  }, [load]);

  async function perform(
    action: () => Promise<StaffProfile>,
    success: string,
    context: "staff profile" | "linked account" | "employment",
  ) {
    setError(null);
    setNotice(null);
    setDialogError(null);
    setDialogFieldErrors({});
    try {
      await action();
      setNotice(success);
      await load();
      setDialog(null);
      return true;
    } catch (caught) {
      setDialogFieldErrors(hrisFieldErrors(caught));
      setDialogError(
        hrisErrorMessage(
          caught,
          `${context[0].toUpperCase()}${context.slice(1)} could not be saved. Check the details and try again.`,
          context,
        ),
      );
      if (
        caught instanceof ApiRequestError &&
        caught.status === 409 &&
        dialog &&
        "profile" in dialog
      ) {
        try {
          const fresh = await getStaffProfile(dialog.profile.id);
          setDialog({ ...dialog, profile: fresh });
        } catch {
          // The prominent conflict message still gives the user a safe retry path.
        }
      }
      return false;
    }
  }

  return (
    <section className="space-y-4">
      {canManage && (
        <HrisToolbarActions target={toolbarTarget}>
          <Button
            onClick={() => {
              setDialogError(null);
              setDialogFieldErrors({});
              setDialog({ kind: "create" });
            }}
          >
            Add staff profile
          </Button>
        </HrisToolbarActions>
      )}

      {notice && (
        <p
          role="status"
          className="rounded-lg border border-primary/20 bg-primary-soft px-4 py-3 text-sm"
        >
          {notice}
        </p>
      )}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive-soft px-4 py-3 text-sm text-destructive"
        >
          <span>{error}</span>
          <Button size="sm" variant="secondary" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}
      <Card>
        <div className="mb-5 grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,0.75fr)_auto]">
          <Field label="Search staff">
            <Input
              value={search}
              placeholder="Name or employee number"
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </Field>
          <Field label="Department">
            <Select
              value={departmentId}
              onChange={(event) => {
                setDepartmentId(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All departments</option>
              {departments.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Employment status">
            <Select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as "" | EmploymentStatus);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="ENDED">Ended</option>
            </Select>
          </Field>
          <div className="flex">
            <Button
              variant="secondary"
              onClick={() => void load()}
              disabled={loading}
            >
              Refresh
            </Button>
          </div>
        </div>
        {loading ? (
          <p
            role="status"
            className="py-12 text-center text-sm text-muted-foreground"
          >
            Loading staff profiles…
          </p>
        ) : profiles.length ? (
          <div className="min-w-0">
            <Table
              label="Staff profiles"
              className="[&_tbody_td]:py-4"
              columns={[
                { width: 270 },
                { width: 200 },
                { width: 140 },
                { width: 220 },
                { width: 148, fixed: true },
              ]}
            >
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Employment</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead sticky>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {profiles.map((profile) => {
                  const account = users.find(
                    (user) => user.id === profile.userId,
                  );
                  return (
                    <TableRow key={profile.id}>
                      <TableCell>
                        <p className="font-medium">
                          <TruncatedText>
                            {profile.firstName} {profile.lastName}
                          </TruncatedText>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          <TruncatedText>
                            {profile.employeeNumber}
                          </TruncatedText>
                        </p>
                      </TableCell>
                      <TableCell>
                        <TruncatedText>
                          {labelFor(departments, profile.departmentId)}
                        </TruncatedText>
                        <p className="text-xs text-muted-foreground">
                          <TruncatedText>
                            {labelFor(jobTitles, profile.jobTitleId)}
                          </TruncatedText>
                        </p>
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          tone={
                            profile.status === "ACTIVE" ? "success" : "neutral"
                          }
                        >
                          {profile.status === "ACTIVE" ? "Active" : "Ended"}
                        </StatusBadge>
                        {profile.status === "ENDED" && profile.endDate && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {formatHrisDate(profile.endDate)}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        {!profile.userId ? (
                          <StatusBadge>Not linked</StatusBadge>
                        ) : account ? (
                          <div className="space-y-1">
                            <p className="font-medium">
                              <TruncatedText>{account.email}</TruncatedText>
                            </p>
                            {account.status === "SUSPENDED" && (
                              <StatusBadge tone="danger">Suspended</StatusBadge>
                            )}
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground">
                            Linked account unavailable
                          </span>
                        )}
                      </TableCell>
                      <TableCell sticky>
                        <ActionPill
                          name={`${profile.firstName} ${profile.lastName}`}
                        >
                          <ActionButton
                            action="details"
                            size="sm"
                            onClick={() => {
                              setDialogError(null);
                              setDialogFieldErrors({});
                              setDialog({ kind: "history", profile });
                            }}
                          >
                            Details
                          </ActionButton>
                          {canManage && (
                            <>
                              <ActionButton
                                action="edit"
                                size="sm"
                                onClick={() => {
                                  setDialogError(null);
                                  setDialogFieldErrors({});
                                  setDialog({ kind: "edit", profile });
                                }}
                              >
                                Edit
                              </ActionButton>
                              <ActionButton
                                action="account"
                                size="sm"
                                onClick={() => {
                                  setDialogError(null);
                                  setDialogFieldErrors({});
                                  setDialog({ kind: "account", profile });
                                }}
                              >
                                Account
                              </ActionButton>
                              <ActionButton
                                action={
                                  profile.status === "ACTIVE" ? "end" : "rehire"
                                }
                                size="sm"
                                className="min-w-18 justify-center"
                                onClick={() => {
                                  setDialogError(null);
                                  setDialogFieldErrors({});
                                  setDialog({ kind: "employment", profile });
                                }}
                              >
                                {profile.status === "ACTIVE" ? "End" : "Rehire"}
                              </ActionButton>
                            </>
                          )}
                        </ActionPill>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        ) : (
          <EmptyState
            title="No staff profiles found"
            description={
              canManage
                ? "Create a profile after departments and job titles are configured."
                : "Try changing the filters."
            }
          />
        )}

        {!loading && !error && (
          <TablePagination
            pageSize={pageSize}
            onPageSizeChange={(size) => {
              setPage(1);
              setPageSize(size);
            }}
            page={page}
            totalPages={totalPages}
            total={total}
            count={profiles.length}
            disabled={loading}
            onPageChange={setPage}
          />
        )}
      </Card>
      {dialog?.kind === "create" && (
        <StaffFormDialog
          departments={departments}
          jobTitles={jobTitles}
          error={dialogError}
          fieldErrors={dialogFieldErrors}
          onClose={() => setDialog(null)}
          onSave={(input) =>
            perform(
              () => createStaffProfile(input),
              "Staff profile created.",
              "staff profile",
            )
          }
        />
      )}
      {dialog?.kind === "edit" && (
        <StaffFormDialog
          profile={dialog.profile}
          departments={departments}
          jobTitles={jobTitles}
          error={dialogError}
          fieldErrors={dialogFieldErrors}
          onClose={() => setDialog(null)}
          onSave={(input, reason) =>
            perform(
              () =>
                updateStaffProfile(dialog.profile.id, {
                  ...input,
                  version: dialog.profile.version,
                  reason: reason ?? "",
                }),
              "Staff profile updated.",
              "staff profile",
            )
          }
        />
      )}
      {dialog?.kind === "account" && (
        <AccountDialog
          profile={dialog.profile}
          users={users}
          error={dialogError}
          fieldErrors={dialogFieldErrors}
          onClose={() => setDialog(null)}
          onSave={(userId, reason) =>
            perform(
              () =>
                updateStaffAccountLink(dialog.profile.id, {
                  userId,
                  version: dialog.profile.version,
                  reason,
                }),
              userId ? "Login account linked." : "Login account unlinked.",
              "linked account",
            )
          }
        />
      )}
      {dialog?.kind === "employment" && (
        <EmploymentDialog
          profile={dialog.profile}
          error={dialogError}
          fieldErrors={dialogFieldErrors}
          onClose={() => setDialog(null)}
          onSave={(statusValue, endDate, reason) =>
            perform(
              () =>
                updateStaffEmployment(dialog.profile.id, {
                  status: statusValue,
                  endDate,
                  version: dialog.profile.version,
                  reason,
                }),
              statusValue === "ACTIVE"
                ? "Staff profile rehired."
                : "Employment ended.",
              "employment",
            )
          }
        />
      )}
      {dialog?.kind === "history" && (
        <HistoryDialog
          profile={dialog.profile}
          departments={departments}
          jobTitles={jobTitles}
          canViewSummary={canViewSummary}
          canViewHistory={canManage}
          onClose={() => setDialog(null)}
        />
      )}
    </section>
  );
}

function StaffFormDialog({
  profile,
  departments,
  jobTitles,
  error,
  fieldErrors,
  onClose,
  onSave,
}: {
  profile?: StaffProfile;
  departments: HrisDepartment[];
  jobTitles: HrisCatalogItem[];
  error?: string | null;
  fieldErrors?: Record<string, string>;
  onClose: () => void;
  onSave: (input: CreateStaffProfileInput, reason?: string) => Promise<boolean>;
}) {
  const initial = useMemo(() => profile ?? null, [profile]);
  const [saving, setSaving] = useState(false);
  const [values, setValues] = useState({
    employeeNumber: initial?.employeeNumber ?? "",
    firstName: initial?.firstName ?? "",
    lastName: initial?.lastName ?? "",
    email: initial?.email ?? "",
    phone: initial?.phone ?? "",
    emergencyContactName: initial?.emergencyContactName ?? "",
    emergencyContactPhone: initial?.emergencyContactPhone ?? "",
    departmentId:
      initial?.departmentId ??
      departments.find((item) => item.active)?.id ??
      "",
    jobTitleId:
      initial?.jobTitleId ?? jobTitles.find((item) => item.active)?.id ?? "",
    employmentType: initial?.employmentType ?? "REGULAR",
    startDate: initial?.startDate ?? "",
    reason: "",
  });
  const change = (key: keyof typeof values, value: string) =>
    setValues((current) => ({ ...current, [key]: value }));
  return (
    <Dialog
      title={profile ? "Edit staff profile" : "Add staff profile"}
      description={
        profile
          ? "Explain the change for the personnel audit history."
          : "This creates a personnel profile, not a login account."
      }
      onClose={onClose}
      size="lg"
    >
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          setSaving(true);
          try {
            await onSave(
              {
                employeeNumber: values.employeeNumber.trim(),
                firstName: values.firstName.trim(),
                lastName: values.lastName.trim(),
                email: values.email.trim(),
                phone: values.phone.trim(),
                emergencyContactName: values.emergencyContactName.trim(),
                emergencyContactPhone: values.emergencyContactPhone.trim(),
                departmentId: values.departmentId,
                jobTitleId: values.jobTitleId,
                employmentType: values.employmentType as EmploymentType,
                startDate: values.startDate,
              },
              profile ? values.reason.trim() : undefined,
            );
          } finally {
            setSaving(false);
          }
        }}
      >
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-destructive-border bg-destructive-soft px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Employee number"
            required
            error={fieldErrors?.employeeNumber}
          >
            <Input
              autoFocus
              required
              maxLength={50}
              value={values.employeeNumber}
              onChange={(event) => change("employeeNumber", event.target.value)}
            />
          </Field>
          <Field label="Start date" required error={fieldErrors?.startDate}>
            <Input
              type="date"
              required
              value={values.startDate}
              onChange={(event) => change("startDate", event.target.value)}
            />
          </Field>
          <Field label="First name" required error={fieldErrors?.firstName}>
            <Input
              required
              maxLength={100}
              value={values.firstName}
              onChange={(event) => change("firstName", event.target.value)}
            />
          </Field>
          <Field label="Last name" required error={fieldErrors?.lastName}>
            <Input
              required
              maxLength={100}
              value={values.lastName}
              onChange={(event) => change("lastName", event.target.value)}
            />
          </Field>
          <Field label="Department" required error={fieldErrors?.departmentId}>
            <Select
              required
              value={values.departmentId}
              onChange={(event) => change("departmentId", event.target.value)}
            >
              <option value="">Select department</option>
              {departments
                .filter(
                  (item) => item.active || item.id === profile?.departmentId,
                )
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Job title" required error={fieldErrors?.jobTitleId}>
            <Select
              required
              value={values.jobTitleId}
              onChange={(event) => change("jobTitleId", event.target.value)}
            >
              <option value="">Select job title</option>
              {jobTitles
                .filter(
                  (item) => item.active || item.id === profile?.jobTitleId,
                )
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
            </Select>
          </Field>
          <Field
            label="Employment type"
            required
            error={fieldErrors?.employmentType}
          >
            <Select
              required
              value={values.employmentType}
              onChange={(event) => change("employmentType", event.target.value)}
            >
              {employmentTypes.map((item) => (
                <option key={item} value={item}>
                  {item.replace("_", " ")}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Email" required error={fieldErrors?.email}>
            <Input
              type="email"
              required
              value={values.email ?? ""}
              onChange={(event) => change("email", event.target.value)}
            />
          </Field>
          <Field label="Phone" required error={fieldErrors?.phone}>
            <Input
              required
              maxLength={50}
              value={values.phone ?? ""}
              onChange={(event) => change("phone", event.target.value)}
            />
          </Field>
          <Field
            label="Emergency contact name"
            required
            error={fieldErrors?.emergencyContactName}
          >
            <Input
              required
              maxLength={200}
              value={values.emergencyContactName ?? ""}
              onChange={(event) =>
                change("emergencyContactName", event.target.value)
              }
            />
          </Field>
          <Field
            label="Emergency phone"
            required
            error={fieldErrors?.emergencyContactPhone}
          >
            <Input
              required
              maxLength={50}
              value={values.emergencyContactPhone ?? ""}
              onChange={(event) =>
                change("emergencyContactPhone", event.target.value)
              }
            />
          </Field>
        </div>
        {profile && (
          <Field label="Reason for change" required error={fieldErrors?.reason}>
            <Input
              required
              minLength={1}
              value={values.reason}
              onChange={(event) => change("reason", event.target.value)}
            />
          </Field>
        )}
        <div className="flex justify-end gap-2 border-t border-border pt-5">
          <Button
            type="button"
            variant="secondary"
            disabled={saving}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : profile ? "Save profile" : "Create profile"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function AccountDialog({
  profile,
  users,
  error,
  fieldErrors,
  onClose,
  onSave,
}: {
  profile: StaffProfile;
  users: HrisUserOption[];
  error?: string | null;
  fieldErrors?: Record<string, string>;
  onClose: () => void;
  onSave: (userId: string | null, reason: string) => Promise<boolean>;
}) {
  const [userId, setUserId] = useState(profile.userId ?? "");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  return (
    <Dialog
      title="Link sign-in account"
      description="A profile may be linked to one login account. This does not create an account."
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          setSaving(true);
          try {
            await onSave(userId || null, reason.trim());
          } finally {
            setSaving(false);
          }
        }}
      >
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-destructive-border bg-destructive-soft px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <Field label="Account" error={fieldErrors?.userId}>
          <Select
            value={userId}
            onChange={(event) => setUserId(event.target.value)}
          >
            <option value="">No linked account</option>
            {users.map((user) => (
              <option
                key={user.id}
                value={user.id}
                disabled={Boolean(user.staffId && user.staffId !== profile.id)}
              >
                {user.firstName} {user.lastName} · {user.email}
                {user.staffId && user.staffId !== profile.id
                  ? " (already linked)"
                  : ""}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Reason" required error={fieldErrors?.reason}>
          <Input
            autoFocus
            required
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </Field>
        <div className="flex justify-end gap-2 border-t border-border pt-5">
          <Button
            type="button"
            variant="secondary"
            disabled={saving}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : userId ? "Link account" : "Unlink account"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function EmploymentDialog({
  profile,
  error,
  fieldErrors,
  onClose,
  onSave,
}: {
  profile: StaffProfile;
  error?: string | null;
  fieldErrors?: Record<string, string>;
  onClose: () => void;
  onSave: (
    status: EmploymentStatus,
    endDate: string | null,
    reason: string,
  ) => Promise<boolean>;
}) {
  const ending = profile.status === "ACTIVE";
  const [date, setDate] = useState(profile.endDate ?? "");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  return (
    <Dialog
      title={ending ? "End employment" : "Rehire staff profile"}
      description={
        ending
          ? "Ending employment releases future duties and may affect the linked account session."
          : "Rehiring clears the end date. Account activation remains a separate Staff access action."
      }
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          setSaving(true);
          try {
            await onSave(
              ending ? "ENDED" : "ACTIVE",
              ending ? date : null,
              reason.trim(),
            );
          } finally {
            setSaving(false);
          }
        }}
      >
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-destructive-border bg-destructive-soft px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        {ending && (
          <Field
            label="Employment end date"
            required
            error={fieldErrors?.endDate}
          >
            <Input
              type="date"
              required
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </Field>
        )}
        <Field label="Reason" required error={fieldErrors?.reason}>
          <Input
            autoFocus
            required
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </Field>
        <div className="flex justify-end gap-2 border-t border-border pt-5">
          <Button
            type="button"
            variant="secondary"
            disabled={saving}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : ending ? "End employment" : "Rehire"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function HistoryDialog({
  profile,
  departments,
  jobTitles,
  canViewSummary,
  canViewHistory,
  onClose,
}: {
  profile: StaffProfile;
  departments: HrisDepartment[];
  jobTitles: HrisCatalogItem[];
  canViewSummary: boolean;
  canViewHistory: boolean;
  onClose: () => void;
}) {
  const [history, setHistory] = useState<StaffHistoryEntry[] | null>(
    canViewHistory ? null : [],
  );
  const [error, setError] = useState<string | null>(null);
  const [summaryRange, setSummaryRange] = useState(() =>
    dateRangeForPreset("this-month", manilaToday()),
  );
  const [draftFrom, setDraftFrom] = useState(summaryRange.from);
  const [draftTo, setDraftTo] = useState(summaryRange.to);
  const [summary, setSummary] = useState<HrisSummary | null>(null);
  const [leaves, setLeaves] = useState<HrisLeave[] | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(canViewSummary);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!canViewHistory) {
      setHistory([]);
      setError(null);
      return () => {
        active = false;
      };
    }
    setHistory(null);
    setError(null);
    void listStaffHistory(profile.id)
      .then((entries) => {
        if (active) setHistory(entries);
      })
      .catch((caught) => {
        if (!active) return;
        setHistory([]);
        setError(
          hrisErrorMessage(
            caught,
            "Personnel history could not be loaded. Try again.",
            "staff history",
          ),
        );
      });
    return () => {
      active = false;
    };
  }, [canViewHistory, profile.id]);

  useEffect(() => {
    let active = true;
    if (!canViewSummary) {
      setSummaryLoading(false);
      setSummary(null);
      setLeaves(null);
      setSummaryError(null);
      return () => {
        active = false;
      };
    }
    setSummaryLoading(true);
    setSummary(null);
    setLeaves(null);
    setSummaryError(null);
    void Promise.all([
      getStaffSummary({
        staffId: profile.id,
        from: summaryRange.from,
        to: summaryRange.to,
      }),
      listLeaves({
        staffId: profile.id,
        from: summaryRange.from,
        to: summaryRange.to,
      }),
    ])
      .then(([nextSummary, nextLeaves]) => {
        if (!active) return;
        setSummary(nextSummary);
        setLeaves(nextLeaves);
      })
      .catch((caught) => {
        if (!active) return;
        setSummaryError(
          hrisErrorMessage(
            caught,
            "Attendance and leave summary could not be loaded. Try again.",
            "attendance records",
          ),
        );
      })
      .finally(() => {
        if (active) setSummaryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [canViewSummary, profile.id, summaryRange.from, summaryRange.to]);

  function applySummaryRange() {
    if (!draftFrom || !draftTo || draftFrom > draftTo) {
      setSummaryError("Choose an end date on or after the start date.");
      return;
    }
    if ((Date.parse(draftTo) - Date.parse(draftFrom)) / 86400000 > 92) {
      setSummaryError("Choose a date range of up to 93 days.");
      return;
    }
    setSummaryRange({ from: draftFrom, to: draftTo });
  }

  return (
    <Dialog
      title={`${profile.firstName} ${profile.lastName}`}
      description={`${profile.employeeNumber} · ${labelFor(departments, profile.departmentId)} · ${labelFor(jobTitles, profile.jobTitleId)}`}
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
      <div className="space-y-6">
        <section
          aria-label="Profile summary"
          className="rounded-xl border border-border-soft bg-background p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">Profile overview</h3>
            <StatusBadge
              tone={profile.status === "ACTIVE" ? "success" : "neutral"}
            >
              {profile.status}
            </StatusBadge>
          </div>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            {profile.email !== undefined && (
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">Email</dt>
                <dd className="mt-1 break-words">
                  {profile.email || "Not provided"}
                </dd>
              </div>
            )}
            {profile.phone !== undefined && (
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">Phone</dt>
                <dd className="mt-1 break-words">
                  {profile.phone || "Not provided"}
                </dd>
              </div>
            )}
            {profile.emergencyContactName !== undefined && (
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">
                  Emergency contact name
                </dt>
                <dd className="mt-1 break-words">
                  {profile.emergencyContactName || "Not provided"}
                </dd>
              </div>
            )}
            {profile.emergencyContactPhone !== undefined && (
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">
                  Emergency phone
                </dt>
                <dd className="mt-1 break-words">
                  {profile.emergencyContactPhone || "Not provided"}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-xs text-muted-foreground">Employment type</dt>
              <dd className="mt-1">
                {profile.employmentType.replaceAll("_", " ").toLowerCase()}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Start date</dt>
              <dd className="mt-1">{profile.startDate}</dd>
            </div>
          </dl>
        </section>
        <section
          aria-label="Attendance and leave summary"
          className="space-y-4 rounded-xl border border-border-soft bg-background p-4"
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h3 className="text-sm font-semibold">
                Attendance and leave summary
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Summary for the selected range, including approved and pending
                leave requests.
              </p>
            </div>
            {canViewSummary && (
              <form
                className="flex flex-wrap items-end gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  applySummaryRange();
                }}
              >
                <Field label="From">
                  <Input
                    type="date"
                    value={draftFrom}
                    onChange={(event) => setDraftFrom(event.target.value)}
                  />
                </Field>
                <Field label="To">
                  <Input
                    type="date"
                    value={draftTo}
                    min={draftFrom || undefined}
                    onChange={(event) => setDraftTo(event.target.value)}
                  />
                </Field>
                <Button type="submit" variant="secondary">
                  Apply
                </Button>
              </form>
            )}
          </div>
          {!canViewSummary ? (
            <p role="status" className="text-sm text-muted-foreground">
              Attendance and leave summaries require HRIS read access.
            </p>
          ) : summaryError ? (
            <p role="alert" className="text-sm text-destructive">
              {summaryError}
            </p>
          ) : summaryLoading ? (
            <p role="status" className="text-sm text-muted-foreground">
              Loading attendance and leave summary…
            </p>
          ) : summary ? (
            <>
              <p className="text-xs text-muted-foreground">
                {formatHrisDateRange(summaryRange.from, summaryRange.to)}
              </p>
              <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-2 lg:grid-cols-5">
                <SummaryMetric
                  label="Scheduled shifts"
                  value={summary.scheduled}
                />
                <SummaryMetric label="Present" value={summary.present} />
                <SummaryMetric label="Absent" value={summary.absent} />
                <SummaryMetric label="Excused" value={summary.excused} />
                <SummaryMetric
                  label="Awaiting attendance"
                  value={summary.pending}
                />
                <SummaryMetric label="Days off" value={summary.dayOffs} />
                <SummaryMetric
                  label="Approved leave days"
                  value={summary.leaveDays}
                />
                <SummaryMetric
                  label="Hours worked"
                  value={formatMinutes(summary.workedMinutes)}
                />
                <SummaryMetric
                  label="Late time"
                  value={formatMinutes(summary.lateMinutes)}
                />
                <SummaryMetric
                  label="Undertime"
                  value={formatMinutes(summary.undertimeMinutes)}
                />
              </dl>
              <div className="border-t border-border-soft pt-4">
                <h4 className="text-sm font-semibold">Leave requests</h4>
                {leaves?.length ? (
                  <ul className="mt-3 space-y-2">
                    {leaves.map((leave) => (
                      <li
                        key={leave.id}
                        className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border-soft bg-surface p-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-medium">
                            {formatHrisDateRange(leave.from, leave.to)}
                          </p>
                          <p className="mt-1 whitespace-pre-wrap break-words text-xs text-muted-foreground">
                            {leave.reason}
                          </p>
                        </div>
                        <HrisStatus value={leave.status} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">
                    No leave requests in this range.
                  </p>
                )}
              </div>
            </>
          ) : null}
        </section>
        <section aria-label="Personnel history" className="space-y-3">
          <h3 className="text-sm font-semibold">Personnel history</h3>
          {!canViewHistory ? (
            <p role="status" className="text-sm text-muted-foreground">
              Personnel history is available to staff managers.
            </p>
          ) : error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : history === null ? (
            <p role="status" className="text-sm text-muted-foreground">
              Loading audit history…
            </p>
          ) : history.length ? (
            <ol className="space-y-3">
              {history.map((item) => (
                <li
                  key={`${item.version}-${item.createdAt}`}
                  className="rounded-xl border border-border-soft p-4"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-medium">Version {item.version}</p>
                    <time
                      dateTime={item.createdAt}
                      className="text-xs text-muted-foreground"
                    >
                      {historyTime(item.createdAt)}
                    </time>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {item.reason ?? "No reason provided"}
                  </p>
                  <p className="mt-2 break-all text-xs text-muted-foreground">
                    Recorded by · {item.actor.firstName} {item.actor.lastName} (
                    {item.actor.email})
                  </p>
                  <details className="mt-2 rounded-lg border border-border-soft bg-surface-soft px-3 py-2 text-sm">
                    <summary className="cursor-pointer font-medium">
                      View recorded details
                    </summary>
                    <dl className="mt-2 space-y-1 border-t border-border-soft pt-2">
                      {Object.entries(item.snapshot).map(([key, value]) => (
                        <div
                          key={key}
                          className="grid gap-1 sm:grid-cols-[minmax(120px,0.4fr)_minmax(0,1fr)]"
                        >
                          <dt className="text-xs font-semibold text-muted-foreground">
                            {key
                              .replace(/([a-z])([A-Z])/g, "$1 $2")
                              .replaceAll("_", " ")}
                          </dt>
                          <dd className="m-0 break-words text-xs text-foreground">
                            {snapshotValue(value)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                </li>
              ))}
            </ol>
          ) : (
            <EmptyState
              title="No history available"
              description="There are no visible personnel history events for this profile."
            />
          )}
        </section>
      </div>
    </Dialog>
  );
}
