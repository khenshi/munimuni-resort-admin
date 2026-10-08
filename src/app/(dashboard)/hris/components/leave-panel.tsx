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
import { LeaveRequestDialog } from "./leave-request-dialog";
import { LeaveReviewDialog } from "./leave-review-dialog";
import { ApiRequestError } from "@/lib/api";
import { cancelLeave, listLeaves, listStaffProfiles } from "@/lib/hris";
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
  const [review, setReview] = useState<{
    item: HrisLeave;
    decision: "APPROVED" | "REJECTED";
  } | null>(null);
  const closeReview = useCallback(() => setReview(null), []);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [departmentId, setDepartmentId] = useState("");
  const [staff, setStaff] = useState<StaffProfile[]>([]);
  const [leaves, setLeaves] = useState<HrisLeave[]>([]);
  const [requestOpen, setRequestOpen] = useState(false);
  const closeRequest = useCallback(() => setRequestOpen(false), []);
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
      <Card
        title="Requests in range"
        action={
          canManage ? (
            <Button
              onClick={() => setRequestOpen(true)}
              disabled={loading || Boolean(loadError)}
            >
              Request leave
            </Button>
          ) : undefined
        }
      >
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
                              onClick={() =>
                                setReview({ item, decision: "APPROVED" })
                              }
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() =>
                                setReview({ item, decision: "REJECTED" })
                              }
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
      {requestOpen && canManage && (
        <LeaveRequestDialog
          staff={staff}
          leaveTypes={leaveTypes}
          onClose={closeRequest}
          onSubmitted={() => {
            setNoticeIsError(false);
            setNotice("Leave request submitted.");
            void load();
          }}
        />
      )}
      {review && (
        <LeaveReviewDialog
          leave={review.item}
          staff={staff.find((item) => item.id === review.item.staffId)}
          decision={review.decision}
          onClose={closeReview}
          onConflict={load}
          onReviewed={() => {
            setNoticeIsError(false);
            setNotice("Leave request reviewed.");
            void load();
          }}
        />
      )}
    </section>
  );
}
