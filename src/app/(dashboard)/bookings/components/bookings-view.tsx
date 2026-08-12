"use client";

import { useState } from "react";
import { PageHeader, Button, Tabs } from "@/components/ui";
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
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showAccomDialog, setShowAccomDialog] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<number | null>(null);

  return (
    <div>
      <PageHeader
        title="Reservations"
        subtitle="Overnight stays, day tours, and packages"
      >
        <Button variant="secondary" onClick={() => setShowAddDialog(true)}>
          + Add Booking
        </Button>
      </PageHeader>

      <Tabs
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
        <AccommodationsSection setShowAccomDialog={setShowAccomDialog} />
      )}

      {/* ── EXTRAS TAB ── */}
      {tab === "Extras" && <ExtrasSection />}

      {/* ── PROMOTIONS TAB ── */}
      {tab === "Promotions" && <PromotionsSection />}

      {/* ── BOOKING FORMS TAB ── */}
      {tab === "Booking Forms" && <BookingFormsSection />}

      {/* ── COMMUNICATIONS TAB ── */}
      {tab === "Communications" && <CommunicationsSection />}

      {/* Add Booking Dialog */}
      {showAddDialog && <AddDialog setShowAddDialog={setShowAddDialog} />}

      {/* Booking Detail Dialog */}
      {selectedBooking !== null && (
        <BookingDetailsDialog
          selectedBooking={selectedBooking}
          setSelectedBooking={setSelectedBooking}
        />
      )}

      {/* New Accommodation Dialog */}
      {showAccomDialog && (
        <AccomDialog setShowAccomDialog={setShowAccomDialog} />
      )}
    </div>
  );
}
