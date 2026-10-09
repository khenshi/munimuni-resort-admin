// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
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
afterEach(cleanup);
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
    expect(screen.getByText("22:00–06:00")).toBeInTheDocument();
    expect(screen.getByText("Ends next day")).toBeInTheDocument();
    expect(screen.getByText("08:00–17:00")).toBeInTheDocument();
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
});
