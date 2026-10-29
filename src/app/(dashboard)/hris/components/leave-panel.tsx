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
  Button,
  Card,
  Select,
  EmptyState,
} from "@/components/ui";

import { useCallback, useEffect, useState } from "react";

import { HrisStatus } from "./hris-status";
import {
  dateRangeForPreset,
  HrisFilterControls,
  manilaToday,
  type DateRangePreset,
} from "./hris-filter-controls";
import { LeaveRequestDialog } from "./leave-request-dialog";
import { LeaveReviewDialog } from "./leave-review-dialog";
import {
  cancelLeave,
  listLeaves,
  listMyLeaves,
  listStaffProfiles,
  withdrawMyLeave,
} from "@/lib/hris";
import { hrisErrorMessage } from "@/lib/hris/error-messages";
import type { HrisDepartment, HrisLeave, StaffProfile } from "@/lib/hris";
const msg = (e: unknown, context: "leave requests" | "leave request") =>
  hrisErrorMessage(
    e,
    context === "leave requests"
      ? "Leave requests could not be loaded. Check your filters and try again."
      : "The leave request could not be cancelled. Check its current status and try again.",
    context,
  );
export function LeavePanel({
  departments,
  canManage,
  canApprove,
  selfService = false,
}: {
  departments: HrisDepartment[];
  canManage: boolean;
  canApprove: boolean;
  selfService?: boolean;
}) {
  const [review, setReview] = useState<{
    item: HrisLeave;
    decision: "APPROVED" | "REJECTED";
  } | null>(null);
  const closeReview = useCallback(() => setReview(null), []);
  const initialDate = manilaToday();
  const initialRange = dateRangeForPreset("this-month", initialDate);
  const [datePreset, setDatePreset] = useState<DateRangePreset>("this-month");
  const [from, setFrom] = useState(initialRange.from);
  const [to, setTo] = useState(initialRange.to);
  const [customFrom, setCustomFrom] = useState(initialRange.from);
  const [customTo, setCustomTo] = useState(initialRange.to);
  const [departmentId, setDepartmentId] = useState("");
  const [leaveStatus, setLeaveStatus] = useState("ALL");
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
      const [l, p] = selfService
        ? [await listMyLeaves({ from, to }), { data: [] as StaffProfile[] }]
        : await Promise.all([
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
      setLoadError(msg(e, "leave requests"));
    } finally {
      setLoading(false);
    }
  }, [from, to, departmentId, selfService]);
  useEffect(() => {
    void load();
  }, [load]);
  const changeDatePreset = (preset: DateRangePreset) => {
    setDatePreset(preset);
    if (preset === "custom") return;
    const range = dateRangeForPreset(preset);
    setFrom(range.from);
    setTo(range.to);
    setCustomFrom(range.from);
    setCustomTo(range.to);
  };
  const applyCustomRange = () => {
    if (!customFrom || !customTo || customFrom > customTo) return;
    setFrom(customFrom);
    setTo(customTo);
  };
  const clearFilters = () => {
    const current = manilaToday();
    setDatePreset("today");
    setFrom(current);
    setTo(current);
    setCustomFrom(current);
    setCustomTo(current);
    setDepartmentId("");
    setLeaveStatus("ALL");
  };
  const clearEnabled =
    datePreset !== "today" ||
    leaveStatus !== "ALL" ||
    Boolean(departmentId) ||
    customFrom !== from ||
    customTo !== to;
  const visibleLeaves =
    leaveStatus === "ALL"
      ? leaves
      : leaves.filter((item) => item.status === leaveStatus);
  async function cancel(item: HrisLeave) {
    const reason = selfService
      ? window.prompt("Optional withdrawal reason")
      : window.prompt("Cancellation reason");
    if (!selfService && !reason?.trim()) return;
    try {
      if (selfService) {
        await withdrawMyLeave(
          item.id,
          reason?.trim() ? { reason: reason.trim() } : undefined,
        );
      } else {
        if (!reason?.trim()) return;
        await cancelLeave(item.id, { reason: reason.trim() });
      }
      setNoticeIsError(false);
      setNotice(
        selfService ? "Leave request withdrawn." : "Leave request cancelled.",
      );
      await load();
    } catch (e) {
      setNoticeIsError(true);
      setNotice(msg(e, "leave request"));
    }
  }
  return (
    <section className="space-y-4">
      <Card>
        <HrisFilterControls
          datePreset={datePreset}
          from={from}
          to={to}
          customFrom={customFrom}
          customTo={customTo}
          onDatePresetChange={changeDatePreset}
          onCustomFromChange={setCustomFrom}
          onCustomToChange={setCustomTo}
          onApplyCustomRange={applyCustomRange}
          statusLabel="Leave status"
          status={leaveStatus}
          statusOptions={[
            { value: "ALL", label: "All" },
            { value: "PENDING", label: "Pending" },
            { value: "APPROVED", label: "Approved" },
            { value: "REJECTED", label: "Rejected" },
            { value: "WITHDRAWN", label: "Withdrawn" },
          ]}
          onStatusChange={setLeaveStatus}
          department={
            selfService ? undefined : (
              <Select
                aria-label="Department"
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
            )
          }
          onClear={clearFilters}
          clearEnabled={clearEnabled}
          loading={loading}
        >
          <Button
            variant="primary"
            className="justify-center"
            onClick={() => void load()}
            disabled={loading}
          >
            Refresh
          </Button>
        </HrisFilterControls>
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
        ) : visibleLeaves.length ? (
          <div className="min-w-0">
            <Table
              label="Leave requests"
              columns={[
                { width: 280 },
                { width: 180 },
                { width: 220 },
                { width: 120 },
                { width: 148, fixed: true },
              ]}
            >
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Staff</TableHead>
                  <TableHead scope="col">Reason</TableHead>
                  <TableHead scope="col">Dates</TableHead>
                  <TableHead scope="col">Status</TableHead>
                  <TableHead sticky scope="col">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleLeaves.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <TruncatedText>
                        {staff.find((s) => s.id === item.staffId)?.firstName ??
                          item.staffId}{" "}
                        {staff.find((s) => s.id === item.staffId)?.lastName ??
                          ""}
                      </TruncatedText>
                    </TableCell>
                    <TableCell>
                      <TruncatedText>{item.reason}</TruncatedText>
                    </TableCell>
                    <TableCell>
                      {item.from}–{item.to}
                    </TableCell>
                    <TableCell>
                      <HrisStatus value={item.status} />
                    </TableCell>
                    <TableCell sticky>
                      <ActionPill>
                        {item.status === "PENDING" && canApprove && (
                          <>
                            <ActionButton
                              action="approve"
                              size="sm"
                              onClick={() =>
                                setReview({ item, decision: "APPROVED" })
                              }
                            >
                              Approve
                            </ActionButton>
                            <ActionButton
                              action="reject"
                              size="sm"
                              onClick={() =>
                                setReview({ item, decision: "REJECTED" })
                              }
                            >
                              Reject
                            </ActionButton>
                          </>
                        )}
                        {selfService &&
                        item.status === "PENDING" &&
                        canManage ? (
                          <ActionButton
                            action="cancel"
                            size="sm"
                            onClick={() => void cancel(item)}
                          >
                            Withdraw
                          </ActionButton>
                        ) : !selfService &&
                          (item.status === "PENDING" ||
                            item.status === "APPROVED") &&
                          canManage ? (
                          <ActionButton
                            action="cancel"
                            size="sm"
                            onClick={() => void cancel(item)}
                          >
                            Cancel
                          </ActionButton>
                        ) : null}
                      </ActionPill>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <EmptyState
            title="No leave requests"
            description="No requests match the selected filters."
          />
        )}
      </Card>
      {requestOpen && canManage && (
        <LeaveRequestDialog
          staff={staff}
          selfService={selfService}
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
