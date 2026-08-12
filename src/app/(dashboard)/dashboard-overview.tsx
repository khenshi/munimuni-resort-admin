"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Btn, PageHeader } from "@/components/ui";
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
        <Btn variant="secondary" onClick={() => go("front-desk")}>
          Walk-in
        </Btn>
        <Btn variant="secondary" onClick={() => go("front-desk")}>
          Check out
        </Btn>
        <Btn onClick={() => go("front-desk")}>Check in</Btn>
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
