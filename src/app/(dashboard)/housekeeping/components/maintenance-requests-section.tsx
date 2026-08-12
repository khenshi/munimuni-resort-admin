"use client";

import { Btn, Table, StatusBadge, Card, ActionBtn } from "@/components/ui";
import { maintenanceRequests } from "../data";

interface MaintenanceRequestsSectionProps {
  setShowMaintenanceModal: (value: boolean) => void;
}

export function MaintenanceRequestsSection({
  setShowMaintenanceModal,
}: MaintenanceRequestsSectionProps) {
  return (
    <>
      <div className="flex justify-end [margin-bottom:20px]">
        <Btn onClick={() => setShowMaintenanceModal(true)}>
          + Report Maintenance Issue
        </Btn>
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
            <span className="font-mono [font-size:11px]">{m.id}</span>,
            m.accommodation,
            m.issue,
            m.reported,
            <StatusBadge status={m.status} />,
            <div className="flex [gap:6px]">
              <ActionBtn label="View" />
              <ActionBtn label="Update Status" tone="muted" />
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
