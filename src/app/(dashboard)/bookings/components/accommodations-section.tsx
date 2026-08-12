"use client";

import { Button, Table, Badge, Card, Field, Input } from "@/components/ui";
import { accommodations } from "../data";
import { statusTone } from "../status";

interface AccommodationsSectionProps {
  setShowAccomDialog: (value: boolean) => void;
}

export function AccommodationsSection({
  setShowAccomDialog,
}: AccommodationsSectionProps) {
  return (
    <>
      <div className="flex justify-end mb-4">
        <Button onClick={() => setShowAccomDialog(true)}>
          + Create New Accommodation
        </Button>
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
            <Badge tone={statusTone(a.status)}>{a.status}</Badge>,
            <div className="flex gap-2.5">
              <Button variant="link">Edit</Button>
              <Button variant="link" className="text-destructive">
                Delete
              </Button>
            </div>,
          ])}
        />
      </Card>
      <div className="my-[18px] mt-7 flex items-center gap-3">
        <h3 className="m-0 whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
          Seasonal Pricing
        </h3>
        <div className="h-px flex-1 bg-border" />
      </div>
      <Card>
        <div className="grid grid-cols-[1fr_1fr_1fr_1fr_auto] gap-3 items-end">
          <Field label="Season Name">
            <Input placeholder="e.g. Holy Week 2025" />
          </Field>
          <Field label="Start Date">
            <Input type="date" />
          </Field>
          <Field label="End Date">
            <Input type="date" />
          </Field>
          <Field label="Rate Adjustment">
            <Input placeholder="e.g. +25%" />
          </Field>
          <Button>Save</Button>
        </div>
      </Card>
    </>
  );
}
