"use client";

import { Button, Table, Badge, Card } from "@/components/ui";
import { maintenanceRequests } from "../data";
import { statusTone } from "../status";

interface MaintenanceRequestsSectionProps {
  setShowMaintenanceDialog: (value: boolean) => void;
}

export function MaintenanceRequestsSection({
  setShowMaintenanceDialog,
}: MaintenanceRequestsSectionProps) {
  return (
    <>
      <div className="flex justify-end mb-5">
        <Button onClick={() => setShowMaintenanceDialog(true)}>
          + Report Maintenance Issue
        </Button>
      </div>
      <Card title="Maintenance Request List">
        <Table
          headers={[
            "Request ID",
            "Accommodation",
            "Issue",
            "Reported Date",
            "Status",
            "Actions",
          ]}
          rows={maintenanceRequests.map((m) => [
            <span className="font-mono text-[11px]">{m.id}</span>,
            m.accommodation,
            m.issue,
            m.reported,
            <Badge tone={statusTone(m.status)}>{m.status}</Badge>,
            <div className="flex gap-1.5">
              <Button variant="link">View</Button>
              <Button variant="link" className="text-muted-foreground">
                Update Status
              </Button>
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
