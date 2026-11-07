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
  Dialog,
} from "@/components/ui";

import { X } from "lucide-react";
import { leaveDatePresets, leaveDateRangeForPreset } from "./leave-filters";
import { isSelfReview } from "@/lib/hris/ownership";
import { useCallback, useEffect, useState } from "react";

import { HrisStatus } from "./hris-status";
import {
  HrisFilterControls,
  manilaToday,
  type DateRangePreset,
} from "./hris-filter-controls";
import { LeaveCancelDialog } from "./leave-cancel-dialog";
import { LeaveRequestDialog } from "./leave-request-dialog";
import { LeaveReviewDialog } from "./leave-review-dialog";
import { useAutoDismissNotice } from "./use-auto-dismiss-notice";
import { listLeaves, listMyLeaves, listStaffProfiles } from "@/lib/hris";
import { hrisErrorMessage } from "@/lib/hris/error-messages";
import type { HrisDepartment, HrisLeave, StaffProfile } from "@/lib/hris";
import { formatHrisDateRange } from "./hris-date";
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
  currentActorId,
}: {
  departments: HrisDepartment[];
  canManage: boolean;
  canApprove: boolean;
  selfService?: boolean;
  currentActorId?: string;
}) {
  const [cancelling, setCancelling] = useState<HrisLeave | null>(null);
  const closeCancellation = useCallback(() => setCancelling(null), []);
  const [review, setReview] = useState<{
    item: HrisLeave;
    decision: "APPROVED" | "REJECTED";
  } | null>(null);
  const [viewingDetails, setViewingDetails] = useState<HrisLeave | null>(null);
  const closeReview = useCallback(() => setReview(null), []);
  const initialDate = manilaToday();
  const initialRange = leaveDateRangeForPreset("next-90-days", initialDate);
  const [datePreset, setDatePreset] = useState<DateRangePreset>("next-90-days");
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
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeDetail, setNoticeDetail] = useState<string | null>(null);
  const [noticeSequence, setNoticeSequence] = useState(0);
  useAutoDismissNotice(
    notice,
    () => {
      setNotice(null);
      setNoticeDetail(null);
    },
    noticeSequence,
  );
  useEffect(() => {
    setNotice(null);
    setNoticeDetail(null);
  }, [from, to, departmentId, leaveStatus]);
  const showNotice = (message: string, detail: string | null = null) => {
    setNotice(message);
    setNoticeDetail(detail);
    setNoticeSequence((value) => value + 1);
  };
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
    const range = leaveDateRangeForPreset(preset);
    setFrom(range.from);
    setTo(range.to);
    setCustomFrom(range.from);
    setCustomTo(range.to);
  };
  const applyCustomRange = () => {
    if (
      !customFrom ||
      !customTo ||
      customFrom > customTo ||
      (Date.parse(customTo) - Date.parse(customFrom)) / 86400000 > 92
    )
      return;
    setFrom(customFrom);
    setTo(customTo);
  };
  const clearFilters = () => {
    const current = manilaToday();
    const range = leaveDateRangeForPreset("next-90-days", current);
    setDatePreset("next-90-days");
    setFrom(range.from);
    setTo(range.to);
    setCustomFrom(range.from);
    setCustomTo(range.to);
    setDepartmentId("");
    setLeaveStatus("ALL");
  };
  const clearEnabled =
    datePreset !== "next-90-days" ||
    leaveStatus !== "ALL" ||
    Boolean(departmentId) ||
    customFrom !== from ||
    customTo !== to;
  const visibleLeaves =
    leaveStatus === "ALL"
      ? leaves
      : leaves.filter((item) => item.status === leaveStatus);
  return (
    <section className="space-y-4">
      <Card>
        <HrisFilterControls
          datePreset={datePreset}
          presets={leaveDatePresets}
          rangeDescription={`Leave dates overlapping ${from} – ${to}. These are leave dates, not submission dates.`}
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
            { value: "CANCELLED", label: "Cancelled" },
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
            onClick={() => {
              setNotice(null);
              setNoticeDetail(null);
              void load();
            }}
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
        <div
          role="status"
          className="flex min-h-12 items-center justify-between gap-3 rounded-lg border border-primary/20 bg-primary-soft px-4 py-3 text-sm"
        >
          <div className="min-w-0 flex-1">
            <p>{notice}</p>
            {noticeDetail && (
              <p className="mt-1 text-xs leading-5 text-foreground-soft">
                {noticeDetail}
              </p>
            )}
          </div>
          <Button
            size="icon"
            variant="ghost"
            aria-label="Dismiss notification"
            className="shrink-0"
            onClick={() => {
              setNotice(null);
              setNoticeDetail(null);
            }}
          >
            <X size={16} aria-hidden="true" />
          </Button>
        </div>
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
              className="[&_tbody_td]:py-4"
              columns={[
                { width: 250 },
                { width: 190 },
                { width: 220 },
                { width: 120 },
                { width: 170, fixed: true },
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
                      {formatHrisDateRange(item.from, item.to)}
                    </TableCell>
                    <TableCell>
                      <HrisStatus value={item.status} />
                    </TableCell>
                    <TableCell sticky>
                      <ActionPill>
                        {item.reviewReason && (
                          <ActionButton
                            action="details"
                            iconOnly
                            size="sm"
                            aria-label="View request details"
                            onClick={() => setViewingDetails(item)}
                          />
                        )}
                        {item.status === "PENDING" &&
                          canApprove &&
                          !isSelfReview(
                            item.requestedBy,
                            staff.find((person) => person.id === item.staffId),
                            currentActorId,
                          ) && (
                            <>
                              <ActionButton
                                action="approve"
                                iconOnly
                                size="sm"
                                onClick={() =>
                                  setReview({ item, decision: "APPROVED" })
                                }
                              />
                              <ActionButton
                                action="reject"
                                iconOnly
                                size="sm"
                                onClick={() =>
                                  setReview({ item, decision: "REJECTED" })
                                }
                              />
                            </>
                          )}
                        {selfService &&
                        item.status === "PENDING" &&
                        canManage ? (
                          <ActionButton
                            action="cancel"
                            iconOnly
                            aria-label="Withdraw"
                            size="sm"
                            onClick={() => setCancelling(item)}
                          />
                        ) : !selfService &&
                          (item.status === "PENDING" ||
                            item.status === "APPROVED") &&
                          canManage ? (
                          <ActionButton
                            action="cancel"
                            iconOnly
                            size="sm"
                            onClick={() => setCancelling(item)}
                          />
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
          currentActorId={currentActorId}
          onClose={closeRequest}
          onSubmitted={(status, dates) => {
            showNotice(
              status === "APPROVED"
                ? "Leave approved."
                : "Leave request submitted for review.",
              dates.to < from ||
                dates.from > to ||
                (leaveStatus !== "ALL" && leaveStatus !== status)
                ? "This request is outside the current date or status filters. Update the filters to view it."
                : null,
            );
            void load();
          }}
        />
      )}
      {cancelling && (
        <LeaveCancelDialog
          leave={cancelling}
          selfService={selfService}
          onClose={closeCancellation}
          onCancelled={() => {
            showNotice(
              selfService
                ? "Leave request withdrawn."
                : "Leave request cancelled.",
            );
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
            showNotice("Leave request reviewed.");
            void load();
          }}
        />
      )}
      {viewingDetails && (
        <Dialog
          title="Leave request details"
          description={formatHrisDateRange(
            viewingDetails.from,
            viewingDetails.to,
          )}
          onClose={() => setViewingDetails(null)}
          footer={
            <div className="flex justify-end">
              <Button
                variant="secondary"
                onClick={() => setViewingDetails(null)}
              >
                Close
              </Button>
            </div>
          }
        >
          <dl className="space-y-4 text-sm">
            <div>
              <dt className="text-xs text-muted-foreground">Request reason</dt>
              <dd className="mt-1 whitespace-pre-wrap wrap-anywhere">
                {viewingDetails.reason}
              </dd>
            </div>
            {viewingDetails.reviewReason && (
              <div>
                <dt className="text-xs text-muted-foreground">
                  {viewingDetails.status === "REJECTED"
                    ? "Rejection reason"
                    : viewingDetails.status === "WITHDRAWN"
                      ? "Withdrawal reason"
                      : viewingDetails.status === "CANCELLED"
                        ? "Cancellation reason"
                        : "Review note"}
                </dt>
                <dd className="mt-1 whitespace-pre-wrap wrap-anywhere">
                  {viewingDetails.reviewReason}
                </dd>
              </div>
            )}
          </dl>
        </Dialog>
      )}
    </section>
  );
}
