"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";

interface DialogProps {
  title: string;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  size?: "default" | "sm" | "md" | "lg" | "xl" | "2xl" | "full";
  className?: string;
  footer?: ReactNode;
}

const focusableSelector =
  "button, [href], input, select, textarea, summary, [tabindex]";

function isVisible(element: HTMLElement): boolean {
  if (element.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
  for (
    let current: HTMLElement | null = element;
    current;
    current = current.parentElement
  ) {
    const style = window.getComputedStyle(current);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      style.visibility === "collapse"
    )
      return false;
    if (current.tagName === "DETAILS" && !current.hasAttribute("open")) {
      const summary = Array.from(current.children).find(
        (child) => child.tagName === "SUMMARY",
      );
      if (!summary?.contains(element)) return false;
    }
  }
  return true;
}

function isTopDialog(dialog: HTMLElement): boolean {
  const dialogs = Array.from(
    document.querySelectorAll<HTMLElement>(
      '[role="dialog"][aria-modal="true"]',
    ),
  ).filter(isVisible);
  return dialogs[dialogs.length - 1] === dialog;
}

function focusableElements(dialog: HTMLElement): HTMLElement[] {
  return Array.from(
    dialog.querySelectorAll<HTMLElement>(focusableSelector),
  ).filter(
    (element) =>
      !element.matches(":disabled") &&
      (element.tabIndex >= 0 ||
        (element.tagName === "SUMMARY" && !element.hasAttribute("tabindex"))) &&
      isVisible(element),
  );
}

const sizeClasses: Record<NonNullable<DialogProps["size"]>, string> = {
  default: "max-w-[560px]",
  sm: "max-w-md",
  md: "max-w-xl",
  lg: "max-w-3xl",
  xl: "max-w-4xl",
  "2xl": "max-w-5xl",
  full: "max-w-[95vw]",
};

export function Dialog({
  title,
  description,
  onClose,
  children,
  size = "default",
  className = "",
  footer,
}: DialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  // Capture the opener before an autoFocus child mounts.
  const [opener] = useState<HTMLElement | null>(() =>
    typeof document === "undefined"
      ? null
      : (document.activeElement as HTMLElement | null),
  );
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previouslyFocused = opener;
    const dialog = dialogRef.current;
    if (
      dialog &&
      isTopDialog(dialog) &&
      !dialog.contains(document.activeElement)
    )
      dialog.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Tab" && event.key !== "Escape") return;
      if (!dialog || event.defaultPrevented || !isTopDialog(dialog)) return;
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = focusableElements(dialog);
      if (!focusable.length) {
        event.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (
        document.activeElement === dialog ||
        !dialog.contains(document.activeElement)
      ) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (previouslyFocused?.isConnected && isVisible(previouslyFocused))
        previouslyFocused.focus();
    };
  }, [opener]);

  return (
    <div
      className="fixed inset-0 z-1000 flex items-center justify-center bg-black/40 p-3 backdrop-blur-[2px] sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={`flex max-h-[94vh] w-full flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_16px_40px_rgba(0,0,0,0.12)] outline-none sm:max-h-[90vh] ${sizeClasses[size]} ${className}`}
      >
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-[22px] sm:py-[18px]">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="m-0 font-body text-[17px] font-bold tracking-[-0.02em] text-foreground"
            >
              {title}
            </h2>
            {description && (
              <div
                id={descriptionId}
                className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-foreground-muted"
              >
                {description}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-border bg-background text-lg leading-none text-muted-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30"
          >
            <X aria-hidden="true" size={16} />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-[22px]">
          {children}
        </div>
        {footer && (
          <footer className="shrink-0 border-t border-border bg-surface/95 px-4 py-3.5 backdrop-blur-xs sm:px-[22px] sm:py-4">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}
