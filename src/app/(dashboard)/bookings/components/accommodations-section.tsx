"use client";

import {
  Btn,
  Table,
  StatusBadge,
  Card,
  SectionDivider,
  FormRow,
  Input,
  ActionBtn,
} from "@/components/ui";
import { accommodations } from "../data";

interface AccommodationsSectionProps {
  setShowAccomModal: (value: boolean) => void;
}

export function AccommodationsSection({
  setShowAccomModal,
}: AccommodationsSectionProps) {
  return (
    <>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: 16,
        }}
      >
        <Btn onClick={() => setShowAccomModal(true)}>
          + Create New Accommodation
        </Btn>
      </div>
      <Card title="All Accommodations">
        <Table
          headers={[
            "Name",
            "Type",
            "Max People",
            "Price",
            "Price Model",
            "Status",
            "Actions",
          ]}
          rows={accommodations.map((a) => [
            <span style={{ fontWeight: 600 }}>{a.name}</span>,
            a.type,
            a.maxPeople.toString(),
            a.price,
            a.priceModel,
            <StatusBadge status={a.status} />,
            <div style={{ display: "flex", gap: 10 }}>
              <ActionBtn label="Edit" />
              <ActionBtn label="Delete" color="#b91c1c" />
            </div>,
          ])}
        />
      </Card>
      <SectionDivider label="Seasonal Pricing" />
      <Card>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr 1fr auto",
            gap: 12,
            alignItems: "end",
          }}
        >
          <FormRow label="Season Name">
            <Input placeholder="e.g. Holy Week 2025" />
          </FormRow>
          <FormRow label="Start Date">
            <Input type="date" />
          </FormRow>
          <FormRow label="End Date">
            <Input type="date" />
          </FormRow>
          <FormRow label="Rate Adjustment">
            <Input placeholder="e.g. +25%" />
          </FormRow>
          <Btn>Save</Btn>
        </div>
      </Card>
    </>
  );
}
