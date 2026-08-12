"use client";

import {
  Btn,
  Table,
  StatusBadge,
  Card,
  Input,
  Select,
  ActionBtn,
} from "@/components/ui";
import { equipmentList } from "../data";

interface EquipmentSectionProps {
  setShowAddEquipModal: (value: boolean) => void;
}

export function EquipmentSection({
  setShowAddEquipModal,
}: EquipmentSectionProps) {
  return (
    <>
      <div className="flex [gap:12px] [margin-bottom:20px]">
        <Input
          placeholder="Search equipment..."
          className="[max-width:300px]"
        />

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

        <Btn onClick={() => setShowAddEquipModal(true)}>+ Add Equipment</Btn>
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
            <StatusBadge status={e.status} />,
            <div className="flex [gap:6px]">
              <ActionBtn label="View" />
              <ActionBtn label="Edit" tone="muted" />
              <ActionBtn label="Delete" tone="destructive" />
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
