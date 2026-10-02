"use client";
import { useCallback, useEffect, useState } from "react";
import { Button, Card, Field, Input } from "@/components/ui";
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
  const [notice, setNotice] = useState<string | null>(null);
  const load = useCallback(async () => {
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
      setNotice(msg(e));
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
      setNotice("Leave request submitted.");
      await load();
    } catch (e) {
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
      setNotice("Leave request reviewed.");
      await load();
    } catch (e) {
      setNotice(msg(e));
    }
  }
  async function cancel(item: HrisLeave) {
    const reason = window.prompt("Cancellation reason");
    if (!reason?.trim()) return;
    try {
      await cancelLeave(item.id, { reason: reason.trim() });
      setNotice("Leave request cancelled.");
      await load();
    } catch (e) {
      setNotice(msg(e));
    }
  }
  return (
    <section className="space-y-4">
      <Card title="Leave requests">
        <div className="grid gap-3 md:grid-cols-4">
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
            <select
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
            >
              <option value="">All departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="flex items-end">
            <Button variant="secondary" onClick={() => void load()}>
              Refresh
            </Button>
          </div>
        </div>
      </Card>
      {notice && (
        <p
          role="status"
          className="rounded-lg border border-primary/20 bg-primary-soft px-4 py-3 text-sm"
        >
          {notice}
        </p>
      )}
      {canManage && (
        <Card title="Submit leave request">
          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Staff" required>
              <select
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                value={staffId}
                onChange={(e) => setStaffId(e.target.value)}
              >
                <option value="">Select staff</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.firstName} {s.lastName} · {s.employeeNumber}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Leave type" required>
              <select
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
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
              </select>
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
          <div className="mt-4">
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
        <div className="overflow-x-auto">
          <table className="w-full min-w-180 text-sm">
            <thead>
              <tr>
                <th>Staff</th>
                <th>Leave</th>
                <th>Dates</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {leaves.map((item) => (
                <tr key={item.id} className="border-t border-border-soft">
                  <td className="py-3">
                    {staff.find((s) => s.id === item.staffId)?.firstName ??
                      item.staffId}{" "}
                    {staff.find((s) => s.id === item.staffId)?.lastName ?? ""}
                  </td>
                  <td>{item.leaveTypeName}</td>
                  <td>
                    {item.from}–{item.to}
                  </td>
                  <td>{item.status}</td>
                  <td className="text-right">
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
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!leaves.length && (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No leave requests in this range.
          </p>
        )}
      </Card>
    </section>
  );
}
