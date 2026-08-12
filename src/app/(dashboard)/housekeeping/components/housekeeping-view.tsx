"use client";

import { useState } from "react";
import { PageHeader, Btn, TabBar } from "@/components/ui";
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
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showMaintenanceModal, setShowMaintenanceModal] = useState(false);

  return (
    <div>
      <PageHeader
        title="Rooms & tasks"
        subtitle="Cleaning status and maintenance"
      >
        <Btn variant="secondary" onClick={() => setShowMaintenanceModal(true)}>
          Report Maintenance
        </Btn>
        <Btn variant="secondary">Assign Staff</Btn>
        <Btn variant="secondary">Mark Room Ready</Btn>
        <Btn onClick={() => setShowTaskModal(true)}>+ Create Cleaning Task</Btn>
      </PageHeader>

      <TabBar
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
        <CleaningTasksSection setShowTaskModal={setShowTaskModal} />
      )}

      {tab === "Room Status" && <RoomStatusSection />}

      {tab === "Staff Assignments" && <StaffAssignmentsSection />}

      {tab === "Maintenance Requests" && (
        <MaintenanceRequestsSection
          setShowMaintenanceModal={setShowMaintenanceModal}
        />
      )}

      {tab === "Reports" && <ReportsSection />}

      {showTaskModal && <TaskDialog setShowTaskModal={setShowTaskModal} />}

      {showMaintenanceModal && (
        <MaintenanceDialog setShowMaintenanceModal={setShowMaintenanceModal} />
      )}
    </div>
  );
}
