"use client";

import { useState } from "react";
import { PageHeader, Btn, TabBar } from "@/components/ui";
import { SummarySection } from "./summary-section";
import { InventorySection } from "./inventory-section";
import { StockManagementSection } from "./stock-management-section";
import { AlertsSection } from "./alerts-section";
import { ReportsSection } from "./reports-section";
import { AddDialog } from "./add-dialog";
import { StockInDialog } from "./stock-in-dialog";
import { StockOutDialog } from "./stock-out-dialog";

export function InventoryView() {
  const [tab, setTab] = useState("Summary");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showStockInModal, setShowStockInModal] = useState(false);
  const [showStockOutModal, setShowStockOutModal] = useState(false);

  return (
    <div>
      <PageHeader
        title="Stock levels"
        subtitle="Supplies, F&B, and restock alerts"
      >
        <Btn variant="secondary" onClick={() => setShowStockOutModal(true)}>
          Stock Out
        </Btn>
        <Btn variant="secondary" onClick={() => setShowStockInModal(true)}>
          Stock In
        </Btn>
        <Btn onClick={() => setShowAddModal(true)}>+ Add Item</Btn>
      </PageHeader>

      <TabBar
        tabs={["Summary", "Inventory", "Stock Management", "Alerts", "Reports"]}
        active={tab}
        onChange={setTab}
      />

      {tab === "Summary" && <SummarySection />}

      {tab === "Inventory" && (
        <InventorySection setShowAddModal={setShowAddModal} />
      )}

      {tab === "Stock Management" && (
        <StockManagementSection
          setShowStockInModal={setShowStockInModal}
          setShowStockOutModal={setShowStockOutModal}
        />
      )}

      {tab === "Alerts" && <AlertsSection />}

      {tab === "Reports" && <ReportsSection />}

      {showAddModal && <AddDialog setShowAddModal={setShowAddModal} />}

      {showStockInModal && (
        <StockInDialog setShowStockInModal={setShowStockInModal} />
      )}

      {showStockOutModal && (
        <StockOutDialog setShowStockOutModal={setShowStockOutModal} />
      )}
    </div>
  );
}
