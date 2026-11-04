const dateFormat = new Intl.DateTimeFormat("en-PH", {
  timeZone: "Asia/Manila",
  month: "short",
  day: "numeric",
  year: "numeric",
});

export function formatHrisDate(value: string) {
  return dateFormat.format(new Date(`${value}T00:00:00+08:00`));
}

export function formatHrisDateRange(from: string, to: string) {
  return `${formatHrisDate(from)} – ${formatHrisDate(to)}`;
}
