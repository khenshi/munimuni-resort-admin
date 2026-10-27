// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LeaveReviewDialog } from "@/app/(dashboard)/hris/components/leave-review-dialog";
import { LeavePanel } from "@/app/(dashboard)/hris/components/leave-panel";
import { ApiRequestError } from "@/lib/api";
import type { HrisDuty, HrisLeave } from "@/lib/hris";

const mocks = vi.hoisted(() => ({
  reviewLeave: vi.fn(),
  listLeaveConflictingDuties: vi.fn(),
  listLeaves: vi.fn(),
  listStaffProfiles: vi.fn(),
}));
vi.mock("@/lib/hris", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/hris")>()),
  reviewLeave: mocks.reviewLeave,
  listLeaves: mocks.listLeaves,
  listStaffProfiles: mocks.listStaffProfiles,
}));
vi.mock("@/lib/hris/leave-review", () => ({
  listLeaveConflictingDuties: mocks.listLeaveConflictingDuties,
}));
const leave: HrisLeave = {
  id: "leave-1",
  staffId: "staff-1",
  leaveTypeId: "vacation",
  leaveTypeName: "Vacation",
  from: "2026-10-06",
  to: "2026-10-06",
  reason: "Family visit",
  requestedBy: "user-1",
  status: "PENDING",
  reviewedBy: null,
  reviewReason: null,
  createdAt: "2026-10-01T00:00:00Z",
};
const duty: HrisDuty = {
  id: "duty-1",
  staffId: "staff-1",
  rosterId: "roster-1",
  date: "2026-10-05",
  kind: "SHIFT",
  startsAt: "2026-10-05T22:00:00+08:00",
  endsAt: "2026-10-06T06:00:00+08:00",
  released: false,
  attendance: null,
  attendanceState: "PENDING",
};
afterEach(cleanup);
beforeEach(() => {
  vi.resetAllMocks();
  mocks.reviewLeave.mockResolvedValue({ ...leave, status: "APPROVED" });
  mocks.listLeaveConflictingDuties.mockResolvedValue([]);
  mocks.listLeaves.mockResolvedValue([leave]);
  mocks.listStaffProfiles.mockResolvedValue({ data: [] });
});
function show(decision: "APPROVED" | "REJECTED" = "APPROVED") {
  const onClose = vi.fn();
  const onReviewed = vi.fn();
  const onConflict = vi.fn().mockResolvedValue(undefined);
  render(
    <LeaveReviewDialog
      leave={leave}
      staff={undefined}
      decision={decision}
      onClose={onClose}
      onReviewed={onReviewed}
      onConflict={onConflict}
    />,
  );
  return { onClose, onReviewed, onConflict };
}
function enterReason(label = "Approval reason") {
  fireEvent.change(screen.getByRole("textbox", { name: label }), {
    target: { value: "  Reviewed request  " },
  });
}
describe("Leave review", () => {
  it("opens review from the leave queue and cancels without a mutation", async () => {
    render(
      <LeavePanel
        departments={[]}
        leaveTypes={[]}
        canManage={false}
        canApprove
      />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Approve" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Approve leave request",
    });
    await screen.findByText("No overlapping shifts.");
    expect(within(dialog).getByText("Family visit")).toBeInTheDocument();
    enterReason();
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mocks.reviewLeave).not.toHaveBeenCalled();
  });
  it("requires explicit release consent and locks submission and every dismissal path while saving", async () => {
    mocks.listLeaveConflictingDuties.mockResolvedValue([duty]);
    let resolve!: () => void;
    mocks.reviewLeave.mockReturnValue(
      new Promise<void>((done) => {
        resolve = done;
      }),
    );
    const { onClose, onReviewed } = show();
    const checkbox = await screen.findByRole("checkbox", {
      name: /Release conflicting published duties/,
    });
    enterReason();
    expect(
      screen.getByRole("button", { name: "Approve leave" }),
    ).toBeDisabled();
    fireEvent.click(checkbox);
    const approve = screen.getByRole("button", { name: "Approve leave" });
    fireEvent.click(approve);
    fireEvent.click(approve);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.mouseDown(screen.getByRole("dialog").parentElement!);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    expect(mocks.reviewLeave).toHaveBeenCalledExactlyOnceWith("leave-1", {
      decision: "APPROVED",
      reason: "Reviewed request",
      releaseDuties: true,
    });
    resolve();
    await waitFor(() => expect(onReviewed).toHaveBeenCalledOnce());
    expect(onClose).toHaveBeenCalledOnce();
  });
  it("approves without releasing duties when the preview has no conflicts", async () => {
    show();
    await screen.findByText("No overlapping shifts.");
    enterReason();
    fireEvent.click(screen.getByRole("button", { name: "Approve leave" }));
    await waitFor(() =>
      expect(mocks.reviewLeave).toHaveBeenCalledWith("leave-1", {
        decision: "APPROVED",
        reason: "Reviewed request",
        releaseDuties: false,
      }),
    );
  });
  it("rejects with a reason without loading or releasing duties", async () => {
    show("REJECTED");
    enterReason("Rejection reason");
    fireEvent.click(screen.getByRole("button", { name: "Reject leave" }));
    await waitFor(() =>
      expect(mocks.reviewLeave).toHaveBeenCalledWith("leave-1", {
        decision: "REJECTED",
        reason: "Reviewed request",
      }),
    );
    expect(mocks.listLeaveConflictingDuties).not.toHaveBeenCalled();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });
  it("keeps approval disabled after a preview failure and allows retry", async () => {
    mocks.listLeaveConflictingDuties.mockRejectedValueOnce(
      new Error("Unavailable"),
    );
    show();
    await screen.findByRole("button", { name: "Retry duties" });
    enterReason();
    expect(
      screen.getByRole("button", { name: "Approve leave" }),
    ).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Retry duties" }));
    await screen.findByText("No overlapping shifts.");
    expect(screen.getByRole("button", { name: "Approve leave" })).toBeEnabled();
  });
  it("preserves the reason and backend conflict details while refreshing duties and clearing consent", async () => {
    mocks.listLeaveConflictingDuties.mockResolvedValue([duty]);
    mocks.reviewLeave.mockRejectedValueOnce(
      new ApiRequestError({
        status: 409,
        message: "Approval requires explicit releaseDuties confirmation",
        requestId: "request-1",
      }),
    );
    const { onConflict, onClose } = show();
    fireEvent.click(
      await screen.findByRole("checkbox", {
        name: /Release conflicting published duties/,
      }),
    );
    enterReason();
    fireEvent.click(screen.getByRole("button", { name: "Approve leave" }));
    await screen.findByText(/share reference request-1/i);
    await waitFor(() =>
      expect(mocks.listLeaveConflictingDuties).toHaveBeenCalledTimes(2),
    );
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    expect(
      screen.getByRole("textbox", { name: "Approval reason" }),
    ).toHaveValue("  Reviewed request  ");
    expect(
      screen.getByRole("button", { name: "Approve leave" }),
    ).toBeDisabled();
    expect(onConflict).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
  });
  it("blocks approval when conflicting attendance needs correction", async () => {
    mocks.listLeaveConflictingDuties.mockResolvedValue([
      { ...duty, attendance: { outcome: "PRESENT" } },
    ]);
    show();
    await screen.findByText("Correct attendance to Excused before approving.");
    enterReason();
    expect(screen.getByRole("checkbox")).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Approve leave" }),
    ).toBeDisabled();
  });
});
