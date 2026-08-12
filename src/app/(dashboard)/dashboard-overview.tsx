"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, PageHeader } from "@/components/ui";
import { ROUTE } from "./dashboard-data";
import { QuickStats } from "./components/quick-stats";
import { OperationsPanels } from "./components/operations-panels";
import { TrendsAndUnits } from "./components/trends-and-units";
import { LowStockAlert } from "./components/low-stock-alert";

export function DashboardOverview() {
  const router = useRouter();
  const [trendFilter, setTrendFilter] = useState("Weekly");
  const go = (page: string) => {
    const href = ROUTE[page];
    if (href) router.push(href);
  };

  return (
    <div>
      <PageHeader
        title="Operations overview"
        subtitle="Live snapshot of arrivals, units, and stock for Muni-Muni Beach Resort"
      >
        <Button variant="secondary" onClick={() => go("front-desk")}>
          Walk-in
        </Button>
        <Button variant="secondary" onClick={() => go("front-desk")}>
          Check out
        </Button>
        <Button onClick={() => go("front-desk")}>Check in</Button>
      </PageHeader>

      {/* Quick stats */}
      <QuickStats go={go} />

      {/* Main two-column */}
      <OperationsPanels go={go} />

      {/* Trends + units */}
      <TrendsAndUnits
        trendFilter={trendFilter}
        setTrendFilter={setTrendFilter}
      />

      <LowStockAlert go={go} />
    </div>
  );
}
