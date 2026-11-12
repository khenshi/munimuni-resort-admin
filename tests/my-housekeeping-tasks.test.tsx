// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MyHousekeepingTasks } from "@/app/(dashboard)/_components/my-housekeeping-tasks";
import { DashboardOverview } from "@/app/(dashboard)/_components/dashboard-overview";
import { ApiRequestError } from "@/lib/api";
import type { HousekeepingTaskList } from "@/lib/housekeeping/types";

const mocks = vi.hoisted(() => ({
  user: { id: "staff-1", permissions: ["housekeeping:read"] },
  listTasks: vi.fn(),
  listBookings: vi.fn(),
  listPaymentSubmissions: vi.fn(),
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: mocks.user }),
}));
vi.mock("@/lib/housekeeping/housekeeping-api", () => ({
  listHousekeepingTasks: mocks.listTasks,
}));
vi.mock("@/lib/bookings/bookings-api", () => ({
  listBookings: mocks.listBookings,
}));
vi.mock("@/lib/payments/payment-submissions-api", () => ({
  listPaymentSubmissions: mocks.listPaymentSubmissions,
}));

function response(): HousekeepingTaskList {
  return {
    data: [
      {
        id: "task-1",
        version: 1,
        source: "MANUAL",
        status: "IN_PROGRESS",
        priority: "HIGH",
        taskType: null,
        materials: [],
        roomMaterialTargets: [],
        roomInspections: [],
        dispositions: [],
        notes: "Replace towels",
        cancellationReason: null,
        accommodationUnit: {
          id: "unit-1",
          code: "V-01",
          name: "Villa One",
          status: "ACTIVE",
          accommodationType: { id: "type-1", name: "Villa" },
        },
        reservation: {
          id: "booking-1",
          bookingReference: "BOOK-001",
          status: "CHECKED_OUT",
        },
        assignedTo: {
          id: "staff-1",
          employeeNumber: "MM-001",
          firstName: "Front",
          lastName: "Desk",
          department: { id: "department-1", name: "Housekeeping" },
          jobTitle: { id: "title-1", name: "Attendant" },
        },
        needsReassignment: false,
        createdBy: {
          id: "admin-1",
          firstName: "Admin",
          lastName: "User",
          role: "ADMIN",
        },
        startedAt: "2026-09-30T00:00:00Z",
        startedBy: null,
        completedAt: null,
        completedBy: null,
        cancelledAt: null,
        cancelledBy: null,
        createdAt: "2026-09-30T00:00:00Z",
        updatedAt: "2026-09-30T00:00:00Z",
      },
    ],
    pagination: { page: 1, limit: 5, total: 6, totalPages: 2 },
  };
}

beforeEach(() => {
  mocks.user = { id: "staff-1", permissions: ["housekeeping:read"] };
  mocks.listTasks.mockReset();
  mocks.listTasks.mockResolvedValue(response());
  mocks.listBookings.mockReset();
  mocks.listPaymentSubmissions.mockReset();
  mocks.listBookings.mockResolvedValue({
    data: [],
    pagination: { page: 1, limit: 100, total: 0, totalPages: 0 },
  });
  mocks.listPaymentSubmissions.mockResolvedValue({
    data: [],
    pagination: { page: 1, limit: 5, total: 0, totalPages: 0 },
  });
});
afterEach(cleanup);

describe("dashboard read-only assigned tasks", () => {
  it("supports a housekeeping-only dashboard and its Refresh button", async () => {
    render(<DashboardOverview />);
    expect(await screen.findByText("Villa One · V-01")).toBeInTheDocument();
    expect(
      screen.queryByText("Your workspace is ready"),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Refresh" })).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => expect(mocks.listTasks).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("Villa One · V-01")).toBeInTheDocument();
  });
  it("shows one unavailable message when multiple dashboard requests fail", async () => {
    mocks.user.permissions = [
      "reservations:read",
      "payments:review",
      "housekeeping:read",
    ];
    const failure = new ApiRequestError({
      status: 502,
      message: "Temporarily unavailable. Try again shortly.",
    });
    mocks.listBookings.mockRejectedValue(failure);
    mocks.listPaymentSubmissions.mockRejectedValue(failure);

    render(<DashboardOverview />);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      "Temporarily unavailable. Try again shortly.",
    );
    expect(
      alert.textContent?.match(/Temporarily unavailable\. Try again shortly\./g) ??
        [],
    ).toHaveLength(1);
  });
  it("loads only the current assignee and shows task details without update access", async () => {
    render(<MyHousekeepingTasks refreshKey={0} />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading your tasks");
    expect(await screen.findByText("Villa One · V-01")).toBeInTheDocument();
    expect(mocks.listTasks).toHaveBeenCalledWith({
      mine: true,
      status: undefined,
      page: 1,
      limit: 5,
    });
    expect(screen.getByText("Replace towels")).toBeInTheDocument();
    expect(screen.getByText("Booking: BOOK-001")).toBeInTheDocument();
    expect(
      screen.getByText("In progress", { selector: "span" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /start|complete|assign|issue/i }),
    ).not.toBeInTheDocument();
  });

  it("does not render or request tasks without read permission", () => {
    mocks.user.permissions = [];
    const { container } = render(<MyHousekeepingTasks refreshKey={0} />);
    expect(container).toBeEmptyDOMElement();
    expect(mocks.listTasks).not.toHaveBeenCalled();
  });

  it("paginates, resets the page when filtering, and refreshes", async () => {
    const { rerender } = render(<MyHousekeepingTasks refreshKey={0} />);
    await screen.findByText("Villa One · V-01");
    fireEvent.click(screen.getByRole("button", { name: "Next tasks" }));
    await waitFor(() =>
      expect(mocks.listTasks).toHaveBeenLastCalledWith({
        mine: true,
        status: undefined,
        page: 2,
        limit: 5,
      }),
    );
    await screen.findByText("Villa One · V-01");
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "IN_PROGRESS" },
    });
    await waitFor(() =>
      expect(mocks.listTasks).toHaveBeenLastCalledWith({
        mine: true,
        status: "IN_PROGRESS",
        page: 1,
        limit: 5,
      }),
    );
    await screen.findByText("Villa One · V-01");
    const calls = mocks.listTasks.mock.calls.length;
    rerender(<MyHousekeepingTasks refreshKey={1} />);
    await waitFor(() =>
      expect(mocks.listTasks).toHaveBeenCalledTimes(calls + 1),
    );
  });

  it("shows an honest empty state", async () => {
    mocks.listTasks.mockResolvedValue({
      data: [],
      pagination: { page: 1, limit: 5, total: 0, totalPages: 0 },
    });
    render(<MyHousekeepingTasks refreshKey={0} />);
    expect(
      await screen.findByText("No housekeeping tasks are assigned to you."),
    ).toBeInTheDocument();
  });

  it("shows forbidden feedback with the request ID and supports retry", async () => {
    mocks.listTasks.mockRejectedValueOnce(
      new ApiRequestError({
        status: 403,
        message: "Forbidden",
        requestId: "req-123",
      }),
    );
    render(<MyHousekeepingTasks refreshKey={0} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You do not have permission to view your housekeeping tasks.",
    );
    expect(screen.getByRole("alert")).toHaveTextContent("req-123");
    expect(
      screen.queryByText("No housekeeping tasks are assigned to you."),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry tasks" }));
    expect(await screen.findByText("Villa One · V-01")).toBeInTheDocument();
  });

  it("ignores requests that complete after a newer refresh", async () => {
    let resolveOld: (value: HousekeepingTaskList) => void = () => {};
    mocks.listTasks.mockReturnValueOnce(
      new Promise<HousekeepingTaskList>((resolve) => {
        resolveOld = resolve;
      }),
    );
    const { rerender } = render(<MyHousekeepingTasks refreshKey={0} />);
    rerender(<MyHousekeepingTasks refreshKey={1} />);
    await screen.findByText("Villa One · V-01");
    resolveOld({
      data: [],
      pagination: { page: 1, limit: 5, total: 0, totalPages: 0 },
    });
    await waitFor(() =>
      expect(screen.getByText("Villa One · V-01")).toBeInTheDocument(),
    );
  });
});
