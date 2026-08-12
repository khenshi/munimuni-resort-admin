"use client";

import { useState } from "react";
import { PageHeader, Btn, TabBar } from "@/components/ui";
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
  const [showAddModal, setShowAddModal] = useState(false);
  const [showWalkinModal, setShowWalkinModal] = useState(false);
  const [selectedGuest, setSelectedGuest] = useState<number | null>(null);

  return (
    <div>
      <PageHeader
        title="Guest directory"
        subtitle="Profiles, feedback, and stay history"
      >
        <Btn variant="secondary" onClick={() => setShowWalkinModal(true)}>
          Register Walk-in
        </Btn>
        <Btn onClick={() => setShowAddModal(true)}>+ Add Guest</Btn>
      </PageHeader>

      <TabBar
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
        <WalkInGuestsSection setShowWalkinModal={setShowWalkinModal} />
      )}

      {tab === "Communications" && <CommunicationsSection />}

      {/* Add Guest Modal */}
      {showAddModal && <AddDialog setShowAddModal={setShowAddModal} />}

      {/* Walk-in Modal */}
      {showWalkinModal && (
        <WalkinDialog setShowWalkinModal={setShowWalkinModal} />
      )}

      {/* Guest Profile Modal */}
      {selectedGuest !== null && (
        <GuestProfileDialog
          selectedGuest={selectedGuest}
          setSelectedGuest={setSelectedGuest}
        />
      )}
    </div>
  );
}
