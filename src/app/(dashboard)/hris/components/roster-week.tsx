"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import {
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
import { manilaToday } from "./hris-filter-controls";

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
  onEdit,
  onAdd,
  onMove,
  canMoveTo,
}: {
  weekStart: string;
  entries: RosterEntry[];
  staff: StaffProfile[];
  departmentNameByStaffId?: Record<string, string>;
  onEdit?: (index: number) => void;
  onAdd?: (staffId: string, date: string) => void;
  onMove?: (index: number, staffId: string, date: string) => void;
  canMoveTo?: (index: number, staffId: string) => boolean;
}) {
  const [today, setToday] = useState(manilaToday);
  useEffect(() => {
    const timer = window.setInterval(() => setToday(manilaToday()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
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
      entries.some(
        (entry) => entry.staffId === staffId && entry.date === date,
      ) ||
      (dragged.current !== null &&
        canMoveTo &&
        !canMoveTo(dragged.current, staffId))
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
      aria-label="Weekly schedule"
      tabIndex={0}
    >
      <Table
        label="Weekly schedule"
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
              <TableHead
                key={day.date}
                scope="col"
                aria-current={day.date === today ? "date" : undefined}
                className={`border-l ${day.date === today ? "bg-primary-soft!" : ""}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-semibold ${day.date === today ? "text-primary" : "text-foreground-soft"}`}
                  >
                    {day.label}
                  </span>
                  {day.date === today && (
                    <span className="rounded-full border border-primary/15 bg-surface px-2 py-0.5 text-[10px] font-semibold text-primary">
                      Today
                    </span>
                  )}
                </div>
                <span className="mt-1 block text-xs font-normal text-muted-foreground">
                  {day.day}
                </span>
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
                    const canDrop = () =>
                      Boolean(
                        onMove &&
                        person &&
                        !duties.length &&
                        (dragged.current === null ||
                          !canMoveTo ||
                          canMoveTo(dragged.current, staffId)),
                      );
                    return (
                      <TableCell
                        key={day.date}
                        data-staff-id={staffId}
                        data-date={day.date}
                        className={`h-24 border-l align-top ${target === cellKey ? "bg-primary-soft ring-2 ring-primary/30 ring-inset" : day.date === today ? "bg-primary-soft" : ""}`}
                        onDragOver={(event) => {
                          if (canDrop() && dragged.current !== null) {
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
                          const allowed = canDrop();
                          const index = dragged.current;
                          dragged.current = null;
                          setTarget(null);
                          if (allowed && index !== null)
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
                                    const wasPointerMove =
                                      press.current?.active;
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
                                  className={`w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-left shadow-[0_1px_2px_rgba(0,0,0,0.04)] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30 ${entry.kind === "SHIFT" ? "border-l-2 border-l-primary/50" : ""} ${onEdit ? "transition-[border-color,box-shadow] duration-150 hover:border-primary/40 hover:shadow-sm motion-reduce:transition-none" : ""} ${onMove ? "cursor-grab touch-auto select-none active:cursor-grabbing" : ""}`}
                                >
                                  <div className="min-w-0">
                                    {entry.kind === "DAY_OFF" ? (
                                      <StatusBadge>Day off</StatusBadge>
                                    ) : (
                                      <div className="space-y-1">
                                        <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                                          Shift
                                        </p>
                                        <p className="whitespace-nowrap text-xs font-semibold leading-4 tabular-nums text-foreground">
                                          {rosterHours(entry)}
                                        </p>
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
                            className="flex min-h-16 w-full cursor-pointer items-center justify-center rounded-lg border border-dashed border-transparent text-muted-foreground/50 transition-[background,border-color,color] duration-150 hover:border-primary/25 hover:bg-surface/70 hover:text-primary focus-visible:border-primary/25 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30 motion-reduce:transition-none"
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
