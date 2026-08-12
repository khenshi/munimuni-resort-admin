"use client";

import { ReactNode, FC } from "react";

export const PageHeader: FC<{
  title: string;
  subtitle?: string;
  children?: ReactNode;
}> = ({ title, subtitle, children }) => (
  <div
    style={{
      display: "flex",
      alignItems: "flex-start",
      justifyContent: "space-between",
      marginBottom: 24,
      flexWrap: "wrap",
      gap: 14,
    }}
  >
    <div style={{ minWidth: 0 }}>
      <h1
        style={{
          fontFamily: "var(--font-body)",
          fontSize: 22,
          fontWeight: 700,
          color: "#000000",
          margin: 0,
          lineHeight: 1.25,
          letterSpacing: "-0.025em",
        }}
      >
        {title}
      </h1>
      {subtitle && (
        <p
          style={{
            color: "#737373",
            margin: "4px 0 0",
            fontSize: 13.5,
            fontWeight: 500,
          }}
        >
          {subtitle}
        </p>
      )}
    </div>
    {children && (
      <div
        style={{
          display: "flex",
          gap: 8,
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        {children}
      </div>
    )}
  </div>
);
