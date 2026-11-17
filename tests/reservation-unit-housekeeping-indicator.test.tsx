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
import { ReservationUnitHousekeepingIndicator } from "@/app/(dashboard)/bookings/components/reservation-unit-housekeeping-indicator";

const mocks = vi.hoisted(() => ({
  getUnit: vi.fn(),
  push: vi.fn(),
}));

vi.mock("@/lib/accommodations/accommodations-api", () => ({
  getAccommodationUnit: mocks.getUnit,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}));

afterEach(cleanup);

beforeEach(() => {
  mocks.getUnit.mockReset();
  mocks.push.mockReset();
});

describe("reservation unit housekeeping indicator", () => {
  it("shows when the assigned unit needs housekeeping", async () => {
    mocks.getUnit.mockResolvedValue({ housekeepingStatus: "DIRTY" });

    render(<ReservationUnitHousekeepingIndicator enabled unitId="unit-1" />);

    expect(await screen.findByText("Housekeeping needed")).toBeInTheDocument();
    expect(mocks.getUnit).toHaveBeenCalledWith("unit-1");
  });

  it("opens the needed housekeeping task when one is available", async () => {
    mocks.getUnit.mockResolvedValue({
      housekeepingStatus: "DIRTY",
      housekeepingTask: { id: "task-1" },
    });

    render(<ReservationUnitHousekeepingIndicator enabled unitId="unit-1" />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Housekeeping needed" }),
    );

    expect(mocks.push).toHaveBeenCalledWith("/housekeeping?taskId=task-1");
  });

  it("keeps the assigned unit row unchanged when it is clean", async () => {
    mocks.getUnit.mockResolvedValue({ housekeepingStatus: "CLEAN" });

    render(<ReservationUnitHousekeepingIndicator enabled unitId="unit-1" />);

    await waitFor(() => expect(mocks.getUnit).toHaveBeenCalledWith("unit-1"));
    expect(screen.queryByText("Housekeeping needed")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Housekeeping status unavailable"),
    ).not.toBeInTheDocument();
  });

  it("opens the active housekeeping task when cleaning is in progress", async () => {
    mocks.getUnit.mockResolvedValue({
      housekeepingStatus: "CLEANING",
      housekeepingTask: { id: "task-1" },
    });

    render(<ReservationUnitHousekeepingIndicator enabled unitId="unit-1" />);

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Housekeeping in progress",
      }),
    );

    expect(mocks.push).toHaveBeenCalledWith("/housekeeping?taskId=task-1");
  });

  it("does not request unit status without accommodation-read permission", () => {
    render(
      <ReservationUnitHousekeepingIndicator enabled={false} unitId="unit-1" />,
    );

    expect(mocks.getUnit).not.toHaveBeenCalled();
    expect(screen.queryByText(/Housekeeping/)).not.toBeInTheDocument();
  });
});
