"use client";

import { useState } from "react";
import { Button, Card, EmptyState, PageHeader, Tabs } from "@/components/ui";
import { InventoryDialog, type InventoryAction } from "./inventory-dialog";

const sections = [
  [
    "Stock",
    "Consumables, room assets, and quantities will appear here after inventory integration.",
  ],
  [
    "Movements",
    "Receipts, withdrawals, transfers, and room asset movements will appear here after ledger integration.",
  ],
  [
    "Expiration",
    "Expiration dates and related alerts will appear here after batch integration.",
  ],
  [
    "Reconciliation",
    "Physical stock reconciliation will appear here after workflow integration.",
  ],
  [
    "Alerts",
    "Low-stock and expiration alerts will appear here when real thresholds are available.",
  ],
] as const;

export function InventoryView() {
  const [active, setActive] = useState<string>(sections[0][0]);
  const [action, setAction] = useState<InventoryAction | null>(null);
  const section = sections.find(([label]) => label === active) ?? sections[0];
  return (
    <div>
      <PageHeader
        title="Inventory"
        description="Track stock levels, movements, and inventory alerts."
      >
        <Button variant="secondary" onClick={() => setAction("out")}>
          Stock out
        </Button>
        <Button variant="secondary" onClick={() => setAction("in")}>
          Stock in
        </Button>
        <Button onClick={() => setAction("add")}>Add item</Button>
      </PageHeader>
      <Tabs
        tabs={sections.map(([label]) => label)}
        active={active}
        onChange={setActive}
        ariaLabel="Inventory sections"
      />
      <Card>
        <EmptyState
          title={`${section[0]} is not connected yet`}
          description={section[1]}
        />
      </Card>
      {action && (
        <InventoryDialog action={action} onClose={() => setAction(null)} />
      )}
    </div>
  );
}
