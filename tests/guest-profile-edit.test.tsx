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
  async function openEditor() {
    render(<GuestsView />);
    fireEvent.click(await screen.findByRole("button", { name: "View" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Correct profile" }),
    );
  }

  it("matches create booking contact validation", async () => {
    await openEditor();

    const email = screen.getByLabelText("Email");
    const phone = screen.getByLabelText(/^Phone/);
    expect(email).toHaveAttribute("type", "email");
    expect(email).toHaveAttribute("maxLength", "320");
    expect(email).toHaveAttribute("autoComplete", "email");
    expect(phone).toHaveAttribute("type", "tel");
    expect(phone).toHaveAttribute("minLength", "7");
    expect(phone).toHaveAttribute("maxLength", "30");
    expect(phone).toHaveAttribute("pattern", "[0-9+() -]*");

    fireEvent.change(phone, { target: { value: "+63917abc123" } });
    expect(phone).toHaveValue("+63917123");
  });

  it("blocks a malformed email before saving", async () => {
    await openEditor();

    const email = screen.getByLabelText("Email");
    fireEvent.change(email, { target: { value: "not-an-email" } });
    expect(email).toBeInvalid();
    fireEvent.click(screen.getByRole("button", { name: "Save corrections" }));

    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects a non-Philippine phone number before saving", async () => {
    await openEditor();

    fireEvent.change(screen.getByLabelText(/^Phone/), {
      target: { value: "+14155552671" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save corrections" }));

    expect(
      await screen.findByText(
        "Enter a valid Philippine phone number, such as 0917 123 4567 or +63 917 123 4567.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^Phone/)).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.getByLabelText(/^Phone/)).toHaveClass("border-destructive");
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("blocks an email already used by another guest before saving", async () => {
    mocks.list
      .mockResolvedValueOnce({
        data: [profile],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      })
      .mockResolvedValueOnce({
        data: [
          profile,
          { ...profile, id: "guest-2", email: "used@example.com" },
        ],
        pagination: { page: 1, limit: 100, total: 2, totalPages: 1 },
      });

    await openEditor();

    const email = screen.getByLabelText("Email");
    fireEvent.change(email, { target: { value: " USED@example.com " } });
    fireEvent.click(screen.getByRole("button", { name: "Save corrections" }));

    expect(
      await screen.findByText(
        "This email is already used by another guest. Choose a different email.",
      ),
    ).toBeInTheDocument();
    expect(email).toHaveValue("USED@example.com");
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveClass("border-destructive");
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("highlights a malformed email before saving", async () => {
    await openEditor();

    const email = screen.getByLabelText("Email");
    fireEvent.change(email, { target: { value: "not-an-email" } });
    fireEvent.click(screen.getByRole("button", { name: "Save corrections" }));

    expect(
      await screen.findByText("Enter a valid email address."),
    ).toBeInTheDocument();
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveClass("border-destructive");
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("shows the duplicate email conflict and keeps the edit draft", async () => {
    mocks.update.mockRejectedValueOnce(
      new ApiRequestError({
        status: 409,
        message: "Another guest profile uses this email and phone",
      }),
    );

    await openEditor();

    const email = screen.getByLabelText("Email");
    fireEvent.change(email, { target: { value: "used@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Save corrections" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This email is already used by another guest. Choose a different email.",
    );
    expect(email).toHaveValue("used@example.com");
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveClass("border-destructive");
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
