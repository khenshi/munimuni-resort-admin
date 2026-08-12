"use client";

import type {
  ButtonHTMLAttributes,
  CSSProperties,
  MouseEventHandler,
  ReactNode,
} from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md";

interface BtnProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "onClick"
> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  icon?: ReactNode;
}

const variantStyles: Record<ButtonVariant, CSSProperties> = {
  primary: {
    background: "var(--accent)",
    color: "#fff",
    border: "1px solid var(--accent)",
  },
  secondary: {
    background: "var(--surface)",
    color: "var(--ink)",
    border: "1px solid var(--border)",
  },
  ghost: {
    background: "transparent",
    color: "var(--muted)",
    border: "1px solid transparent",
  },
  danger: {
    background: "var(--error-bg)",
    color: "var(--error)",
    border: "1px solid var(--error-bg)",
  },
};

export function Btn({
  children,
  variant = "primary",
  size = "md",
  onClick,
  icon,
  style,
  type = "button",
  ...props
}: BtnProps) {
  const padding = size === "sm" ? "6px 12px" : "8px 16px";
  const fontSize = size === "sm" ? 12.5 : 13.5;

  return (
    <button
      {...props}
      type={type}
      onClick={onClick}
      style={{
        ...variantStyles[variant],
        padding,
        fontSize,
        fontWeight: 600,
        borderRadius: 9,
        cursor: props.disabled ? "not-allowed" : "pointer",
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        fontFamily: "var(--font-body)",
        transition:
          "background 0.12s, border-color 0.12s, color 0.12s, box-shadow 0.12s",
        whiteSpace: "nowrap",
        letterSpacing: "-0.01em",
        boxShadow:
          variant === "primary" ? "0 1px 2px rgba(0,0,0,0.06)" : "none",
        ...style,
      }}
      onMouseEnter={(event) => {
        props.onMouseEnter?.(event);
        if (props.disabled) return;
        if (variant === "primary")
          event.currentTarget.style.background = "var(--accent-hover)";
        if (variant === "secondary")
          event.currentTarget.style.borderColor = "var(--accent)";
        if (variant === "ghost")
          event.currentTarget.style.background = "var(--border-soft)";
      }}
      onMouseLeave={(event) => {
        props.onMouseLeave?.(event);
        if (variant === "primary")
          event.currentTarget.style.background = "var(--accent)";
        if (variant === "secondary")
          event.currentTarget.style.borderColor = "var(--border)";
        if (variant === "ghost")
          event.currentTarget.style.background = "transparent";
      }}
    >
      {icon}
      {children}
    </button>
  );
}
