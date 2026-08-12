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
      <div className="flex justify-end [margin-bottom:16px]">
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
            <span className="font-semibold">{a.name}</span>,
            a.type,
            a.maxPeople.toString(),
            a.price,
            a.priceModel,
            <StatusBadge status={a.status} />,
            <div className="flex [gap:10px]">
              <ActionBtn label="Edit" />
              <ActionBtn label="Delete" tone="destructive" />
            </div>,
          ])}
        />
      </Card>
      <SectionDivider label="Seasonal Pricing" />
      <Card>
        <div className="grid [grid-template-columns:1fr_1fr_1fr_1fr_auto] [gap:12px] [align-items:end]">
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
