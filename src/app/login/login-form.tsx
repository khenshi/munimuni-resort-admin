"use client";

import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { Button, Field, Input } from "@/components/ui";

export function LoginForm() {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form
      className="space-y-5"
      aria-label="Staff login form"
      onSubmit={(event) => event.preventDefault()}
    >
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

      <div className="space-y-2">
        <Button
          type="submit"
          variant="on-primary"
          disabled
          aria-describedby="login-availability"
          className="h-11 w-full justify-center"
        >
          Sign in
        </Button>
        <p
          id="login-availability"
          className="text-center text-xs leading-5 text-primary-foreground/80"
        >
          Sign-in will be available after authentication is connected.
        </p>
      </div>

      <div className="border-t border-border-soft pt-4">
        <p className="mb-2 text-center text-xs text-primary-foreground/80">
          Development preview
        </p>
        <Link
          href="/dashboard"
          className="flex h-11 w-full items-center justify-center rounded-[9px] border border-border bg-surface px-4 text-[13.5px] font-semibold text-foreground transition-colors hover:border-primary hover:text-primary focus-visible:ring-3 focus-visible:ring-primary/30"
        >
          Open dashboard
        </Link>
      </div>
    </form>
  );
}
