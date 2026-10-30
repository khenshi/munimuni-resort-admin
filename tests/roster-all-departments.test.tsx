// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { useState } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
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
  listDuties: vi.fn(),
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
  mocks.listDuties.mockResolvedValue([]);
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
  mocks.saveRoster.mockImplementation(async (input) => {
    const current = rosters[input.departmentId];
    return {
      ...(current ?? {
        id: `roster-${input.departmentId}`,
        departmentId: input.departmentId,
        weekStart: input.weekStart,
        version: 0,
        publishedVersion: 0,
      }),
      version: (current?.version ?? 0) + 1,
      draft: input.entries,
    } as HrisRoster;
  });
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
    expect(screen.getByRole("button", { name: "Add duty" })).toBeEnabled();
    expect(
      screen.getByText(/saved and published separately/),
    ).toBeInTheDocument();
  });

  it("edits and saves the owning department while All departments remains selected", async () => {
    render(<RostersPanel departments={departments} templates={[]} canManage />);
    await screen.findByRole("rowheader", { name: /Mara Staff/ });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Add duty for Mara Staff on 2026-10-06",
      }),
    );
    const dialog = screen.getByRole("dialog", { name: "Add duty" });
    fireEvent.change(within(dialog).getByLabelText("Duty"), {
      target: { value: "DAY_OFF" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Add to roster" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await screen.findAllByText("Draft saved.");
    expect(mocks.saveRoster).toHaveBeenCalledWith({
      departmentId: "dept-1",
      weekStart: "2026-10-05",
      version: 3,
      entries: [
        rosters["dept-1"].draft[0],
        { staffId: "staff-1", date: "2026-10-06", kind: "DAY_OFF" },
      ],
    });
  });

  it("publishes saved drafts for each department from the combined view", async () => {
    render(<RostersPanel departments={departments} templates={[]} canManage />);
    await screen.findByRole("rowheader", { name: /Mara Staff/ });
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    await screen.findAllByText("Published to staff.");
    expect(mocks.publishRoster).toHaveBeenCalledWith("roster-2", {
      version: 8,
    });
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
    expect(screen.getAllByRole("button", { name: "Edit" })).toHaveLength(2);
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
    await screen.findByRole("region", { name: "Weekly schedule" });
    expect(screen.getByText("Overview")).toBeInTheDocument();
    expect(screen.queryByText("Unpublished drafts")).not.toBeInTheDocument();
  });

  it("shows a load failure for the combined request and keeps the controls safe", async () => {
    mocks.listRosters.mockRejectedValueOnce(new Error("Unavailable"));
    render(<RostersPanel departments={departments} templates={[]} canManage />);
    expect(await screen.findByText("Roster unavailable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Refresh" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Add duty" })).toBeDisabled();
  });

  it("leaves loaded unpublished department drafts without publishing", async () => {
    render(
      <NavigationGuardProvider>
        <RostersPanel departments={departments} templates={[]} canManage />
        <NavigationHarness />
      </NavigationGuardProvider>,
    );
    await screen.findByText("Unpublished drafts");
    fireEvent.click(screen.getByRole("button", { name: "Leave roster" }));
    expect(mocks.publishRoster).not.toHaveBeenCalled();
    expect(await screen.findByText("Destination")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", {
        name: "Unsaved roster changes",
      }),
    ).not.toBeInTheDocument();
  });

  it("does not open a leave dialog for saved overview drafts", async () => {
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
        name: "Unsaved roster changes",
      }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Unpublished drafts")).toBeInTheDocument();
    expect(mocks.publishRoster).not.toHaveBeenCalled();
  });
});

it("reports partial publication and retries only the failed department", async () => {
  mocks.listRosters.mockImplementation(async ({ departmentId }) =>
    departmentId && rosters[departmentId]
      ? [{ ...rosters[departmentId], publishedVersion: 0 }]
      : [],
  );
  let failFrontDesk = true;
  mocks.publishRoster.mockImplementation(async (id, input) => {
    if (id === "roster-2" && failFrontDesk) throw new Error("Unavailable");
    const current = Object.values(rosters).find((item) => item.id === id)!;
    return {
      ...current,
      version: input.version,
      publishedVersion: input.version,
    };
  });
  render(<RostersPanel departments={departments} templates={[]} canManage />);
  await screen.findByRole("rowheader", { name: /Mara Staff/ });
  fireEvent.click(screen.getByRole("button", { name: "Publish" }));
  const results = await screen.findByRole("list", {
    name: "Department save and publish results",
  });
  expect(
    within(results).getByText("Housekeeping:").parentElement,
  ).toHaveTextContent("Published to staff.");
  expect(
    within(results).getByText("Front desk:").parentElement,
  ).toHaveTextContent("Could not publish");
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Successful changes remain saved or published",
  );
  failFrontDesk = false;
  mocks.publishRoster.mockClear();
  fireEvent.click(screen.getByRole("button", { name: "Publish" }));
  await waitFor(() =>
    expect(mocks.publishRoster).toHaveBeenCalledExactlyOnceWith("roster-2", {
      version: 8,
    }),
  );
});

it("continues other departments after a draft save fails and keeps the unsaved edits", async () => {
  mocks.saveRoster.mockRejectedValueOnce(new Error("Unavailable"));
  render(<RostersPanel departments={departments} templates={[]} canManage />);
  await screen.findByRole("rowheader", { name: /Mara Staff/ });
  fireEvent.click(
    screen.getByRole("button", { name: "shift for Mara Staff on 2026-10-05" }),
  );
  const dialog = screen.getByRole("dialog", { name: "Edit duty" });
  fireEvent.change(within(dialog).getByLabelText(/^End/), {
    target: { value: "18:00" },
  });
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Apply changes" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Publish" }));
  const results = await screen.findByRole("list", {
    name: "Department save and publish results",
  });
  expect(
    within(results).getByText("Housekeeping:").parentElement,
  ).toHaveTextContent("Your edits are kept");
  expect(
    within(results).getByText("Front desk:").parentElement,
  ).toHaveTextContent("Published to staff.");
  expect(screen.getByText("8:00 AM–6:00 PM")).toBeInTheDocument();
  expect(mocks.publishRoster).toHaveBeenCalledExactlyOnceWith("roster-2", {
    version: 8,
  });
});
