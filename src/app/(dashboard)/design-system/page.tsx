import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Select } from "@/components/ui/select";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";

export const metadata: Metadata = {
  title: "Design system · Muni-Muni PMS",
  robots: { index: false, follow: false },
};

const colors = [
  { name: "Primary", className: "bg-primary", value: "#1470af" },
  { name: "Background", className: "bg-background", value: "#f5f5f5" },
  { name: "Surface", className: "bg-surface", value: "#ffffff" },
  { name: "Foreground", className: "bg-foreground", value: "#0a0a0a" },
  { name: "Border", className: "bg-border", value: "#e5e5e5" },
];

const statuses: Array<{ label: string; tone: StatusTone }> = [
  { label: "Confirmed", tone: "success" },
  { label: "Approved", tone: "success" },
  { label: "Active", tone: "success" },
  { label: "Available", tone: "success" },
  { label: "Paid", tone: "success" },
  { label: "Pending", tone: "warning" },
  { label: "Outstanding", tone: "warning" },
  { label: "Maintenance", tone: "warning" },
  { label: "Processing", tone: "info" },
  { label: "Assigned", tone: "info" },
  { label: "Expired", tone: "expired" },
  { label: "Rejected", tone: "danger" },
  { label: "Damaged", tone: "danger" },
  { label: "Suspended", tone: "danger" },
  { label: "Cancelled", tone: "neutral" },
  { label: "Inactive", tone: "neutral" },
  { label: "Retired", tone: "neutral" },
];

export default function DesignSystemPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <div className="space-y-6">
      <PageHeader title="Design system" />

      <p className="max-w-3xl text-sm leading-6 text-foreground-muted">
        A development-only reference for the dashboard’s visual foundations and
        shared interface patterns. This route is intentionally excluded from
        production and dashboard navigation.
      </p>

      <Card title="Color foundations">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {colors.map((color) => (
            <div key={color.name}>
              <div
                className={`h-16 rounded-lg border border-border ${color.className}`}
              />
              <p className="mt-2 text-sm font-semibold text-foreground">
                {color.name}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {color.value}
              </p>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Typography">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div>
            <p className="m-0 text-[22px] font-bold leading-[1.25] tracking-[-0.025em] text-foreground">
              Operational clarity for every stay
            </p>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-foreground-muted">
              Figtree is the primary interface typeface. Hierarchy comes from
              measured changes in size and weight rather than decorative type.
            </p>
          </div>
          <div>
            <p className="font-accent text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
              Supporting label · Barlow Condensed
            </p>
            <p className="mt-2 text-[13.5px] text-foreground-soft">
              Compact labels support navigation and operational metadata.
            </p>
          </div>
        </div>
      </Card>

      <Card title="Semantic statuses">
        <p className="mb-4 max-w-2xl text-xs leading-5 text-muted-foreground">
          Status color communicates operational meaning: amber asks for action,
          orange marks a lapsed deadline, and slate indicates an intentional
          closed state.
        </p>
        <div className="flex flex-wrap gap-3">
          {statuses.map((status) => (
            <StatusBadge key={status.label} tone={status.tone}>
              {status.label}
            </StatusBadge>
          ))}
        </div>
        <p className="mt-4 max-w-2xl text-xs leading-5 text-muted-foreground">
          Color reinforces meaning but never replaces the written status label.
          Use green for positive completion, amber for attention, orange for
          elapsed deadlines, red for failure, blue for active information, and
          gray for intentionally closed states.
        </p>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Buttons">
          <div className="flex flex-wrap items-center gap-3">
            <Button>Primary action</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="danger">Destructive</Button>
            <Button variant="ghost">Ghost</Button>
            <Button disabled>Disabled</Button>
          </div>
        </Card>

        <Card title="Form controls">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Guest name" required>
              <Input placeholder="Enter full name" />
            </Field>
            <Field label="Reservation status">
              <Select
                placeholder="Select status"
                options={["Pending", "Confirmed", "Cancelled"]}
              />
            </Field>
          </div>
        </Card>
      </div>

      <Card title="Surface hierarchy">
        <div className="rounded-xl bg-background p-4 sm:p-5">
          <div className="rounded-lg border border-border bg-surface p-4">
            <p className="text-sm font-semibold text-foreground">
              Content surface
            </p>
            <p className="mt-1 text-sm text-foreground-muted">
              The tinted application background separates white working surfaces
              without relying on heavy shadows.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
