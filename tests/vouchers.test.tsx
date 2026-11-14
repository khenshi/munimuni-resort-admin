import { BookingPaymentReviewDialog } from "@/app/(dashboard)/payments/components/booking-payment-review-view";
// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { ApiRequestError } from "@/lib/api";
import {
  createVoucher,
  updateVoucher,
  parseVoucher,
  listVouchers,
} from "@/lib/vouchers/vouchers-api";
import { hasValidVoucherPricing } from "@/lib/pricing/voucher-evidence";
import { voucherConflictMessage } from "@/lib/vouchers/conflicts";
import { VoucherPricingEvidence } from "@/components/booking/voucher-pricing-evidence";
import { VouchersView } from "@/app/(dashboard)/vouchers/components/vouchers-view";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { permissions } from "@/lib/auth/permissions";
const mocks = vi.hoisted(() => ({
  apiRequest: vi.fn(),
  permissions: ["vouchers:read"] as string[],
}));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  apiRequest: mocks.apiRequest,
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { permissions: mocks.permissions } }),
}));
const id = "4da3afc6-497f-4a84-97ee-76f9769e1cb7";
const definition = {
  code: "STAY10",
  name: "Ten percent",
  status: "ACTIVE",
  discountType: "PERCENTAGE",
  value: "10.00",
  applicationBasis: "SUBTOTAL",
  chargeScope: "PACKAGE_AND_EXTRAS",
  packageType: null,
  packageIds: [],
  startsAt: null,
  endsAt: null,
} as const;
const voucher = {
  ...definition,
  packageIds: [],
  id,
  redemptionStatus: "CONSUMED",
  redeemedAt: "2026-10-30T01:00:00.000Z",
  createdAt: "2026-10-01T00:00:00.000Z",
  updatedAt: "2026-10-30T01:00:00.000Z",
};
const evidence = { ...definition, packageIds: [], id };
beforeEach(() => {
  mocks.apiRequest.mockReset();
  mocks.permissions = ["vouchers:read"];
});
afterEach(cleanup);
describe("voucher contracts", () => {
  it.each(["PENDING_REVIEW", "REJECTED"])(
    "does not approve or assign a %s request without inventory",
    (status) => {
      mocks.permissions = ["payments:review", "reservations:assign"];
      const request = {
        id,
        reference: "PAYREQ-TEST",
        status,
        inventoryHeld: false,
        rejectionCode: status === "REJECTED" ? "AMOUNT_MISMATCH" : null,
        rejectionReason:
          status === "REJECTED"
            ? "Amount did not match the required payment."
            : null,
        submittedAt: "2026-10-30T01:00:00Z",
        reviewedAt: null,
        reviewedBy: null,
        bookingReference: null,
        receivingAccountSnapshot: null,
        paymentOption: "FULL",
        requiredInitialAmount: "1000.00",
        totalAmount: "1000.00",
        amount: "900.00",
        heldUnits: [{ id, code: "A1" }],
        proof: {
          url: "https://example.test/proof.png",
          expiresAt: "2026-10-30T02:00:00Z",
        },
        booking: {
          package: {
            name: "Day tour",
            accommodationRequirements: [
              { accommodationTypeId: id, quantity: 1 },
            ],
          },
          contact: { firstName: "Test", lastName: "Guest", email: null },
          stay: {
            startDate: "2026-10-30",
            endDate: "2026-10-30",
            guestCount: 1,
          },
          extras: [],
          pricing: {
            packageSubtotal: "1000.00",
            entranceSubtotal: "0.00",
            extrasSubtotal: "0.00",
            totalAmount: "1000.00",
            discountAmount: "0.00",
            discountAllocations: [],
          },
          schedule: {
            checkInTime: "08:00",
            checkOutTime: "17:00",
            timezone: "Asia/Manila",
            scheduledCheckInAt: "2026-10-30T00:00:00Z",
            scheduledCheckOutAt: "2026-10-30T09:00:00Z",
          },
        },
      };
      render(
        <BookingPaymentReviewDialog
          request={request as never}
          onClose={vi.fn()}
          onChanged={vi.fn()}
        />,
      );
      expect(
        screen.queryByRole("button", { name: "Approve payment" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Reassign units" }),
      ).not.toBeInTheDocument();
      expect(
        screen.getByText("Previously selected physical units"),
      ).toBeVisible();
      if (status === "REJECTED") {
        expect(
          screen.getByText("Amount did not match the required payment."),
        ).toBeVisible();
        expect(
          screen.queryByRole("button", { name: "Reject" }),
        ).not.toBeInTheDocument();
      }
    },
  );

  it("keeps immutable codes disabled and preserves edits after a save error", async () => {
    mocks.permissions = ["vouchers:read", "vouchers:update"];
    mocks.apiRequest.mockImplementation(
      (path: string, options?: RequestInit) => {
        if (options?.method === "PATCH")
          return Promise.reject(
            new ApiRequestError({
              status: 409,
              message: "Voucher changed. Refresh and retry.",
            }),
          );
        return Promise.resolve(
          path.includes("?")
            ? {
                data: [voucher],
                pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
              }
            : voucher,
        );
      },
    );
    render(<VouchersView />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
    expect(await screen.findByLabelText(/^Code/)).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/^Name/), {
      target: { value: "Updated promotion" },
    });
    fireEvent.change(screen.getByLabelText(/^Reason/), {
      target: { value: "Correct name" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save voucher" }));
    await screen.findByText(/Voucher changed/);
    expect(screen.getByLabelText(/^Name/)).toHaveValue("Updated promotion");
    expect(screen.getByLabelText(/^Reason/)).toHaveValue("Correct name");
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Save voucher" }),
      ).toBeEnabled(),
    );
    const call = mocks.apiRequest.mock.calls.find(
      ([, options]) => options?.method === "PATCH",
    );
    expect(JSON.parse(call![1].body)).not.toHaveProperty("code");
  });

  it("normalizes creation and strips immutable codes from updates", async () => {
    mocks.apiRequest.mockResolvedValue(voucher);
    await createVoucher({
      ...definition,
      packageIds: [],
      code: " stay10 ",
      reason: " Launch ",
    });
    expect(JSON.parse(mocks.apiRequest.mock.calls[0][1].body)).toMatchObject({
      code: "STAY10",
      reason: "Launch",
    });
    await updateVoucher(id, {
      status: "INACTIVE",
      reason: " Pause ",
      code: "CHANGED",
    } as never);
    expect(JSON.parse(mocks.apiRequest.mock.calls[1][1].body)).toEqual({
      status: "INACTIVE",
      reason: "Pause",
    });
  });
  it("requires reasons before activation, deactivation or creation", async () => {
    for (const status of ["ACTIVE", "INACTIVE"] as const)
      await expect(
        updateVoucher(id, { status, reason: " " }),
      ).rejects.toMatchObject({ status: 400 });
    await expect(
      createVoucher({ ...definition, packageIds: [], reason: "" }),
    ).rejects.toMatchObject({ status: 400 });
    expect(mocks.apiRequest).not.toHaveBeenCalled();
  });
  it("preserves redemption independently of availability and rejects malformed state", async () => {
    expect(
      parseVoucher({ ...voucher, status: "ACTIVE" }).redemptionStatus,
    ).toBe("CONSUMED");
    expect(() =>
      parseVoucher({ ...voucher, redemptionStatus: "EXPIRED" }),
    ).toThrow();
    mocks.apiRequest.mockResolvedValue({
      data: [voucher],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    expect(
      (await listVouchers({ search: "STAY10", status: "ACTIVE" })).data[0]
        .redeemedAt,
    ).toBe(voucher.redeemedAt);
  });
  it("retains exact saved amounts and supports legacy aggregate allocations", () => {
    const pricing = {
      voucher: evidence,
      discountAmount: "3800.00",
      discountAllocations: [
        {
          type: "EXTRA",
          lineId: id,
          date: "2026-09-10",
          eligibleAmount: "500.00",
          discountAmount: "50.00",
        },
        { date: null, eligibleAmount: "37500.00", discountAmount: "3750.00" },
      ],
    };
    expect(hasValidVoucherPricing(pricing)).toBe(true);
    expect(
      hasValidVoucherPricing({
        ...pricing,
        discountAllocations: [
          {
            date: "2026-02-30",
            eligibleAmount: "5.00",
            discountAmount: "1.00",
          },
        ],
      }),
    ).toBe(false);
    expect(hasValidVoucherPricing({ discountAmount: 5 })).toBe(false);
    expect(hasValidVoucherPricing({})).toBe(true);
    render(<VoucherPricingEvidence pricing={pricing as never} />);
    expect(screen.getByText("Aggregate discount")).toBeVisible();
    expect(screen.getByText("Not dated")).toBeVisible();
    expect(screen.getByText(id)).toBeVisible();
    expect(screen.getByText("\u20b13,800.00")).toBeVisible();
  });
  it("keeps staff diagnostics out of customer conflict messages", () => {
    for (const code of [
      "VOUCHER_ALREADY_HELD",
      "VOUCHER_ALREADY_CONSUMED",
      "VOUCHER_UNAVAILABLE",
    ]) {
      const error = new ApiRequestError({
        status: 409,
        message: code,
        body: { statusCode: 409, message: code, code },
      });
      expect(voucherConflictMessage(error)).toBe(
        "Voucher code is unavailable. Request a fresh quote or preview before starting a new checkout.",
      );
      expect(voucherConflictMessage(error, true)).toContain("quote");
    }
    expect(
      voucherConflictMessage(
        new ApiRequestError({ status: 400, message: "Invalid code" }),
      ),
    ).toBeNull();
  });
  it("organizes voucher details with readable pricing and eligibility labels", async () => {
    mocks.apiRequest.mockImplementation((path: string) =>
      Promise.resolve(
        path.includes("?")
          ? {
              data: [voucher],
              pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
            }
          : voucher,
      ),
    );
    render(<VouchersView />);
    fireEvent.click(await screen.findByRole("button", { name: "View" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Voucher details",
    });
    expect(within(dialog).getByText("10.00% off")).toBeVisible();
    expect(within(dialog).getByText("Applied to the subtotal")).toBeVisible();
    expect(
      within(dialog).getByText("Package, entrance and eligible extras"),
    ).toBeVisible();
    expect(within(dialog).getByText("No end date")).toBeVisible();
    expect(within(dialog).getByText("Consumed")).toBeVisible();
    expect(
      within(dialog).queryByRole("button", { name: "Save voucher" }),
    ).not.toBeInTheDocument();
    expect(
      within(dialog).queryByText("PACKAGE_AND_EXTRAS"),
    ).not.toBeInTheDocument();
  });

  it("gates the catalog and write actions by separate permissions", async () => {
    mocks.apiRequest.mockResolvedValue({
      data: [voucher],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    const view = render(
      <PermissionGuard permission={permissions.vouchersRead}>
        <VouchersView />
      </PermissionGuard>,
    );
    await screen.findByText("Consumed");
    expect(
      screen.queryByRole("button", { name: "Add voucher" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Edit" }),
    ).not.toBeInTheDocument();
    mocks.permissions.push("vouchers:create", "vouchers:update");
    view.rerender(
      <PermissionGuard permission={permissions.vouchersRead}>
        <VouchersView />
      </PermissionGuard>,
    );
    expect(screen.getByRole("button", { name: "Add voucher" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Edit" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Add voucher" }));
    expect(screen.getByLabelText(/^Reason/)).toBeRequired();
    expect(screen.getByLabelText(/^Code/)).toBeEnabled();
    view.unmount();
    mocks.permissions = [];
    render(
      <PermissionGuard permission={permissions.vouchersRead}>
        <VouchersView />
      </PermissionGuard>,
    );
    expect(screen.getByText("Access denied")).toBeVisible();
  });

  it("uses date-only validity inputs and applies default day boundaries", async () => {
    mocks.permissions = ["vouchers:read", "vouchers:create"];
    mocks.apiRequest.mockImplementation(
      (path: string, options?: RequestInit) => {
        if (path.startsWith("/packages"))
          return Promise.resolve({
            data: [],
            pagination: { page: 1, limit: 100, total: 0, totalPages: 0 },
          });
        if (options?.method === "POST")
          return Promise.resolve({
            ...voucher,
            code: "RANGE10",
            name: "Date range discount",
            startsAt: "2026-11-03T00:00:00+08:00",
            endsAt: "2026-11-04T23:59:59+08:00",
          });
        return Promise.resolve({
          data: [voucher],
          pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
        });
      },
    );
    render(<VouchersView />);
    fireEvent.click(await screen.findByRole("button", { name: "Add voucher" }));

    const fromDate = screen.getByLabelText(/^From date/);
    const toDate = screen.getByLabelText(/^To date/);
    expect(fromDate).toHaveAttribute("type", "date");
    expect(toDate).toHaveAttribute("type", "date");

    fireEvent.change(fromDate, { target: { value: "2026-11-03" } });
    expect(toDate).toHaveAttribute("min", "2026-11-03");
    fireEvent.change(toDate, { target: { value: "2026-11-02" } });
    expect(toDate).toHaveValue("");

    fireEvent.change(toDate, { target: { value: "2026-11-04" } });
    fireEvent.change(screen.getByLabelText(/^Code/), {
      target: { value: "RANGE10" },
    });
    fireEvent.change(screen.getByLabelText(/^Name/), {
      target: { value: "Date range discount" },
    });
    fireEvent.change(screen.getByLabelText(/^Value/), {
      target: { value: "10" },
    });
    fireEvent.change(screen.getByLabelText(/^Reason/), {
      target: { value: "Set date range" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save voucher" }));

    await waitFor(() =>
      expect(
        mocks.apiRequest.mock.calls.find(
          ([path, options]) =>
            path === "/vouchers" && options?.method === "POST",
        ),
      ).toBeDefined(),
    );
    const createCall = mocks.apiRequest.mock.calls.find(
      ([path, options]) => path === "/vouchers" && options?.method === "POST",
    );
    expect(JSON.parse(createCall![1].body)).toMatchObject({
      startsAt: "2026-11-03T00:00:00+08:00",
      endsAt: "2026-11-04T23:59:59+08:00",
    });
  });
});
