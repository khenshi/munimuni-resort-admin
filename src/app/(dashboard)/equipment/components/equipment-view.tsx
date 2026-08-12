"use client";

import { useState } from "react";
import { PageHeader, Btn, TabBar } from "@/components/ui";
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
  const [showRentalModal, setShowRentalModal] = useState(false);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [showAddEquipModal, setShowAddEquipModal] = useState(false);

  return (
    <div>
      <PageHeader
        title="Rentals & fleet"
        subtitle="Kayaks, gear, and other guest equipment"
      >
        <Btn variant="secondary" onClick={() => setShowAddEquipModal(true)}>
          + Add Equipment
        </Btn>
        <Btn variant="secondary" onClick={() => setShowReturnModal(true)}>
          Return Equipment
        </Btn>
        <Btn onClick={() => setShowRentalModal(true)}>+ New Rental</Btn>
      </PageHeader>

      <TabBar
        tabs={["Summary", "Rentals", "Equipment", "Maintenance", "Reports"]}
        active={tab}
        onChange={setTab}
      />

      {tab === "Summary" && <SummarySection />}

      {tab === "Rentals" && (
        <RentalsSection setShowRentalModal={setShowRentalModal} />
      )}

      {tab === "Equipment" && (
        <EquipmentSection setShowAddEquipModal={setShowAddEquipModal} />
      )}

      {tab === "Maintenance" && <MaintenanceSection />}

      {tab === "Reports" && <ReportsSection />}

      {showRentalModal && (
        <RentalDialog setShowRentalModal={setShowRentalModal} />
      )}

      {showReturnModal && (
        <ReturnDialog setShowReturnModal={setShowReturnModal} />
      )}

      {showAddEquipModal && (
        <AddEquipDialog setShowAddEquipModal={setShowAddEquipModal} />
      )}
    </div>
  );
}
