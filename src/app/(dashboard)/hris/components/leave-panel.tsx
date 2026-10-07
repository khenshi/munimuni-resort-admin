"use client";
import { useCallback, useEffect, useState } from "react";
import {
  Button,
  Card,
  Field,
  Input,
  Select,
  EmptyState,
} from "@/components/ui";
import { HrisStatus } from "./hris-status";
import { ApiRequestError } from "@/lib/api";
import {
  cancelLeave,
  createLeave,
  listLeaves,
  listStaffProfiles,
  reviewLeave,
} from "@/lib/hris";
import type {
  HrisCatalogItem,
  HrisDepartment,
  HrisLeave,
  StaffProfile,
} from "@/lib/hris";
const today = () => new Date().toISOString().slice(0, 10);
const msg = (e: unknown) =>
  e instanceof ApiRequestError
    ? e.status === 409
      ? "The leave request changed. Current data was reloaded."
      : e.message
    : "Leave requests could not be loaded.";
export function LeavePanel({
  departments,
  leaveTypes,
  canManage,
  canApprove,
}: {
  departments: HrisDepartment[];
  leaveTypes: HrisCatalogItem[];
  canManage: boolean;
  canApprove: boolean;
}) {
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [departmentId, setDepartmentId] = useState("");
  const [staff, setStaff] = useState<StaffProfile[]>([]);
  const [leaves, setLeaves] = useState<HrisLeave[]>([]);
  const [staffId, setStaffId] = useState("");
  const [typeId, setTypeId] = useState("");
  const [requestFrom, setRequestFrom] = useState(today);
  const [requestTo, setRequestTo] = useState(today);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [noticeIsError, setNoticeIsError] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const q = { from, to, departmentId: departmentId || undefined };
      const [l, p] = await Promise.all([
        listLeaves(q),
        listStaffProfiles({
          departmentId: departmentId || undefined,
          status: "ACTIVE",
          page: 1,
          limit: 100,
        }),
      ]);
      setLeaves(l);
      setStaff(p.data);
    } catch (e) {
      setLoadError(msg(e));
    } finally {
      setLoading(false);
    }
  }, [from, to, departmentId]);
  useEffect(() => {
    void load();
  }, [load]);
  async function create() {
    try {
      await createLeave({
        staffId,
        leaveTypeId: typeId,
        from: requestFrom,
        to: requestTo,
        reason,
      });
      setReason("");
      setNoticeIsError(false);
      setNotice("Leave request submitted.");
      await load();
    } catch (e) {
      setNoticeIsError(true);
      setNotice(msg(e));
    }
  }
  async function review(item: HrisLeave, decision: "APPROVED" | "REJECTED") {
    const reason = window.prompt(
      `${decision === "APPROVED" ? "Approval" : "Rejection"} reason`,
    );
    if (!reason?.trim()) return;
    const releaseDuties =
      decision === "APPROVED"
        ? window.confirm(
            "Release conflicting published duties? Select Cancel if there are none or they were already resolved.",
          )
        : undefined;
    try {
      await reviewLeave(item.id, {
        decision,
        reason: reason.trim(),
        ...(releaseDuties ? { releaseDuties: true } : {}),
      });
      setNoticeIsError(false);
      setNotice("Leave request reviewed.");
      await load();
    } catch (e) {
      setNoticeIsError(true);
      setNotice(msg(e));
    }
  }
  async function cancel(item: HrisLeave) {
    const reason = window.prompt("Cancellation reason");
    if (!reason?.trim()) return;
    try {
      await cancelLeave(item.id, { reason: reason.trim() });
      setNoticeIsError(false);
      setNotice("Leave request cancelled.");
      await load();
    } catch (e) {
      setNoticeIsError(true);
      setNotice(msg(e));
    }
  }
  return (
    <section className="space-y-4">
      <Card title="Leave filters">
        <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
          <Field label="From">
            <Input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </Field>
          <Field label="To">
            <Input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </Field>
          <Field label="Department">
            <Select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
            >
              <option value="">All departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex items-end">
            <Button
              variant="secondary"
              onClick={() => void load()}
              disabled={loading}
            >
              Refresh
            </Button>
          </div>
        </div>
      </Card>
      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive-border bg-destructive-soft px-4 py-3 text-sm text-destructive"
        >
          <span>{loadError}</span>
          <Button size="sm" variant="secondary" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}
      {notice && (
        <p
          role={noticeIsError ? "alert" : "status"}
          className={`rounded-lg border px-4 py-3 text-sm ${noticeIsError ? "border-destructive-border bg-destructive-soft text-destructive" : "border-primary/20 bg-primary-soft"}`}
        >
          {notice}
        </p>
      )}
      {canManage && (
        <Card title="Submit leave request">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Staff" required>
              <Select
                value={staffId}
                onChange={(e) => setStaffId(e.target.value)}
              >
                <option value="">Select staff</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.firstName} {s.lastName} · {s.employeeNumber}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Leave type" required>
              <Select
                value={typeId}
                onChange={(e) => setTypeId(e.target.value)}
              >
                <option value="">Select type</option>
                {leaveTypes
                  .filter((t) => t.active)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
              </Select>
            </Field>
            <Field label="From" required>
              <Input
                type="date"
                value={requestFrom}
                onChange={(e) => setRequestFrom(e.target.value)}
              />
            </Field>
            <Field label="To" required>
              <Input
                type="date"
                value={requestTo}
                onChange={(e) => setRequestTo(e.target.value)}
              />
            </Field>
            <Field label="Reason" required>
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </Field>
          </div>
          <div className="mt-5 flex justify-end border-t border-border pt-4">
            <Button
              disabled={!staffId || !typeId || !reason.trim()}
              onClick={() => void create()}
            >
              Submit request
            </Button>
          </div>
        </Card>
      )}
      <Card title="Requests in range">
        {loading ? (
          <p
            role="status"
            className="py-12 text-center text-sm text-muted-foreground"
          >
            Loading leave requests…
          </p>
        ) : loadError ? (
          <EmptyState
            title="Leave requests could not be loaded"
            description="Try loading this date range again."
          />
        ) : leaves.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-180 text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th scope="col" className="px-3 py-3 font-semibold">
                    Staff
                  </th>
                  <th scope="col" className="px-3 py-3 font-semibold">
                    Leave
                  </th>
                  <th scope="col" className="px-3 py-3 font-semibold">
                    Dates
                  </th>
                  <th scope="col" className="px-3 py-3 font-semibold">
                    Status
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-3 text-right font-semibold"
                  >
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {leaves.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-border-soft last:border-0"
                  >
                    <td className="px-3 py-3">
                      {staff.find((s) => s.id === item.staffId)?.firstName ??
                        item.staffId}{" "}
                      {staff.find((s) => s.id === item.staffId)?.lastName ?? ""}
                    </td>
                    <td className="px-3 py-3">{item.leaveTypeName}</td>
                    <td className="px-3 py-3">
                      {item.from}–{item.to}
                    </td>
                    <td className="px-3 py-3">
                      <HrisStatus value={item.status} />
                    </td>
                    <td className="px-3 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        {item.status === "PENDING" && canApprove && (
                          <span className="inline-flex gap-2">
                            <Button
                              size="sm"
                              onClick={() => void review(item, "APPROVED")}
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => void review(item, "REJECTED")}
                            >
                              Reject
                            </Button>
                          </span>
                        )}
                        {(item.status === "PENDING" ||
                          item.status === "APPROVED") &&
                          canManage && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => void cancel(item)}
                            >
                              Cancel
                            </Button>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No leave requests"
            description="No requests match this department and date range."
          />
        )}
      </Card>
    </section>
  );
}
