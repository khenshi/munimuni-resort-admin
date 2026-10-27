"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import {
  ActionPill,
  ActionButton,
  StatusBadge,
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
  TruncatedText,
} from "@/components/ui";
import type { RosterEntry, StaffProfile } from "@/lib/hris";
import { rosterEndsNextDay, rosterHours } from "./roster-time";

const HOLD_DELAY = 450;
const MOVE_THRESHOLD = 8;

type PointerPress = {
  element: HTMLDivElement;
  index: number;
  pointerId: number;
  startX: number;
  startY: number;
  timer: number | null;
  active: boolean;
};

export function RosterWeek({
  weekStart,
  entries,
  staff,
  departmentNameByStaffId,
  onRemove,
  onEdit,
  onAdd,
  onMove,
}: {
  weekStart: string;
  entries: RosterEntry[];
  staff: StaffProfile[];
  departmentNameByStaffId?: Record<string, string>;
  onRemove?: (index: number) => void;
  onEdit?: (index: number) => void;
  onAdd?: (staffId: string, date: string) => void;
  onMove?: (index: number, staffId: string, date: string) => void;
}) {
  const dragged = useRef<number | null>(null);
  const press = useRef<PointerPress | null>(null);
  const suppressClick = useRef(false);
  const [target, setTarget] = useState<string | null>(null);
  const clearPointerPress = useCallback((shouldSuppressClick = false) => {
    const current = press.current;
    if (current?.timer !== null && current?.timer !== undefined)
      window.clearTimeout(current.timer);
    if (
      current?.active &&
      current.element.hasPointerCapture?.(current.pointerId)
    )
      current.element.releasePointerCapture(current.pointerId);
    press.current = null;
    setTarget(null);
    if (shouldSuppressClick) {
      suppressClick.current = true;
      window.setTimeout(() => {
        suppressClick.current = false;
      });
    }
  }, []);
  function findDropTarget(clientX: number, clientY: number) {
    if (!onMove) return null;
    const cell = document
      .elementFromPoint?.(clientX, clientY)
      ?.closest<HTMLElement>("[data-staff-id][data-date]");
    const staffId = cell?.dataset.staffId;
    const date = cell?.dataset.date;
    if (!cell || !staffId || !date) return null;
    if (
      !staff.some((person) => person.id === staffId) ||
      entries.some((entry) => entry.staffId === staffId && entry.date === date)
    )
      return null;
    return { cellKey: `${staffId}:${date}`, staffId, date };
  }
  useEffect(() => {
    function cancelUnactivatedPointer(event: PointerEvent) {
      const current = press.current;
      if (current?.pointerId !== event.pointerId || current.active) return;
      clearPointerPress();
    }
    function cancelWithEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || !press.current?.active) return;
      event.preventDefault();
      clearPointerPress(true);
      dragged.current = null;
    }
    window.addEventListener("pointerup", cancelUnactivatedPointer);
    window.addEventListener("pointercancel", cancelUnactivatedPointer);
    window.addEventListener("keydown", cancelWithEscape);
    return () => {
      window.removeEventListener("pointerup", cancelUnactivatedPointer);
      window.removeEventListener("pointercancel", cancelUnactivatedPointer);
      window.removeEventListener("keydown", cancelWithEscape);
      clearPointerPress();
    };
  }, [clearPointerPress]);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(`${weekStart}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + index);
    return {
      date: date.toISOString().slice(0, 10),
      label: date.toLocaleDateString("en-PH", {
        timeZone: "UTC",
        weekday: "short",
      }),
      day: date.toLocaleDateString("en-PH", {
        timeZone: "UTC",
        month: "short",
        day: "numeric",
      }),
    };
  });
  const staffIds = [
    ...new Set([
      ...staff.map((person) => person.id),
      ...entries.map((entry) => entry.staffId),
    ]),
  ];
  return (
    <div
      className="min-w-0 rounded-lg border border-border focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30"
      role="region"
      aria-label="Weekly roster"
      tabIndex={0}
    >
      <Table
        label="Weekly roster"
        minWidth={1120}
        columns={[{ width: 190 }, {}, {}, {}, {}, {}, {}, {}]}
      >
        <caption className="sr-only">
          Roster for the week of {weekStart}.
          {onEdit || onMove || onAdd
            ? " Edit a duty to change its staff member or date. Shifts can also be dragged into an empty day."
            : " This view is read-only."}
        </caption>
        <TableHeader>
          <TableRow>
            <TableHead sticky="left" scope="col">
              Staff
            </TableHead>
            {days.map((day) => (
              <TableHead key={day.date} scope="col" className="border-l">
                <span className="block font-semibold text-foreground-soft">
                  {day.label}
                </span>
                <span className="mt-0.5 block font-normal">{day.day}</span>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {staffIds.length ? (
            staffIds.map((staffId) => {
              const person = staff.find((item) => item.id === staffId);
              const name = person
                ? `${person.firstName} ${person.lastName}`
                : staffId;
              const departmentName = departmentNameByStaffId?.[staffId];
              return (
                <TableRow key={staffId}>
                  <TableHead
                    sticky="left"
                    scope="row"
                    className="align-top font-medium"
                  >
                    <TruncatedText>{name}</TruncatedText>{" "}
                    {(person || departmentName) && (
                      <span className="mt-1 block text-xs font-normal text-muted-foreground">
                        <TruncatedText>
                          {person?.employeeNumber}
                          {person?.employeeNumber && departmentName
                            ? " · "
                            : ""}
                          {departmentName}
                        </TruncatedText>
                      </span>
                    )}
                  </TableHead>
                  {days.map((day) => {
                    const duties = entries.flatMap((entry, index) =>
                      entry.staffId === staffId && entry.date === day.date
                        ? [{ entry, index }]
                        : [],
                    );
                    const cellKey = `${staffId}:${day.date}`;
                    const canDrop = Boolean(onMove && person && !duties.length);
                    return (
                      <TableCell
                        key={day.date}
                        data-staff-id={staffId}
                        data-date={day.date}
                        className={`border-l align-top ${target === cellKey ? "bg-primary-soft ring-2 ring-primary/30 ring-inset" : ""}`}
                        onDragOver={(event) => {
                          if (canDrop && dragged.current !== null) {
                            event.preventDefault();
                            event.dataTransfer.dropEffect = "move";
                            setTarget(cellKey);
                          }
                        }}
                        onDragLeave={(event) => {
                          if (
                            !event.currentTarget.contains(
                              event.relatedTarget as Node | null,
                            )
                          )
                            setTarget(null);
                        }}
                        onDrop={(event) => {
                          event.preventDefault();
                          const index = dragged.current;
                          dragged.current = null;
                          setTarget(null);
                          if (canDrop && index !== null)
                            onMove?.(index, staffId, day.date);
                        }}
                      >
                        {duties.length ? (
                          <div className="grid gap-2">
                            {duties.map(({ entry, index }) => {
                              const label = `${entry.kind === "DAY_OFF" ? "day off" : "shift"} for ${name} on ${day.date}`;
                              return (
                                <div
                                  key={index}
                                  draggable={Boolean(onMove)}
                                  role={onEdit ? "button" : undefined}
                                  tabIndex={onEdit ? 0 : undefined}
                                  aria-label={onEdit ? label : undefined}
                                  title={onMove ? "Hold to move" : undefined}
                                  onClick={(event) => {
                                    if (suppressClick.current) {
                                      suppressClick.current = false;
                                      return;
                                    }
                                    if (
                                      (event.target as HTMLElement).closest(
                                        "button, a, [role='menu']",
                                      )
                                    )
                                      return;
                                    onEdit?.(index);
                                  }}
                                  onKeyDown={(event) => {
                                    if (
                                      event.target !== event.currentTarget ||
                                      (event.key !== "Enter" &&
                                        event.key !== " ")
                                    )
                                      return;
                                    event.preventDefault();
                                    onEdit?.(index);
                                  }}
                                  onPointerDown={(event) => {
                                    if (
                                      !onMove ||
                                      event.pointerType === "mouse" ||
                                      !event.isPrimary ||
                                      event.button !== 0 ||
                                      (event.target as HTMLElement).closest(
                                        "button, a, [role='menu']",
                                      )
                                    )
                                      return;
                                    clearPointerPress();
                                    const element = event.currentTarget;
                                    const timer = window.setTimeout(() => {
                                      const current = press.current;
                                      if (
                                        !current ||
                                        current.pointerId !== event.pointerId
                                      )
                                        return;
                                      current.active = true;
                                      dragged.current = index;
                                      element.setPointerCapture?.(
                                        event.pointerId,
                                      );
                                    }, HOLD_DELAY);
                                    press.current = {
                                      element,
                                      index,
                                      pointerId: event.pointerId,
                                      startX: event.clientX,
                                      startY: event.clientY,
                                      timer,
                                      active: false,
                                    };
                                  }}
                                  onPointerMove={(event) => {
                                    const current = press.current;
                                    if (
                                      !current ||
                                      current.pointerId !== event.pointerId
                                    )
                                      return;
                                    if (!current.active) {
                                      if (
                                        Math.hypot(
                                          event.clientX - current.startX,
                                          event.clientY - current.startY,
                                        ) > MOVE_THRESHOLD
                                      ) {
                                        clearPointerPress(true);
                                      }
                                      return;
                                    }
                                    event.preventDefault();
                                    const drop = findDropTarget(
                                      event.clientX,
                                      event.clientY,
                                    );
                                    setTarget(drop?.cellKey ?? null);
                                  }}
                                  onPointerUp={(event) => {
                                    const current = press.current;
                                    if (
                                      !current ||
                                      current.pointerId !== event.pointerId
                                    )
                                      return;
                                    if (!current.active) {
                                      clearPointerPress();
                                      return;
                                    }
                                    event.preventDefault();
                                    const drop = findDropTarget(
                                      event.clientX,
                                      event.clientY,
                                    );
                                    clearPointerPress(true);
                                    dragged.current = null;
                                    if (drop)
                                      onMove?.(index, drop.staffId, drop.date);
                                  }}
                                  onPointerCancel={() => {
                                    const wasPointerMove = press.current?.active;
                                    clearPointerPress(true);
                                    if (wasPointerMove) dragged.current = null;
                                  }}
                                  onDragStart={(event) => {
                                    if (
                                      !onMove ||
                                      (event.target as HTMLElement).closest(
                                        "button, a, [role='menu']",
                                      )
                                    ) {
                                      event.preventDefault();
                                      return;
                                    }
                                    clearPointerPress(true);
                                    dragged.current = index;
                                    event.dataTransfer.effectAllowed = "move";
                                    event.dataTransfer.setData(
                                      "application/x-munimuni-roster-entry",
                                      String(index),
                                    );
                                  }}
                                  onDragEnd={() => {
                                    dragged.current = null;
                                    clearPointerPress(true);
                                  }}
                                  className={`min-w-0 rounded-lg border border-border-soft bg-background p-2 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30 ${onMove ? "cursor-grab touch-auto select-none active:cursor-grabbing" : ""}`}
                                >
                                  <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-1">
                                    {entry.kind === "DAY_OFF" ? (
                                      <StatusBadge>Day off</StatusBadge>
                                    ) : (
                                      <p className="min-w-0 break-words text-xs font-semibold leading-4 tabular-nums">
                                        {rosterHours(entry)}
                                      </p>
                                    )}
                                    {(onEdit || onRemove) && (
                                      <div className="shrink-0 [&_button[aria-haspopup=menu]]:h-6 [&_button[aria-haspopup=menu]]:w-6 [&_button[aria-haspopup=menu]]:border-transparent [&_button[aria-haspopup=menu]]:bg-transparent">
                                        <ActionPill menuOnly name={label}>
                                          {onEdit && (
                                            <ActionButton
                                              action="edit"
                                              aria-label={`Edit ${entry.kind === "DAY_OFF" ? "day off" : "shift"} for ${name} on ${day.date}`}
                                              onClick={() => onEdit(index)}
                                            >
                                              Edit
                                            </ActionButton>
                                          )}
                                          {onRemove && (
                                            <ActionButton
                                              action="remove"
                                              aria-label={`Delete ${entry.kind === "DAY_OFF" ? "day off" : "shift"} for ${name} on ${day.date}`}
                                              onClick={() => onRemove(index)}
                                            >
                                              Delete
                                            </ActionButton>
                                          )}
                                        </ActionPill>
                                      </div>
                                    )}
                                  </div>
                                  {rosterEndsNextDay(entry) && (
                                    <p className="mt-1 text-[11px] text-muted-foreground">
                                      Ends next day
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        ) : onAdd && person ? (
                          <button
                            type="button"
                            onClick={() => onAdd(staffId, day.date)}
                            aria-label={`Add duty for ${name} on ${day.date}`}
                            className="flex min-h-14 w-full cursor-pointer items-center justify-center rounded-lg text-muted-foreground/60 transition-[background,color] duration-150 hover:bg-primary-soft hover:text-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30"
                          >
                            <Plus size={14} aria-hidden="true" />
                          </button>
                        ) : (
                          <span
                            className="block px-1 py-2 text-muted-foreground"
                            aria-label="No draft entry"
                          >
                            —
                          </span>
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              );
            })
          ) : (
            <TableRow>
              <TableCell
                colSpan={8}
                className="py-10 text-center text-muted-foreground"
              >
                No active staff
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
