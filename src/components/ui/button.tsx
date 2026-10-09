import type { ButtonHTMLAttributes, Ref } from "react";
import { LoaderCircle } from "lucide-react";

type ButtonVariant =
  | "primary"
  | "secondary"
  | "soft-primary"
  | "success"
  | "on-primary"
  | "ghost"
  | "danger"
  | "link"
  | "action-neutral"
  | "action-segment"
  | "action-menu";
type ButtonSize = "sm" | "md" | "icon";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  ref?: Ref<HTMLButtonElement>;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  "action-neutral":
    "border-border bg-surface text-foreground hover:bg-background",
  "action-segment":
    "border-transparent bg-transparent text-foreground hover:bg-background",
  "action-menu":
    "w-full justify-start border-transparent bg-transparent text-foreground hover:bg-background focus:bg-background",
  primary:
    "border-primary bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(0,0,0,0.06)] hover:border-primary-hover hover:bg-primary-hover",
  secondary: "border-border bg-surface text-foreground hover:border-primary",
  "soft-primary":
    "border-primary/20 bg-primary-soft text-primary hover:border-primary/50",
  success:
    "border-success-border bg-success-soft text-success hover:border-success",
  "on-primary":
    "border-primary-foreground/40 bg-primary-foreground text-primary hover:bg-primary-soft",
  ghost:
    "border-transparent bg-transparent text-muted-foreground hover:bg-border-soft",
  danger:
    "border-destructive-border bg-destructive-soft text-destructive hover:border-destructive",
  link: "border-transparent bg-transparent px-0 py-0.5 text-primary shadow-none hover:underline",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-[12.5px]",
  md: "px-4 py-2 text-[13.5px]",
  icon: "h-9 w-9 shrink-0 justify-center p-0 text-[12.5px]",
};

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || props["aria-busy"]}
      className={`relative inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap ${variant === "action-menu" ? "rounded-lg" : variant.startsWith("action-") ? "rounded-full" : "rounded-[9px]"} border font-body font-semibold tracking-[-0.01em] transition-[background,border-color,color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-50 ${variantClasses[variant]} ${variant === "link" ? "text-[12.5px]" : sizeClasses[size]} ${className}`}
    >
      {loading ? (
        <>
          <span className="inline-flex items-center gap-1.5 opacity-0">
            {children}
          </span>
          <span
            aria-hidden="true"
            className="absolute inset-0 flex items-center justify-center"
          >
            <LoaderCircle
              size={14}
              className="animate-spin motion-reduce:animate-none"
            />
          </span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
