// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  BookingChangeCountProvider,
  useBookingChangeCount,
} from "@/components/layout/booking-change-count";

const mocks = vi.hoisted(() => ({
  user: {
    id: "staff",
    permissions: ["reservations:review_requests"],
  },
  list: vi.fn(),
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: mocks.user }),
}));

vi.mock("@/lib/booking-changes/booking-changes-api", () => ({
  listBookingChangeRequests: mocks.list,
}));

function Count() {
  return <span>{String(useBookingChangeCount())}</span>;
}

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.user.permissions = ["reservations:review_requests"];
  mocks.list.mockResolvedValue({
    data: [],
    page: 1,
    limit: 1,
    total: 4,
  });
});

it("loads the pending booking-change total and refreshes after a decision", async () => {
  render(
    <BookingChangeCountProvider>
      <Count />
    </BookingChangeCountProvider>,
  );

  await screen.findByText("4");
  expect(mocks.list).toHaveBeenCalledWith({
    status: "PENDING",
    page: 1,
    limit: 1,
  });

  mocks.list.mockResolvedValue({
    data: [],
    page: 1,
    limit: 1,
    total: 3,
  });
  act(() => {
    window.dispatchEvent(new Event("booking-changes-changed"));
  });
  await screen.findByText("3");
});

it("does not report an unavailable pending count as zero", async () => {
  mocks.list.mockRejectedValue(new Error("Unavailable"));
  render(
    <BookingChangeCountProvider>
      <Count />
    </BookingChangeCountProvider>,
  );

  await screen.findByText("unavailable");
  expect(screen.queryByText("0")).not.toBeInTheDocument();
});

it("does not request the pending count without review permission", async () => {
  mocks.user.permissions = [];
  render(
    <BookingChangeCountProvider>
      <Count />
    </BookingChangeCountProvider>,
  );

  await waitFor(() => expect(mocks.list).not.toHaveBeenCalled());
});
