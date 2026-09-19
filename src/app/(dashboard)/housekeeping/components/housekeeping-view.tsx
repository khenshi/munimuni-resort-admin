"use client";

import { useState } from "react";
import { Button, Card, EmptyState, PageHeader, Tabs } from "@/components/ui";
import {
  HousekeepingDialog,
  type HousekeepingAction,
} from "./housekeeping-dialog";

const sections = [
  [
    "Task Queue",
    "Cleaning tasks and completion state will appear here after housekeeping integration.",
  ],
  [
    "Assignments",
    "Staff assignments and responsibility tracking will appear here after staff integration.",
  ],
  [
    "Room Readiness",
    "Room-readiness updates will appear here after accommodation integration.",
  ],
  [
    "Maintenance",
    "Maintenance reports will appear here after maintenance integration.",
  ],
] as const;

export function HousekeepingView() {
  const [active, setActive] = useState<string>(sections[0][0]);
  const [action, setAction] = useState<HousekeepingAction | null>(null);
  const section = sections.find(([label]) => label === active) ?? sections[0];
  return (
    <div>
      <PageHeader
        title="Rooms & tasks"
        description="Assign cleaning tasks and track room readiness."
      >
        <Button variant="secondary" onClick={() => setAction("maintenance")}>
          Report maintenance
        </Button>
        <Button variant="secondary" onClick={() => setAction("assign")}>
          Assign staff
        </Button>
        <Button variant="secondary" onClick={() => setAction("ready")}>
          Mark room ready
        </Button>
        <Button onClick={() => setAction("task")}>Create cleaning task</Button>
      </PageHeader>
      <Tabs
        tabs={sections.map(([label]) => label)}
        active={active}
        onChange={setActive}
        ariaLabel="Housekeeping sections"
      />
      <Card>
        <EmptyState
          title={`${section[0]} is not connected yet`}
          description={section[1]}
        />
      </Card>
      {action && (
        <HousekeepingDialog action={action} onClose={() => setAction(null)} />
      )}
    </div>
  );
}
