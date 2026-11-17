"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

const ActionsContext = createContext<{
  target: HTMLDivElement | null;
  setTarget: (target: HTMLDivElement | null) => void;
  active: boolean;
} | null>(null);

export function FinancialReportActionsProvider({
  active,
  children,
}: {
  active: boolean;
  children: ReactNode;
}) {
  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  return (
    <ActionsContext.Provider value={{ target, setTarget, active }}>
      {children}
    </ActionsContext.Provider>
  );
}

export function FinancialReportActionsSlot() {
  const context = useContext(ActionsContext);
  return (
    <div
      ref={context?.setTarget}
      className="ml-auto flex flex-wrap items-center gap-2"
    />
  );
}

export function FinancialReportAction({ children }: { children: ReactNode }) {
  const context = useContext(ActionsContext);
  // Embedded ledgers retain their local navigation outside Financial Reports.
  if (!context) return children;
  if (!context.active || !context.target) return null;
  return createPortal(children, context.target);
}
