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
import { afterEach, describe, expect, it, vi } from "vitest";
import { RosterWeek } from "@/app/(dashboard)/hris/components/roster-week";
import type { RosterEntry, StaffProfile } from "@/lib/hris";

const staff: StaffProfile[] = [
  {
    id: "staff-1",
    employeeNumber: "EMP-001",
    firstName: "Mara",
    lastName: "Reyes",
    departmentId: "dept-1",
    jobTitleId: "title-1",
    employmentType: "REGULAR",
    startDate: "2026-01-01",
    status: "ACTIVE",
    endDate: null,
    userId: null,
    version: 1,
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
  },
];
const entries: RosterEntry[] = [
  { staffId: "unknown-staff", date: "2026-10-06", kind: "DAY_OFF" },
  {
    staffId: "staff-1",
    date: "2026-10-05",
    kind: "SHIFT",
    startsAt: "2026-10-05T14:00:00Z",
    endsAt: "2026-10-05T22:00:00Z",
  },
  {
    staffId: "staff-1",
    date: "2026-10-05",
    kind: "SHIFT",
    startsAt: "2026-10-05T08:00:00+08:00",
    endsAt: "2026-10-05T17:00:00+08:00",
  },
];
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  Reflect.deleteProperty(document, "elementFromPoint");
});
describe("weekly roster presentation", () => {
  it("keeps multiple same-day duties and unknown staff visible without losing their source index", () => {
    const onRemove = vi.fn();
    render(
      <RosterWeek
        weekStart="2026-10-05"
        entries={entries}
        staff={staff}
        onRemove={onRemove}
      />,
    );
    expect(screen.getAllByRole("columnheader")).toHaveLength(8);
    expect(screen.getByText("10:00 PM–6:00 AM")).toBeInTheDocument();
    expect(screen.getByText("Ends next day")).toBeInTheDocument();
    expect(screen.getByText("8:00 AM–5:00 PM")).toBeInTheDocument();
    expect(
      screen.getByRole("rowheader", { name: "unknown-staff" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("menuitem")).not.toBeInTheDocument();
    fireEvent.click(
      screen.getAllByRole("button", {
        name: "More actions for shift for Mara Reyes on 2026-10-05",
      })[1],
    );
    fireEvent.click(
      screen.getByRole("menuitem", {
        name: "Delete shift for Mara Reyes on 2026-10-05",
      }),
    );
    expect(onRemove).toHaveBeenCalledWith(2);
    fireEvent.click(
      screen.getByRole("button", {
        name: "More actions for day off for unknown-staff on 2026-10-06",
      }),
    );
    fireEvent.click(
      screen.getByRole("menuitem", {
        name: "Delete day off for unknown-staff on 2026-10-06",
      }),
    );
    expect(onRemove).toHaveBeenLastCalledWith(0);
  });
  it("shows blank draft days honestly and has no mutation controls for read-only viewers", () => {
    render(<RosterWeek weekStart="2026-10-05" entries={[]} staff={staff} />);
    const row = screen
      .getByRole("rowheader", { name: "Mara Reyes EMP-001" })
      .closest("tr")!;
    expect(within(row).getAllByLabelText("No draft entry")).toHaveLength(7);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Weekly roster" }),
    ).toHaveAttribute("tabindex", "0");
  });
  it("opens the selected schedule from the card and keyboard", () => {
    const onEdit = vi.fn();
    render(
      <RosterWeek
        weekStart="2026-10-05"
        entries={entries}
        staff={staff}
        onEdit={onEdit}
      />,
    );
    const card = screen.getAllByRole("button", {
      name: "shift for Mara Reyes on 2026-10-05",
    })[0];
    fireEvent.click(card);
    fireEvent.keyDown(card, { key: "Enter" });
    expect(onEdit).toHaveBeenNthCalledWith(1, 1);
    expect(onEdit).toHaveBeenNthCalledWith(2, 1);
  });
  it("moves a schedule after a hold without opening edit", () => {
    vi.useFakeTimers();
    const onEdit = vi.fn();
    const onMove = vi.fn();
    const secondStaff = {
      ...staff[0],
      id: "staff-2",
      firstName: "Lina",
      lastName: "Cruz",
      employeeNumber: "EMP-002",
    };
    const { container } = render(
      <RosterWeek
        weekStart="2026-10-05"
        entries={[entries[1]]}
        staff={[staff[0], secondStaff]}
        onEdit={onEdit}
        onMove={onMove}
      />,
    );
    const card = screen.getByRole("button", {
      name: "shift for Mara Reyes on 2026-10-05",
    });
    const destination = container.querySelector(
      '[data-staff-id="staff-2"][data-date="2026-10-06"]',
    ) as HTMLElement;
    Object.defineProperty(document, "elementFromPoint", {
      configurable: true,
      value: vi.fn(() => destination),
    });
    fireEvent.pointerDown(card, {
      pointerId: 1,
      isPrimary: true,
      button: 0,
      clientX: 10,
      clientY: 10,
    });
    act(() => {
      vi.advanceTimersByTime(450);
    });
    fireEvent.pointerMove(card, {
      pointerId: 1,
      clientX: 40,
      clientY: 40,
    });
    expect(destination).toHaveClass("bg-primary-soft");
    fireEvent.pointerUp(card, {
      pointerId: 1,
      clientX: 40,
      clientY: 40,
    });
    expect(onMove).toHaveBeenCalledWith(0, "staff-2", "2026-10-06");
    expect(onEdit).not.toHaveBeenCalled();
  });
});
