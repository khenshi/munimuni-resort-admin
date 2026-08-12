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
      <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
        <Input placeholder="Search equipment..." style={{ maxWidth: 300 }} />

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
            <span style={{ fontWeight: 500 }}>{e.name}</span>,
            e.category,
            <span style={{ fontFamily: "var(--font-mono)" }}>{e.total}</span>,
            <span
              style={{
                fontFamily: "var(--font-mono)",
                color: "#171717",
                fontWeight: 600,
              }}
            >
              {e.available}
            </span>,
            <span style={{ fontFamily: "var(--font-mono)" }}>{e.rented}</span>,
            <span
              style={{
                fontFamily: "var(--font-mono)",
                color: e.maintenance > 0 ? "#b91c1c" : "#737373",
              }}
            >
              {e.maintenance}
            </span>,
            <StatusBadge status={e.status} />,
            <div style={{ display: "flex", gap: 6 }}>
              <ActionBtn label="View" />
              <ActionBtn label="Edit" color="#737373" />
              <ActionBtn label="Delete" color="#b91c1c" />
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
