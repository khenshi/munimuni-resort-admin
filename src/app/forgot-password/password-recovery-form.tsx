"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button, Field, Input } from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import {
  requestPasswordReset,
  resetPassword,
  verifyPasswordResetOtp,
} from "@/lib/auth/auth-api";

type RecoveryStep = "email" | "otp" | "password";

const RESEND_SECONDS = 60;

function recoveryError(
  error: unknown,
  fallback: string,
  step: RecoveryStep,
): string {
  if (!(error instanceof ApiRequestError)) return fallback;
  if (error.status === 429) return "Too many attempts. Wait and try again.";
  if (step === "otp" && (error.status === 400 || error.status === 401)) {
    return "That code is invalid or expired. Request a new code and try again.";
  }
  if (step === "password" && error.status === 400) {
    return error.message;
  }
  if (step === "password" && [401, 410].includes(error.status)) {
    return "This recovery session expired or is no longer valid. Start again.";
  }
  if (error.status === 410) {
    return "This recovery session expired. Start again.";
  }
  return error.message;
}

export function PasswordRecoveryForm() {
  const { clearSession } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState<RecoveryStep>("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [resetExpiresAt, setResetExpiresAt] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [countdown, setCountdown] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const recoveryGeneration = useRef(0);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setInterval(() => {
      setCountdown((value) => Math.max(value - 1, 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [countdown]);

  function resetLocalRecoveryState() {
    recoveryGeneration.current += 1;
    setStep("email");
    setEmail("");
    setOtp("");
    setResetToken(null);
    setResetExpiresAt(null);
    setNewPassword("");
    setConfirmPassword("");
    setCountdown(0);
    setNotice(null);
    setError(null);
  }

  async function handleEmailSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setIsSubmitting(true);
    try {
      const message = await requestPasswordReset(email.trim());
      setStep("otp");
      setCountdown(RESEND_SECONDS);
      setNotice(message);
    } catch (caught) {
      setError(
        recoveryError(
          caught,
          "Recovery could not be started. Please try again shortly.",
          "email",
        ),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleOtpSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(otp)) {
      setError("Enter the six-digit code from your email.");
      return;
    }
    const generation = recoveryGeneration.current;
    setIsSubmitting(true);
    try {
      const response = await verifyPasswordResetOtp({
        email: email.trim(),
        otp,
      });
      if (generation !== recoveryGeneration.current) return;
      if (Date.parse(response.expiresAt) <= Date.now()) {
        setError("This recovery session expired. Request a new code.");
        return;
      }
      setResetToken(response.resetToken);
      setResetExpiresAt(response.expiresAt);
      setStep("password");
      setNotice("Code verified. Choose a new password for your account.");
    } catch (caught) {
      setError(
        recoveryError(
          caught,
          "That code is invalid or expired. Request a new code and try again.",
          "otp",
        ),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResend() {
    if (countdown > 0 || isSubmitting) return;
    setError(null);
    setNotice(null);
    setIsSubmitting(true);
    const generation = recoveryGeneration.current;
    try {
      const message = await requestPasswordReset(email.trim());
      if (generation !== recoveryGeneration.current) return;
      setCountdown(RESEND_SECONDS);
      setOtp("");
      setNotice(message);
    } catch (caught) {
      setError(
        recoveryError(
          caught,
          "A new code could not be requested. Please try again shortly.",
          "otp",
        ),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (newPassword.length < 12 || newPassword.length > 128) {
      setError("Use a password between 12 and 128 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }
    if (!resetToken) {
      resetLocalRecoveryState();
      setError("This recovery session expired. Start again.");
      return;
    }
    if (resetExpiresAt && Date.parse(resetExpiresAt) <= Date.now()) {
      resetLocalRecoveryState();
      setError("This recovery session expired. Start again.");
      return;
    }
    setIsSubmitting(true);
    try {
      await resetPassword({ resetToken, newPassword });
      setResetToken(null);
      setResetExpiresAt(null);
      clearSession();
      router.replace("/login?passwordReset=true");
    } catch (caught) {
      setError(
        recoveryError(
          caught,
          "Your password could not be reset. Request a new code and try again.",
          "password",
        ),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-5 [&_label]:text-primary-foreground">
      {notice && (
        <p
          role="status"
          className="rounded-lg border border-primary-foreground/30 bg-primary-foreground/15 px-3 py-2 text-sm text-primary-foreground"
        >
          {notice}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-primary-foreground/30 bg-primary-foreground/15 px-3 py-2 text-sm text-primary-foreground"
        >
          {error}
        </p>
      )}

      {step === "email" && (
        <form className="space-y-5" onSubmit={handleEmailSubmit}>
          <Field label="Staff email" required>
            <Input
              name="email"
              type="email"
              tone="on-primary"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@muni-muni.com"
              required
            />
          </Field>
          <Button
            type="submit"
            variant="on-primary"
            loading={isSubmitting}
            className="h-11 w-full justify-center"
          >
            {isSubmitting ? "Sending code…" : "Send recovery code"}
          </Button>
          <Link
            href="/login"
            className="block text-center text-xs font-semibold text-primary-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary-foreground/30"
          >
            Return to sign in
          </Link>
        </form>
      )}

      {step === "otp" && (
        <form className="space-y-5" noValidate onSubmit={handleOtpSubmit}>
          <Field label="Six-digit code" required>
            <Input
              name="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={otp}
              onChange={(event) =>
                setOtp(event.target.value.replace(/\D/g, ""))
              }
              placeholder="000000"
              required
            />
          </Field>
          <Button
            type="submit"
            variant="on-primary"
            loading={isSubmitting}
            className="h-11 w-full justify-center"
          >
            {isSubmitting ? "Verifying…" : "Verify code"}
          </Button>
          <div className="flex items-center justify-between gap-3 text-xs font-semibold text-primary-foreground">
            <button
              type="button"
              disabled={countdown > 0 || isSubmitting}
              onClick={() => void handleResend()}
              className="underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary-foreground/30 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {countdown > 0 ? `Resend in ${countdown}s` : "Resend code"}
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={resetLocalRecoveryState}
              className="underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary-foreground/30"
            >
              Use another email
            </button>
          </div>
        </form>
      )}

      {step === "password" && (
        <form className="space-y-5" noValidate onSubmit={handlePasswordSubmit}>
          <Field label="New password" required>
            <Input
              name="newPassword"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              minLength={12}
              maxLength={128}
              required
            />
          </Field>
          <Field label="Confirm new password" required>
            <Input
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              minLength={12}
              maxLength={128}
              required
            />
          </Field>
          <p className="text-xs text-primary-foreground/80">
            Use 12–128 characters. Your new password must differ from the
            current one.
          </p>
          <Button
            type="submit"
            variant="on-primary"
            loading={isSubmitting}
            className="h-11 w-full justify-center"
          >
            {isSubmitting ? "Resetting password…" : "Reset password"}
          </Button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={resetLocalRecoveryState}
            className="block w-full text-center text-xs font-semibold text-primary-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary-foreground/30"
          >
            Start over
          </button>
        </form>
      )}
    </div>
  );
}
