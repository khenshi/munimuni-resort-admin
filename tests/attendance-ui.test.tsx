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
import { AttendanceDialog } from "@/app/(dashboard)/hris/components/attendance-dialog";
import { AttendancePanel } from "@/app/(dashboard)/hris/components/attendance-panel";
import { ApiRequestError } from "@/lib/api";
import type { HrisDuty } from "@/lib/hris";
import userEvent from "@testing-library/user-event";
import { AttendanceHistoryDialog } from "@/app/(dashboard)/hris/components/attendance-history-dialog";
const actorMocks = vi.hoisted(() => ({ getStaff: vi.fn() }));
vi.mock("@/lib/staff/staff-api", () => actorMocks);
const mocks = vi.hoisted(() => ({
  recordAttendance: vi.fn(),
  createAttendanceCorrection: vi.fn(),
  reviewAttendanceCorrection: vi.fn(),
  listDuties: vi.fn(),
  listStaffProfiles: vi.fn(),
  listAttendanceCorrections: vi.fn(),
  listAttendanceHistory: vi.fn(),
}));
vi.mock("@/lib/hris", async (original) => ({
  ...(await original<typeof import("@/lib/hris")>()),
  ...mocks,
}));
const duty: HrisDuty = {
  id: "duty-1",
  staffId: "staff-1",
  rosterId: "roster-1",
  date: "2026-01-01",
  kind: "SHIFT",
  startsAt: "2026-01-01T22:00:00+08:00",
  endsAt: "2026-01-02T06:00:00+08:00",
  released: false,
  attendance: null,
  attendanceState: "PENDING",
};
afterEach(cleanup);
beforeEach(() => {
  vi.resetAllMocks();
  mocks.createAttendanceCorrection.mockResolvedValue({ status: "PENDING" });
  mocks.listDuties.mockResolvedValue([duty]);
  mocks.listAttendanceCorrections.mockResolvedValue([]);
  mocks.listAttendanceHistory.mockResolvedValue([]);
});
function recordedDuty(start = duty.startsAt, end = duty.endsAt): HrisDuty {
  return {
    ...duty,
    attendanceState: "RECORDED",
    attendance: {
      id: "attendance-1",
      dutyId: duty.id,
      version: 3,
      outcome: "PRESENT",
      actualStart: start,
      actualEnd: end,
      breakMinutes: 0,
      workedMinutes: 0,
      lateMinutes: 0,
      undertimeMinutes: 0,
    },
  };
}
describe("Attendance modal", () => {
  it("portals history outside sticky cells and distinguishes missing fields from recorded empty values", async () => {
    mocks.listAttendanceHistory.mockResolvedValue([
      {
        version: 1,
        actorId: "actor",
        reason: "Test attendance",
        createdAt: "2026-01-02T00:00:00Z",
        snapshot: { outcome: "PRESENT" },
      },
      {
        version: 2,
        actorId: "actor",
        reason: "Corrected hours",
        createdAt: "2026-01-02T01:00:00Z",
        snapshot: {
          outcome: "PRESENT",
          actualStart: null,
          actualEnd: null,
          breakMinutes: 0,
        },
      },
    ]);
    const { container } = render(
      <table>
        <tbody>
          <tr>
            <td style={{ position: "sticky", zIndex: 10 }}>
              <AttendanceHistoryDialog
                attendanceId="attendance-1"
                actorNames={{}}
              />
            </td>
          </tr>
        </tbody>
      </table>,
    );
    fireEvent.click(screen.getByRole("button", { name: "View history" }));
    const dialog = screen.getByRole("dialog");
    await within(dialog).findByText("Test attendance");
    expect(container.contains(dialog)).toBe(false);
    expect(dialog.closest("td")).toBeNull();
    const entries = within(dialog).getAllByRole("listitem");
    expect(within(entries[0]).queryByText("Before")).not.toBeInTheDocument();
    expect(
      within(entries[0]).getAllByText("Not saved in this revision"),
    ).toHaveLength(3);
    expect(
      within(entries[0]).queryByText("Not recorded"),
    ).not.toBeInTheDocument();
    expect(within(entries[1]).getAllByText("Not recorded")).toHaveLength(2);
    expect(within(entries[1]).getByText("0 minutes")).toBeInTheDocument();
    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
  });
  it("resolves account actor names only when authorized and tolerates lookup failures", async () => {
    mocks.listAttendanceHistory.mockResolvedValue([
      {
        version: 1,
        actorId: "actor",
        reason: "Test attendance",
        createdAt: "2026-01-02T00:00:00Z",
        snapshot: { outcome: "PRESENT" },
      },
    ]);
    actorMocks.getStaff.mockResolvedValue({
      firstName: "Demo",
      lastName: "Superadmin",
    });
    const { unmount } = render(
      <AttendanceHistoryDialog
        attendanceId="attendance-1"
        actorNames={{}}
        canReadActors
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "View history" }));
    await screen.findByText("By Demo Superadmin");
    expect(actorMocks.getStaff).toHaveBeenCalledWith("actor");
    unmount();
    actorMocks.getStaff.mockClear();
    render(
      <AttendanceHistoryDialog attendanceId="attendance-1" actorNames={{}} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "View history" }));
    await screen.findByText("By Name unavailable");
    expect(actorMocks.getStaff).not.toHaveBeenCalled();
  });
  it("preserves existing two-day records and end-only clock-outs", async () => {
    const corrected = recordedDuty(
      "2026-01-01T23:30:00+08:00",
      "2026-01-03T00:30:00+08:00",
    );
    const { unmount } = render(
      <AttendanceDialog duty={corrected} onClose={vi.fn()} onSaved={vi.fn()} />,
    );
    expect(
      screen.getByText("End date: 2026-01-03 (Manila)"),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^Reason/), {
      target: { value: "Verified long attendance" },
    });
    fireEvent.submit(document.getElementById("attendance-form")!);
    await waitFor(() =>
      expect(mocks.createAttendanceCorrection).toHaveBeenCalledWith(
        "attendance-1",
        expect.objectContaining({
          proposal: expect.objectContaining({
            actualStart: corrected.attendance!.actualStart,
            actualEnd: corrected.attendance!.actualEnd,
          }),
        }),
      ),
    );
    unmount();
    render(
      <AttendanceDialog
        duty={recordedDuty(null, "2026-01-02T06:07:05.123+08:00")}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    );
    expect(screen.getByLabelText("Attendance date (Manila)")).toHaveValue(
      "2026-01-02",
    );
    expect(screen.getByLabelText("Start time (Manila)")).toHaveValue("");
    expect(screen.getByLabelText("End time (Manila)")).toHaveValue(
      "06:07:05.123",
    );
  });
  it("shows history loading, error, retry and empty states", async () => {
    let fail!: (error: Error) => void;
    mocks.listAttendanceHistory
      .mockReturnValueOnce(
        new Promise((_, reject) => {
          fail = reject;
        }),
      )
      .mockResolvedValueOnce([]);
    render(
      <AttendanceHistoryDialog attendanceId="attendance-1" actorNames={{}} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "View history" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading attendance history",
    );
    fail(new Error("Unavailable"));
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByText("No attendance history");
    expect(mocks.listAttendanceHistory).toHaveBeenCalledTimes(2);
  });
  it("keeps the table visible, opens record in a dialog, and paginates ten duties", async () => {
    mocks.listDuties.mockResolvedValue(
      Array.from({ length: 11 }, (_, index) => ({
        ...duty,
        id: `duty-${index}`,
      })),
    );
    render(<AttendancePanel departments={[]} canRecord canApprove={false} />);
    await screen.findByText("1–10 of 11 results");
    expect(screen.getByRole("combobox", { name: "Rows per page" })).toHaveValue(
      "10",
    );
    expect(screen.queryByLabelText(/^Reason/)).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Record" })[0]);
    expect(
      within(screen.getByRole("dialog")).queryByLabelText(/^Reason/),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("11–11 of 11 results")).toBeInTheDocument();
  });
  it("records overnight attendance with separate Manila dates and prevents duplicate submission", async () => {
    let resolve!: () => void;
    mocks.recordAttendance.mockReturnValue(
      new Promise<void>((done) => {
        resolve = done;
      }),
    );
    const onSaved = vi.fn();
    render(
      <AttendanceDialog duty={duty} onClose={vi.fn()} onSaved={onSaved} />,
    );
    fireEvent.change(screen.getByLabelText("Start time (Manila)"), {
      target: { value: "22:00" },
    });
    fireEvent.click(screen.getByLabelText("Ends next day"));
    fireEvent.change(screen.getByLabelText("End time (Manila)"), {
      target: { value: "06:00" },
    });
    fireEvent.submit(document.getElementById("attendance-form")!);
    fireEvent.submit(document.getElementById("attendance-form")!);
    expect(mocks.recordAttendance).toHaveBeenCalledTimes(1);
    expect(mocks.recordAttendance).toHaveBeenCalledWith("duty-1", {
      outcome: "PRESENT",
      actualStart: "2026-01-01T22:00:00+08:00",
      actualEnd: "2026-01-02T06:00:00+08:00",
      breakMinutes: 0,
    });
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    resolve();
    await waitFor(() =>
      expect(onSaved).toHaveBeenCalledWith("Attendance recorded."),
    );
  });
  it("rejects invalid time ranges and retains input on a save failure", async () => {
    mocks.recordAttendance.mockRejectedValue(
      new ApiRequestError({ status: 503, message: "backend unavailable" }),
    );
    render(
      <AttendanceDialog
        duty={{ ...duty, date: "2026-01-02" }}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByLabelText("Start time (Manila)"), {
      target: { value: "06:00" },
    });
    fireEvent.change(screen.getByLabelText("End time (Manila)"), {
      target: { value: "22:00" },
    });
    fireEvent.submit(document.getElementById("attendance-form")!);
    await screen.findByText(
      "Team data is temporarily unavailable. Check your connection and try again shortly.",
    );
    expect(mocks.recordAttendance).toHaveBeenCalledWith("duty-1", {
      outcome: "PRESENT",
      actualStart: "2026-01-02T06:00:00+08:00",
      actualEnd: "2026-01-02T22:00:00+08:00",
      breakMinutes: 0,
    });
  });
  it("prefills corrections and clears time and break values for absent outcomes", async () => {
    const corrected = {
      ...duty,
      attendance: {
        id: "attendance-1",
        dutyId: duty.id,
        version: 3,
        outcome: "PRESENT" as const,
        actualStart: duty.startsAt,
        actualEnd: duty.endsAt,
        breakMinutes: 30,
        workedMinutes: 450,
        lateMinutes: 0,
        undertimeMinutes: 0,
      },
    };
    render(
      <AttendanceDialog duty={corrected} onClose={vi.fn()} onSaved={vi.fn()} />,
    );
    expect(screen.getByLabelText("Attendance date (Manila)")).toHaveValue(
      "2026-01-01",
    );
    expect(screen.getByLabelText("Start time (Manila)")).toHaveValue("22:00");
    expect(screen.getByLabelText("End time (Manila)")).toHaveValue("06:00");
    expect(screen.getByLabelText("Ends next day")).toBeChecked();
    fireEvent.change(screen.getByLabelText("Outcome"), {
      target: { value: "ABSENT" },
    });
    fireEvent.change(screen.getByLabelText(/^Reason/), {
      target: { value: "Correct attendance outcome" },
    });
    fireEvent.submit(document.getElementById("attendance-form")!);
    await waitFor(() =>
      expect(mocks.createAttendanceCorrection).toHaveBeenCalledWith(
        "attendance-1",
        {
          version: 3,
          proposal: {
            outcome: "ABSENT",
            actualStart: null,
            actualEnd: null,
            breakMinutes: 0,
          },
          reason: "Correct attendance outcome",
        },
      ),
    );
  });
  it("preserves focus, selection, typing, paste and backspace across correction rerenders", async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    const corrected = recordedDuty();
    const { rerender } = render(
      <AttendanceDialog
        duty={corrected}
        onClose={() => undefined}
        onSaved={onSaved}
      />,
    );
    const reason = screen.getByLabelText(/^Reason/) as HTMLTextAreaElement;
    await user.type(reason, "Corrected hours");
    expect(reason).toHaveFocus();
    expect(reason).toHaveValue("Corrected hours");
    reason.setSelectionRange(0, 9);
    rerender(
      <AttendanceDialog
        duty={corrected}
        onClose={() => undefined}
        onSaved={onSaved}
      />,
    );
    expect(reason).toHaveFocus();
    expect(reason.selectionEnd).toBe(9);
    await user.paste("Verified");
    expect(reason).toHaveValue("Verified hours");
    await user.keyboard("{End}{Backspace}!");
    expect(reason).toHaveValue("Verified hour!");
    await user.clear(reason);
    await user.type(reason, "   ");
    fireEvent.submit(document.getElementById("attendance-form")!);
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a reason.");
    expect(mocks.createAttendanceCorrection).not.toHaveBeenCalled();
  });
  it("validates typed same-day end times and clears invalid overnight changes", () => {
    render(
      <AttendanceDialog duty={duty} onClose={vi.fn()} onSaved={vi.fn()} />,
    );
    const start = screen.getByLabelText("Start time (Manila)");
    const end = screen.getByLabelText("End time (Manila)");
    fireEvent.change(start, { target: { value: "08:00" } });
    fireEvent.change(end, { target: { value: "09:00" } });
    fireEvent.change(start, { target: { value: "10:00" } });
    fireEvent.submit(document.getElementById("attendance-form")!);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Actual end must be after actual start.",
    );
    expect(mocks.recordAttendance).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText("Ends next day"));
    fireEvent.change(end, { target: { value: "06:00" } });
    fireEvent.click(screen.getByLabelText("Ends next day"));
    expect(end).toHaveValue("");
  });
  it("preserves precise off-interval timestamps and incomplete records", async () => {
    const corrected = recordedDuty("2026-01-01T22:07:05.123+08:00", null);
    render(
      <AttendanceDialog duty={corrected} onClose={vi.fn()} onSaved={vi.fn()} />,
    );
    expect(screen.getByLabelText("Start time (Manila)")).toHaveValue(
      "22:07:05.123",
    );
    expect(screen.getByLabelText("End time (Manila)")).toHaveValue("");
    fireEvent.change(screen.getByLabelText(/^Reason/), {
      target: { value: "Verified clock-in" },
    });
    fireEvent.submit(document.getElementById("attendance-form")!);
    await waitFor(() =>
      expect(mocks.createAttendanceCorrection).toHaveBeenCalledWith(
        "attendance-1",
        {
          version: 3,
          reason: "Verified clock-in",
          proposal: {
            outcome: "PRESENT",
            actualStart: corrected.attendance!.actualStart,
            actualEnd: null,
            breakMinutes: 0,
          },
        },
      ),
    );
  });
  it("clears future end selections when the attendance date changes", () => {
    render(
      <AttendanceDialog
        duty={recordedDuty()}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByLabelText("End time (Manila)"), {
      target: { value: "23:30" },
    });
    fireEvent.change(screen.getByLabelText("Attendance date (Manila)"), {
      target: { value: "2099-01-01" },
    });
    expect(screen.getByLabelText("End time (Manila)")).toHaveValue("");
    expect(screen.getByLabelText("Start time (Manila)")).toHaveValue("");
  });
  it("uses the duty date and accepts arbitrary typed times without increments", async () => {
    render(
      <AttendanceDialog duty={duty} onClose={vi.fn()} onSaved={vi.fn()} />,
    );
    expect(
      screen.queryByLabelText("Attendance date (Manila)"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("2026-01-01", { selector: "span" }),
    ).toBeInTheDocument();
    const start = screen.getByLabelText("Start time (Manila)");
    const end = screen.getByLabelText("End time (Manila)");
    expect(start).toHaveAttribute("type", "time");
    expect(start).toHaveAttribute("step", "any");
    expect(end).toHaveAttribute("type", "time");
    fireEvent.change(start, { target: { value: "08:07" } });
    fireEvent.change(end, { target: { value: "17:13" } });
    fireEvent.submit(document.getElementById("attendance-form")!);
    await waitFor(() =>
      expect(mocks.recordAttendance).toHaveBeenCalledWith(
        duty.id,
        expect.objectContaining({
          actualStart: "2026-01-01T08:07:00+08:00",
          actualEnd: "2026-01-01T17:13:00+08:00",
        }),
      ),
    );
  });
  it("shows applied history separately from correction requests and review reasons", async () => {
    mocks.listDuties.mockResolvedValue([recordedDuty()]);
    mocks.listAttendanceHistory.mockResolvedValue([
      {
        version: 1,
        actorId: "user-1",
        reason: "Initial attendance recorded",
        createdAt: "2026-01-02T00:00:00Z",
        snapshot: {
          outcome: "PRESENT",
          actualStart: duty.startsAt,
          actualEnd: duty.endsAt,
          breakMinutes: 0,
        },
      },
      {
        version: 2,
        actorId: "unknown",
        reason: "Corrected break",
        createdAt: "2026-01-02T01:00:00Z",
        snapshot: {
          outcome: "PRESENT",
          actualStart: duty.startsAt,
          actualEnd: duty.endsAt,
          breakMinutes: 15,
        },
      },
    ]);
    mocks.listAttendanceCorrections.mockResolvedValue([
      {
        id: "request-1",
        status: "REJECTED",
        reason: "Requested hours",
        reviewReason: "Evidence missing",
      },
    ]);
    render(
      <AttendancePanel
        departments={[]}
        canRecord
        canReadHistory
        canApprove={false}
        currentActor={{ id: "user-1", name: "Mara Reyes" }}
      />,
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "View history" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Attendance history" });
    await within(dialog).findByText("Corrected break");
    expect(
      within(dialog).getByText("Initial attendance recorded"),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("By Mara Reyes")).toBeInTheDocument();
    expect(within(dialog).getByText("By Name unavailable")).toBeInTheDocument();
    expect(within(dialog).getByText("15 minutes")).toBeInTheDocument();
    expect(
      within(dialog).queryByText("Requested hours"),
    ).not.toBeInTheDocument();
    expect(
      within(dialog).getByText("Attendance corrected").closest("details"),
    ).toHaveAttribute("open");
    fireEvent.click(
      within(dialog).getAllByRole("button", { name: "Close" })[0]!,
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Correction requests/ }),
    );
    expect(
      screen.getByText("Evidence missing", { exact: false }).closest("details"),
    ).toHaveAttribute("open");
  });
  it("hides history without its read permission", async () => {
    mocks.listDuties.mockResolvedValue([recordedDuty()]);
    render(<AttendancePanel departments={[]} canRecord canApprove={false} />);
    await screen.findByRole("button", { name: "Request correction" });
    expect(
      screen.queryByRole("button", { name: "View history" }),
    ).not.toBeInTheDocument();
  });
});

it.each(["APPROVED", "PENDING"])(
  "reports the returned correction status %s for self-service",
  async (status) => {
    mocks.createAttendanceCorrection.mockResolvedValue({ status });
    const onSaved = vi.fn();
    render(
      <AttendanceDialog
        duty={recordedDuty()}
        selfService
        onClose={vi.fn()}
        onSaved={onSaved}
      />,
    );
    fireEvent.change(screen.getByLabelText(/^Reason/), {
      target: { value: "Verified hours" },
    });
    fireEvent.submit(document.getElementById("attendance-form")!);
    await waitFor(() =>
      expect(onSaved).toHaveBeenCalledWith(
        status === "APPROVED"
          ? "Correction approved."
          : "Correction request submitted for review.",
      ),
    );
    expect(mocks.createAttendanceCorrection).toHaveBeenCalledWith(
      "attendance-1",
      expect.objectContaining({ reason: "Verified hours" }),
      "me",
    );
  },
);

it("allows correction approval without a reason but requires one for rejection", async () => {
  mocks.listDuties.mockResolvedValue([recordedDuty()]);
  mocks.listAttendanceCorrections.mockResolvedValue([
    {
      id: "request-1",
      attendanceId: "attendance-1",
      requestedBy: "other-user",
      status: "PENDING",
      reason: "Verified hours",
      reviewReason: null,
    },
  ]);
  render(
    <AttendancePanel
      departments={[]}
      canRecord
      canApprove
      currentActor={{ id: "reviewer", name: "Reviewer" }}
    />,
  );
  fireEvent.click(
    await screen.findByRole("button", { name: /Correction requests/ }),
  );
  fireEvent.click(await screen.findByRole("button", { name: "Reject" }));
  let dialog = screen.getByRole("dialog", { name: "Reject correction" });
  expect(within(dialog).getByRole("textbox")).toBeRequired();
  fireEvent.submit(dialog.querySelector("form")!);
  expect(mocks.reviewAttendanceCorrection).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  fireEvent.click(screen.getByRole("button", { name: "Approve" }));
  dialog = screen.getByRole("dialog", { name: "Approve correction" });
  expect(within(dialog).getByRole("textbox")).not.toBeRequired();
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() =>
    expect(mocks.reviewAttendanceCorrection).toHaveBeenCalledExactlyOnceWith(
      "request-1",
      { decision: "APPROVED" },
    ),
  );
});

it("hides review actions for corrections submitted by the current reviewer", async () => {
  mocks.listAttendanceCorrections.mockResolvedValue([
    {
      id: "request-1",
      attendanceId: "attendance-1",
      requestedBy: "current-user",
      status: "PENDING",
      reason: "Own submitted request",
      reviewReason: null,
    },
  ]);
  render(
    <AttendancePanel
      departments={[]}
      canRecord
      canApprove
      currentActor={{ id: "current-user", name: "Reviewer" }}
    />,
  );
  expect(
    screen.queryByRole("dialog", { name: "Correction requests" }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText("Own submitted request")).not.toBeInTheDocument();
  fireEvent.click(
    await screen.findByRole("button", { name: /Correction requests/ }),
  );
  await screen.findByText("Own submitted request");
  expect(
    screen.queryByRole("button", { name: "Approve" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Reject" }),
  ).not.toBeInTheDocument();
});

it("routes a correction for the current user's linked profile through /me from the team page", async () => {
  mocks.listDuties.mockResolvedValue([recordedDuty()]);
  mocks.listStaffProfiles.mockResolvedValue({
    data: [
      {
        id: "staff-1",
        userId: "current-user",
        firstName: "Own",
        lastName: "Profile",
      },
    ],
    pagination: { totalPages: 1 },
  });
  mocks.createAttendanceCorrection.mockResolvedValue({ status: "APPROVED" });
  render(
    <AttendancePanel
      departments={[]}
      canRecord
      canApprove
      canReadStaff
      currentActor={{ id: "current-user", name: "Own Profile" }}
    />,
  );
  await screen.findByText("Own Profile");
  fireEvent.click(screen.getByRole("button", { name: "Request correction" }));
  fireEvent.change(screen.getByLabelText(/^Reason/), {
    target: { value: "Verified hours" },
  });
  fireEvent.submit(document.getElementById("attendance-form")!);
  await screen.findByText("Correction approved.");
  expect(mocks.createAttendanceCorrection).toHaveBeenCalledWith(
    "attendance-1",
    expect.objectContaining({ reason: "Verified hours" }),
    "me",
  );
});

it.each(["APPROVED", "PENDING"])(
  "routes another employee's correction operationally and displays returned %s status",
  async (status) => {
    mocks.listDuties.mockResolvedValue([recordedDuty()]);
    mocks.listStaffProfiles.mockResolvedValue({
      data: [
        {
          id: "staff-1",
          userId: "other-user",
          firstName: "Other",
          lastName: "Employee",
        },
      ],
      pagination: { totalPages: 1 },
    });
    mocks.createAttendanceCorrection.mockResolvedValue({ status });
    mocks.listAttendanceCorrections
      .mockResolvedValueOnce([])
      .mockResolvedValue([
        {
          id: "delegated-correction",
          attendanceId: "attendance-1",
          requestedBy: "current-user",
          status,
          reason: "Verified delegated hours",
          reviewReason: null,
        },
      ]);
    render(
      <AttendancePanel
        departments={[]}
        canRecord
        canApprove
        canReadStaff
        currentActor={{ id: "current-user", name: "Administrator" }}
      />,
    );
    await screen.findByText("Other Employee");
    fireEvent.click(screen.getByRole("button", { name: "Request correction" }));
    fireEvent.change(screen.getByLabelText(/^Reason/), {
      target: { value: "Verified delegated hours" },
    });
    fireEvent.submit(document.getElementById("attendance-form")!);
    await screen.findByText(
      status === "APPROVED"
        ? "Correction approved."
        : "Correction request submitted for review.",
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: /Correction requests/ }),
    );
    await screen.findByText(status === "APPROVED" ? "Approved" : "Pending");
    expect(mocks.createAttendanceCorrection).toHaveBeenCalledExactlyOnceWith(
      "attendance-1",
      expect.objectContaining({ reason: "Verified delegated hours" }),
    );
    expect(mocks.reviewAttendanceCorrection).not.toHaveBeenCalled();
    expect(
      screen.getByRole("dialog", { name: "Correction requests" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Approve" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Reject" }),
    ).not.toBeInTheDocument();
  },
);
