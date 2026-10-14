"use client";

import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button, Field, Input } from "@/components/ui";
import { ApiRequestError } from "@/lib/api";

export function LoginForm() {
  const { status, user, login } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const passwordChanged = searchParams.get("passwordChanged") === "true";
  const passwordReset = searchParams.get("passwordReset") === "true";
  const automaticLoginFailed =
    searchParams.get("automaticLoginFailed") === "true";

  useEffect(() => {
    if (status === "authenticated") {
      router.replace(
        user?.mustChangePassword ? "/change-password" : "/dashboard",
      );
    }
  }, [router, status, user]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);

    try {
      const user = await login({
        email: String(formData.get("email") || ""),
        password: String(formData.get("password") || ""),
      });

      const requestedPath = searchParams.get("next");
      const destination =
        requestedPath?.startsWith("/") && !requestedPath.startsWith("//")
          ? requestedPath
          : "/dashboard";

      if (user.mustChangePassword) {
        router.replace("/change-password");
        return;
      }

      router.replace(destination);
    } catch (caught: unknown) {
      if (caught instanceof ApiRequestError) {
        setError(
          caught.status === 401
            ? "Invalid email or password, or this account has been suspended."
            : caught.message,
        );
      } else {
        setError("Sign-in could not be completed. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form
      className="space-y-5"
      aria-label="Staff login form"
      onSubmit={handleSubmit}
    >
      {passwordChanged && (
        <p
          role="status"
          className="rounded-lg border border-primary-foreground/30 bg-primary-foreground/15 px-3 py-2 text-sm text-primary-foreground"
        >
          {automaticLoginFailed
            ? "Password changed, but automatic sign-in was unavailable. Sign in with your new password."
            : "Password changed. Sign in with your new password."}
        </p>
      )}
      {passwordReset && (
        <p
          role="status"
          className="rounded-lg border border-primary-foreground/30 bg-primary-foreground/15 px-3 py-2 text-sm text-primary-foreground"
        >
          Password reset. Sign in with your new password.
        </p>
      )}
      <div className="[&_label]:text-primary-foreground">
        <Field label="Email address" required>
          <Input
            name="email"
            type="email"
            tone="on-primary"
            autoComplete="email"
            placeholder="you@muni-muni.com"
            required
          />
        </Field>
      </div>

      <div className="[&_label]:text-primary-foreground">
        <Field label="Password" required>
          <span className="relative block">
            <Input
              name="password"
              type={showPassword ? "text" : "password"}
              tone="on-primary"
              autoComplete="current-password"
              placeholder="Enter your password"
              className="pr-11"
              required
            />
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((value) => !value)}
              className="absolute inset-y-0 right-2 flex cursor-pointer items-center rounded-md px-2 text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-primary/30"
            >
              {showPassword ? (
                <EyeOff aria-hidden="true" className="h-4 w-4" />
              ) : (
                <Eye aria-hidden="true" className="h-4 w-4" />
              )}
            </button>
          </span>
        </Field>
      </div>

      <div className="flex justify-end">
        <Link
          href="/forgot-password"
          className="text-xs font-semibold text-primary-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary-foreground/30"
        >
          Forgot password?
        </Link>
      </div>

      <div className="space-y-2">
        {error && (
          <p
            id="login-error"
            role="alert"
            className="rounded-lg border border-primary-foreground/30 bg-primary-foreground/15 px-3 py-2 text-sm text-primary-foreground"
          >
            {error}
          </p>
        )}
        <Button
          type="submit"
          variant="on-primary"
          disabled={status === "bootstrapping" || isSubmitting}
          aria-describedby={error ? "login-error" : undefined}
          className="h-11 w-full justify-center"
        >
          {isSubmitting ? "Signing in…" : "Sign in"}
        </Button>
      </div>
    </form>
  );
}
