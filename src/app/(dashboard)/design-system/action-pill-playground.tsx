"use client";

import { useState } from "react";
import { ActionButton, ActionPill as SharedActionPill } from "@/components/ui";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";

/** Development-only examples of the shared production action controls. */
export function ActionPill({
  name,
  onAction,
}: {
  name: string;
  onAction: (action: string) => void;
}) {
  return (
    <SharedActionPill name={name}>
      <ActionButton
        action="view"
        aria-label={`View ${name}`}
        onClick={() => onAction("View")}
      />
      <ActionButton
        action="edit"
        aria-label={`Edit ${name}`}
        onClick={() => onAction("Edit")}
      />
      <ActionButton action="duplicate" onClick={() => onAction("Duplicate")}>
        Duplicate
      </ActionButton>
      <ActionButton
        action="deactivate"
        onClick={() => onAction("Deactivate")}
      />
    </SharedActionPill>
  );
}

export function ActionPillPlayground() {
  const [selection, setSelection] = useState("Choose an action to try it.");
  return (
    <Card
      title="Action pill"
      action={<span className="text-xs text-muted-foreground">Prototype</span>}
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-lg bg-background px-4 py-5">
        <div>
          <p className="text-sm font-medium text-foreground">
            View · Edit · More
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            One pill, on every screen size.
          </p>
        </div>
        <ActionPill
          name="sample record"
          onAction={(action) => setSelection(`${action} · Sample record`)}
        />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-b border-border px-1 pb-3 text-xs text-muted-foreground sm:grid-cols-[minmax(0,1fr)_120px_132px]">
        <span>Package</span>
        <span className="hidden sm:block">Status</span>
        <span>Actions</span>
      </div>
      {["Family Overnight Escape", "Basic Day Tour"].map((name) => (
        <div
          key={name}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-b border-border-soft px-1 py-4 sm:grid-cols-[minmax(0,1fr)_120px_132px]"
        >
          <div className="min-w-0">
            <p
              className="truncate text-[13.5px] font-semibold text-foreground"
              title={name}
            >
              {name}
            </p>
            <span className="mt-1 inline-flex sm:hidden">
              <StatusBadge tone="success">Active</StatusBadge>
            </span>
          </div>
          <span className="hidden sm:block">
            <StatusBadge tone="success">Active</StatusBadge>
          </span>
          <ActionPill
            name={name}
            onAction={(action) => setSelection(`${action} · ${name}`)}
          />
        </div>
      ))}
      <div className="mt-5 flex flex-wrap items-center gap-6">
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Three actions</p>
          <SharedActionPill name="three-action example">
            <ActionButton
              action="view"
              onClick={() => setSelection("View · Three-action example")}
            />
            <ActionButton
              action="edit"
              onClick={() => setSelection("Edit · Three-action example")}
            />
            <ActionButton
              action="deactivate"
              onClick={() => setSelection("Deactivate · Three-action example")}
            />
          </SharedActionPill>
        </div>
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Edit + lifecycle</p>
          <SharedActionPill name="two-action example">
            <ActionButton
              action="edit"
              onClick={() => setSelection("Edit · Two-action example")}
            />
            <ActionButton
              action="activate"
              onClick={() => setSelection("Activate · Two-action example")}
            />
          </SharedActionPill>
        </div>
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Single action</p>
          <ActionButton
            action="view"
            onClick={() => setSelection("View · Single action")}
          />
        </div>
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Review</p>
          <ActionButton
            action="review"
            onClick={() => setSelection("Review · Sample record")}
          />
        </div>
      </div>
      <p role="status" className="mt-4 text-xs text-muted-foreground">
        <span className="font-medium">Interaction preview:</span> {selection}
      </p>
    </Card>
  );
}
