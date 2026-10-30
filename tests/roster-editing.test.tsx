// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { useState } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { RostersPanel } from "@/app/(dashboard)/hris/components/rosters-panel";
import {
  NavigationGuardProvider,
  useNavigationGuard,
} from "@/components/layout/navigation-guard";
import { ApiRequestError } from "@/lib/api";
import type { HrisRoster, RosterEntry, StaffProfile } from "@/lib/hris";
const mocks = vi.hoisted(() => ({
  listRosters: vi.fn(),
  listDuties: vi.fn(),
  listStaffProfiles: vi.fn(),
  saveRoster: vi.fn(),
  publishRoster: vi.fn(),
}));
vi.mock("@/lib/hris", () => mocks);
const departments = [
  {
    id: "dept-1",
    name: "Housekeeping",
    active: true,
    housekeepingEnabled: true,
  },
];
const people = [
  {
    id: "staff-1",
    firstName: "Mara",
    lastName: "Reyes",
    employeeNumber: "EMP-001",
  },
  {
    id: "staff-2",
    firstName: "Lina",
    lastName: "Cruz",
    employeeNumber: "EMP-002",
  },
] as StaffProfile[];
const shift: RosterEntry = {
  staffId: "staff-1",
  date: "2026-10-05",
  kind: "SHIFT",
  startsAt: "2026-10-05T14:00:00Z",
  endsAt: "2026-10-05T22:00:00Z",
};
const roster: HrisRoster = {
  id: "roster-1",
  departmentId: "dept-1",
  weekStart: "2026-10-05",
  version: 3,
  publishedVersion: 3,
  draft: [shift],
};
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-08T18:00:00Z"));
  vi.resetAllMocks();
  mocks.listDuties.mockResolvedValue([]);
  mocks.listRosters.mockResolvedValue([roster]);
  mocks.listStaffProfiles.mockResolvedValue({ data: people });
  mocks.saveRoster.mockImplementation(async (input) => ({
    ...roster,
    version: 4,
    draft: input.entries,
  }));
  mocks.publishRoster.mockImplementation(async (_id, input) => ({
    ...roster,
    version: input.version,
    publishedVersion: input.version,
    draft: mocks.saveRoster.mock.calls.at(-1)?.[0].entries ?? roster.draft,
  }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
async function setup(canManage = true) {
  const result = render(
    <RostersPanel
      departments={departments}
      templates={[]}
      canManage={canManage}
    />,
  );
  await screen.findByRole("region", { name: "Weekly schedule" });
  return result;
}
async function editShift() {
  fireEvent.click(
    screen.getByRole("button", {
      name: "shift for Mara Reyes on 2026-10-05",
    }),
  );
  const dialog = screen.getByRole("dialog", { name: "Edit duty" });
  fireEvent.change(within(dialog).getByLabelText(/^End/), {
    target: { value: "07:00" },
  });
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Apply changes" }),
  );
  await screen.findByText("10:00 PM–7:00 AM");
}
function NavigationHarness() {
  const { requestNavigation } = useNavigationGuard();
  const [left, setLeft] = useState(false);
  return left ? (
    <p>Attendance content</p>
  ) : (
    <button
      type="button"
      onClick={() => {
        if (!requestNavigation(() => setLeft(true))) setLeft(true);
      }}
    >
      Leave roster
    </button>
  );
}
async function setupGuarded() {
  render(
    <NavigationGuardProvider>
      <RostersPanel departments={departments} templates={[]} canManage />
      <NavigationHarness />
    </NavigationGuardProvider>,
  );
  await screen.findByRole("region", { name: "Weekly schedule" });
}
it("edits overnight hours locally, then saves the current revision before publishing it", async () => {
  await setup();
  await editShift();
  expect(mocks.saveRoster).not.toHaveBeenCalled();
  expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Publish" }));
  await screen.findByText("Published to staff.");
  expect(mocks.saveRoster).toHaveBeenCalledWith({
    departmentId: "dept-1",
    weekStart: "2026-10-05",
    version: 3,
    entries: [
      {
        ...shift,
        startsAt: "2026-10-05T22:00:00+08:00",
        endsAt: "2026-10-06T07:00:00+08:00",
      },
    ],
  });
  expect(mocks.publishRoster).toHaveBeenCalledWith("roster-1", { version: 4 });
  expect(screen.getByRole("button", { name: "Publish" })).toBeDisabled();
});
it("deletes a duty from its edit dialog while keeping the draft local", async () => {
  await setup();
  fireEvent.click(
    screen.getByRole("button", {
      name: "shift for Mara Reyes on 2026-10-05",
    }),
  );
  const dialog = screen.getByRole("dialog", { name: "Edit duty" });
  expect(
    within(dialog).getByRole("button", { name: "Delete duty" }),
  ).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete duty" }));
  expect(
    screen.queryByRole("dialog", { name: "Edit duty" }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText("8:00 AM–5:00 PM")).not.toBeInTheDocument();
  expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
});
it("keeps save private and retries only publication after a partial success", async () => {
  mocks.publishRoster.mockRejectedValueOnce(new Error("Unavailable"));
  await setup();
  await editShift();
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  await screen.findByText("Draft saved.");
  expect(mocks.publishRoster).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Publish" }));
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Publish" }));
  await screen.findByText("Published to staff.");
  expect(mocks.saveRoster).toHaveBeenCalledTimes(1);
  expect(mocks.publishRoster).toHaveBeenCalledTimes(2);
});
it("adds from an empty cell, rejects duplicate staff-days, and cancels without editing", async () => {
  await setup();
  fireEvent.click(
    screen.getByRole("button", {
      name: "Add duty for Mara Reyes on 2026-10-06",
    }),
  );
  let dialog = screen.getByRole("dialog");
  expect(within(dialog).getByLabelText(/^Staff/)).toHaveValue("staff-1");
  expect(within(dialog).getByLabelText(/^Date/)).toHaveValue("2026-10-06");
  fireEvent.change(within(dialog).getByLabelText(/^Date/), {
    target: { value: "2026-10-05" },
  });
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Add to roster" }),
  );
  expect(within(dialog).getByRole("alert")).toHaveTextContent(
    "already has a duty",
  );
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  expect(screen.getByRole("button", { name: "Save draft" })).toBeDisabled();
  fireEvent.click(
    screen.getByRole("button", {
      name: "Add duty for Mara Reyes on 2026-10-06",
    }),
  );
  dialog = screen.getByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText("Duty"), {
    target: { value: "DAY_OFF" },
  });
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Add to roster" }),
  );
  expect(screen.getByText("Day off")).toBeInTheDocument();
  expect(mocks.saveRoster).not.toHaveBeenCalled();
});
it("moves an overnight shift across staff and dates without changing its duration", async () => {
  const { container } = await setup();
  const transfer = { effectAllowed: "", dropEffect: "", setData: vi.fn() };
  fireEvent.dragStart(container.querySelector('[draggable="true"]')!, {
    dataTransfer: transfer,
  });
  // Browsers cancel pointer events when native HTML dragging takes over.
  fireEvent.pointerCancel(container.querySelector('[draggable="true"]')!, {
    pointerId: 1,
    pointerType: "mouse",
  });
  const target = container.querySelector(
    '[data-staff-id="staff-2"][data-date="2026-10-11"]',
  )!;
  fireEvent.dragOver(target, { dataTransfer: transfer });
  fireEvent.drop(target, { dataTransfer: transfer });
  expect(target).toHaveTextContent("10:00 PM–6:00 AM");
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  await screen.findByText("Draft saved.");
  expect(mocks.saveRoster.mock.calls[0][0].entries).toEqual([
    {
      ...shift,
      staffId: "staff-2",
      date: "2026-10-11",
      startsAt: "2026-10-11T14:00:00.000Z",
      endsAt: "2026-10-11T22:00:00.000Z",
    },
  ]);
});
it("does not replace an occupied day when a shift is dropped there", async () => {
  mocks.listRosters.mockResolvedValue([
    {
      ...roster,
      draft: [
        shift,
        { staffId: "staff-2", date: "2026-10-06", kind: "DAY_OFF" },
      ],
    },
  ]);
  const { container } = await setup();
  const transfer = { setData: vi.fn() };
  fireEvent.dragStart(container.querySelector('[draggable="true"]')!, {
    dataTransfer: transfer,
  });
  fireEvent.drop(
    container.querySelector(
      '[data-staff-id="staff-2"][data-date="2026-10-06"]',
    )!,
    { dataTransfer: transfer },
  );
  expect(screen.getByText("Day off")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Save draft" })).toBeDisabled();
});
it("protects unsaved edits on navigation and restores the selected week after discard", async () => {
  await setup();
  await editShift();
  fireEvent.click(screen.getByRole("button", { name: "Next week" }));
  fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));
  expect(screen.getByLabelText("Week of")).toHaveValue("2026-10-05");
  expect(screen.getByText("10:00 PM–7:00 AM")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Next week" }));
  fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));
  await waitFor(() =>
    expect(screen.getByLabelText("Week of")).toHaveValue("2026-10-12"),
  );
  await screen.findByRole("button", {
    name: "Add duty for Mara Reyes on 2026-10-12",
  });
  expect(screen.queryByText("10:00 PM–7:00 AM")).not.toBeInTheDocument();
});
it("prevents duplicate publication and preserves the saved draft after a conflict", async () => {
  let resolve!: (value: HrisRoster) => void;
  mocks.saveRoster.mockReturnValueOnce(
    new Promise<HrisRoster>((done) => {
      resolve = done;
    }),
  );
  await setup();
  await editShift();
  const publish = screen.getByRole("button", { name: "Publish" });
  fireEvent.click(publish);
  fireEvent.click(publish);
  expect(mocks.saveRoster).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { name: "Add duty" })).toBeDisabled();
  mocks.publishRoster.mockRejectedValueOnce(
    new ApiRequestError({ status: 409, message: "Changed" }),
  );
  await act(async () => {
    resolve({
      ...roster,
      version: 4,
      draft: mocks.saveRoster.mock.calls[0][0].entries,
    });
  });
  await screen.findByText(/The roster changed/);
  expect(mocks.listRosters).toHaveBeenCalledTimes(1);
  expect(screen.getByText("10:00 PM–7:00 AM")).toBeInTheDocument();
});
it("keeps the empty staff-week grid visible and provides no editing controls to viewers", async () => {
  mocks.listRosters.mockResolvedValue([]);
  render(
    <RostersPanel departments={departments} templates={[]} canManage={false} />,
  );
  const grid = await screen.findByRole("region", { name: "Weekly schedule" });
  expect(within(grid).getAllByRole("columnheader")).toHaveLength(8);
  expect(screen.getAllByLabelText("No draft entry")).toHaveLength(14);
  expect(
    screen.queryByRole("button", { name: "Add duty" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Publish" }),
  ).not.toBeInTheDocument();
});
it("saves a private draft before resuming subtab navigation", async () => {
  await setupGuarded();
  await editShift();
  fireEvent.click(screen.getByRole("button", { name: "Leave roster" }));
  expect(
    screen.getByRole("heading", {
      name: "Unsaved roster changes",
    }),
  ).toBeInTheDocument();
  expect(
    screen.getByText(/Save a private draft, publish the schedule to staff/),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));
  expect(screen.getByText("10:00 PM–7:00 AM")).toBeInTheDocument();
  expect(screen.queryByText("Attendance content")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Leave roster" }));
  fireEvent.click(screen.getByRole("button", { name: "Save draft and leave" }));
  await screen.findByText("Attendance content");
  expect(mocks.saveRoster).toHaveBeenCalledTimes(1);
  expect(mocks.publishRoster).not.toHaveBeenCalled();
});
it("allows leaving a saved unpublished draft freely", async () => {
  mocks.listRosters.mockResolvedValue([{ ...roster, publishedVersion: 2 }]);
  await setupGuarded();
  fireEvent.click(screen.getByRole("button", { name: "Leave roster" }));
  await screen.findByText("Attendance content");
  expect(mocks.saveRoster).not.toHaveBeenCalled();
  expect(mocks.publishRoster).not.toHaveBeenCalled();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(false);
});
it("keeps unsaved edits after a failed save and retries before leaving", async () => {
  mocks.saveRoster.mockRejectedValueOnce(new Error("Unavailable"));
  await setupGuarded();
  await editShift();
  fireEvent.click(screen.getByRole("button", { name: "Leave roster" }));
  fireEvent.click(screen.getByRole("button", { name: "Save draft and leave" }));
  await screen.findByRole("alert");
  expect(
    screen.getByRole("heading", {
      name: "Unsaved roster changes",
    }),
  ).toBeInTheDocument();
  expect(mocks.saveRoster).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Save draft and leave" }));
  await screen.findByText("Attendance content");
  expect(mocks.saveRoster).toHaveBeenCalledTimes(2);
  expect(mocks.publishRoster).not.toHaveBeenCalled();
});
it("prevents duplicate draft saves while the leave save is in flight", async () => {
  let resolve!: (value: HrisRoster) => void;
  mocks.saveRoster.mockReturnValueOnce(
    new Promise<HrisRoster>((done) => {
      resolve = done;
    }),
  );
  await setupGuarded();
  await editShift();
  fireEvent.click(screen.getByRole("button", { name: "Leave roster" }));
  const publish = screen.getByRole("button", { name: "Save draft and leave" });
  fireEvent.click(publish);
  fireEvent.click(publish);
  expect(mocks.saveRoster).toHaveBeenCalledTimes(1);
  expect(publish).toBeDisabled();
  await act(async () => resolve({ ...roster, version: 4, draft: [shift] }));
  await screen.findByText("Attendance content");
});
it("allows clean navigation and warns before unloading outstanding edits", async () => {
  await setupGuarded();
  fireEvent.click(screen.getByRole("button", { name: "Leave roster" }));
  await screen.findByText("Attendance content");

  cleanup();
  await setupGuarded();
  await editShift();
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
});

it("saves a draft before switching weeks without publishing", async () => {
  await setup();
  await editShift();
  fireEvent.click(screen.getByRole("button", { name: "Next week" }));
  fireEvent.click(screen.getByRole("button", { name: "Save draft and leave" }));
  await waitFor(() =>
    expect(screen.getByLabelText("Week of")).toHaveValue("2026-10-12"),
  );
  expect(mocks.saveRoster).toHaveBeenCalledTimes(1);
  expect(mocks.publishRoster).not.toHaveBeenCalled();
});

it("discards unsaved changes before leaving without saving or publishing", async () => {
  await setupGuarded();
  await editShift();
  fireEvent.click(screen.getByRole("button", { name: "Leave roster" }));
  fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));
  await screen.findByText("Attendance content");
  expect(mocks.saveRoster).not.toHaveBeenCalled();
  expect(mocks.publishRoster).not.toHaveBeenCalled();
  expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument();
});

it("publishes the saved revision before leaving when explicitly chosen", async () => {
  await setupGuarded();
  await editShift();
  fireEvent.click(screen.getByRole("button", { name: "Leave roster" }));
  fireEvent.click(screen.getByRole("button", { name: "Publish and leave" }));
  await screen.findByText("Attendance content");
  expect(mocks.saveRoster).toHaveBeenCalledTimes(1);
  expect(mocks.publishRoster).toHaveBeenCalledWith("roster-1", { version: 4 });
});

function publishedDutyWithAttendance() {
  return {
    id: "duty-1",
    rosterId: roster.id,
    staffId: shift.staffId,
    date: shift.date,
    kind: "SHIFT",
    startsAt: shift.kind === "SHIFT" ? shift.startsAt : null,
    endsAt: shift.kind === "SHIFT" ? shift.endsAt : null,
    released: false,
    attendanceState: "RECORDED",
    attendance: { id: "attendance-1", version: 1, outcome: "PRESENT" },
  };
}

it("requires a reason to publish changed scheduled hours with attendance", async () => {
  mocks.listDuties.mockResolvedValue([publishedDutyWithAttendance()]);
  await setup();
  await editShift();
  fireEvent.click(screen.getByRole("button", { name: "Publish" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Enter a schedule correction reason",
  );
  expect(mocks.saveRoster).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText(/^Schedule correction reason/), {
    target: { value: "  Correct scheduled end  " },
  });
  fireEvent.click(screen.getByRole("button", { name: "Publish" }));
  await waitFor(() =>
    expect(mocks.publishRoster).toHaveBeenCalledExactlyOnceWith("roster-1", {
      version: 4,
      correctionReason: "Correct scheduled end",
    }),
  );
  expect(
    screen.queryByLabelText(/^Schedule correction reason/),
  ).not.toBeInTheDocument();
});

it("prevents removing a shift that already has attendance", async () => {
  mocks.listDuties.mockResolvedValue([publishedDutyWithAttendance()]);
  await setup();
  fireEvent.click(
    screen.getByRole("button", { name: "shift for Mara Reyes on 2026-10-05" }),
  );
  fireEvent.click(
    within(screen.getByRole("dialog", { name: "Edit duty" })).getByRole(
      "button",
      { name: "Delete duty" },
    ),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "already has attendance and cannot be removed",
  );
  expect(
    screen.getByRole("button", { name: "shift for Mara Reyes on 2026-10-05" }),
  ).toBeInTheDocument();
});

it("prevents turning recorded shifts into days off", async () => {
  mocks.listDuties.mockResolvedValue([publishedDutyWithAttendance()]);
  await setup();
  fireEvent.click(
    screen.getByRole("button", { name: "shift for Mara Reyes on 2026-10-05" }),
  );
  const dialog = screen.getByRole("dialog", { name: "Edit duty" });
  fireEvent.change(within(dialog).getByLabelText("Duty"), {
    target: { value: "DAY_OFF" },
  });
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Apply changes" }),
  );
  expect(within(dialog).getByRole("alert")).toHaveTextContent(
    "already has attendance",
  );
});
