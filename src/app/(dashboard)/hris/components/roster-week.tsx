import { Button, StatusBadge } from "@/components/ui";
import type { RosterEntry, StaffProfile } from "@/lib/hris";
import { rosterHours, rosterEndsNextDay } from "./roster-time";

export function RosterWeek({
  weekStart,
  entries,
  staff,
  onRemove,
}: {
  weekStart: string;
  entries: RosterEntry[];
  staff: StaffProfile[];
  onRemove?: (index: number) => void;
}) {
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
    <div>
      <p className="mb-3 text-xs text-muted-foreground">
        Manila time · A dash means no entry in this draft.
        <span className="ml-1 lg:hidden">Scroll to see the full week.</span>
      </p>
      <div
        className="overflow-x-auto rounded-lg border border-border focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30"
        role="region"
        aria-label="Weekly roster"
        tabIndex={0}
      >
        <table className="w-full min-w-260 table-fixed text-left text-sm">
          <caption className="sr-only">
            Roster for the week of {weekStart}
          </caption>
          <thead>
            <tr className="border-b border-border text-xs text-muted-foreground">
              <th scope="col" className="w-44 px-3 py-3">
                Staff
              </th>
              {days.map((day) => (
                <th
                  key={day.date}
                  scope="col"
                  className="border-l border-border-soft px-3 py-3"
                >
                  <span className="block font-semibold text-foreground-soft">
                    {day.label}
                  </span>{" "}
                  <span className="mt-0.5 block font-normal">{day.day}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {staffIds.map((staffId) => {
              const person = staff.find((item) => item.id === staffId);
              const name = person
                ? `${person.firstName} ${person.lastName}`
                : staffId;
              return (
                <tr
                  key={staffId}
                  className="border-b border-border-soft last:border-0"
                >
                  <th scope="row" className="px-3 py-4 align-top font-medium">
                    <span className="block wrap-anywhere">{name}</span>{" "}
                    {person && (
                      <span className="mt-1 block text-xs font-normal text-muted-foreground">
                        {person.employeeNumber}
                      </span>
                    )}
                  </th>
                  {days.map((day) => {
                    const duties = entries.flatMap((entry, index) =>
                      entry.staffId === staffId && entry.date === day.date
                        ? [{ entry, index }]
                        : [],
                    );
                    return (
                      <td
                        key={day.date}
                        className="border-l border-border-soft px-2 py-3 align-top"
                      >
                        {duties.length ? (
                          <div className="grid gap-2">
                            {duties.map(({ entry, index }) => (
                              <div
                                key={index}
                                className="rounded-lg bg-background p-2"
                              >
                                {entry.kind === "DAY_OFF" ? (
                                  <StatusBadge>Day off</StatusBadge>
                                ) : (
                                  <>
                                    <p className="text-xs font-semibold tabular-nums">
                                      {rosterHours(entry)}
                                    </p>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                      Shift
                                      {rosterEndsNextDay(entry)
                                        ? " · Next day"
                                        : ""}
                                    </p>
                                  </>
                                )}
                                {onRemove && (
                                  <Button
                                    size="sm"
                                    variant="link"
                                    className="mt-2"
                                    aria-label={`Remove ${entry.kind === "DAY_OFF" ? "day off" : "shift"} for ${name} on ${day.date}`}
                                    onClick={() => onRemove(index)}
                                  >
                                    Remove
                                  </Button>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span
                            className="block px-1 py-2 text-muted-foreground"
                            aria-label="No draft entry"
                          >
                            —
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
