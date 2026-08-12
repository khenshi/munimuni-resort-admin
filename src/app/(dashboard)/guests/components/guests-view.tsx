"use client";

import { useState } from "react";
import { PageHeader, Button, Tabs } from "@/components/ui";
import { SummarySection } from "./summary-section";
import { GuestDirectorySection } from "./guest-directory-section";
import { FeedbackReviewsSection } from "./feedback-reviews-section";
import { LoyaltySection } from "./loyalty-section";
import { WalkInGuestsSection } from "./walk-in-guests-section";
import { CommunicationsSection } from "./communications-section";
import { AddDialog } from "./add-dialog";
import { WalkinDialog } from "./walkin-dialog";
import { GuestProfileDialog } from "./guest-profile-dialog";

export function GuestsView() {
  const [tab, setTab] = useState("Summary");
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showWalkinDialog, setShowWalkinDialog] = useState(false);
  const [selectedGuest, setSelectedGuest] = useState<number | null>(null);

  return (
    <div>
      <PageHeader
        title="Guest directory"
        subtitle="Profiles, feedback, and stay history"
      >
        <Button variant="secondary" onClick={() => setShowWalkinDialog(true)}>
          Register Walk-in
        </Button>
        <Button onClick={() => setShowAddDialog(true)}>+ Add Guest</Button>
      </PageHeader>

      <Tabs
        tabs={[
          "Summary",
          "Guest Directory",
          "Walk-in Guests",
          "Communications",
          "Feedback & Reviews",
          "Loyalty",
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === "Summary" && <SummarySection />}

      {tab === "Guest Directory" && (
        <GuestDirectorySection setSelectedGuest={setSelectedGuest} />
      )}

      {tab === "Feedback & Reviews" && <FeedbackReviewsSection />}

      {tab === "Loyalty" && <LoyaltySection />}

      {tab === "Walk-in Guests" && (
        <WalkInGuestsSection setShowWalkinDialog={setShowWalkinDialog} />
      )}

      {tab === "Communications" && <CommunicationsSection />}

      {/* Add Guest Dialog */}
      {showAddDialog && <AddDialog setShowAddDialog={setShowAddDialog} />}

      {/* Walk-in Dialog */}
      {showWalkinDialog && (
        <WalkinDialog setShowWalkinDialog={setShowWalkinDialog} />
      )}

      {/* Guest Profile Dialog */}
      {selectedGuest !== null && (
        <GuestProfileDialog
          selectedGuest={selectedGuest}
          setSelectedGuest={setSelectedGuest}
        />
      )}
    </div>
  );
}
