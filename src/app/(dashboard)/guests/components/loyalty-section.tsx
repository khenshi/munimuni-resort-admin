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
          <span className="font-medium">{g.name}</span>,
          <span className="font-mono">{g.visits}</span>,
          <span className="font-mono">{g.nights}</span>,
          <span className="font-mono font-semibold">{g.totalSpent}</span>,
          "Cottage",
          <ActionBtn label="View Profile" />,
        ])}
      />
    </Card>
  );
}
