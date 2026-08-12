"use client";

import { useState } from "react";
import { PageHeader, Button, Tabs } from "@/components/ui";
import { SummarySection } from "./summary-section";
import { CheckInSection } from "./check-in-section";
import { CheckOutSection } from "./check-out-section";
import { CheckinDialog } from "./checkin-dialog";
import { CheckoutDialog } from "./checkout-dialog";

export function FrontDeskView() {
  const [tab, setTab] = useState("Summary");
  const [showCheckinDialog, setShowCheckinDialog] = useState(false);
  const [showCheckoutDialog, setShowCheckoutDialog] = useState(false);

  return (
    <div>
      <PageHeader
        title="Arrivals & departures"
        subtitle="Guest movements for today"
      >
        <Button variant="secondary" onClick={() => setShowCheckinDialog(true)}>
          New Check-in
        </Button>
        <Button onClick={() => setShowCheckoutDialog(true)}>
          New Check-out
        </Button>
      </PageHeader>

      <Tabs
        tabs={["Summary", "Check In", "Check Out"]}
        active={tab}
        onChange={setTab}
      />

      {tab === "Summary" && <SummarySection />}

      {tab === "Check In" && (
        <CheckInSection setShowCheckinDialog={setShowCheckinDialog} />
      )}

      {tab === "Check Out" && (
        <CheckOutSection setShowCheckoutDialog={setShowCheckoutDialog} />
      )}

      {/* Check-in Dialog */}
      {showCheckinDialog && (
        <CheckinDialog setShowCheckinDialog={setShowCheckinDialog} />
      )}

      {/* Check-out Dialog */}
      {showCheckoutDialog && (
        <CheckoutDialog setShowCheckoutDialog={setShowCheckoutDialog} />
      )}
    </div>
  );
}
