"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Preserve full text; reveal it on hover, keyboard focus or tap only if clipped. */
export function TruncatedText({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const tooltipRef = useRef<HTMLSpanElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const id = useId();
  const [clipped, setClipped] = useState(false);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [position, setPosition] = useState({ left: 0, top: 0, width: 0 });

  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    [],
  );

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const measure = () => {
      const content = root.firstElementChild as HTMLElement | null;
      setClipped(Boolean(content && content.scrollWidth > content.clientWidth));
      setText(content?.textContent ?? "");
      setOpen(false);
    };
    measure();
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(measure)
        : null;
    observer?.observe(root);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [children]);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => {
      if (
        !(event.target instanceof Node) ||
        !tooltipRef.current?.contains(event.target)
      )
        setOpen(false);
    };
    const outside = (event: PointerEvent) => {
      if (
        !ref.current?.contains(event.target as Node) &&
        !tooltipRef.current?.contains(event.target as Node)
      )
        setOpen(false);
    };
    window.addEventListener("scroll", dismiss, true);
    document.addEventListener("pointerdown", outside);
    return () => {
      window.removeEventListener("scroll", dismiss, true);
      document.removeEventListener("pointerdown", outside);
    };
  }, [open]);

  function reveal() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(320, window.innerWidth - 16);
    setPosition({
      left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
      top:
        rect.bottom + 6 > window.innerHeight - 200
          ? Math.max(8, rect.top - 206)
          : rect.bottom + 6,
      width,
    });
    setOpen(true);
  }

  function closeSoon() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => {
      if (!ref.current?.contains(document.activeElement)) setOpen(false);
    }, 150);
  }

  return (
    <span ref={ref} className={`block min-w-0 max-w-full ${className}`}>
      {clipped ? (
        <button
          type="button"
          aria-describedby={open ? id : undefined}
          onPointerEnter={reveal}
          onPointerLeave={closeSoon}
          onFocus={reveal}
          onBlur={closeSoon}
          onClick={reveal}
          onKeyDown={(event) => {
            if (event.key === "Escape" && open) {
              event.preventDefault();
              event.stopPropagation();
              setOpen(false);
            }
          }}
          className="block w-full cursor-help truncate rounded-sm text-left focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30"
          style={{ font: "inherit" }}
        >
          {children}
        </button>
      ) : (
        <span className="block truncate">{children}</span>
      )}
      {open &&
        clipped &&
        createPortal(
          <span
            ref={tooltipRef}
            id={id}
            role="tooltip"
            onPointerEnter={() => {
              if (closeTimer.current) clearTimeout(closeTimer.current);
            }}
            onPointerLeave={closeSoon}
            style={position}
            className="fixed z-1100 max-h-48 overflow-y-auto rounded-lg border border-border bg-surface p-3 text-sm break-words whitespace-normal text-foreground shadow-lg"
          >
            {text}
          </span>,
          document.body,
        )}
    </span>
  );
}
