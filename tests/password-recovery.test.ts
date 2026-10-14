import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  requestPasswordReset,
  resetPassword,
  verifyPasswordResetOtp,
} from "@/lib/auth/auth-api";

const mocks = vi.hoisted(() => ({
  apiRequest: vi.fn(),
  clearAccessToken: vi.fn(),
}));

vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  apiRequest: mocks.apiRequest,
  clearAccessToken: mocks.clearAccessToken,
}));

beforeEach(() => {
  mocks.apiRequest.mockReset();
  mocks.clearAccessToken.mockReset();
});

afterEach(() => vi.restoreAllMocks());

describe("password recovery API", () => {
  it("sends the generic forgot-password request", async () => {
    mocks.apiRequest.mockResolvedValue({ message: "If the account exists" });

    await expect(requestPasswordReset("staff@example.com")).resolves.toBe(
      "If the account exists",
    );
    expect(mocks.apiRequest).toHaveBeenCalledWith(
      "/auth/forgot-password",
      expect.objectContaining({
        method: "POST",
        authenticated: false,
        retryOnUnauthorized: false,
        body: JSON.stringify({ email: "staff@example.com" }),
      }),
    );
  });

  it("keeps the OTP as a string and validates the reset-token response", async () => {
    mocks.apiRequest.mockResolvedValue({
      resetToken: "reset-token",
      expiresAt: "2026-10-14T12:05:00.000Z",
    });

    await expect(
      verifyPasswordResetOtp({ email: "staff@example.com", otp: "001234" }),
    ).resolves.toEqual({
      resetToken: "reset-token",
      expiresAt: "2026-10-14T12:05:00.000Z",
    });
    expect(mocks.apiRequest).toHaveBeenCalledWith(
      "/auth/verify-password-reset-otp",
      expect.objectContaining({
        body: JSON.stringify({ email: "staff@example.com", otp: "001234" }),
      }),
    );
  });

  it("rejects an invalid reset-token expiry response", async () => {
    mocks.apiRequest.mockResolvedValue({
      resetToken: "reset-token",
      expiresAt: "not-a-date",
    });

    await expect(
      verifyPasswordResetOtp({ email: "staff@example.com", otp: "001234" }),
    ).rejects.toMatchObject({ status: 502 });
  });

  it("clears any access token after a successful reset", async () => {
    mocks.apiRequest.mockResolvedValue(undefined);

    await expect(
      resetPassword({ resetToken: "reset-token", newPassword: "new-password" }),
    ).resolves.toBeUndefined();
    expect(mocks.apiRequest).toHaveBeenCalledWith(
      "/auth/reset-password",
      expect.objectContaining({
        body: JSON.stringify({
          resetToken: "reset-token",
          newPassword: "new-password",
        }),
      }),
    );
    expect(mocks.clearAccessToken).toHaveBeenCalledOnce();
  });
});
