"use client";

import { Btn, Table, StatusBadge, Card, ActionBtn } from "@/components/ui";
import { cleaningTasks } from "../data";

interface CleaningTasksSectionProps {
  setShowTaskModal: (value: boolean) => void;
}

export function CleaningTasksSection({
  setShowTaskModal,
}: CleaningTasksSectionProps) {
  return (
    <>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: 20,
        }}
      >
        <Btn onClick={() => setShowTaskModal(true)}>+ Create Cleaning Task</Btn>
      </div>
      <Card title="Task List">
        <Table
          headers={[
            "Task ID",
            "Accommodation",
            "Staff",
            "Task Type",
            "Priority",
            "Due Time",
            "Status",
            "Actions",
          ]}
          rows={cleaningTasks.map((t) => [
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 11 }}>
              {t.id}
            </span>,
            t.accommodation,
            t.staff,
            t.type,
            <span
              style={{
                fontSize: 12,
                fontWeight: 600,
                color:
                  t.priority === "Urgent"
                    ? "#b91c1c"
                    : t.priority === "High"
                      ? "#525252"
                      : "#737373",
              }}
            >
              {t.priority}
            </span>,
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 12 }}>
              {t.dueTime}
            </span>,
            <StatusBadge status={t.status} />,
            <div style={{ display: "flex", gap: 6 }}>
              <ActionBtn label="View" />
              <ActionBtn label="Edit" color="#737373" />
              <ActionBtn label="Complete" color="#171717" />
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
