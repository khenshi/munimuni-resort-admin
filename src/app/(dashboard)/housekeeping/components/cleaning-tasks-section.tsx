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
      <div className="flex justify-end [margin-bottom:20px]">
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
            <span className="font-mono [font-size:11px]">{t.id}</span>,
            t.accommodation,
            t.staff,
            t.type,
            <span
              style={{
                fontSize: 12,
                fontWeight: 600,
                color:
                  t.priority === "Urgent"
                    ? "var(--color-destructive)"
                    : t.priority === "High"
                      ? "var(--color-foreground-muted)"
                      : "var(--color-muted-foreground)",
              }}
            >
              {t.priority}
            </span>,
            <span className="font-mono [font-size:12px]">{t.dueTime}</span>,
            <StatusBadge status={t.status} />,
            <div className="flex [gap:6px]">
              <ActionBtn label="View" />
              <ActionBtn label="Edit" tone="muted" />
              <ActionBtn label="Complete" tone="neutral" />
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
