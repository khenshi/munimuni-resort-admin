"use client";

import { useRef, useState } from "react";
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
import { rosterHours, rosterEndsNextDay } from "./roster-time";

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
  const [target, setTarget] = useState<string | null>(null);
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
                            {duties.map(({ entry, index }) => (
                              <div
                                key={index}
                                draggable={Boolean(onMove)}
                                title={onMove ? "Drag to move" : undefined}
                                onDragStart={(event) => {
                                  if (!onMove) return;
                                  dragged.current = index;
                                  event.dataTransfer.effectAllowed = "move";
                                  event.dataTransfer.setData(
                                    "application/x-munimuni-roster-entry",
                                    String(index),
                                  );
                                }}
                                onDragEnd={() => {
                                  dragged.current = null;
                                  setTarget(null);
                                }}
                                className={`rounded-lg border border-border-soft bg-background p-2 ${onMove ? "cursor-grab active:cursor-grabbing" : ""}`}
                              >
                                <div className="flex items-start justify-between gap-1">
                                  {entry.kind === "DAY_OFF" ? (
                                    <StatusBadge>Day off</StatusBadge>
                                  ) : (
                                    <p className="whitespace-nowrap text-xs font-semibold tabular-nums">
                                      {rosterHours(entry)}
                                    </p>
                                  )}
                                  {(onEdit || onRemove) && (
                                    <div className="shrink-0 [&_button[aria-haspopup=menu]]:h-6 [&_button[aria-haspopup=menu]]:w-6 [&_button[aria-haspopup=menu]]:border-transparent [&_button[aria-haspopup=menu]]:bg-transparent">
                                      <ActionPill
                                        menuOnly
                                        name={`${entry.kind === "DAY_OFF" ? "day off" : "shift"} for ${name} on ${day.date}`}
                                      >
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
                            ))}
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
