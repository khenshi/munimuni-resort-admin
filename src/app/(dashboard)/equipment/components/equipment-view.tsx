"use client";

import { useState } from "react";
import { PageHeader, Button, Tabs } from "@/components/ui";
import { SummarySection } from "./summary-section";
import { RentalsSection } from "./rentals-section";
import { EquipmentSection } from "./equipment-section";
import { MaintenanceSection } from "./maintenance-section";
import { ReportsSection } from "./reports-section";
import { RentalDialog } from "./rental-dialog";
import { ReturnDialog } from "./return-dialog";
import { AddEquipDialog } from "./add-equip-dialog";

export function EquipmentView() {
  const [tab, setTab] = useState("Summary");
  const [showRentalDialog, setShowRentalDialog] = useState(false);
  const [showReturnDialog, setShowReturnDialog] = useState(false);
  const [showAddEquipDialog, setShowAddEquipDialog] = useState(false);

  return (
    <div>
      <PageHeader
        title="Rentals & fleet"
        subtitle="Kayaks, gear, and other guest equipment"
      >
        <Button variant="secondary" onClick={() => setShowAddEquipDialog(true)}>
          + Add Equipment
        </Button>
        <Button variant="secondary" onClick={() => setShowReturnDialog(true)}>
          Return Equipment
        </Button>
        <Button onClick={() => setShowRentalDialog(true)}>+ New Rental</Button>
      </PageHeader>

      <Tabs
        tabs={["Summary", "Rentals", "Equipment", "Maintenance", "Reports"]}
        active={tab}
        onChange={setTab}
      />

      {tab === "Summary" && <SummarySection />}

      {tab === "Rentals" && (
        <RentalsSection setShowRentalDialog={setShowRentalDialog} />
      )}

      {tab === "Equipment" && (
        <EquipmentSection setShowAddEquipDialog={setShowAddEquipDialog} />
      )}

      {tab === "Maintenance" && <MaintenanceSection />}

      {tab === "Reports" && <ReportsSection />}

      {showRentalDialog && (
        <RentalDialog setShowRentalDialog={setShowRentalDialog} />
      )}

      {showReturnDialog && (
        <ReturnDialog setShowReturnDialog={setShowReturnDialog} />
      )}

      {showAddEquipDialog && (
        <AddEquipDialog setShowAddEquipDialog={setShowAddEquipDialog} />
      )}
    </div>
  );
}
