// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { StaffProfilesPanel } from "@/app/(dashboard)/hris/components/staff-profiles-panel";
import type { StaffProfile } from "@/lib/hris";

const mocks = vi.hoisted(() => ({
  createStaffProfile: vi.fn(),
  getStaffProfile: vi.fn(),
  listStaffHistory: vi.fn(),
  listStaffProfiles: vi.fn(),
  updateStaffAccountLink: vi.fn(),
  updateStaffEmployment: vi.fn(),
  updateStaffProfile: vi.fn(),
}));

vi.mock("@/lib/hris", () => mocks);

const profile: StaffProfile = {
  id: "staff-1",
  employeeNumber: "EMP-001",
  firstName: "Mara",
  lastName: "Reyes",
  departmentId: "department-1",
  jobTitleId: "title-1",
  employmentType: "REGULAR",
  startDate: "2026-10-01",
  status: "ACTIVE",
  endDate: null,
  userId: null,
  version: 2,
  createdAt: "2026-10-01T00:00:00Z",
  updatedAt: "2026-10-02T00:00:00Z",
};

const departments = [
  {
    id: "department-1",
    name: "Housekeeping",
    active: true,
    housekeepingEnabled: true,
  },
];
const jobTitles = [{ id: "title-1", name: "Attendant", active: true }];

beforeEach(() => {
  vi.resetAllMocks();
  mocks.listStaffProfiles.mockResolvedValue({
    data: [profile],
    pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
  });
  mocks.listStaffHistory.mockResolvedValue([
    {
      version: 1,
      actorId: "actor-1",
      reason: "Profile created",
      createdAt: "2026-10-01T00:00:00Z",
      snapshot: { status: "ACTIVE", employeeNumber: "EMP-001" },
    },
  ]);
});

afterEach(cleanup);

function renderPanel(canManage: boolean) {
  render(
    <StaffProfilesPanel
      departments={departments}
      jobTitles={jobTitles}
      users={[]}
      canManage={canManage}
    />,
  );
}

it("loads and displays staff history for managers", async () => {
  renderPanel(true);
  await screen.findByText("Mara Reyes");
  fireEvent.click(screen.getByRole("button", { name: "Details" }));

  expect(mocks.listStaffHistory).toHaveBeenCalledWith("staff-1");
  expect(await screen.findByText("Version 1")).toBeInTheDocument();
  expect(screen.getByText("Profile created")).toBeInTheDocument();
  fireEvent.click(screen.getByText("View recorded details"));
  expect(screen.getAllByText("ACTIVE")).toHaveLength(2);
});

it("does not request restricted history for read-only viewers", async () => {
  renderPanel(false);
  await screen.findByText("Mara Reyes");
  fireEvent.click(screen.getByRole("button", { name: "Details" }));

  expect(mocks.listStaffHistory).not.toHaveBeenCalled();
  expect(
    screen.getByText("Personnel history is available to staff managers."),
  ).toBeInTheDocument();
});
