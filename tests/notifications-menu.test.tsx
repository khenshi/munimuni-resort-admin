// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiRequestError } from "@/lib/api";
import { NotificationsMenu } from "@/components/layout/notifications-menu";

const mocks = vi.hoisted(() => ({
  getCount: vi.fn(),
  list: vi.fn(),
  markAll: vi.fn(),
  markOne: vi.fn(),
  push: vi.fn(),
  user: { id: "user-1" },
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ status: "authenticated", user: mocks.user }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}));

vi.mock("@/lib/notifications/notifications-api", () => ({
  getNotificationUnreadCount: mocks.getCount,
  listNotifications: mocks.list,
  markAllNotificationsRead: mocks.markAll,
  markNotificationRead: mocks.markOne,
}));

const item = {
  id: "notification-1",
  type: "BOOKING_CHANGE_SUBMITTED",
  title: "Booking change submitted",
  message: "Review the requested booking change.",
  resourceType: "BOOKING_CHANGE",
  resourceId: "change-1",
  createdAt: "2026-10-14T12:00:00.000Z",
  readAt: null,
};

beforeEach(() => {
  mocks.getCount.mockReset().mockResolvedValue({ unreadCount: 1 });
  mocks.list.mockReset().mockResolvedValue({
    data: [item],
    pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
  });
  mocks.markAll.mockReset().mockResolvedValue(undefined);
  mocks.markOne.mockReset().mockResolvedValue(undefined);
  mocks.push.mockReset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("NotificationsMenu", () => {
  it("polls the count, loads on open without marking all read, and routes after reading", async () => {
    render(<NotificationsMenu />);

    await waitFor(() => expect(mocks.getCount).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: /Notifications/ }));
    expect(await screen.findByText("Booking change submitted")).toBeVisible();
    expect(mocks.markAll).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole("button", { name: /Booking change submitted/ }),
    );
    await waitFor(() =>
      expect(mocks.markOne).toHaveBeenCalledWith("notification-1"),
    );
    expect(mocks.push).toHaveBeenCalledWith(
      "/booking-changes?notification=change-1",
    );
  });

  it("marks the visible inbox read explicitly", async () => {
    render(<NotificationsMenu />);
    fireEvent.click(screen.getByRole("button", { name: /Notifications/ }));
    await screen.findByText("Booking change submitted");
    fireEvent.click(screen.getByRole("button", { name: /Mark all read/ }));

    await waitFor(() => expect(mocks.markAll).toHaveBeenCalledOnce());
    expect(mocks.list).toHaveBeenCalled();
  });

  it("polls only while visible and clears protected content after denial", async () => {
    vi.useFakeTimers();
    const { unmount } = render(<NotificationsMenu />);
    await act(async () => undefined);
    const initialCalls = mocks.getCount.mock.calls.length;

    await act(async () => {
      vi.advanceTimersByTime(30_000);
    });
    expect(mocks.getCount.mock.calls.length).toBeGreaterThan(initialCalls);

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "hidden",
    });
    const hiddenCalls = mocks.getCount.mock.calls.length;
    await act(async () => {
      vi.advanceTimersByTime(30_000);
    });
    expect(mocks.getCount).toHaveBeenCalledTimes(hiddenCalls);

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });
    fireEvent.click(screen.getByRole("button", { name: /Notifications/ }));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByText("Booking change submitted")).toBeVisible();
    mocks.list.mockRejectedValueOnce(
      new ApiRequestError({ status: 403, message: "Forbidden" }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Notifications/ }));
    fireEvent.click(screen.getByRole("button", { name: /Notifications/ }));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(
      screen.queryByText("Booking change submitted"),
    ).not.toBeInTheDocument();

    unmount();
    const unmountedCalls = mocks.getCount.mock.calls.length;
    await act(async () => {
      vi.advanceTimersByTime(30_000);
    });
    expect(mocks.getCount).toHaveBeenCalledTimes(unmountedCalls);
  });

  it("clears a transient count error after a successful poll", async () => {
    vi.useFakeTimers();
    render(<NotificationsMenu />);
    await act(async () => {
      await Promise.resolve();
    });

    fireEvent.click(screen.getByRole("button", { name: /Notifications/ }));
    await act(async () => {
      await Promise.resolve();
    });

    mocks.getCount.mockRejectedValueOnce(
      new ApiRequestError({
        status: 503,
        message: "Notifications are unavailable",
      }),
    );
    await act(async () => {
      vi.advanceTimersByTime(30_000);
      await Promise.resolve();
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Notifications are temporarily unavailable.",
    );

    await act(async () => {
      vi.advanceTimersByTime(30_000);
      await Promise.resolve();
    });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("clears a transient list error after a successful count poll", async () => {
    vi.useFakeTimers();
    render(<NotificationsMenu />);
    await act(async () => {
      await Promise.resolve();
    });

    fireEvent.click(screen.getByRole("button", { name: /Notifications/ }));
    await act(async () => {
      await Promise.resolve();
    });

    mocks.list.mockRejectedValueOnce(
      new ApiRequestError({
        status: 502,
        message: "Temporarily unavailable. Try again shortly.",
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Notifications/ }));
    fireEvent.click(screen.getByRole("button", { name: /Notifications/ }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Temporarily unavailable. Try again shortly.",
    );

    await act(async () => {
      vi.advanceTimersByTime(30_000);
      await Promise.resolve();
    });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
