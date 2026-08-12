"use client";

import { Btn, Table, StatusBadge, Card, ActionBtn } from "@/components/ui";
import { extrasList } from "../data";

export function ExtrasSection() {
  return (
    <>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: 16,
        }}
      >
        <Btn>+ Create Extra</Btn>
      </div>
      <Card title="Extras List">
        <Table
          headers={["Name", "Price", "Quantity Type", "Inclusion", "Actions"]}
          rows={extrasList.map((e) => [
            <span style={{ fontWeight: 500 }}>{e.name}</span>,
            e.price,
            e.qty,
            <StatusBadge
              status={e.type === "Mandatory" ? "Occupied" : "Available"}
            />,

            <div style={{ display: "flex", gap: 10 }}>
              <ActionBtn label="Edit" />
              <ActionBtn label="Delete" color="#b91c1c" />
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
