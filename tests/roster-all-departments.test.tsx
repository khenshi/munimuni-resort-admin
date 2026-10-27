// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { useState } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RostersPanel } from "@/app/(dashboard)/hris/components/rosters-panel";
import {
  NavigationGuardProvider,
  useNavigationGuard,
} from "@/components/layout/navigation-guard";
import type { HrisRoster, StaffProfile } from "@/lib/hris";

const mocks = vi.hoisted(() => ({
  listRosters: vi.fn(),
  listStaffProfiles: vi.fn(),
  saveRoster: vi.fn(),
  publishRoster: vi.fn(),
}));

vi.mock("@/lib/hris", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/hris")>()),
  ...mocks,
}));

const departments = [
  {
    id: "dept-1",
    name: "Housekeeping",
    active: true,
    housekeepingEnabled: true,
  },
  {
    id: "dept-2",
    name: "Front desk",
    active: true,
    housekeepingEnabled: false,
  },
  {
    id: "dept-inactive",
    name: "Inactive",
    active: false,
    housekeepingEnabled: false,
  },
];

function person(
  id: string,
  departmentId: string,
  firstName: string,
): StaffProfile {
  return {
    id,
    employeeNumber: `EMP-${id.slice(-1)}`,
    firstName,
    lastName: "Staff",
    departmentId,
    jobTitleId: "title-1",
    employmentType: "REGULAR",
    startDate: "2026-01-01",
    status: "ACTIVE",
    endDate: null,
    userId: null,
    version: 1,
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
  };
}

const staffByDepartment = {
  "dept-1": [
    person("staff-1", "dept-1", "Mara"),
    person("staff-3", "dept-1", "Paolo"),
  ],
  "dept-2": [person("staff-2", "dept-2", "Lina")],
};

const rosters: Record<string, HrisRoster> = {
  "dept-1": {
    id: "roster-1",
    departmentId: "dept-1",
    weekStart: "2026-10-05",
    version: 3,
    publishedVersion: 3,
    draft: [
      {
        staffId: "staff-1",
        date: "2026-10-05",
        kind: "SHIFT",
        startsAt: "2026-10-05T08:00:00+08:00",
        endsAt: "2026-10-05T17:00:00+08:00",
      },
    ],
  },
  "dept-2": {
    id: "roster-2",
    departmentId: "dept-2",
    weekStart: "2026-10-05",
    version: 8,
    publishedVersion: 7,
    draft: [
      {
        staffId: "staff-2",
        date: "2026-10-06",
        kind: "DAY_OFF",
      },
    ],
  },
};

function NavigationHarness() {
  const { requestNavigation } = useNavigationGuard();
  const [left, setLeft] = useState(false);
  if (left) return <p>Destination</p>;
  return (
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

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-08T18:00:00Z"));
  vi.resetAllMocks();
  mocks.listRosters.mockImplementation(async ({ departmentId }) =>
    departmentId && rosters[departmentId] ? [rosters[departmentId]] : [],
  );
  mocks.listStaffProfiles.mockImplementation(
    async ({ departmentId, page = 1, limit = 100 }) => {
      const data =
        staffByDepartment[departmentId as keyof typeof staffByDepartment] ?? [];
      const pageData = page === 1 ? data.slice(0, 1) : data.slice(1);
      return {
        data: pageData,
        pagination: {
          page,
          limit,
          total: data.length,
          totalPages: data.length > 1 ? 2 : 1,
        },
      };
    },
  );
  mocks.publishRoster.mockImplementation(async (id: string) => {
    const current = Object.values(rosters).find((item) => item.id === id)!;
    return { ...current, publishedVersion: current.version };
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("all-departments roster overview", () => {
  it("defaults to all departments, includes paginated staff, and labels departments", async () => {
    render(<RostersPanel departments={departments} templates={[]} canManage />);

    const select = await screen.findByRole("combobox", { name: "Department" });
    expect(select).toHaveValue("all");
    expect(
      screen.getByRole("option", { name: "All departments" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: "Inactive" }),
    ).not.toBeInTheDocument();
    expect(
      await screen.findByRole("rowheader", { name: /Mara Staff/ }),
    ).toHaveTextContent("Housekeeping");
    expect(
      screen.getByRole("rowheader", { name: /Lina Staff/ }),
    ).toHaveTextContent("Front desk");
    expect(
      screen.getByRole("rowheader", { name: /Paolo Staff/ }),
    ).toBeInTheDocument();
    expect(
      mocks.listStaffProfiles.mock.calls.some(
        ([query]) => query.departmentId === "dept-1" && query.page === 2,
      ),
    ).toBe(true);
    expect(
      screen.queryByRole("button", { name: "Add duty" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/read-only overview/)).toBeInTheDocument();
  });

  it("keeps department-specific filtering and mutation payloads isolated", async () => {
    render(<RostersPanel departments={departments} templates={[]} canManage />);
    const select = await screen.findByRole("combobox", { name: "Department" });
    fireEvent.change(select, { target: { value: "dept-1" } });

    await waitFor(() => expect(select).toHaveValue("dept-1"));
    expect(
      await screen.findByRole("button", { name: "Add duty" }),
    ).toBeEnabled();
    expect(
      screen.queryByRole("rowheader", { name: /Lina Staff/ }),
    ).not.toBeInTheDocument();
    expect(
      mocks.listRosters.mock.calls.some(
        ([query]) => query.departmentId === "dept-1",
      ),
    ).toBe(true);
  });

  it("keeps the combined department identity visible in List view", async () => {
    render(<RostersPanel departments={departments} templates={[]} canManage />);
    await screen.findByRole("rowheader", { name: /Mara Staff/ });
    fireEvent.click(screen.getByRole("tab", { name: "List" }));
    expect(
      screen.getByRole("columnheader", { name: "Department" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Housekeeping").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Front desk").length).toBeGreaterThan(0);
    expect(
      screen.queryByRole("button", { name: "Edit" }),
    ).not.toBeInTheDocument();
  });

  it("reloads every department when the selected week changes", async () => {
    render(
      <RostersPanel
        departments={departments}
        templates={[]}
        canManage={false}
      />,
    );
    await screen.findByRole("rowheader", { name: /Mara Staff/ });
    fireEvent.click(screen.getByRole("button", { name: "Next week" }));
    await waitFor(() =>
      expect(
        mocks.listRosters.mock.calls.filter(
          ([query]) => query.from === "2026-10-12",
        ),
      ).toHaveLength(2),
    );
    expect(screen.getByRole("combobox", { name: "Department" })).toHaveValue(
      "all",
    );
  });

  it("keeps an empty week visible without treating it as an unpublished roster", async () => {
    mocks.listRosters.mockResolvedValue([]);
    render(
      <RostersPanel
        departments={departments}
        templates={[]}
        canManage={false}
      />,
    );
    await screen.findByRole("region", { name: "Weekly roster" });
    expect(screen.getByText("Overview")).toBeInTheDocument();
    expect(screen.queryByText("Unpublished drafts")).not.toBeInTheDocument();
  });

  it("shows a load failure for the combined request and keeps the controls safe", async () => {
    mocks.listRosters.mockRejectedValueOnce(new Error("Unavailable"));
    render(<RostersPanel departments={departments} templates={[]} canManage />);
    expect(await screen.findByText("Roster unavailable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Refresh" })).toBeEnabled();
    expect(
      screen.queryByRole("button", { name: "Add duty" }),
    ).not.toBeInTheDocument();
  });

  it("publishes each loaded department roster before continuing navigation", async () => {
    render(
      <NavigationGuardProvider>
        <RostersPanel departments={departments} templates={[]} canManage />
        <NavigationHarness />
      </NavigationGuardProvider>,
    );
    await screen.findByText("Unpublished drafts");
    fireEvent.click(screen.getByRole("button", { name: "Leave roster" }));
    expect(
      screen.getByRole("heading", {
        name: "Publish roster changes before leaving",
      }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Publish and continue" }),
    );
    await waitFor(() =>
      expect(mocks.publishRoster).toHaveBeenCalledWith("roster-2", {
        version: 8,
      }),
    );
    expect(mocks.publishRoster).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Destination")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", {
        name: "Publish roster changes before leaving",
      }),
    ).not.toBeInTheDocument();
  });

  it("dismisses the leave dialog with Escape without losing the overview state", async () => {
    render(
      <NavigationGuardProvider>
        <RostersPanel departments={departments} templates={[]} canManage />
        <NavigationHarness />
      </NavigationGuardProvider>,
    );
    await screen.findByText("Unpublished drafts");
    fireEvent.click(screen.getByRole("button", { name: "Leave roster" }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(
      screen.queryByRole("heading", {
        name: "Publish roster changes before leaving",
      }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Unpublished drafts")).toBeInTheDocument();
    expect(mocks.publishRoster).not.toHaveBeenCalled();
  });
});
