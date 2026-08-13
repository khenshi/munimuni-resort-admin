"use client";

import { useState } from "react";
import { Button, Card, EmptyState, PageHeader, Tabs } from "@/components/ui";
import { GuestDialog, type GuestAction } from "./guest-dialog";

const sections = [
  [
    "Guest Directory",
    "Guest profiles will appear here after customer and guest integration.",
  ],
  [
    "Stay History",
    "Contract-backed stay history will appear here after booking integration.",
  ],
  [
    "Feedback",
    "Guest feedback and review analysis will appear here after feedback integration.",
  ],
  [
    "Communications",
    "Guest communication records will appear here after messaging integration.",
  ],
] as const;

export function GuestsView() {
  const [active, setActive] = useState<string>(sections[0][0]);
  const [action, setAction] = useState<GuestAction | null>(null);
  const section = sections.find(([label]) => label === active) ?? sections[0];
  return (
    <div>
      <PageHeader title="Guest directory">
        <Button variant="secondary" onClick={() => setAction("walk-in")}>
          Register walk-in
        </Button>
        <Button onClick={() => setAction("guest")}>Add guest</Button>
      </PageHeader>
      <Tabs
        tabs={sections.map(([label]) => label)}
        active={active}
        onChange={setActive}
        ariaLabel="Guest sections"
      />
      <Card>
        <EmptyState
          title={`${section[0]} is not connected yet`}
          description={section[1]}
        />
      </Card>
      {action && (
        <GuestDialog action={action} onClose={() => setAction(null)} />
      )}
    </div>
  );
}
