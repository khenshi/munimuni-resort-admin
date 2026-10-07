// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HrisView } from "@/app/(dashboard)/hris/components/hris-view";

const mocks = vi.hoisted(() => ({
  permissions: ["staff:read", "hris:schedule", "hris:attendance", "hris:leave"],
  role: "MANAGER",
  createDepartment: vi.fn(),
  listHrisUserOptions: vi.fn(),
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({
    user: { id: "staff-1", role: mocks.role, permissions: mocks.permissions },
  }),
}));
vi.mock("@/lib/hris", () => ({
  listDepartments: vi.fn().mockResolvedValue([]),
  listJobTitles: vi.fn().mockResolvedValue([]),
  listLeaveTypes: vi.fn().mockResolvedValue([]),
  listShiftTemplates: vi.fn().mockResolvedValue([]),
  createDepartment: mocks.createDepartment,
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
      screen.queryByRole("navigation", { name: "HR configuration sections" }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Rosters" }));
    expect(screen.getByText("Roster content")).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("tab", { name: "Rosters" }), {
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

  it("retains the settings menu inside Configuration without a second tab bar", async () => {
    mocks.permissions = ["hris:read"];
    render(<HrisView initialTab="Configuration" />);
    await screen.findByRole("heading", { name: "Departments" });
    expect(
      screen.getByRole("heading", { name: "Human resources" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("tablist")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Departments" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(screen.getByRole("button", { name: "Job titles" }));
    expect(
      screen.getByRole("heading", { name: "Job titles" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Job titles" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Departments" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    fireEvent.click(screen.getByRole("button", { name: "Leave types" }));
    expect(
      screen.getByRole("heading", { name: "Leave types" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Shift templates" }));
    expect(
      screen.getByRole("heading", { name: "Shift templates" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Add / }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("Staff directory content"),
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

  it("remembers the selected settings section after visiting a daily workflow", async () => {
    render(<HrisView />);
    fireEvent.click(screen.getByRole("tab", { name: "Configuration" }));
    await screen.findByRole("heading", { name: "Departments" });
    fireEvent.click(screen.getByRole("button", { name: "Job titles" }));
    fireEvent.click(screen.getByRole("tab", { name: "Rosters" }));
    expect(screen.getByText("Roster content")).toBeInTheDocument();
    expect(
      screen.queryByRole("navigation", { name: "HR configuration sections" }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Configuration" }));
    expect(
      screen.getByRole("heading", { name: "Job titles" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Job titles" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getAllByRole("tablist")).toHaveLength(1);
  });

  it("keeps configuration unavailable without existing HRIS read permissions", () => {
    mocks.permissions = [];
    render(<HrisView initialTab="Configuration" />);
    expect(screen.getByText("Access denied")).toBeInTheDocument();
    expect(
      screen.queryByRole("navigation", { name: "HR configuration sections" }),
    ).not.toBeInTheDocument();
  });
});
