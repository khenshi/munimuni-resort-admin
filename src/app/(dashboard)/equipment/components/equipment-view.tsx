"use client";

import { useState } from "react";
import { Button, Card, EmptyState, PageHeader, Tabs } from "@/components/ui";
import { EquipmentDialog, type EquipmentAction } from "./equipment-dialog";

const sections = [
  [
    "Equipment Catalog",
    "Equipment and current availability will appear here after catalog integration.",
  ],
  [
    "Rentals & Returns",
    "Rental and return logs will appear here after workflow integration.",
  ],
  [
    "Fees & Deposits",
    "Hourly fees and security deposits will appear here after payment integration.",
  ],
  [
    "Damage & Maintenance",
    "Damage reports and maintenance states will appear here after maintenance integration.",
  ],
] as const;

export function EquipmentView() {
  const [active, setActive] = useState<string>(sections[0][0]);
  const [action, setAction] = useState<EquipmentAction | null>(null);
  const section = sections.find(([label]) => label === active) ?? sections[0];
  return (
    <div>
      <PageHeader
        title="Rentals & equipment"
        description="Issue, return, and track equipment rentals."
      >
        <Button variant="secondary" onClick={() => setAction("add")}>
          Add equipment
        </Button>
        <Button variant="secondary" onClick={() => setAction("return")}>
          Return equipment
        </Button>
        <Button onClick={() => setAction("rental")}>New rental</Button>
      </PageHeader>
      <Tabs
        tabs={sections.map(([label]) => label)}
        active={active}
        onChange={setActive}
        ariaLabel="Equipment sections"
      />
      <Card>
        <EmptyState
          title={`${section[0]} is not connected yet`}
          description={section[1]}
        />
      </Card>
      {action && (
        <EquipmentDialog action={action} onClose={() => setAction(null)} />
      )}
    </div>
  );
}
