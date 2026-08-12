"use client";

import { useState } from "react";
import { PageHeader, Button, Tabs } from "@/components/ui";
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
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showStockInDialog, setShowStockInDialog] = useState(false);
  const [showStockOutDialog, setShowStockOutDialog] = useState(false);

  return (
    <div>
      <PageHeader
        title="Stock levels"
        subtitle="Supplies, F&B, and restock alerts"
      >
        <Button variant="secondary" onClick={() => setShowStockOutDialog(true)}>
          Stock Out
        </Button>
        <Button variant="secondary" onClick={() => setShowStockInDialog(true)}>
          Stock In
        </Button>
        <Button onClick={() => setShowAddDialog(true)}>+ Add Item</Button>
      </PageHeader>

      <Tabs
        tabs={["Summary", "Inventory", "Stock Management", "Alerts", "Reports"]}
        active={tab}
        onChange={setTab}
      />

      {tab === "Summary" && <SummarySection />}

      {tab === "Inventory" && (
        <InventorySection setShowAddDialog={setShowAddDialog} />
      )}

      {tab === "Stock Management" && (
        <StockManagementSection
          setShowStockInDialog={setShowStockInDialog}
          setShowStockOutDialog={setShowStockOutDialog}
        />
      )}

      {tab === "Alerts" && <AlertsSection />}

      {tab === "Reports" && <ReportsSection />}

      {showAddDialog && <AddDialog setShowAddDialog={setShowAddDialog} />}

      {showStockInDialog && (
        <StockInDialog setShowStockInDialog={setShowStockInDialog} />
      )}

      {showStockOutDialog && (
        <StockOutDialog setShowStockOutDialog={setShowStockOutDialog} />
      )}
    </div>
  );
}
