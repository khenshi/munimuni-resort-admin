"use client";

import { useState } from "react";
import { PageHeader, Button, Tabs } from "@/components/ui";
import { SummarySection } from "./summary-section";
import { CleaningTasksSection } from "./cleaning-tasks-section";
import { RoomStatusSection } from "./room-status-section";
import { StaffAssignmentsSection } from "./staff-assignments-section";
import { MaintenanceRequestsSection } from "./maintenance-requests-section";
import { ReportsSection } from "./reports-section";
import { TaskDialog } from "./task-dialog";
import { MaintenanceDialog } from "./maintenance-dialog";

export function HousekeepingView() {
  const [tab, setTab] = useState("Summary");
  const [showTaskDialog, setShowTaskDialog] = useState(false);
  const [showMaintenanceDialog, setShowMaintenanceDialog] = useState(false);

  return (
    <div>
      <PageHeader
        title="Rooms & tasks"
        subtitle="Cleaning status and maintenance"
      >
        <Button
          variant="secondary"
          onClick={() => setShowMaintenanceDialog(true)}
        >
          Report Maintenance
        </Button>
        <Button variant="secondary">Assign Staff</Button>
        <Button variant="secondary">Mark Room Ready</Button>
        <Button onClick={() => setShowTaskDialog(true)}>
          + Create Cleaning Task
        </Button>
      </PageHeader>

      <Tabs
        tabs={[
          "Summary",
          "Cleaning Tasks",
          "Room Status",
          "Staff Assignments",
          "Maintenance Requests",
          "Reports",
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === "Summary" && <SummarySection />}

      {tab === "Cleaning Tasks" && (
        <CleaningTasksSection setShowTaskDialog={setShowTaskDialog} />
      )}

      {tab === "Room Status" && <RoomStatusSection />}

      {tab === "Staff Assignments" && <StaffAssignmentsSection />}

      {tab === "Maintenance Requests" && (
        <MaintenanceRequestsSection
          setShowMaintenanceDialog={setShowMaintenanceDialog}
        />
      )}

      {tab === "Reports" && <ReportsSection />}

      {showTaskDialog && <TaskDialog setShowTaskDialog={setShowTaskDialog} />}

      {showMaintenanceDialog && (
        <MaintenanceDialog
          setShowMaintenanceDialog={setShowMaintenanceDialog}
        />
      )}
    </div>
  );
}
