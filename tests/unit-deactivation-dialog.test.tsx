// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UnitDeactivationDialog } from "@/app/(dashboard)/accommodations/components/unit-deactivation-dialog";
import { ApiRequestError } from "@/lib/api";
import { type DeactivationPreview } from "@/lib/accommodations/unit-deactivation";
const mocks = vi.hoisted(() => ({ preview: vi.fn(), confirm: vi.fn() }));
vi.mock("@/lib/accommodations/unit-deactivation", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getDeactivationPreview: mocks.preview,
  deactivateUnit: mocks.confirm,
}));
const preview: DeactivationPreview = {
  unit: {
    id: "unit",
    code: "D-01",
    name: "Room 1",
    status: "ACTIVE",
    accommodationTypeId: "type",
  },
  previewToken: "a".repeat(64),
  hasCheckedInOccupant: false,
  affectedReservations: [],
  validPaymentRequestHolds: [],
  unresolvedAssignmentIds: [],
  catalogBlocker: null,
  canDeactivate: true,
};
const row = {
  assignmentId: "assignment",
  kind: "RESERVATION" as const,
  reservationId: "reservation",
  bookingReference: "MUNI-1",
  paymentRequestId: null,
  paymentRequestReference: null,
  status: "CONFIRMED",
  startDate: "2026-11-01",
  endDate: "2026-11-03",
  requiredCapacity: 4,
  suggestedReplacement: { id: "replacement", code: "D-02", name: "Room 2" },
  blocker: null,
};
beforeEach(() => {
  mocks.preview.mockReset().mockResolvedValue(preview);
  mocks.confirm.mockReset().mockResolvedValue(undefined);
});
afterEach(cleanup);
function setup() {
  const saved = vi.fn();
  render(
    <UnitDeactivationDialog unitId="unit" onClose={vi.fn()} onSaved={saved} />,
  );
  return saved;
}
async function approve() {
  fireEvent.change(
    await screen.findByRole("textbox", { name: "Deactivation reason" }),
    {
      target: { value: "  Scheduled repairs  " },
    },
  );
  fireEvent.click(await screen.findByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Confirm deactivation" }));
}
describe("physical-unit deactivation review", () => {
  it("rejects blank reasons and clears consent after changing the reason", async () => {
    setup();
    const reason = await screen.findByRole("textbox", {
      name: "Deactivation reason",
    });
    fireEvent.change(reason, { target: { value: "   " } });
    fireEvent.click(screen.getByRole("checkbox"));
    expect(
      screen.getByRole("button", { name: "Confirm deactivation" }),
    ).toBeDisabled();
    fireEvent.change(reason, { target: { value: "Scheduled repairs" } });
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    expect(mocks.confirm).not.toHaveBeenCalled();
  });
  it("requires explicit approval for an unused unit and sends an empty plan", async () => {
    const saved = setup();
    await screen.findByText("No affected reservations or pending bookings.");
    expect(
      screen.getByRole("button", { name: "Confirm deactivation" }),
    ).toBeDisabled();
    await approve();
    await waitFor(() => expect(saved).toHaveBeenCalledOnce());
    expect(mocks.confirm).toHaveBeenCalledWith("unit", {
      previewToken: preview.previewToken,
      reason: "Scheduled repairs",
      replacements: [],
    });
  });
  it("requires selection for every booking and hold without automatic reassignment", async () => {
    mocks.preview.mockResolvedValue({
      ...preview,
      affectedReservations: [row],
      validPaymentRequestHolds: [
        {
          ...row,
          assignmentId: "hold",
          kind: "PAYMENT_REQUEST",
          bookingReference: null,
          reservationId: null,
          paymentRequestId: "request",
          paymentRequestReference: "HOLD-1",
          status: "PENDING_REVIEW",
        },
      ],
    });
    setup();
    const choices = await screen.findAllByRole("combobox");
    expect(mocks.confirm).not.toHaveBeenCalled();
    fireEvent.change(choices[0], { target: { value: "replacement" } });
    fireEvent.click(screen.getByRole("checkbox"));
    expect(
      screen.getByRole("button", { name: "Confirm deactivation" }),
    ).toBeDisabled();
    fireEvent.change(choices[1], { target: { value: "replacement" } });
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    await approve();
    await waitFor(() => expect(mocks.confirm).toHaveBeenCalledOnce());
    expect(mocks.confirm.mock.calls[0][1].replacements).toHaveLength(2);
  });
  it("presents pending bookings with readable dates, status and a secondary reference", async () => {
    mocks.preview.mockResolvedValue({
      ...preview,
      unit: { ...preview.unit, name: "Family Room 2" },
      validPaymentRequestHolds: [
        {
          ...row,
          kind: "PAYMENT_REQUEST",
          assignmentId: "hold",
          reservationId: null,
          bookingReference: null,
          paymentRequestId: "request",
          paymentRequestReference: "PAYREQ-0000000000000002",
          status: "PENDING_REVIEW",
          startDate: "2026-10-12",
          endDate: "2026-10-13",
        },
      ],
    });
    setup();
    const heading = await screen.findByRole("heading", {
      name: "Pending Booking",
    });
    const booking = within(heading.closest("section")!);
    expect(booking.getByText("Awaiting Payment Review")).toHaveClass(
      "bg-warning-soft",
    );
    expect(booking.getByText(/October 12.*13, 2026/)).toHaveTextContent(
      "Required capacity: 4 guests",
    );
    expect(
      booking.getByText(/This pending booking currently holds Family Room 2/),
    ).toHaveTextContent(
      "Select another unit to preserve this booking before deactivation.",
    );
    expect(heading).not.toHaveTextContent("PAYREQ");
    expect(booking.getByText("Reference: PAYREQ-0000000000000002")).toHaveClass(
      "text-xs",
    );
    expect(screen.queryByText(/Payment-request hold:/)).not.toBeInTheDocument();
    expect(screen.queryByText("PENDING_REVIEW")).not.toBeInTheDocument();
    const select = booking.getByRole("combobox", {
      name: /Replacement physical unit for pending booking/,
    });
    expect(select).toHaveValue("");
    expect(mocks.confirm).not.toHaveBeenCalled();
    fireEvent.change(select, { target: { value: "replacement" } });
    expect(
      screen.getByRole("button", { name: "Confirm deactivation" }),
    ).toBeDisabled();
    await approve();
    await waitFor(() =>
      expect(mocks.confirm).toHaveBeenCalledWith("unit", {
        previewToken: preview.previewToken,
        reason: "Scheduled repairs",
        replacements: [
          { assignmentId: "hold", replacementUnitId: "replacement" },
        ],
      }),
    );
  });
  it("uses the same presentation for confirmed reservations", async () => {
    mocks.preview.mockResolvedValue({
      ...preview,
      affectedReservations: [row],
    });
    setup();
    const heading = await screen.findByRole("heading", { name: "Reservation" });
    const booking = within(heading.closest("section")!);
    expect(booking.getByText("Confirmed")).toHaveClass("bg-success-soft");
    expect(booking.getByText(/November 1.*3, 2026/)).toHaveTextContent(
      "Required capacity: 4 guests",
    );
    expect(booking.getByText("Reference: MUNI-1")).toBeInTheDocument();
    expect(
      booking.getByText(/This reservation is assigned to Room 1/),
    ).toBeInTheDocument();
    expect(
      booking.getByRole("combobox", {
        name: /Replacement physical unit for reservation MUNI-1/,
      }),
    ).toHaveValue("");
  });
  it.each([
    ["2026-10-12", "2026-10-12", /October 12, 2026/],
    ["2026-10-31", "2026-11-01", /October 31.*November 1, 2026/],
    ["2026-12-31", "2027-01-01", /December 31, 2026.*January 1, 2027/],
  ])(
    "keeps readable calendar dates across stay boundaries %s to %s",
    async (startDate, endDate, expected) => {
      mocks.preview.mockResolvedValue({
        ...preview,
        affectedReservations: [
          { ...row, startDate, endDate, requiredCapacity: 1 },
        ],
      });
      setup();
      expect(await screen.findByText(expected)).toHaveTextContent(
        "Required capacity: 1 guest",
      );
    },
  );
  it("does not label a reconciliation status as awaiting payment review", async () => {
    mocks.preview.mockResolvedValue({
      ...preview,
      validPaymentRequestHolds: [
        {
          ...row,
          kind: "PAYMENT_REQUEST",
          status: "REQUIRES_RECONCILIATION",
          blocker: "INVALID_ASSIGNMENT",
        },
      ],
      canDeactivate: false,
    });
    setup();
    expect(
      await screen.findByText("Requires reconciliation"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Awaiting Payment Review"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Confirm deactivation" }),
    ).toBeDisabled();
  });
  it.each([
    "STALE_PREVIEW",
    "REPLACEMENT_UNAVAILABLE",
    "BOOKING_CONFLICT",
    "DEACTIVATION_FAILED",
  ])("refreshes and requires renewed approval after %s", async (code) => {
    mocks.confirm.mockRejectedValue(
      new ApiRequestError({
        status: 409,
        message: "Changed",
        body: { statusCode: 409, message: "Changed", code, assignmentIds: [] },
      }),
    );
    setup();
    await approve();
    await waitFor(() => expect(mocks.preview).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole("checkbox")).not.toBeChecked();
    expect(
      screen.getByRole("button", { name: "Confirm deactivation" }),
    ).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent(code);
  });
  it.each([
    { hasCheckedInOccupant: true },
    { catalogBlocker: "CATALOG_CAPACITY_REQUIRED" },
    { unresolvedAssignmentIds: ["missing"] },
    {
      affectedReservations: [{ ...row, blocker: "NO_COMPATIBLE_REPLACEMENT" }],
    },
    { canDeactivate: false },
  ])(
    "prevents confirmation when the preview is blocked: %j",
    async (changes) => {
      mocks.preview.mockResolvedValue({ ...preview, ...changes });
      setup();
      await screen.findByText(/Mark/);
      expect(
        screen.getByRole("button", { name: "Confirm deactivation" }),
      ).toBeDisabled();
      expect(screen.queryByRole("checkbox")).toBeNull();
    },
  );
  it("clears selected replacements and uses the refreshed token after a stale plan", async () => {
    mocks.preview
      .mockResolvedValueOnce({ ...preview, affectedReservations: [row] })
      .mockResolvedValue({
        ...preview,
        previewToken: "b".repeat(64),
        affectedReservations: [row],
      });
    mocks.confirm
      .mockRejectedValueOnce(
        new ApiRequestError({
          status: 409,
          message: "Changed booking",
          body: {
            statusCode: 409,
            message: "Changed booking",
            code: "STALE_PREVIEW",
            assignmentIds: [row.assignmentId],
          },
        }),
      )
      .mockResolvedValue(undefined);
    setup();
    fireEvent.change(await screen.findByRole("combobox"), {
      target: { value: "replacement" },
    });
    await approve();
    await waitFor(() => expect(mocks.preview).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole("combobox")).toHaveValue("");
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    expect(
      screen.getByText(/This assignment could not be changed/),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "replacement" },
    });
    await approve();
    await waitFor(() => expect(mocks.confirm).toHaveBeenCalledTimes(2));
    expect(mocks.confirm.mock.calls[1][1].previewToken).toBe("b".repeat(64));
  });
  it("prevents repeated confirmation and dismissal while saving", async () => {
    mocks.confirm.mockReturnValue(new Promise(() => {}));
    setup();
    await approve();
    const button = screen.getByRole("button", { name: "Deactivating..." });
    fireEvent.click(button);
    expect(mocks.confirm).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
  });
  it("keeps confirmation unavailable after a failed preview and allows refresh", async () => {
    mocks.preview.mockRejectedValueOnce(new Error("Unavailable"));
    setup();
    await screen.findByRole("alert");
    expect(
      screen.getByRole("button", { name: "Confirm deactivation" }),
    ).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Refresh preview" }));
    await screen.findByRole("checkbox");
  });
});
