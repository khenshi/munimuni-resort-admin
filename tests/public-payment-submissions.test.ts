import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  lookupRemainingBalancePaymentProofs,
  submitRemainingBalancePaymentProof,
} from "@/lib/public-payments/public-payment-submissions-api";

const mocks = vi.hoisted(() => ({ apiRequest: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  ...mocks,
}));

const publicSubmission = {
  id: "11111111-1111-4111-8111-111111111111",
  amount: "300.00",
  purpose: "RESERVATION_BALANCE",
  method: null,
  externalReference: "GCASH-123",
  status: "PENDING",
  submittedAt: "2026-10-14T02:00:00.000Z",
  reviewedAt: null,
  rejectionReason: null,
  proof: {
    url: "https://example.com/private-proof.png",
    expiresAt: "2026-10-14T02:05:00.000Z",
  },
};
const submission = {
  ...publicSubmission,
  proof: { ...publicSubmission.proof, storageId: "private-storage-id" },
  reservation: { id: "22222222-2222-4222-8222-222222222222" },
  receivingAccountSnapshot: { accountNumber: "private-account" },
  fingerprint: "private-fingerprint",
};

beforeEach(() => vi.resetAllMocks());
afterEach(() => vi.unstubAllGlobals());

describe("public payment-submission contracts", () => {
  it("submits the current balance with a private file and stable retry identity", async () => {
    mocks.apiRequest.mockResolvedValue(submission);
    const file = new File(["proof"], "proof.png", { type: "image/png" });
    const input = {
      bookingReference: " muni-a1b2c3d4e5f60708 ",
      email: " GUEST@EXAMPLE.COM ",
      amount: "300.00",
      externalReference: "  GCASH-123  ",
      idempotencyKey: "22222222-2222-4222-8222-222222222222",
      file,
    };

    const result = await submitRemainingBalancePaymentProof(input);
    expect(result).toEqual(publicSubmission);
    expect(result).not.toHaveProperty("reservation");
    expect(result).not.toHaveProperty("receivingAccountSnapshot");
    expect(result).not.toHaveProperty("fingerprint");
    expect(result.proof).not.toHaveProperty("storageId");
    const options = mocks.apiRequest.mock.calls[0][1] as RequestInit;
    const body = options.body as FormData;
    expect(mocks.apiRequest).toHaveBeenCalledWith(
      "/public/reservations/payment-submissions",
      expect.objectContaining({
        method: "POST",
        authenticated: false,
        retryOnUnauthorized: false,
      }),
    );
    expect(body.get("bookingReference")).toBe("MUNI-A1B2C3D4E5F60708");
    expect(body.get("email")).toBe("guest@example.com");
    expect(body.get("amount")).toBe("300.00");
    expect(body.get("externalReference")).toBe("GCASH-123");
    expect(body.get("idempotencyKey")).toBe(input.idempotencyKey);
    expect(body.get("file")).toBe(file);
    for (const name of ["method", "paymentMethod", "paymentAccountId"])
      expect(body.has(name)).toBe(false);
  });

  it("uses a reference-only proof lookup and blocks invalid new submissions", async () => {
    mocks.apiRequest.mockResolvedValue({ submissions: [submission] });
    const history = await lookupRemainingBalancePaymentProofs(
      " muni-a1b2c3d4e5f60708 ",
    );
    expect(history).toEqual({ submissions: [publicSubmission] });
    expect(history.submissions[0]).not.toHaveProperty("reservation");
    expect(history.submissions[0]).not.toHaveProperty(
      "receivingAccountSnapshot",
    );
    expect(history.submissions[0].proof).not.toHaveProperty("storageId");
    expect(mocks.apiRequest).toHaveBeenCalledWith(
      "/public/reservations/payment-submissions/lookup",
      expect.objectContaining({
        body: JSON.stringify({
          bookingReference: "MUNI-A1B2C3D4E5F60708",
        }),
        authenticated: false,
        retryOnUnauthorized: false,
      }),
    );

    const base = {
      bookingReference: "MUNI-A1B2C3D4E5F60708",
      email: "guest@example.com",
      amount: "300.00",
      externalReference: "GCASH-123",
      idempotencyKey: "22222222-2222-4222-8222-222222222222",
      file: new File(["proof"], "proof.png", { type: "image/png" }),
    };
    for (const input of [
      { ...base, amount: "0.00" },
      { ...base, externalReference: "" },
      { ...base, idempotencyKey: "retry-key" },
    ]) {
      await expect(
        submitRemainingBalancePaymentProof(input),
      ).rejects.toMatchObject({
        status: 400,
      });
    }
    expect(mocks.apiRequest).toHaveBeenCalledTimes(1);
  });

  it("rejects malformed proof history responses", async () => {
    mocks.apiRequest.mockResolvedValue({
      submissions: [{ ...submission, amount: "0300.00" }],
    });
    await expect(
      lookupRemainingBalancePaymentProofs("MUNI-A1B2C3D4E5F60708"),
    ).rejects.toMatchObject({ status: 502 });
  });

  it("requires the caller to retry with the identical proof payload and key", async () => {
    const file = new File(["proof-bytes"], "proof.png", {
      type: "image/png",
    });
    const input = {
      bookingReference: "MUNI-A1B2C3D4E5F60708",
      email: "guest@example.com",
      amount: "300.00",
      externalReference: "GCASH-123",
      idempotencyKey: "22222222-2222-4222-8222-222222222222",
      file,
    };
    mocks.apiRequest
      .mockRejectedValueOnce(new Error("connection lost"))
      .mockResolvedValueOnce(submission);

    await expect(submitRemainingBalancePaymentProof(input)).rejects.toThrow(
      "connection lost",
    );
    await expect(submitRemainingBalancePaymentProof(input)).resolves.toEqual(
      publicSubmission,
    );
    expect(mocks.apiRequest).toHaveBeenCalledTimes(2);
    const first = mocks.apiRequest.mock.calls[0][1].body as FormData;
    const second = mocks.apiRequest.mock.calls[1][1].body as FormData;
    for (const name of [
      "bookingReference",
      "email",
      "amount",
      "externalReference",
      "idempotencyKey",
    ])
      expect(second.get(name)).toBe(first.get(name));
    expect(await (second.get("file") as File).text()).toBe(
      await (first.get("file") as File).text(),
    );
  });
});
