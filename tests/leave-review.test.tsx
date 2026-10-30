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

function enterRejectionReason() {
  fireEvent.change(screen.getByRole("textbox", { name: "Rejection reason" }), {
    target: { value: "  Not enough coverage  " },
  });
}

describe("Leave review", () => {
  it("opens review from the leave queue and cancels without a mutation", async () => {
    render(<LeavePanel departments={[]} canManage={false} canApprove />);
    fireEvent.click(await screen.findByRole("button", { name: "Approve" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Approve leave request",
    });
    await screen.findByText("No overlapping unreleased duties.");
    expect(within(dialog).getByText("Family visit")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mocks.reviewLeave).not.toHaveBeenCalled();
  });

  it("approves after the advisory duty preview and lets the server release duties", async () => {
    mocks.listLeaveConflictingDuties.mockResolvedValue([duty]);
    let resolve!: () => void;
    mocks.reviewLeave.mockReturnValue(
      new Promise<void>((done) => {
        resolve = done;
      }),
    );
    const { onClose, onReviewed } = show();
    await screen.findByText("1 overlapping unreleased duty");
    const approve = screen.getByRole("button", { name: "Approve leave" });
    expect(approve).toBeEnabled();
    fireEvent.click(approve);
    fireEvent.click(approve);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.mouseDown(screen.getByRole("dialog").parentElement!);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    expect(mocks.reviewLeave).toHaveBeenCalledExactlyOnceWith("leave-1", {
      decision: "APPROVED",
    });
    resolve();
    await waitFor(() => expect(onReviewed).toHaveBeenCalledOnce());
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("rejects with a required reason without loading duties", async () => {
    show("REJECTED");
    const reject = screen.getByRole("button", { name: "Reject leave" });
    expect(reject).toBeDisabled();
    enterRejectionReason();
    fireEvent.click(reject);
    await waitFor(() =>
      expect(mocks.reviewLeave).toHaveBeenCalledWith("leave-1", {
        decision: "REJECTED",
        reason: "Not enough coverage",
      }),
    );
    expect(mocks.listLeaveConflictingDuties).not.toHaveBeenCalled();
  });

  it("keeps approval disabled after a preview failure and allows retry", async () => {
    mocks.listLeaveConflictingDuties.mockRejectedValueOnce(
      new Error("Unavailable"),
    );
    show();
    await screen.findByRole("button", { name: "Retry duties" });
    expect(
      screen.getByRole("button", { name: "Approve leave" }),
    ).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Retry duties" }));
    await screen.findByText("No overlapping unreleased duties.");
    expect(screen.getByRole("button", { name: "Approve leave" })).toBeEnabled();
  });

  it("refreshes the advisory preview after an approval conflict", async () => {
    mocks.listLeaveConflictingDuties.mockResolvedValue([duty]);
    mocks.reviewLeave.mockRejectedValueOnce(
      new ApiRequestError({
        status: 409,
        message: "Approval could not be applied",
        requestId: "request-1",
      }),
    );
    const { onConflict, onClose } = show();
    await screen.findByText("1 overlapping unreleased duty");
    fireEvent.click(screen.getByRole("button", { name: "Approve leave" }));
    await screen.findByText(/share reference request-1/i);
    await waitFor(() =>
      expect(mocks.listLeaveConflictingDuties).toHaveBeenCalledTimes(2),
    );
    expect(onConflict).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("blocks approval when conflicting attendance needs correction", async () => {
    mocks.listLeaveConflictingDuties.mockResolvedValue([
      { ...duty, attendance: { outcome: "PRESENT" } },
    ]);
    show();
    await screen.findByText("Correct attendance to Excused before approving.");
    expect(
      screen.getByRole("button", { name: "Approve leave" }),
    ).toBeDisabled();
  });
});

it.each([
  { requestedBy: "current-user", userId: "other-user" },
  { requestedBy: "other-user", userId: "current-user" },
])(
  "hides leave review actions for self-review: %j",
  async ({ requestedBy, userId }) => {
    mocks.listLeaves.mockResolvedValue([{ ...leave, requestedBy }]);
    mocks.listStaffProfiles.mockResolvedValue({
      data: [
        {
          id: leave.staffId,
          userId,
          firstName: "Target",
          lastName: "Employee",
        },
      ],
    });
    render(
      <LeavePanel
        departments={[]}
        canManage
        canApprove
        currentActorId="current-user"
      />,
    );
    await screen.findByText(leave.reason);
    expect(
      screen.queryByRole("button", { name: "Approve" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Reject" }),
    ).not.toBeInTheDocument();
  },
);
