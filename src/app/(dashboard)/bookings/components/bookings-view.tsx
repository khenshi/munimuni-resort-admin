"use client";

import { useState } from "react";
import { PageHeader, Btn, TabBar } from "@/components/ui";
import { BookingsSection } from "./bookings-section";
import { AccommodationsSection } from "./accommodations-section";
import { ExtrasSection } from "./extras-section";
import { PromotionsSection } from "./promotions-section";
import { BookingFormsSection } from "./booking-forms-section";
import { CommunicationsSection } from "./communications-section";
import { AddDialog } from "./add-dialog";
import { BookingDetailsDialog } from "./booking-details-dialog";
import { AccomDialog } from "./accom-dialog";

export function BookingsView() {
  const [tab, setTab] = useState("Bookings");
  const [subTab, setSubTab] = useState("Guest List");
  const [sort, setSort] = useState("All Bookings");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showAccomModal, setShowAccomModal] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<number | null>(null);

  return (
    <div>
      <PageHeader
        title="Reservations"
        subtitle="Overnight stays, day tours, and packages"
      >
        <Btn variant="secondary" onClick={() => setShowAddModal(true)}>
          + Add Booking
        </Btn>
      </PageHeader>

      <TabBar
        tabs={[
          "Bookings",
          "Accommodations",
          "Booking Forms",
          "Extras",
          "Promotions",
          "Communications",
        ]}
        active={tab}
        onChange={setTab}
      />

      {/* ── BOOKINGS TAB ── */}
      {tab === "Bookings" && (
        <BookingsSection
          subTab={subTab}
          setSubTab={setSubTab}
          sort={sort}
          setSort={setSort}
          setSelectedBooking={setSelectedBooking}
        />
      )}

      {/* ── ACCOMMODATIONS TAB ── */}
      {tab === "Accommodations" && (
        <AccommodationsSection setShowAccomModal={setShowAccomModal} />
      )}

      {/* ── EXTRAS TAB ── */}
      {tab === "Extras" && <ExtrasSection />}

      {/* ── PROMOTIONS TAB ── */}
      {tab === "Promotions" && <PromotionsSection />}

      {/* ── BOOKING FORMS TAB ── */}
      {tab === "Booking Forms" && <BookingFormsSection />}

      {/* ── COMMUNICATIONS TAB ── */}
      {tab === "Communications" && <CommunicationsSection />}

      {/* Add Booking Modal */}
      {showAddModal && <AddDialog setShowAddModal={setShowAddModal} />}

      {/* Booking Detail Modal */}
      {selectedBooking !== null && (
        <BookingDetailsDialog
          selectedBooking={selectedBooking}
          setSelectedBooking={setSelectedBooking}
        />
      )}

      {/* New Accommodation Modal */}
      {showAccomModal && <AccomDialog setShowAccomModal={setShowAccomModal} />}
    </div>
  );
}
