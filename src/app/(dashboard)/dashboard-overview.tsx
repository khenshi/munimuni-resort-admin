import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { navigation } from "@/config/navigation";
import {
  PlannedActions,
  type PlannedAction,
} from "./components/planned-actions";

const moduleItems = navigation
  .flatMap((group) => group.items)
  .filter(({ key }) => key !== "dashboard");

const actions: PlannedAction[] = [
  {
    label: "Walk-in",
    submitLabel: "Register walk-in",
    fields: [
      { label: "Guest name", placeholder: "Enter full name" },
      {
        label: "Contact number",
        type: "tel",
        placeholder: "Enter contact number",
      },
      { label: "Visit type", options: ["Day tour", "Overnight"] },
    ],
  },
  {
    label: "Check out",
    submitLabel: "Complete check-out",
    fields: [
      { label: "Booking reference", placeholder: "Enter booking reference" },
      { label: "Departure time", type: "time" },
      {
        label: "Balance settlement",
        options: ["Cash", "GCash", "Bank transfer"],
      },
    ],
  },
  {
    label: "Check in",
    submitLabel: "Complete check-in",
    fields: [
      { label: "Booking reference", placeholder: "Enter booking reference" },
      { label: "Arrival time", type: "time" },
      { label: "Waiver status", options: ["Pending", "Signed"] },
    ],
  },
];

export function DashboardOverview() {
  return (
    <div>
      <PageHeader title="Operations overview">
        <PlannedActions actions={actions} />
      </PageHeader>

      <div className="grid gap-5">
        <Card title="Planned modules">
          <nav aria-label="Planned dashboard modules" className="-m-2">
            {moduleItems.map(({ href, icon: Icon, key, label }) => (
              <Link
                key={key}
                href={href}
                className="group flex items-center gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-border-soft focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Icon aria-hidden="true" size={18} strokeWidth={1.8} />
                </span>
                <span className="min-w-0 flex-1 font-medium text-foreground">
                  {label}
                </span>
                <span className="text-xs text-muted-foreground">
                  Not connected
                </span>
                <ArrowRight
                  aria-hidden="true"
                  className="text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  size={16}
                />
              </Link>
            ))}
          </nav>
        </Card>
      </div>
    </div>
  );
}
