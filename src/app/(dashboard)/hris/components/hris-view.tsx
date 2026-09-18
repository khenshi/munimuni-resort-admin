"use client";

import { useState } from "react";
import { Button, Card, EmptyState, PageHeader, Tabs } from "@/components/ui";
import { HrisDialog, type HrisAction } from "./hris-dialog";

const sections = [
  [
    "Staff Profiles",
    "Employee profiles and account records will appear here after staff integration.",
  ],
  [
    "Schedules",
    "Shift schedules will appear here after workforce scheduling integration.",
  ],
  [
    "Attendance",
    "Clock-in, clock-out, and late-arrival records will appear here after attendance integration.",
  ],
  [
    "Leave",
    "Leave requests and approval state will appear here after leave integration.",
  ],
  [
    "Payroll",
    "Bi-weekly payroll and deductions will appear here after payroll integration.",
  ],
] as const;

export function HrisView() {
  const [active, setActive] = useState<string>(sections[0][0]);
  const [action, setAction] = useState<HrisAction | null>(null);
  const section = sections.find(([label]) => label === active) ?? sections[0];
  return (
    <div>
      <PageHeader
        title="Staff & HRIS"
        description="Manage employees, attendance, leave, and payroll."
      >
        <Button variant="secondary" onClick={() => setAction("attendance")}>
          Record attendance
        </Button>
        <Button variant="secondary" onClick={() => setAction("leave")}>
          Approve leave
        </Button>
        <Button variant="secondary" onClick={() => setAction("payroll")}>
          Process payroll
        </Button>
        <Button onClick={() => setAction("employee")}>Add employee</Button>
      </PageHeader>
      <Tabs
        tabs={sections.map(([label]) => label)}
        active={active}
        onChange={setActive}
        ariaLabel="HRIS sections"
      />
      <Card>
        <EmptyState
          title={`${section[0]} is not connected yet`}
          description={section[1]}
        />
      </Card>
      {action && <HrisDialog action={action} onClose={() => setAction(null)} />}
    </div>
  );
}
