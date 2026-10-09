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
    pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
  });
});
afterEach(cleanup);

describe("table and search color treatments", () => {
  it("resets pagination and sends the selected size while preserving search", async () => {
    const template = (await mocks.listGuests()).data[0];
    mocks.listGuests
      .mockClear()
      .mockImplementation(async ({ page, limit }) => ({
        data: Array.from(
          { length: Math.min(limit, 67 - (page - 1) * limit) },
          (_, index) => ({
            ...template,
            id: `guest-${(page - 1) * limit + index + 1}`,
            firstName: `Guest ${(page - 1) * limit + index + 1}`,
          }),
        ),
        pagination: {
          page,
          limit,
          total: 67,
          totalPages: Math.ceil(67 / limit),
        },
      }));
    render(<GuestsView />);
    await screen.findByText("1–10 of 67 results");
    fireEvent.change(screen.getByRole("textbox", { name: "Search guests" }), {
      target: { value: "Guest" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() =>
      expect(mocks.listGuests).toHaveBeenLastCalledWith({
        search: "Guest",
        page: 1,
        limit: 10,
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByText("11–20 of 67 results");
    fireEvent.change(screen.getByRole("combobox", { name: "Rows per page" }), {
      target: { value: "20" },
    });
    await screen.findByText("1–20 of 67 results");
    expect(mocks.listGuests).toHaveBeenLastCalledWith({
      search: "Guest",
      page: 1,
      limit: 20,
    });
    expect(screen.getByText("Page 1 of 4")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "Rows per page" }), {
      target: { value: "50" },
    });
    await screen.findByText("1–50 of 67 results");
    expect(mocks.listGuests).toHaveBeenLastCalledWith({
      search: "Guest",
      page: 1,
      limit: 50,
    });
    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
  });

  it("pages ten guests at a time and resets to the first page when searching", async () => {
    const template = (await mocks.listGuests()).data[0];
    mocks.listGuests.mockClear().mockImplementation(async ({ page }) => ({
      data: Array.from({ length: page === 1 ? 10 : 1 }, (_, index) => ({
        ...template,
        id: `guest-${(page - 1) * 10 + index + 1}`,
        firstName: `Guest ${(page - 1) * 10 + index + 1}`,
      })),
      pagination: { page, limit: 10, total: 11, totalPages: 2 },
    }));
    render(<GuestsView />);
    await screen.findByText("1–10 of 11 results");
    expect(screen.getAllByRole("row")).toHaveLength(11);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByText("11–11 of 11 results");
    expect(mocks.listGuests).toHaveBeenLastCalledWith({
      search: undefined,
      page: 2,
      limit: 10,
    });
    expect(screen.getAllByRole("row")).toHaveLength(2);
    fireEvent.change(screen.getByRole("textbox", { name: "Search guests" }), {
      target: { value: "Guest" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await screen.findByText("1–10 of 11 results");
    expect(mocks.listGuests).toHaveBeenLastCalledWith({
      search: "Guest",
      page: 1,
      limit: 10,
    });
  });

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
        limit: 10,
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
    expect(heading.closest("thead")).toHaveClass("text-muted-foreground");
    expect(guest.closest("tr")).not.toHaveClass("bg-primary-soft");
  });
});
