"use client";

import { Button, Table, Badge, Card } from "@/components/ui";
import { cleaningTasks } from "../data";
import { statusTone } from "../status";

interface CleaningTasksSectionProps {
  setShowTaskDialog: (value: boolean) => void;
}

export function CleaningTasksSection({
  setShowTaskDialog,
}: CleaningTasksSectionProps) {
  return (
    <>
      <div className="flex justify-end mb-5">
        <Button onClick={() => setShowTaskDialog(true)}>
          + Create Cleaning Task
        </Button>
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
            <span className="font-mono text-[11px]">{t.id}</span>,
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
            <span className="font-mono text-xs">{t.dueTime}</span>,
            <Badge tone={statusTone(t.status)}>{t.status}</Badge>,
            <div className="flex gap-1.5">
              <Button variant="link">View</Button>
              <Button variant="link" className="text-muted-foreground">
                Edit
              </Button>
              <Button variant="link" className="text-status-neutral">
                Complete
              </Button>
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
