"use client";

import { useState } from "react";
import { PageHeader, Btn, TabBar } from "@/components/ui";
import { SummarySection } from "./summary-section";
import { CheckInSection } from "./check-in-section";
import { CheckOutSection } from "./check-out-section";
import { CheckinDialog } from "./checkin-dialog";
import { CheckoutDialog } from "./checkout-dialog";

export function FrontDeskView() {
  const [tab, setTab] = useState("Summary");
  const [showCheckinModal, setShowCheckinModal] = useState(false);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);

  return (
    <div>
      <PageHeader
        title="Arrivals & departures"
        subtitle="Guest movements for today"
      >
        <Btn variant="secondary" onClick={() => setShowCheckinModal(true)}>
          New Check-in
        </Btn>
        <Btn onClick={() => setShowCheckoutModal(true)}>New Check-out</Btn>
      </PageHeader>

      <TabBar
        tabs={["Summary", "Check In", "Check Out"]}
        active={tab}
        onChange={setTab}
      />

      {tab === "Summary" && <SummarySection />}

      {tab === "Check In" && (
        <CheckInSection setShowCheckinModal={setShowCheckinModal} />
      )}

      {tab === "Check Out" && (
        <CheckOutSection setShowCheckoutModal={setShowCheckoutModal} />
      )}

      {/* Check-in Modal */}
      {showCheckinModal && (
        <CheckinDialog setShowCheckinModal={setShowCheckinModal} />
      )}

      {/* Check-out Modal */}
      {showCheckoutModal && (
        <CheckoutDialog setShowCheckoutModal={setShowCheckoutModal} />
      )}
    </div>
  );
}
