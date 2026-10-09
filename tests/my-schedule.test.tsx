// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MyHrisView } from "@/app/(dashboard)/my-hris/my-hris-view";
import { ApiRequestError } from "@/lib/api";
import type { HrisDuty } from "@/lib/hris";

const mocks = vi.hoisted(() => ({
  profile: vi.fn(),
  summary: vi.fn(),
  duties: vi.fn(),
}));
vi.mock("@/lib/hris", () => ({
  getMyProfile: mocks.profile,
  getMySummary: mocks.summary,
  listMyDuties: mocks.duties,
}));
function duty(overrides: Partial<HrisDuty> = {}): HrisDuty {
  return {
    id: "duty-1",
    staffId: "staff-1",
    rosterId: "roster-1",
    date: "2026-10-09",
    kind: "SHIFT",
    startsAt: "2026-10-09T14:00:00Z",
    endsAt: "2026-10-09T22:00:00Z",
    released: false,
    attendance: null,
    attendanceState: "PENDING",
    ...overrides,
  };
}
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-08T17:00:00Z"));
  mocks.profile.mockReset().mockResolvedValue({
    firstName: "Test",
    lastName: "Employee",
    employeeNumber: "EMP-001",
    employmentType: "FIXED_TERM",
    status: "ACTIVE",
  });
  mocks.summary.mockReset().mockResolvedValue({
    scheduled: 1,
    present: 0,
    pending: 1,
    dayOffs: 0,
    leaveDays: 0,
    workedMinutes: 0,
    lateMinutes: 0,
    undertimeMinutes: 0,
  });
  mocks.duties.mockReset().mockResolvedValue([duty()]);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderList() {
  const result = render(<MyHrisView />);
  fireEvent.click(screen.getByRole("tab", { name: "List" }));
  return result;
}

it("renders Manila dates and overnight hours with readable status badges", async () => {
  mocks.duties.mockResolvedValue([
    duty(),
    duty({
      id: "off",
      kind: "DAY_OFF",
      startsAt: null,
      endsAt: null,
      attendanceState: "NOT_REQUIRED",
    }),
    duty({ id: "released", released: true, attendanceState: "INCOMPLETE" }),
  ]);
  renderList();
  await screen.findByText("Test Employee");
  expect(mocks.duties).toHaveBeenCalledWith({
    from: "2026-10-05",
    to: "2026-10-11",
  });
  const table = screen.getByRole("table");
  expect(within(table).getAllByText("Oct 9, 2026")).toHaveLength(3);
  expect(within(table).getAllByText("22:00–06:00")).toHaveLength(2);
  expect(within(table).getAllByText("Ends next day")).toHaveLength(2);
  expect(within(table).getByText("Day off")).toHaveClass("rounded-full");
  expect(within(table).getByText("Not required")).toBeInTheDocument();
  expect(within(table).getByText("Released").closest("tr")).toHaveTextContent(
    "Shift",
  );
  expect(within(table).getByText("Incomplete")).toHaveClass("text-warning");
  expect(screen.getByText("Active")).toHaveClass("text-success");
  expect(screen.getByText(/EMP-001 · Fixed term/)).toBeInTheDocument();
  expect(screen.getByRole("combobox", { name: "Rows per page" })).toHaveValue(
    "10",
  );
});

it("paginates the returned duties locally and resets when the page size changes", async () => {
  mocks.duties.mockResolvedValue(
    Array.from({ length: 12 }, (_, index) => duty({ id: `duty-${index}` })),
  );
  renderList();
  await screen.findByText("Test Employee");
  expect(screen.getByText("1–10 of 12 results")).toBeInTheDocument();
  expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(
    11,
  );
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(screen.getByText("11–12 of 12 results")).toBeInTheDocument();
  fireEvent.change(screen.getByRole("combobox", { name: "Rows per page" }), {
    target: { value: "20" },
  });
  expect(screen.getByText("1–12 of 12 results")).toBeInTheDocument();
  expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
  expect(mocks.duties).toHaveBeenCalledTimes(1);
});

it("shows a table skeleton during loading and the shared empty state afterward", async () => {
  let resolve!: (duties: HrisDuty[]) => void;
  mocks.duties.mockReturnValue(
    new Promise<HrisDuty[]>((done) => {
      resolve = done;
    }),
  );
  renderList();
  expect(screen.getByRole("status")).toHaveTextContent(
    "Loading published duties",
  );
  expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true");
  expect(screen.queryByText("No duties in this range")).not.toBeInTheDocument();
  resolve([]);
  await screen.findByText("No duties in this range");
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  expect(screen.getByText("0–0 of 0 results")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
});

it("keeps an unlinked staff account unavailable and supports a real retry", async () => {
  mocks.profile.mockRejectedValueOnce(
    new ApiRequestError({ status: 403, message: "Forbidden" }),
  );
  renderList();
  await screen.findByText("Schedule unavailable");
  expect(
    screen.getByText("Your account is not linked to an active staff profile."),
  ).toBeInTheDocument();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByText("Test Employee");
  expect(mocks.profile).toHaveBeenCalledTimes(2);
});

it("highlights the earliest upcoming unreleased shift and puts the schedule before collapsed totals", async () => {
  mocks.duties.mockResolvedValue([
    duty({
      id: "later",
      startsAt: "2026-10-10T01:00:00Z",
      endsAt: "2026-10-10T09:00:00Z",
      date: "2026-10-10",
    }),
    duty({
      id: "released",
      released: true,
      startsAt: "2026-10-09T01:00:00Z",
      endsAt: "2026-10-09T09:00:00Z",
    }),
    duty(),
  ]);
  const { container } = renderList();
  const highlight = await screen.findByRole("region", { name: "Next shift" });
  expect(highlight).toHaveTextContent("22:00–06:00");
  expect(highlight).toHaveTextContent("Next shift in this range");
  expect(highlight).toHaveTextContent("Ends next day");
  const totals = container.querySelector("details")!;
  expect(totals).not.toHaveAttribute("open");
  expect(
    screen.getByRole("table").compareDocumentPosition(totals) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

it("identifies an ongoing shift without claiming that a released duty is current", async () => {
  mocks.duties.mockResolvedValue([
    duty({
      id: "current",
      startsAt: "2026-10-08T16:00:00Z",
      endsAt: "2026-10-09T00:00:00Z",
    }),
  ]);
  renderList();
  expect(
    await screen.findByRole("region", { name: "Current shift" }),
  ).toHaveTextContent("00:00–08:00");
});

it("keeps all seven calendar dates visible when there are no published duties", async () => {
  mocks.duties.mockResolvedValue([]);
  render(<MyHrisView />);
  const calendar = await screen.findByRole("region", {
    name: "Weekly schedule",
  });
  await screen.findByText(
    "No published duties this week. Roster entries appear after your team saves and publishes them.",
  );
  expect(within(calendar).getAllByRole("listitem")).toHaveLength(7);
  expect(within(calendar).getAllByText("No published duty")).toHaveLength(7);
  expect(
    within(calendar).getByRole("listitem", { name: "Oct 9, 2026" }),
  ).toHaveAttribute("aria-current", "date");
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Next week" }));
  await screen.findByText("Oct 12, 2026 – Oct 18, 2026");
  expect(mocks.duties).toHaveBeenLastCalledWith({
    from: "2026-10-12",
    to: "2026-10-18",
  });
  fireEvent.click(screen.getByRole("button", { name: "Today" }));
  await screen.findByText("Oct 5, 2026 – Oct 11, 2026");
  expect(mocks.duties).toHaveBeenLastCalledWith({
    from: "2026-10-05",
    to: "2026-10-11",
  });
});

it("shows earlier shifts in the current week, distinguishing unscheduled days from day offs and released shifts", async () => {
  mocks.duties.mockResolvedValue([
    duty({
      date: "2026-10-05",
      startsAt: "2026-10-05T00:00:00Z",
      endsAt: "2026-10-05T09:00:00Z",
    }),
    duty({
      id: "off",
      date: "2026-10-06",
      kind: "DAY_OFF",
      startsAt: null,
      endsAt: null,
      attendanceState: "NOT_REQUIRED",
    }),
    duty({ id: "released", date: "2026-10-08", released: true }),
  ]);
  render(<MyHrisView />);
  await screen.findByText("Test Employee");
  const calendar = screen.getByRole("region", { name: "Weekly schedule" });
  expect(
    within(calendar).getByRole("listitem", { name: "Oct 5, 2026" }),
  ).toHaveTextContent("08:00–17:00");
  expect(
    within(calendar).getByRole("listitem", { name: "Oct 6, 2026" }),
  ).toHaveTextContent("Day off");
  expect(
    within(calendar).getByRole("listitem", { name: "Oct 8, 2026" }),
  ).toHaveTextContent("Released");
  expect(
    within(calendar).getByRole("listitem", { name: "Oct 7, 2026" }),
  ).toHaveTextContent("No published duty");
});

it("validates custom list dates and normalizes back to a full week", async () => {
  mocks.duties.mockResolvedValue([]);
  renderList();
  await screen.findByText("No duties in this range");
  const reads = mocks.duties.mock.calls.length;
  fireEvent.change(document.querySelectorAll('input[type="date"]')[0], {
    target: { value: "2026-10-12" },
  });
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Choose a start date",
  );
  expect(mocks.duties).toHaveBeenCalledTimes(reads);
  expect(screen.getByRole("button", { name: "Refresh" })).toBeDisabled();
  fireEvent.click(screen.getByRole("tab", { name: "Week" }));
  await screen.findByText("Oct 12, 2026 – Oct 18, 2026");
  expect(mocks.duties).toHaveBeenLastCalledWith({
    from: "2026-10-12",
    to: "2026-10-18",
  });
});

it("ignores a stale week response after navigating to another week", async () => {
  let resolve!: (duties: HrisDuty[]) => void;
  mocks.duties
    .mockReturnValueOnce(
      new Promise<HrisDuty[]>((done) => {
        resolve = done;
      }),
    )
    .mockResolvedValue([]);
  render(<MyHrisView />);
  fireEvent.click(screen.getByRole("button", { name: "Next week" }));
  await screen.findByText(
    "No published duties this week. Roster entries appear after your team saves and publishes them.",
  );
  await act(async () => {
    resolve([duty({ date: "2026-10-12" })]);
  });
  expect(screen.getAllByText("No published duty")).toHaveLength(7);
  expect(screen.queryByText("22:00–06:00")).not.toBeInTheDocument();
});

it("uses Monday through Sunday across a month boundary when today is Sunday", async () => {
  vi.setSystemTime(new Date("2026-11-01T04:00:00Z"));
  mocks.duties.mockResolvedValue([]);
  render(<MyHrisView />);
  await screen.findByText("Test Employee");
  expect(mocks.duties).toHaveBeenCalledWith({
    from: "2026-10-26",
    to: "2026-11-01",
  });
  const calendar = screen.getByRole("region", { name: "Weekly schedule" });
  expect(
    within(calendar).getByRole("listitem", { name: "Nov 1, 2026" }),
  ).toHaveAttribute("aria-current", "date");
});
