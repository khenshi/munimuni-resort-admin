// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GuestsView } from "@/app/(dashboard)/guests/components/guests-view";
import { ApiRequestError } from "@/lib/api";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  get: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({
    user: { permissions: ["guests:read", "guests:update"] },
  }),
}));

vi.mock("@/lib/guests/guests-api", () => ({
  listGuests: mocks.list,
  getGuest: mocks.get,
  updateGuest: mocks.update,
}));

const profile = {
  id: "guest-1",
  firstName: "Maria",
  lastName: "Santos",
  email: "maria@example.com",
  phone: "+639171234567",
  address: null,
  reservationCount: 1,
  lastReservationAt: "2026-11-01T00:00:00.000Z",
  createdAt: "2026-10-01T00:00:00.000Z",
  updatedAt: "2026-11-01T00:00:00.000Z",
};

const detail = { ...profile, reservations: [] };

beforeEach(() => {
  mocks.list.mockResolvedValue({
    data: [profile],
    pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
  });
  mocks.get.mockResolvedValue(detail);
  mocks.update.mockResolvedValue(profile);
});

afterEach(cleanup);

describe("guest profile corrections", () => {
  it("shows the duplicate email conflict and keeps the edit draft", async () => {
    mocks.update.mockRejectedValueOnce(
      new ApiRequestError({
        status: 409,
        message: "Another guest profile uses this email and phone",
      }),
    );

    render(<GuestsView />);
    fireEvent.click(await screen.findByRole("button", { name: "View" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Correct profile" }),
    );

    const email = screen.getByLabelText("Email");
    fireEvent.change(email, { target: { value: "used@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Save corrections" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Another guest profile already uses this email and phone number. Choose a different email or phone number.",
    );
    expect(email).toHaveValue("used@example.com");
    expect(
      screen.getByRole("button", { name: "Save corrections" }),
    ).toBeEnabled();
    expect(mocks.update).toHaveBeenCalledWith(
      "guest-1",
      expect.objectContaining({ email: "used@example.com" }),
    );
    expect(mocks.get).toHaveBeenCalledTimes(1);
  });
});
