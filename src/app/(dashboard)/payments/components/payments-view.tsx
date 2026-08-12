"use client";

import { useState } from "react";
import { PageHeader, Button, Tabs } from "@/components/ui";
import { SummarySection } from "./summary-section";
import { PaymentsSection } from "./payments-section";
import { RefundsSection } from "./refunds-section";
import { FinancialReportsSection } from "./financial-reports-section";
import { AnalyticsSection } from "./analytics-section";
import { ExportSection } from "./export-section";
import { PayDialog } from "./pay-dialog";
import { RefundDialog } from "./refund-dialog";

export function PaymentsView() {
  const [tab, setTab] = useState("Summary");
  const [subTab, setSubTab] = useState("Monthly");
  const [showPayDialog, setShowPayDialog] = useState(false);
  const [showRefundDialog, setShowRefundDialog] = useState(false);

  return (
    <div>
      <PageHeader
        title="Revenue & collections"
        subtitle="Payments, outstanding balances, and trends"
      >
        <Button variant="secondary" onClick={() => setShowRefundDialog(true)}>
          Issue Refund
        </Button>
        <Button variant="secondary">Generate Report</Button>
        <Button variant="secondary">Export Reports</Button>
        <Button onClick={() => setShowPayDialog(true)}>Record Payment</Button>
      </PageHeader>

      <Tabs
        tabs={[
          "Summary",
          "Payments",
          "Refunds",
          "Financial Reports",
          "Analytics",
          "Export",
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === "Summary" && (
        <SummarySection
          subTab={subTab}
          setSubTab={setSubTab}
          setShowPayDialog={setShowPayDialog}
        />
      )}

      {tab === "Payments" && (
        <PaymentsSection setShowPayDialog={setShowPayDialog} />
      )}

      {tab === "Refunds" && (
        <RefundsSection setShowRefundDialog={setShowRefundDialog} />
      )}

      {tab === "Financial Reports" && <FinancialReportsSection />}

      {tab === "Analytics" && <AnalyticsSection />}

      {tab === "Export" && <ExportSection />}

      {showPayDialog && <PayDialog setShowPayDialog={setShowPayDialog} />}

      {showRefundDialog && (
        <RefundDialog setShowRefundDialog={setShowRefundDialog} />
      )}
    </div>
  );
}
