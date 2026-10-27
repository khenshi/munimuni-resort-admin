const DAY = 86400000;
export function manilaParts(value: string | null | undefined) {
  if (!value) return { date: "", time: "" };
  const local = new Date(Date.parse(value) + 8 * 3600000).toISOString();
  return {
    date: local.slice(0, 10),
    time: local
      .slice(11, 23)
      .replace(/\.000$/, "")
      .replace(/:00$/, ""),
  };
}

export function addDays(date: string, days: number) {
  if (!date) return "";
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY)
    .toISOString()
    .slice(0, 10);
}

export function attendanceTimestamp(date: string, time: string) {
  return date && time
    ? `${date}T${time.length === 5 ? `${time}:00` : time}+08:00`
    : null;
}

export function validAttendanceEnd(
  date: string,
  start: string,
  end: string,
  endDays: number,
  now: number,
) {
  const endAt = attendanceTimestamp(addDays(date, endDays), end);
  if (!endAt || !Number.isFinite(Date.parse(endAt)) || Date.parse(endAt) > now)
    return false;
  const startAt = attendanceTimestamp(date, start);
  return (
    !startAt ||
    (Date.parse(endAt) > Date.parse(startAt) &&
      Date.parse(endAt) - Date.parse(startAt) <= 48 * 3600000)
  );
}
