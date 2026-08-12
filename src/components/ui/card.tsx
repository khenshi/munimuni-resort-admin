"use client";

import { type ReactNode, type FC, type CSSProperties } from "react";

export const Card: FC<{
  children: ReactNode;
  title?: string;
  action?: ReactNode;
  style?: CSSProperties;
}> = ({ children, title, action, style }) => (
  <div
    style={{
      background: "#ffffff",
      border: "1px solid #e5e5e5",
      borderRadius: 12,
      overflow: "hidden",
      boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
      ...style,
    }}
  >
    {(title || action) && (
      <div
        style={{
          padding: "14px 18px",
          borderBottom: "1px solid #f0f0f0",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
        }}
      >
        {title && (
          <h3
            style={{
              margin: 0,
              fontSize: 14,
              fontWeight: 600,
              color: "#0a0a0a",
              letterSpacing: "-0.01em",
            }}
          >
            {title}
          </h3>
        )}
        {action}
      </div>
    )}
    <div style={{ padding: title || action ? 16 : 18 }}>{children}</div>
  </div>
);
