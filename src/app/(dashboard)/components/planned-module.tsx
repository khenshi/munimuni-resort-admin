"use client";

import { useState } from "react";
import { Card, EmptyState, PageHeader, Tabs } from "@/components/ui";
import { PlannedActions, type PlannedAction } from "./planned-actions";

export interface PlannedSection {
  label: string;
  description: string;
}

interface PlannedModuleProps {
  title: string;
  actions: PlannedAction[];
  sections: PlannedSection[];
}

export function PlannedModule({
  title,
  actions,
  sections,
}: PlannedModuleProps) {
  const [activeSection, setActiveSection] = useState(sections[0].label);
  const section =
    sections.find(({ label }) => label === activeSection) ?? sections[0];

  return (
    <div>
      <PageHeader title={title}>
        <PlannedActions actions={actions} />
      </PageHeader>

      <Tabs
        tabs={sections.map(({ label }) => label)}
        active={activeSection}
        onChange={setActiveSection}
        ariaLabel={`${title} sections`}
      />

      <Card>
        <EmptyState
          title={`${section.label} is not connected yet`}
          description={section.description}
        />
      </Card>
    </div>
  );
}
