"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Menu, UserRound } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button, Dialog, Field, Input, ThemeToggle } from "@/components/ui";
import { getValidationErrorMessage, ApiRequestError } from "@/lib/api";
import { NotificationsMenu } from "./notifications-menu";

interface TopbarProps {
  todayLabel: string;
  onMenuClick: () => void;
}

export function Topbar({ todayLabel, onMenuClick }: TopbarProps) {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logout();
    } catch {
      // The provider still clears local authentication state on logout failure.
    } finally {
      router.replace("/login");
    }
  }

  const name = user ? `${user.firstName} ${user.lastName}` : "Staff account";

  return (
    <header className="flex h-15 shrink-0 items-center justify-between gap-4 border-b border-border bg-surface px-4 sm:px-7">
      <div className="flex min-w-0 items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={onMenuClick}
          aria-label="Open navigation"
          title="Open navigation"
          className="px-2 md:hidden"
        >
          <Menu aria-hidden="true" className="h-4 w-4" />
        </Button>
        <p className="m-0 truncate text-[13px] font-medium text-muted-foreground">
          {todayLabel}
          <span className="hidden sm:inline">
            <span className="mx-2 text-border">·</span>
            Aundanao, Samal Island
          </span>
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <NotificationsMenu />
        <ThemeToggle />
        <button
          type="button"
          onClick={() => setProfileOpen(true)}
          className="flex cursor-pointer items-center gap-2.5 border-l border-border pl-3 text-left focus-visible:rounded-lg focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30"
          aria-label={`Current user: ${name}${user ? `, ${user.role.replaceAll("_", " ")}` : ""}`}
          title="Edit profile"
        >
          <div className="hidden text-right sm:block">
            <p className="m-0 text-[12.5px] leading-4 font-semibold text-foreground">
              {name}
            </p>
            <p className="m-0 font-accent text-[10.5px] leading-4 font-medium tracking-[0.08em] text-muted-foreground uppercase">
              {user?.role.replaceAll("_", " ")}
            </p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-primary/20 bg-primary-soft text-primary">
            <UserRound aria-hidden="true" className="h-4.5 w-4.5" />
          </div>
        </button>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleLogout}
          disabled={isLoggingOut}
          aria-label="Sign out"
          title="Sign out"
          className="px-2"
        >
          <LogOut aria-hidden="true" className="h-4 w-4" />
        </Button>
      </div>
      {profileOpen && user && (
        <ProfileDialog onClose={() => setProfileOpen(false)} />
      )}
    </header>
  );
}

function ProfileDialog({ onClose }: { onClose: () => void }) {
  const { user, updateOwnProfile } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!user) return null;
  const currentUser = user;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const firstName = String(data.get("firstName") || "").trim();
    const lastName = String(data.get("lastName") || "").trim();
    const input = {
      ...(firstName !== currentUser.firstName && { firstName }),
      ...(lastName !== currentUser.lastName && { lastName }),
    };
    setError(null);
    setNotice(null);
    setFieldErrors({});
    if (Object.keys(input).length === 0) {
      setError("No profile details were changed.");
      return;
    }
    setSubmitting(true);
    try {
      await updateOwnProfile(input);
      setNotice("Profile updated successfully.");
    } catch (caught: unknown) {
      if (caught instanceof ApiRequestError) {
        const fields = Object.fromEntries(
          (caught.body?.errors ?? [])
            .filter((issue) => typeof issue.path[0] === "string")
            .map((issue) => [
              String(issue.path[0]),
              getValidationErrorMessage(issue),
            ]),
        );
        setFieldErrors(fields);
        if (Object.keys(fields).length === 0) {
          setError(
            caught.requestId
              ? `${caught.message} Request ID: ${caught.requestId}`
              : caught.message,
          );
        }
      } else {
        setError("The profile could not be updated. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog title="Your profile" onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="text-sm text-primary">
            {notice}
          </p>
        )}
        <Field label="First name" required>
          <Input
            name="firstName"
            defaultValue={user.firstName}
            autoComplete="given-name"
            minLength={1}
            maxLength={100}
            required
          />
          <ProfileFieldError message={fieldErrors.firstName} />
        </Field>
        <Field label="Last name" required>
          <Input
            name="lastName"
            defaultValue={user.lastName}
            autoComplete="family-name"
            minLength={1}
            maxLength={100}
            required
          />
          <ProfileFieldError message={fieldErrors.lastName} />
        </Field>
        <Field label="Email">
          <Input value={user.email} disabled />
          <p className="mt-1 text-xs text-muted-foreground">
            Contact an authorized administrator to change your sign-in email.
          </p>
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Close
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Saving…" : "Save profile"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function ProfileFieldError({ message }: { message?: string }) {
  return message ? (
    <span className="mt-1 block text-xs text-destructive">{message}</span>
  ) : null;
}
