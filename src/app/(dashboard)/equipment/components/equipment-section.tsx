"use client";

import { Button, Table, Badge, Card, Input, Select } from "@/components/ui";
import { equipmentList } from "../data";
import { statusTone } from "../status";

interface EquipmentSectionProps {
  setShowAddEquipDialog: (value: boolean) => void;
}

export function EquipmentSection({
  setShowAddEquipDialog,
}: EquipmentSectionProps) {
  return (
    <>
      <div className="flex gap-3 mb-5">
        <Input placeholder="Search equipment..." className="max-w-[300px]" />

        <Select
          options={[
            "All Categories",
            "Kayaks",
            "Paddle Boards",
            "Life Jackets",
            "Snorkeling Gear",
            "Beach Umbrellas",
            "Tables & Chairs",
            "Tents",
            "Other",
          ]}
        />

        <Button onClick={() => setShowAddEquipDialog(true)}>
          + Add Equipment
        </Button>
      </div>
      <Card>
        <Table
          headers={[
            "Equipment Name",
            "Category",
            "Total",
            "Available",
            "Rented",
            "Maintenance",
            "Status",
            "Actions",
          ]}
          rows={equipmentList.map((e) => [
            <span className="font-medium">{e.name}</span>,
            e.category,
            <span className="font-mono">{e.total}</span>,
            <span className="font-mono text-status-neutral font-semibold">
              {e.available}
            </span>,
            <span className="font-mono">{e.rented}</span>,
            <span
              style={{
                fontFamily: "var(--font-mono)",
                color:
                  e.maintenance > 0
                    ? "var(--color-destructive)"
                    : "var(--color-muted-foreground)",
              }}
            >
              {e.maintenance}
            </span>,
            <Badge tone={statusTone(e.status)}>{e.status}</Badge>,
            <div className="flex gap-1.5">
              <Button variant="link">View</Button>
              <Button variant="link" className="text-muted-foreground">
                Edit
              </Button>
              <Button variant="link" className="text-destructive">
                Delete
              </Button>
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
