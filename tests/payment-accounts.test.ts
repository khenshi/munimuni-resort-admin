import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createPaymentAccount,
  listActivePaymentAccounts,
  listPaymentAccounts,
  removePaymentAccountQr,
  updatePaymentAccount,
  uploadPaymentAccountQr,
} from "@/lib/payment-accounts/payment-accounts-api";

const mocks = vi.hoisted(() => ({ apiRequest: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  ...mocks,
}));

const account = {
  id: "6f4341e9-66bf-4e6a-b49f-579c2d4d0368",
  institution: "Example Bank",
  method: "BANK_TRANSFER" as const,
  accountName: "Example Resort",
  accountNumber: "0001234567",
  instructions: "Include the payment reference.",
  position: 0,
  qr: {
    url: "https://example.com/qr.png",
    width: 256,
    height: 256,
  },
  isActive: true,
  createdAt: "2026-10-14T00:00:00.000Z",
  updatedAt: "2026-10-14T00:00:00.000Z",
};

beforeEach(() => vi.resetAllMocks());
afterEach(() => vi.unstubAllGlobals());

describe("payment account contracts", () => {
  it("reads public active accounts and preserves leading zeroes", async () => {
    mocks.apiRequest.mockResolvedValue({ data: [account] });

    const result = await listActivePaymentAccounts();

    expect(result[0].accountNumber).toBe("0001234567");
    expect(mocks.apiRequest).toHaveBeenCalledWith("/public/payment-accounts", {
      authenticated: false,
      retryOnUnauthorized: false,
      cache: "no-store",
    });
  });

  it("accepts an empty public account list without blocking the caller", async () => {
    mocks.apiRequest.mockResolvedValue({ data: [] });

    await expect(listActivePaymentAccounts()).resolves.toEqual([]);
  });

  it("rejects malformed staff account responses at the API boundary", async () => {
    mocks.apiRequest.mockResolvedValue({
      data: [{ ...account, accountNumber: 123 }],
    });

    await expect(listPaymentAccounts()).rejects.toMatchObject({ status: 502 });
  });

  it("uses the settings routes for create and partial update", async () => {
    mocks.apiRequest
      .mockResolvedValueOnce(account)
      .mockResolvedValueOnce({ ...account, position: 4 });

    await createPaymentAccount({
      institution: account.institution,
      method: account.method,
      accountName: account.accountName,
      accountNumber: account.accountNumber,
      instructions: account.instructions,
      position: account.position,
      isActive: true,
    });
    await updatePaymentAccount(account.id, { position: 4 });

    expect(mocks.apiRequest.mock.calls).toEqual([
      [
        "/settings/payment-accounts",
        {
          method: "POST",
          body: JSON.stringify({
            institution: account.institution,
            method: account.method,
            accountName: account.accountName,
            accountNumber: account.accountNumber,
            instructions: account.instructions,
            position: account.position,
            isActive: true,
          }),
        },
      ],
      [
        "/settings/payment-accounts/6f4341e9-66bf-4e6a-b49f-579c2d4d0368",
        { method: "PATCH", body: JSON.stringify({ position: 4 }) },
      ],
    ]);
  });

  it("uploads and removes QR images through the dedicated routes", async () => {
    const file = new File(["qr"], "qr.png", { type: "image/png" });
    mocks.apiRequest.mockResolvedValueOnce(account).mockResolvedValueOnce(null);

    await uploadPaymentAccountQr(account.id, file);
    await removePaymentAccountQr(account.id);

    const form = mocks.apiRequest.mock.calls[0][1].body as FormData;
    expect(form.get("file")).toBe(file);
    expect(mocks.apiRequest.mock.calls[1]).toEqual([
      "/settings/payment-accounts/6f4341e9-66bf-4e6a-b49f-579c2d4d0368/qr",
      { method: "DELETE" },
    ]);
  });
});
