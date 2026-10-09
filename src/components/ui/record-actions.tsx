"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Menu } from "lucide-react";
import { Button } from "./button";

export function RecordActions({
  name,
  canUpdate,
  onDetails,
  onEdit,
  onStatus,
}: {
  name: string;
  canUpdate: boolean;
  onDetails: () => void;
  onEdit: () => void;
  onStatus: () => void;
}) {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const initialFocus = useRef(0);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ left: 0, top: 0 });

  useEffect(() => {
    if (!open) return;
    menuRef.current
      ?.querySelectorAll<HTMLButtonElement>("[role=menuitem]")
      [initialFocus.current]?.focus();
    const outside = (event: PointerEvent) => {
      if (
        !menuRef.current?.contains(event.target as Node) &&
        !triggerRef.current?.contains(event.target as Node)
      )
        setOpen(false);
    };
    const dismiss = () => {
      if (menuRef.current?.contains(document.activeElement))
        triggerRef.current?.focus();
      setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
    };
  }, [open]);

  function show(index = 0) {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    initialFocus.current = index;
    setPosition({
      left: Math.max(8, Math.min(rect.right - 176, window.innerWidth - 184)),
      top:
        rect.bottom + 100 <= window.innerHeight
          ? rect.bottom + 4
          : Math.max(8, rect.top - 100),
    });
    setOpen(true);
  }
  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }
  function choose(action: () => void) {
    close();
    action();
  }
  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    const items = [
      ...(menuRef.current?.querySelectorAll<HTMLButtonElement>(
        "[role=menuitem]",
      ) ?? []),
    ];
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const next =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? items.length - 1
            : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) %
              items.length;
      items[next]?.focus();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === "Tab") close();
  }

  return (
    <div className="flex flex-nowrap items-center gap-2">
      <Button size="sm" variant="secondary" onClick={onDetails}>
        Details
      </Button>
      {canUpdate && (
        <>
          <div className="hidden items-center gap-2 sm:flex">
            <Button size="sm" variant="secondary" onClick={onEdit}>
              Edit
            </Button>
            <Button size="sm" variant="secondary" onClick={onStatus}>
              Change status
            </Button>
          </div>
          <button
            ref={triggerRef}
            type="button"
            aria-label={`More actions for ${name}`}
            aria-haspopup="menu"
            aria-expanded={open}
            aria-controls={open ? id : undefined}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] border border-border bg-surface text-foreground hover:border-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30 sm:hidden"
            onClick={() => (open ? close() : show())}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                show(event.key === "ArrowUp" ? 1 : 0);
              }
            }}
          >
            <Menu size={16} aria-hidden="true" />
          </button>
        </>
      )}
      {open &&
        canUpdate &&
        createPortal(
          <div
            ref={menuRef}
            id={id}
            role="menu"
            aria-label={`Actions for ${name}`}
            onKeyDown={navigate}
            style={position}
            className="fixed z-1100 w-44 rounded-lg border border-border bg-surface p-1 shadow-lg"
          >
            <button
              role="menuitem"
              type="button"
              className="block w-full rounded-md px-3 py-2 text-left text-sm text-foreground hover:bg-background focus:bg-background focus:outline-none"
              onClick={() => choose(onEdit)}
            >
              Edit
            </button>
            <button
              role="menuitem"
              type="button"
              className="block w-full rounded-md px-3 py-2 text-left text-sm text-foreground hover:bg-background focus:bg-background focus:outline-none"
              onClick={() => choose(onStatus)}
            >
              Change status
            </button>
          </div>,
          document.body,
        )}
    </div>
  );
}
