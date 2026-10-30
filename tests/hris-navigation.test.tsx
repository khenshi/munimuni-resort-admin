// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HrisView } from "@/app/(dashboard)/hris/components/hris-view";

const mocks = vi.hoisted(() => ({
  permissions: ["staff:read", "hris:schedule", "hris:attendance", "hris:leave"],
  role: "MANAGER",
  createDepartment: vi.fn(),
  createShiftTemplate: vi.fn(),
  updateShiftTemplate: vi.fn(),
  listDepartments: vi.fn(),
  listJobTitles: vi.fn(),
  listLeaveTypes: vi.fn(),
  listShiftTemplates: vi.fn(),
  listHrisUserOptions: vi.fn(),
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({
    user: { id: "staff-1", role: mocks.role, permissions: mocks.permissions },
  }),
}));
vi.mock("@/lib/hris", () => ({
  listDepartments: mocks.listDepartments,
  listJobTitles: mocks.listJobTitles,
  listLeaveTypes: mocks.listLeaveTypes,
  listShiftTemplates: mocks.listShiftTemplates,
  createDepartment: mocks.createDepartment,
  createShiftTemplate: mocks.createShiftTemplate,
  updateShiftTemplate: mocks.updateShiftTemplate,
  listHrisUserOptions: mocks.listHrisUserOptions,
}));
vi.mock("@/app/(dashboard)/hris/components/staff-profiles-panel", () => ({
  StaffProfilesPanel: () => <div>Staff directory content</div>,
}));
vi.mock("@/app/(dashboard)/hris/components/rosters-panel", () => ({
  RostersPanel: () => <div>Roster content</div>,
}));
vi.mock("@/app/(dashboard)/hris/components/attendance-panel", () => ({
  AttendancePanel: () => <div>Attendance content</div>,
}));
vi.mock("@/app/(dashboard)/hris/components/leave-panel", () => ({
  LeavePanel: () => <div>Leave content</div>,
}));
afterEach(cleanup);
beforeEach(() => {
  mocks.role = "MANAGER";
  mocks.createShiftTemplate.mockReset().mockResolvedValue({});
  mocks.updateShiftTemplate.mockReset().mockResolvedValue({});
  mocks.listDepartments.mockReset().mockResolvedValue([]);
  mocks.listJobTitles.mockReset().mockResolvedValue([]);
  mocks.listLeaveTypes.mockReset().mockResolvedValue([]);
  mocks.listShiftTemplates.mockResolvedValue([]);
  mocks.listHrisUserOptions.mockResolvedValue({ data: [] });
  mocks.createDepartment.mockResolvedValue({
    id: "dept-1",
    name: "Operations",
    active: true,
    housekeepingEnabled: false,
  });
  mocks.permissions = [
    "staff:read",
    "hris:schedule",
    "hris:attendance",
    "hris:leave",
  ];
});

describe("HRIS navigation", () => {
  it("keeps daily workflows and Configuration in one tab bar", () => {
    render(<HrisView />);
    expect(screen.getByText("Staff directory content")).toBeInTheDocument();
    expect(screen.getAllByRole("tab")).toHaveLength(5);
    expect(
      screen.getByRole("tab", { name: "Configuration" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", { name: "Section" }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Weekly schedule" }));
    expect(screen.getByText("Roster content")).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("tab", { name: "Weekly schedule" }), {
      key: "ArrowRight",
    });
    expect(screen.getByRole("tab", { name: "Attendance" })).toHaveFocus();
    expect(screen.getByText("Attendance content")).toBeInTheDocument();
  });

  it("starts in an accessible workflow and hides inaccessible ones", () => {
    mocks.permissions = ["hris:attendance"];
    render(<HrisView />);
    expect(screen.getByText("Attendance content")).toBeInTheDocument();
    expect(screen.getAllByRole("tab")).toHaveLength(2);
    expect(screen.queryByText("Access denied")).not.toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("tab", { name: "Attendance" }), {
      key: "ArrowRight",
    });
    expect(screen.getByRole("tab", { name: "Configuration" })).toHaveFocus();
  });

  it("shows all configuration sections together without extra section navigation", async () => {
    mocks.permissions = ["hris:read"];
    render(<HrisView initialTab="Configuration" />);
    await screen.findByRole("heading", { name: "Departments" });
    expect(
      screen.getByRole("heading", { name: "Human resources" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("tablist")).toHaveLength(1);
    for (const name of ["Departments", "Job titles", "Shift templates"]) {
      expect(screen.getByRole("heading", { name })).toBeInTheDocument();
    }
    expect(
      screen.queryByRole("combobox", { name: "Section" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Add / }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("Staff directory content"),
    ).not.toBeInTheDocument();
  });

  it("keeps configuration cards compact and manages the complete lists", async () => {
    mocks.role = "HR";
    mocks.permissions = ["hris:read", "staff:manage"];
    mocks.listDepartments.mockResolvedValue([
      {
        id: "department-1",
        name: "Department 1",
        active: true,
        housekeepingEnabled: false,
      },
      {
        id: "department-2",
        name: "Department 2",
        active: true,
        housekeepingEnabled: true,
      },
      {
        id: "department-3",
        name: "Department 3",
        active: true,
        housekeepingEnabled: false,
      },
      {
        id: "department-4",
        name: "Department 4",
        active: true,
        housekeepingEnabled: true,
      },
      {
        id: "department-inactive",
        name: "Department inactive",
        active: false,
        housekeepingEnabled: false,
      },
      {
        id: "department-inactive-2",
        name: "Department inactive 2",
        active: false,
        housekeepingEnabled: false,
      },
    ]);
    mocks.listJobTitles.mockResolvedValue(
      Array.from({ length: 12 }, (_, index) => ({
        id: `job-${index + 1}`,
        name: `Job title ${index + 1}`,
        active: true,
      })),
    );
    mocks.listLeaveTypes.mockResolvedValue([
      { id: "leave-1", name: "Vacation", active: true },
    ]);

    render(<HrisView initialTab="Configuration" />);
    await screen.findByRole("heading", { name: "Departments" });

    expect(screen.getByText("Department 1")).toBeInTheDocument();
    expect(screen.getByText("Department 3")).toBeInTheDocument();
    expect(screen.getByText("Department 4")).toBeInTheDocument();
    expect(screen.getByText("Department inactive")).toBeInTheDocument();
    expect(screen.queryByText("Department inactive 2")).not.toBeInTheDocument();
    expect(
      within(screen.getByRole("list", { name: "Departments" })).getAllByRole(
        "listitem",
      ),
    ).toHaveLength(5);
    expect(
      within(screen.getByRole("list", { name: "Job titles" })).getAllByRole(
        "listitem",
      ),
    ).toHaveLength(5);
    expect(
      screen.getByRole("button", { name: "View all (6)" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "View all (6)" }));
    const departmentDialog = screen.getByRole("dialog", {
      name: "Manage departments",
    });
    expect(
      within(departmentDialog).getByText("Department 4"),
    ).toBeInTheDocument();
    expect(
      within(departmentDialog).getByText("Department inactive"),
    ).toBeInTheDocument();

    fireEvent.change(
      within(departmentDialog).getByRole("combobox", {
        name: "Filter Departments by status",
      }),
      { target: { value: "inactive" } },
    );
    expect(
      within(departmentDialog).getByText("Department inactive"),
    ).toBeInTheDocument();
    expect(
      within(departmentDialog).queryByText("Department 1"),
    ).not.toBeInTheDocument();

    fireEvent.change(
      within(departmentDialog).getByRole("textbox", {
        name: "Search Departments",
      }),
      { target: { value: "inactive 2" } },
    );
    fireEvent.click(
      within(departmentDialog).getByRole("button", { name: "Search" }),
    );
    expect(
      within(departmentDialog).getByText("Department inactive 2"),
    ).toBeInTheDocument();
    expect(
      within(departmentDialog).queryByText("Department inactive"),
    ).not.toBeInTheDocument();

    fireEvent.click(
      within(departmentDialog).getAllByRole("button", { name: "Close" })[1]!,
    );
    fireEvent.click(screen.getByRole("button", { name: "View all (12)" }));
    const jobTitleDialog = screen.getByRole("dialog", {
      name: "Manage job titles",
    });
    expect(
      within(jobTitleDialog).getByText("Job title 10"),
    ).toBeInTheDocument();
    const nextPage = within(jobTitleDialog).getByRole("button", {
      name: "Next",
    });
    expect(nextPage).toBeEnabled();
    fireEvent.click(nextPage);
    expect(
      within(jobTitleDialog).getByText("Job title 11"),
    ).toBeInTheDocument();
    expect(
      within(jobTitleDialog).queryByText("Job title 1"),
    ).not.toBeInTheDocument();
  });

  it("preserves catalog creation for authorized HR administrators", async () => {
    mocks.role = "HR";
    mocks.permissions = ["hris:read", "staff:manage"];
    render(<HrisView initialTab="Configuration" />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Add department" }),
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Name" }), {
      target: { value: "Operations" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create department" }));
    await screen.findByText("Department created.");
    expect(mocks.createDepartment).toHaveBeenCalledWith({
      name: "Operations",
      active: true,
      housekeepingEnabled: false,
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("starts configuration-only viewers in Configuration", async () => {
    mocks.permissions = ["hris:read"];
    render(<HrisView />);
    await screen.findByRole("heading", { name: "Departments" });
    expect(screen.getByRole("tab", { name: "Configuration" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getAllByRole("tab")).toHaveLength(1);
  });

  it.each([
    ["08:00", "17:00", false, "Ends the same day."],
    ["22:00", "06:00", true, "Ends next day."],
    ["08:00", "08:00", true, "Ends next day · 24-hour shift."],
  ])(
    "derives overnight when creating a %s–%s shift",
    async (startTime, endTime, overnight, hint) => {
      mocks.role = "HR";
      mocks.permissions = ["hris:read", "staff:manage"];
      render(<HrisView initialTab="Configuration" />);
      fireEvent.click(
        await screen.findByRole("button", { name: "Add shift template" }),
      );
      expect(
        screen.queryByRole("checkbox", { name: "Overnight shift" }),
      ).not.toBeInTheDocument();
      fireEvent.change(screen.getByRole("textbox", { name: "Name" }), {
        target: { value: "Test shift" },
      });
      fireEvent.change(screen.getByLabelText("Start time*"), {
        target: { value: startTime },
      });
      fireEvent.change(screen.getByLabelText("End time*"), {
        target: { value: endTime },
      });
      expect(screen.getByText(hint)).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Create template" }));
      await screen.findByText("Shift template created.");
      expect(mocks.createShiftTemplate).toHaveBeenCalledWith({
        name: "Test shift",
        startTime,
        endTime,
        overnight,
        active: true,
      });
    },
  );

  it("recalculates overnight when an existing night template becomes a day shift", async () => {
    mocks.role = "HR";
    mocks.permissions = ["hris:read", "staff:manage"];
    mocks.listShiftTemplates.mockResolvedValue([
      {
        id: "night-1",
        name: "Night",
        startTime: "22:00",
        endTime: "06:00",
        overnight: true,
        active: false,
      },
    ]);
    render(<HrisView initialTab="Configuration" />);
    fireEvent.click(
      await screen.findByRole("button", { name: "View all (1)" }),
    );
    const templateDialog = screen.getByRole("dialog", {
      name: "Manage shift templates",
    });
    await within(templateDialog).findByText(/10:00 PM.*6:00 AM.*Ends next day/);
    fireEvent.click(
      within(templateDialog).getByRole("button", { name: "Edit" }),
    );
    expect(
      screen.getByText("Ends next day."),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Start time*"), {
      target: { value: "08:00" },
    });
    fireEvent.change(screen.getByLabelText("End time*"), {
      target: { value: "17:00" },
    });
    expect(
      screen.getByText("Ends the same day."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save template" }));
    await screen.findByText("Shift template updated.");
    expect(mocks.updateShiftTemplate).toHaveBeenCalledWith("night-1", {
      name: "Night",
      startTime: "08:00",
      endTime: "17:00",
      overnight: false,
      active: false,
    });
  });

  it("returns to all configuration sections after visiting a daily workflow", async () => {
    render(<HrisView />);
    fireEvent.click(screen.getByRole("tab", { name: "Configuration" }));
    await screen.findByRole("heading", { name: "Departments" });
    fireEvent.click(screen.getByRole("tab", { name: "Weekly schedule" }));
    expect(screen.getByText("Roster content")).toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", { name: "Section" }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Configuration" }));
    expect(
      screen.getByRole("heading", { name: "Job titles" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Departments" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Shift templates" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("tablist")).toHaveLength(1);
  });

  it("keeps configuration unavailable without existing HRIS read permissions", () => {
    mocks.permissions = [];
    render(<HrisView initialTab="Configuration" />);
    expect(screen.getByText("Access denied")).toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", { name: "Section" }),
    ).not.toBeInTheDocument();
  });
});
