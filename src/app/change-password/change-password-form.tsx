"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";
import { Button, Field, Input } from "@/components/ui";
import { getValidationErrorMessage, ApiRequestError } from "@/lib/api";

interface FieldErrors {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
}

export function ChangePasswordForm() {
  const { status, user, login, changePassword, logout } = useAuth();
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const isCompletingPasswordChange = useRef(false);

  useEffect(() => {
    if (status === "signed-out" && !isCompletingPasswordChange.current) {
      router.replace("/login");
    }
    if (status === "authenticated" && !user?.mustChangePassword) {
      router.replace("/dashboard");
    }
  }, [router, status, user]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});

    const formData = new FormData(event.currentTarget);
    const currentPassword = String(formData.get("currentPassword") || "");
    const newPassword = String(formData.get("newPassword") || "");
    const confirmPassword = String(formData.get("confirmPassword") || "");
    const nextErrors: FieldErrors = {};

    if (!currentPassword) {
      nextErrors.currentPassword = "Enter your current password.";
    }
    if (newPassword.length < 12) {
      nextErrors.newPassword = "Use at least 12 characters.";
    } else if (newPassword.length > 128) {
      nextErrors.newPassword = "Use no more than 128 characters.";
    }
    if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = "The passwords do not match.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    if (!user) {
      setError("Your session is unavailable. Please sign in again.");
      return;
    }

    setIsSubmitting(true);
    isCompletingPasswordChange.current = true;
    try {
      await changePassword({ currentPassword, newPassword });

      try {
        await login({ email: user.email, password: newPassword });
        router.replace("/dashboard");
      } catch {
        router.replace("/login?passwordChanged=true&automaticLoginFailed=true");
      }
    } catch (caught: unknown) {
      isCompletingPasswordChange.current = false;
      if (caught instanceof ApiRequestError) {
        const backendFields: FieldErrors = {};
        for (const issue of caught.body?.errors ?? []) {
          const field = issue.path[0];
          if (field === "currentPassword" || field === "newPassword") {
            backendFields[field] = getValidationErrorMessage(issue);
          }
        }
        setFieldErrors(backendFields);
        if (Object.keys(backendFields).length === 0) setError(caught.message);
      } else {
        setError("The password could not be changed. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logout();
    } catch {
      // Local authentication state is cleared even if session revocation fails.
    } finally {
      router.replace("/login");
    }
  }

  if (status !== "authenticated" || !user?.mustChangePassword) {
    return (
      <p
        className="py-8 text-center text-sm text-muted-foreground"
        role="status"
      >
        Checking your account&hellip;
      </p>
    );
  }

  return (
    <form className="space-y-5" onSubmit={handleSubmit} noValidate>
      {error && (
        <p
          id="change-password-error"
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive-soft px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <Field label="Current password" required>
        <Input
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          maxLength={128}
          required
          aria-invalid={Boolean(fieldErrors.currentPassword)}
          aria-describedby={
            fieldErrors.currentPassword ? "current-password-error" : undefined
          }
        />
        {fieldErrors.currentPassword && (
          <span
            id="current-password-error"
            className="mt-1.5 block text-xs font-normal text-destructive"
          >
            {fieldErrors.currentPassword}
          </span>
        )}
      </Field>

      <Field label="New password" required>
        <Input
          name="newPassword"
          type="password"
          autoComplete="new-password"
          minLength={12}
          maxLength={128}
          required
          aria-invalid={Boolean(fieldErrors.newPassword)}
          aria-describedby={
            fieldErrors.newPassword
              ? "new-password-help new-password-error"
              : "new-password-help"
          }
        />
        <span
          id="new-password-help"
          className="mt-1.5 block text-xs font-normal text-muted-foreground"
        >
          Use 12 to 128 characters.
        </span>
        {fieldErrors.newPassword && (
          <span
            id="new-password-error"
            className="mt-1 block text-xs font-normal text-destructive"
          >
            {fieldErrors.newPassword}
          </span>
        )}
      </Field>

      <Field label="Confirm new password" required>
        <Input
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          minLength={12}
          maxLength={128}
          required
          aria-invalid={Boolean(fieldErrors.confirmPassword)}
          aria-describedby={
            fieldErrors.confirmPassword ? "confirm-password-error" : undefined
          }
        />
        {fieldErrors.confirmPassword && (
          <span
            id="confirm-password-error"
            className="mt-1.5 block text-xs font-normal text-destructive"
          >
            {fieldErrors.confirmPassword}
          </span>
        )}
      </Field>

      <div className="space-y-2 pt-1">
        <Button
          type="submit"
          className="h-11 w-full justify-center"
          disabled={isSubmitting || isLoggingOut}
          aria-describedby={error ? "change-password-error" : undefined}
        >
          {isSubmitting ? "Changing password…" : "Change password"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="h-10 w-full justify-center"
          disabled={isSubmitting || isLoggingOut}
          onClick={handleLogout}
        >
          {isLoggingOut ? "Signing out…" : "Sign out instead"}
        </Button>
      </div>
    </form>
  );
}
