"use client";

import { type ReactNode, type FC, type CSSProperties } from "react";

export const DataText: FC<{ children: ReactNode; style?: CSSProperties }> = ({
  children,
  style,
}) => (
  <span
    className="mm-data"
    style={{
      fontSize: 12,
      color: "#3d3d3d",
      fontWeight: 500,
      whiteSpace: "nowrap",
      ...style,
    }}
  >
    {children}
  </span>
);
