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
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: 20,
        }}
      >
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
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 11 }}>
              {m.id}
            </span>,
            m.accommodation,
            m.issue,
            m.reported,
            <StatusBadge status={m.status} />,
            <div style={{ display: "flex", gap: 6 }}>
              <ActionBtn label="View" />
              <ActionBtn label="Update Status" color="#737373" />
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
