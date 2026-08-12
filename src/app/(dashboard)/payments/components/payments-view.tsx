"use client";

import { useState } from "react";
import { PageHeader, Btn, TabBar } from "@/components/ui";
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
  const [showPayModal, setShowPayModal] = useState(false);
  const [showRefundModal, setShowRefundModal] = useState(false);

  return (
    <div>
      <PageHeader
        title="Revenue & collections"
        subtitle="Payments, outstanding balances, and trends"
      >
        <Btn variant="secondary" onClick={() => setShowRefundModal(true)}>
          Issue Refund
        </Btn>
        <Btn variant="secondary">Generate Report</Btn>
        <Btn variant="secondary">Export Reports</Btn>
        <Btn onClick={() => setShowPayModal(true)}>Record Payment</Btn>
      </PageHeader>

      <TabBar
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
          setShowPayModal={setShowPayModal}
        />
      )}

      {tab === "Payments" && (
        <PaymentsSection setShowPayModal={setShowPayModal} />
      )}

      {tab === "Refunds" && (
        <RefundsSection setShowRefundModal={setShowRefundModal} />
      )}

      {tab === "Financial Reports" && <FinancialReportsSection />}

      {tab === "Analytics" && <AnalyticsSection />}

      {tab === "Export" && <ExportSection />}

      {showPayModal && <PayDialog setShowPayModal={setShowPayModal} />}

      {showRefundModal && (
        <RefundDialog setShowRefundModal={setShowRefundModal} />
      )}
    </div>
  );
}
