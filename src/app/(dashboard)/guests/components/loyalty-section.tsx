"use client";

import { Table, Card, ActionBtn } from "@/components/ui";
import { loyaltyGuests } from "../data";

export function LoyaltySection() {
  return (
    <Card title="Returning Guests — Loyalty Overview">
      <Table
        headers={[
          "Guest Name",
          "Total Visits",
          "Nights Stayed",
          "Total Spent",
          "Preferred Unit",
          "Actions",
        ]}
        rows={loyaltyGuests.map((g) => [
          <span style={{ fontWeight: 500 }}>{g.name}</span>,
          <span style={{ fontFamily: "var(--font-mono)" }}>{g.visits}</span>,
          <span style={{ fontFamily: "var(--font-mono)" }}>{g.nights}</span>,
          <span style={{ fontFamily: "var(--font-mono)", fontWeight: 600 }}>
            {g.totalSpent}
          </span>,
          "Cottage",
          <ActionBtn label="View Profile" />,
        ])}
      />
    </Card>
  );
}
