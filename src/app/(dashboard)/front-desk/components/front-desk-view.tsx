"use client";

import { useState } from "react";
import { Button, Card, EmptyState, PageHeader, Tabs } from "@/components/ui";
import { FrontDeskDialog, type FrontDeskAction } from "./front-desk-dialog";

const sections = [
  [
    "Arrivals",
    "Expected arrivals and check-in readiness will appear here after reservation integration.",
  ],
  [
    "Departures",
    "Scheduled departures, balances, and check-out readiness will appear here after integration.",
  ],
  [
    "Walk-in Registration",
    "Walk-in registration will appear here when guest records can be persisted.",
  ],
  [
    "Registration & Waivers",
    "Digital registration details and waivers will appear here after document integration.",
  ],
] as const;

export function FrontDeskView({
  initialAction = null,
}: {
  initialAction?: FrontDeskAction | null;
}) {
  const [active, setActive] = useState<string>(
    initialAction === "walk-in" ? "Walk-in Registration" : sections[0][0],
  );
  const [action, setAction] = useState<FrontDeskAction | null>(initialAction);
  const section = sections.find(([label]) => label === active) ?? sections[0];

  return (
    <div>
      <PageHeader
        title="Arrivals & departures"
        description="Check guests in and out, and handle walk-in registrations."
      >
        <Button variant="secondary" onClick={() => setAction("walk-in")}>
          Register walk-in
        </Button>
        <Button variant="secondary" onClick={() => setAction("check-out")}>
          New check-out
        </Button>
        <Button onClick={() => setAction("check-in")}>New check-in</Button>
      </PageHeader>
      <Tabs
        tabs={sections.map(([label]) => label)}
        active={active}
        onChange={setActive}
        ariaLabel="Front desk sections"
      />
      <Card>
        <EmptyState
          title={`${section[0]} is not connected yet`}
          description={section[1]}
        />
      </Card>
      {action && (
        <FrontDeskDialog action={action} onClose={() => setAction(null)} />
      )}
    </div>
  );
}
