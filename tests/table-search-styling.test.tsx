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
import { GuestsView } from "@/app/(dashboard)/guests/components/guests-view";

const mocks = vi.hoisted(() => ({ listGuests: vi.fn() }));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { id: "staff-1", permissions: ["guests:read"] } }),
}));
vi.mock("@/lib/guests/guests-api", () => ({
  listGuests: mocks.listGuests,
  getGuest: vi.fn(),
  updateGuest: vi.fn(),
}));

beforeEach(() => {
  mocks.listGuests.mockReset().mockResolvedValue({
    data: [
      {
        id: "guest-1",
        firstName: "Test",
        lastName: "Guest",
        email: "guest@example.com",
        phone: "",
        address: null,
        reservationCount: 0,
        lastReservationAt: null,
        createdAt: "2026-09-30T00:00:00Z",
        updatedAt: "2026-09-30T00:00:00Z",
      },
    ],
    pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
  });
});
afterEach(cleanup);

describe("table and search color treatments", () => {
  it("uses primary-blue Search while keeping Clear neutral and search behavior unchanged", async () => {
    render(<GuestsView />);
    await screen.findByText("Test Guest");
    expect(screen.getByRole("button", { name: "Search" })).toHaveClass(
      "bg-primary",
      "text-primary-foreground",
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Search guests" }), {
      target: { value: "Test" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() =>
      expect(mocks.listGuests).toHaveBeenLastCalledWith({
        search: "Test",
        page: 1,
        limit: 20,
      }),
    );
    const clear = screen.getByRole("button", { name: "Clear" });
    expect(clear).not.toHaveClass("bg-primary");
    fireEvent.click(clear);
    expect(screen.getByRole("textbox", { name: "Search guests" })).toHaveValue(
      "",
    );
  });

  it("keeps table headers plain white with muted labels and no rounded color band", async () => {
    render(<GuestsView />);
    const guest = await screen.findByText("Test Guest");
    const heading = screen.getByRole("columnheader", { name: "Guest" });
    expect(heading.closest("thead")).not.toHaveClass("bg-primary-soft");
    expect(heading.closest("thead")).not.toHaveClass(
      "[clip-path:inset(0_round_8px)]",
    );
    expect(heading.closest("tr")).toHaveClass("text-muted-foreground");
    expect(guest.closest("tr")).not.toHaveClass("bg-primary-soft");
  });
});
