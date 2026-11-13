// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RentalOperationsView } from "@/app/(dashboard)/equipment/components/rental-operations-view";
import type { EquipmentRental } from "@/lib/rentals/types";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  getReservation: vi.fn(),
  permissions: ["rentals:read", "reservations:read"],
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { permissions: mocks.permissions } }),
}));
vi.mock("@/lib/rentals/rentals-api", () => ({ listRentals: mocks.list }));
vi.mock("@/lib/reservations/reservations-api", () => ({
  getReservation: mocks.getReservation,
}));

const rental: EquipmentRental = {
  id: "rental-1",
  reference: "RENT-001",
  reservationId: "stay-1",
  equipmentTypeId: "type-1",
  equipmentTypeName: "Kayak",
  trackingMode: "QUANTITY",
  quantity: 1,
  returnedQuantity: 0,
  status: "ISSUED",
  serviceDate: "2020-01-01",
  openingTime: "06:00",
  cutoffTime: "17:00",
  timezone: "Asia/Manila",
  issuedAt: "2020-01-01T00:00:00Z",
  dueAt: "2020-01-01T01:00:00Z",
  returnedAt: null,
  issuedByUserId: "staff-1",
  returnedByUserId: null,
  equipmentAssetIds: [],
  returnAssessment: null,
  charges: [],
  payments: [],
  paymentSummary: {
    chargedAmount: "100.00",
    paidAmount: "100.00",
    balanceDue: "0.00",
  },
};
const page = (data: EquipmentRental[]) => ({
  data,
  pagination: { page: 1, limit: 10, total: data.length, totalPages: 1 },
});
beforeEach(() => {
  vi.resetAllMocks();
  mocks.permissions = ["rentals:read", "reservations:read"];
  mocks.list.mockResolvedValue(page([rental]));
  mocks.getReservation.mockResolvedValue({
    contact: { firstName: "Mara", lastName: "Reyes" },
  });
});
afterEach(cleanup);

describe("rental list guest and payment columns", () => {
  it("shows booking contact names and distinguishes payment from overdue rental status", async () => {
    mocks.list.mockResolvedValue(
      page([
        rental,
        {
          ...rental,
          id: "rental-2",
          reference: "RENT-002",
          paymentSummary: {
            chargedAmount: "100.00",
            paidAmount: "50.00",
            balanceDue: "50.00",
          },
        },
      ]),
    );
    render(<RentalOperationsView />);
    await screen.findAllByText("Mara Reyes");
    expect(
      screen.getAllByRole("columnheader").map((heading) => heading.textContent),
    ).toEqual([
      "Reference",
      "Guest",
      "Equipment",
      "Status",
      "Due",
      "Payment",
      "Details",
    ]);
    const paid = within(screen.getByText("RENT-001").closest("tr")!);
    expect(paid.getByText("Paid")).toBeVisible();
    expect(paid.getByText("₱0.00 due")).toBeVisible();
    expect(paid.getByText("OVERDUE")).toBeVisible();
    const due = within(screen.getByText("RENT-002").closest("tr")!);
    expect(due.getByText("Balance due")).toBeVisible();
    expect(due.getByText("₱50.00 due")).toBeVisible();
    expect(mocks.getReservation).toHaveBeenCalledTimes(1);
  });
  it("keeps rental and payment data available without fetching restricted guest names", async () => {
    mocks.permissions = ["rentals:read"];
    render(<RentalOperationsView />);
    expect(
      await screen.findByText("Reservation access required"),
    ).toBeVisible();
    expect(screen.getByText("Paid")).toBeVisible();
    expect(mocks.getReservation).not.toHaveBeenCalled();
  });
  it("shows a retryable unavailable guest without hiding the rental", async () => {
    mocks.getReservation.mockRejectedValueOnce(new Error("Unavailable"));
    render(<RentalOperationsView />);
    expect(await screen.findByText("Guest unavailable")).toBeVisible();
    expect(screen.getByText("RENT-001")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Retry names" }));
    expect(await screen.findByText("Mara Reyes")).toBeVisible();
  });
  it("ignores guest responses from an obsolete page", async () => {
    let finish!: (value: {
      contact: { firstName: string; lastName: string };
    }) => void;
    mocks.getReservation.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    render(<RentalOperationsView />);
    await waitFor(() => expect(mocks.getReservation).toHaveBeenCalledTimes(1));
    mocks.list.mockResolvedValue(
      page([
        {
          ...rental,
          id: "rental-2",
          reference: "RENT-002",
          reservationId: "stay-2",
        },
      ]),
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Search rentals" }), {
      target: { value: "RENT-002" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(await screen.findByText("Mara Reyes")).toBeVisible();
    await act(async () => {
      finish({ contact: { firstName: "Old", lastName: "Guest" } });
    });
    expect(screen.queryByText("Old Guest")).not.toBeInTheDocument();
    expect(screen.getByText("RENT-002")).toBeVisible();
  });
});
