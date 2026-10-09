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
  Field,
  Input,
  Select,
  EmptyState,
} from "@/components/ui";

import { useCallback, useEffect, useState } from "react";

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
                  <TableHead scope="col">Leave</TableHead>
                  <TableHead scope="col">Dates</TableHead>
                  <TableHead scope="col">Status</TableHead>
                  <TableHead sticky scope="col">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leaves.map((item) => (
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
                      <TruncatedText>{item.leaveTypeName}</TruncatedText>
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
                        {(item.status === "PENDING" ||
                          item.status === "APPROVED") &&
                          canManage && (
                            <ActionButton
                              action="cancel"
                              size="sm"
                              onClick={() => void cancel(item)}
                            >
                              Cancel
                            </ActionButton>
                          )}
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
