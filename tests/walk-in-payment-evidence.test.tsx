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
import { WalkInPaymentEvidence } from "@/app/(dashboard)/bookings/components/walk-in-payment-evidence";

const mocks = vi.hoisted(() => ({
  permissions: ["reservations:read", "payments:read"],
  evidence: vi.fn(),
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { id: "staff-1", permissions: mocks.permissions } }),
}));
vi.mock("@/lib/reservations/reservations-api", async (original) => ({
  ...(await original<typeof import("@/lib/reservations/reservations-api")>()),
  getWalkInPaymentEvidence: mocks.evidence,
}));

afterEach(cleanup);
beforeEach(() => {
  vi.resetAllMocks();
  mocks.permissions = ["reservations:read", "payments:read"];
  mocks.evidence
    .mockResolvedValueOnce({
      evidence: {
        url: "https://signed/one",
        expiresAt: "2026-10-14T07:05:00.000Z",
      },
    })
    .mockResolvedValueOnce({
      evidence: {
        url: "https://signed/two",
        expiresAt: "2026-10-14T07:10:00.000Z",
      },
    });
});

describe("walk-in payment evidence", () => {
  it.each([["reservations:read"], ["payments:read"], [[]]])(
    "requires both read permissions: %j",
    (permissions) => {
      mocks.permissions = permissions as string[];
      render(<WalkInPaymentEvidence reservationId="walk-in-1" />);
      expect(
        screen.queryByRole("button", { name: "View payment evidence" }),
      ).not.toBeInTheDocument();
      expect(mocks.evidence).not.toHaveBeenCalled();
    },
  );

  it("refreshes the signed URL and expiry without exposing a permanent asset URL", async () => {
    render(<WalkInPaymentEvidence reservationId="walk-in-1" />);
    fireEvent.click(
      screen.getByRole("button", { name: "View payment evidence" }),
    );
    const evidence = await screen.findByLabelText("Walk-in payment evidence");
    expect(evidence).toHaveAttribute("data", "https://signed/one");
    expect(screen.getByText(/Access expires/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Refresh access" }));
    await waitFor(() => expect(mocks.evidence).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.getByLabelText("Walk-in payment evidence")).toHaveAttribute(
        "data",
        "https://signed/two",
      ),
    );
    expect(mocks.evidence).toHaveBeenNthCalledWith(2, "walk-in-1");
  });
});
