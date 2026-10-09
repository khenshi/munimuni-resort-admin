import { StatusBadge, statusTone, type StatusTone } from "@/components/ui";

export function hrisLabel(value: string) {
  const label = value.toLowerCase().replaceAll("_", " ");
  return label.charAt(0).toUpperCase() + label.slice(1);
}

const attendanceTones: Record<string, StatusTone> = {
  RECORDED: "success",
  PRESENT: "success",
  INCOMPLETE: "warning",
  ABSENT: "danger",
  EXCUSED: "info",
};

export function HrisStatus({ value }: { value: string }) {
  return (
    <StatusBadge tone={attendanceTones[value] ?? statusTone(value)}>
      {hrisLabel(value)}
    </StatusBadge>
  );
}
