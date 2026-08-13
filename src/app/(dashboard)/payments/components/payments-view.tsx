"use client";

import { useState } from "react";
import { Button, Card, EmptyState, PageHeader, Tabs } from "@/components/ui";
import { PaymentDialog, type PaymentAction } from "./payment-dialog";

const sections = [
  [
    "Payments",
    "Cash, GCash, and bank-transfer records will appear here after ledger integration.",
  ],
  [
    "Verification & Reconciliation",
    "Verification and reconciliation queues will appear here after accounting integration.",
  ],
  [
    "Revenue & Occupancy",
    "Revenue and occupancy reports will appear here when reporting data is available.",
  ],
  [
    "Refunds",
    "Refund records and protected actions will appear here after ledger integration.",
  ],
  [
    "Exports",
    "Financial exports will appear here after report generation is implemented.",
  ],
] as const;

export function PaymentsView() {
  const [active, setActive] = useState<string>(sections[0][0]);
  const [action, setAction] = useState<PaymentAction | null>(null);
  const section = sections.find(([label]) => label === active) ?? sections[0];
  return (
    <div>
      <PageHeader title="Revenue & collections">
        <Button variant="secondary" onClick={() => setAction("refund")}>
          Issue refund
        </Button>
        <Button variant="secondary" onClick={() => setAction("report")}>
          Generate report
        </Button>
        <Button variant="secondary" onClick={() => setAction("export")}>
          Export reports
        </Button>
        <Button onClick={() => setAction("payment")}>Record payment</Button>
      </PageHeader>
      <Tabs
        tabs={sections.map(([label]) => label)}
        active={active}
        onChange={setActive}
        ariaLabel="Payment sections"
      />
      <Card>
        <EmptyState
          title={`${section[0]} is not connected yet`}
          description={section[1]}
        />
      </Card>
      {action && (
        <PaymentDialog action={action} onClose={() => setAction(null)} />
      )}
    </div>
  );
}
