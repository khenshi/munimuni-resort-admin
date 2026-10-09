"use client";

import {
  Children,
  Fragment,
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
  type KeyboardEvent,
  type ComponentProps,
} from "react";
import { createPortal } from "react-dom";
import { Ellipsis } from "lucide-react";
import { ActionButton } from "./action-button";
import { Button } from "./button";

import { ActionAppearance } from "./action-appearance";

// Flatten only explicit fragments; callers own permissions and action callbacks.
function controls(
  children: ReactNode,
  prefix = "",
): ReactElement<
  ComponentProps<typeof Button> & { action?: string; iconOnly?: boolean }
>[] {
  return Children.toArray(children).flatMap((child) => {
    if (
      !isValidElement<
        ComponentProps<typeof Button> & {
          action?: string;
          iconOnly?: boolean;
          children?: ReactNode;
        }
      >(child)
    )
      return [];
    const key = `${prefix}/${child.key}`;
    return child.type === Fragment
      ? controls(child.props.children, key)
      : [cloneElement(child, { key })];
  });
}

export function ActionPill({
  children,
  name = "record",
  menuOnly = false,
}: {
  children: ReactNode;
  name?: string;
  menuOnly?: boolean;
}) {
  const items = controls(children);
  const primary = items.filter(
    (item) =>
      !menuOnly &&
      (items.length <= 3 ||
        ["view", "details", "edit", "review"].includes(
          item.props.action ?? "",
        )),
  );
  const secondary = items.filter((item) => !primary.includes(item));
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const firstFocus = useRef(0);
  const [position, setPosition] = useState<{
    left: number;
    top: number;
  } | null>(null);
  const enabled = () => [
    ...(menu.current?.querySelectorAll<HTMLButtonElement>(
      "[role=menuitem]:not(:disabled)",
    ) ?? []),
  ];
  function close() {
    setPosition(null);
    trigger.current?.focus();
  }
  function open(last = false) {
    const rect = trigger.current?.getBoundingClientRect();
    if (!rect) return;
    firstFocus.current = last ? -1 : 0;
    const height = secondary.length * 40 + 10;
    setPosition({
      left: Math.max(8, Math.min(rect.right - 192, window.innerWidth - 200)),
      top:
        rect.bottom + height + 6 <= window.innerHeight
          ? rect.bottom + 6
          : Math.max(8, rect.top - height - 6),
    });
  }
  useEffect(() => {
    if (!position) return;
    if (!secondary.length) {
      setPosition(null);
      return;
    }
    const list = enabled();
    const initial = list[firstFocus.current < 0 ? list.length - 1 : 0];
    if (initial) initial.focus();
    else menu.current?.focus();
    const outside = (event: PointerEvent) => {
      if (
        !menu.current?.contains(event.target as Node) &&
        !trigger.current?.contains(event.target as Node)
      )
        setPosition(null);
    };
    const dismiss = () => {
      if (menu.current?.contains(document.activeElement))
        trigger.current?.focus();
      setPosition(null);
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
    };
  }, [position, secondary.length]);
  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    const list = enabled();
    const index = list.indexOf(document.activeElement as HTMLButtonElement);
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const next =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? list.length - 1
            : (index + (event.key === "ArrowDown" ? 1 : -1) + list.length) %
              list.length;
      list[next]?.focus();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === "Tab") close();
  }
  if (!items.length) return null;
  const grouped = primary.length + Number(secondary.length > 0) > 1;
  return (
    <div
      role="group"
      aria-label={`Actions for ${name}`}
      className={
        grouped
          ? "inline-flex w-fit shrink-0 items-center rounded-full border border-border bg-surface p-0.5"
          : "inline-flex w-fit shrink-0 items-center"
      }
    >
      <ActionAppearance.Provider value={grouped ? "segment" : "standalone"}>
        {primary.map((item) =>
          item.type === ActionButton
            ? cloneElement(item, {
                iconOnly: true,
              })
            : item,
        )}
      </ActionAppearance.Provider>
      {secondary.length > 0 && (
        <>
          {primary.length > 0 && (
            <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-border" />
          )}
          <Button
            ref={trigger}
            variant={grouped ? "action-segment" : "action-neutral"}
            size="icon"
            aria-label={`More actions for ${name}`}
            title="More actions"
            aria-haspopup="menu"
            aria-expanded={Boolean(position)}
            aria-controls={position ? id : undefined}
            onClick={() => (position ? close() : open())}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                open(event.key === "ArrowUp");
              }
            }}
          >
            <Ellipsis
              size={18}
              aria-hidden="true"
              className="text-foreground-soft"
            />
          </Button>
        </>
      )}
      {position &&
        secondary.length > 0 &&
        createPortal(
          <div
            ref={menu}
            id={id}
            role="menu"
            tabIndex={-1}
            aria-label={`More actions for ${name}`}
            onKeyDown={navigate}
            style={position}
            className="fixed z-1100 max-h-[calc(100dvh-16px)] w-48 overflow-y-auto rounded-xl border border-border bg-surface p-1 shadow-lg"
          >
            <ActionAppearance.Provider value="menu">
              {secondary.map((item) =>
                cloneElement(item, {
                  role: "menuitem",
                  tabIndex: -1,
                  className: "",
                  ...(item.type === ActionButton
                    ? {}
                    : { variant: "action-menu" as const, size: "sm" as const }),
                  onClick: (event) => {
                    close();
                    item.props.onClick?.(event);
                  },
                }),
              )}
            </ActionAppearance.Provider>
          </div>,
          document.body,
        )}
    </div>
  );
}
