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
import { PasswordRecoveryForm } from "@/app/forgot-password/password-recovery-form";

const mocks = vi.hoisted(() => ({
  clearSession: vi.fn(),
  requestPasswordReset: vi.fn(),
  resetPassword: vi.fn(),
  verifyPasswordResetOtp: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ clearSession: mocks.clearSession }),
}));

vi.mock("@/lib/auth/auth-api", () => ({
  requestPasswordReset: mocks.requestPasswordReset,
  resetPassword: mocks.resetPassword,
  verifyPasswordResetOtp: mocks.verifyPasswordResetOtp,
}));

beforeEach(() => {
  mocks.requestPasswordReset
    .mockReset()
    .mockResolvedValue(
      "If this account is eligible, a password recovery code will be sent to its email address.",
    );
  mocks.clearSession.mockReset();
  mocks.resetPassword.mockReset().mockResolvedValue(undefined);
  mocks.verifyPasswordResetOtp.mockReset().mockResolvedValue({
    resetToken: "reset-token",
    expiresAt: "2026-10-15T12:05:00.000Z",
  });
  mocks.replace.mockReset();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("PasswordRecoveryForm", () => {
  it("keeps the reset token in memory through the email, OTP and password steps", async () => {
    render(<PasswordRecoveryForm />);

    fireEvent.change(screen.getByRole("textbox", { name: "Staff email" }), {
      target: { value: "staff@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send recovery code" }));

    await screen.findByText(
      "If this account is eligible, a password recovery code will be sent to its email address.",
    );
    expect(
      screen.getByRole("button", { name: /Resend in \d+s/ }),
    ).toBeDisabled();

    fireEvent.change(screen.getByRole("textbox", { name: "Six-digit code" }), {
      target: { value: "001234" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Verify code" }));

    await screen.findByText(
      "Code verified. Choose a new password for your account.",
    );
    fireEvent.change(
      document.querySelector('input[name="newPassword"]') as HTMLInputElement,
      { target: { value: "a-secure-password" } },
    );
    fireEvent.change(
      document.querySelector(
        'input[name="confirmPassword"]',
      ) as HTMLInputElement,
      {
        target: { value: "a-secure-password" },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: "Reset password" }));

    await waitFor(() =>
      expect(mocks.resetPassword).toHaveBeenCalledWith({
        resetToken: "reset-token",
        newPassword: "a-secure-password",
      }),
    );
    expect(mocks.verifyPasswordResetOtp).toHaveBeenCalledWith({
      email: "staff@example.com",
      otp: "001234",
    });
    expect(mocks.replace).toHaveBeenCalledWith("/login?passwordReset=true");
    expect(mocks.clearSession).toHaveBeenCalledOnce();
  });

  it("rejects malformed OTPs and short passwords before requests", async () => {
    render(<PasswordRecoveryForm />);
    fireEvent.change(screen.getByRole("textbox", { name: "Staff email" }), {
      target: { value: "staff@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send recovery code" }));
    await screen.findByRole("textbox", { name: "Six-digit code" });

    fireEvent.change(screen.getByRole("textbox", { name: "Six-digit code" }), {
      target: { value: "123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Verify code" }));
    expect(
      await screen.findByText("Enter the six-digit code from your email."),
    ).toBeVisible();
    expect(mocks.verifyPasswordResetOtp).not.toHaveBeenCalled();

    fireEvent.change(screen.getByRole("textbox", { name: "Six-digit code" }), {
      target: { value: "123456" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Verify code" }));
    await screen.findByText(
      "Code verified. Choose a new password for your account.",
    );
    fireEvent.change(
      document.querySelector('input[name="newPassword"]') as HTMLInputElement,
      { target: { value: "short" } },
    );
    fireEvent.change(
      document.querySelector(
        'input[name="confirmPassword"]',
      ) as HTMLInputElement,
      {
        target: { value: "short" },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: "Reset password" }));

    expect(
      await screen.findByText("Use a password between 12 and 128 characters."),
    ).toBeVisible();
    expect(mocks.resetPassword).not.toHaveBeenCalled();
  });
});
