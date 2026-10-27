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
const mocks = vi.hoisted(() => ({
  recordAttendance: vi.fn(),
  createAttendanceCorrection: vi.fn(),
  listDuties: vi.fn(),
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
  mocks.listDuties.mockResolvedValue([duty]);
  mocks.listAttendanceCorrections.mockResolvedValue([]);
  mocks.listAttendanceHistory.mockResolvedValue([]);
});
describe("Attendance modal", () => {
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
    expect(within(screen.getByRole("dialog")).queryByLabelText(/^Reason/))
      .not.toBeInTheDocument();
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
      reason: "Initial attendance recorded",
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
      <AttendanceDialog duty={duty} onClose={vi.fn()} onSaved={vi.fn()} />,
    );
    fireEvent.change(screen.getByLabelText("Attendance date (Manila)"), {
      target: { value: "2026-01-02" },
    });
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
      reason: "Initial attendance recorded",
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
});
