"use client";

import { useEffect, useId, useRef, useState, type ComponentProps } from "react";
import { createPortal } from "react-dom";
import {
  Copy,
  CircleCheck,
  Package,
  UserRound,
  CircleX,
  Ban,
  ClipboardClock,
  ClipboardPen,
  CircleMinus,
  Eye,
  FilePenLine,
  Pencil,
  RefreshCw,
  Undo2,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "./button";
import { useActionAppearance } from "./action-appearance";

const actions = {
  refund: { icon: Undo2, label: "Refund", color: "text-destructive" },
  details: { icon: Eye, label: "Details", color: "text-primary" },
  view: { icon: Eye, label: "View", color: "text-primary" },
  edit: { icon: Pencil, label: "Edit", color: "text-foreground" },
  amend: { icon: FilePenLine, label: "Amend", color: "text-foreground" },
  revisionHold: {
    icon: ClipboardClock,
    label: "Revision hold",
    color: "text-foreground",
  },
  activate: { icon: CircleCheck, label: "Activate", color: "text-success" },
  deactivate: {
    icon: CircleMinus,
    label: "Deactivate",
    color: "text-destructive",
  },
  status: {
    icon: RefreshCw,
    label: "Change status",
    color: "text-foreground-soft",
  },
  duplicate: { icon: Copy, label: "Duplicate", color: "text-foreground-soft" },
  stock: { icon: Package, label: "Set stock", color: "text-foreground-soft" },
  account: { icon: UserRound, label: "Account", color: "text-foreground-soft" },
  end: { icon: CircleMinus, label: "End", color: "text-destructive" },
  rehire: { icon: CircleCheck, label: "Rehire", color: "text-success" },
  approve: { icon: CircleCheck, label: "Approve", color: "text-success" },
  reject: { icon: CircleX, label: "Reject", color: "text-destructive" },
  reopen: { icon: CircleX, label: "Reopen dates", color: "text-destructive" },
  cancelBooking: {
    icon: CircleX,
    label: "Cancel booking",
    color: "text-destructive",
  },
  cancel: { icon: Ban, label: "Cancel", color: "text-destructive" },
  remove: { icon: Trash2, label: "Remove", color: "text-destructive" },
  record: { icon: ClipboardPen, label: "Record", color: "text-primary" },
  correction: {
    icon: Pencil,
    label: "Request correction",
    color: "text-destructive",
  },
  review: { icon: Eye, label: "Review", color: "text-primary" },
  delete: { icon: Trash2, label: "Delete", color: "text-destructive" },
  upload: { icon: Upload, label: "Upload QR", color: "text-primary" },
} as const;

export function ActionButton({
  action,
  iconOnly = [
    "details",
    "view",
    "edit",
    "amend",
    "revisionHold",
    "review",
  ].includes(action),
  children,
  className = "",
  ...props
}: Omit<ComponentProps<typeof Button>, "variant" | "ref"> & {
  action: keyof typeof actions;
  iconOnly?: boolean;
}) {
  const { icon: Icon, label, color } = actions[action];
  const appearance = useActionAppearance();
  const compact = appearance !== "menu" && iconOnly;
  const id = useId();
  const ref = useRef<HTMLButtonElement>(null);
  const [position, setPosition] = useState<{
    left: number;
    top: number;
  } | null>(null);
  useEffect(() => {
    if (!position) return;
    const dismiss = () => setPosition(null);
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    return () => {
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
    };
  }, [position]);
  function reveal() {
    if (!compact || props.disabled || props.loading) return;
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    setPosition({
      left: Math.max(8, Math.min(rect.left, window.innerWidth - 128)),
      top:
        rect.bottom + 38 < window.innerHeight
          ? rect.bottom + 6
          : Math.max(8, rect.top - 34),
    });
  }
  // Button remains the source of focus, loading and disabled behavior.
  return (
    <>
      <Button
        {...props}
        ref={ref}
        variant={
          appearance === "menu"
            ? "action-menu"
            : appearance === "segment"
              ? "action-segment"
              : "action-neutral"
        }
        size={compact ? "icon" : (props.size ?? "sm")}
        className={appearance === "standalone" ? className : ""}
        aria-label={
          compact
            ? (props["aria-label"] ??
              (typeof children === "string" ? children : label))
            : props["aria-label"]
        }
        aria-describedby={position ? id : props["aria-describedby"]}
        onPointerEnter={(event) => {
          reveal();
          props.onPointerEnter?.(event);
        }}
        onPointerLeave={(event) => {
          setPosition(null);
          props.onPointerLeave?.(event);
        }}
        onFocus={(event) => {
          reveal();
          props.onFocus?.(event);
        }}
        onBlur={(event) => {
          setPosition(null);
          props.onBlur?.(event);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && position) {
            event.stopPropagation();
            setPosition(null);
          }
          props.onKeyDown?.(event);
        }}
      >
        <Icon
          size={17}
          strokeWidth={1.75}
          aria-hidden="true"
          className={color}
        />
        {!compact && (children ?? label)}
      </Button>
      {position &&
        createPortal(
          <span
            id={id}
            role="tooltip"
            style={position}
            className="pointer-events-none fixed z-1100 max-w-48 rounded-md border border-border bg-surface px-2 py-1 text-xs text-foreground shadow-sm"
          >
            {typeof children === "string" ? children : label}
          </span>,
          document.body,
        )}
    </>
  );
}
