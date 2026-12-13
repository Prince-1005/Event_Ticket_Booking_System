import React from "react";

export type BrutalistButtonVariant = "primary" | "secondary" | "accent" | "danger" | "ghost";
export type BrutalistButtonSize = "sm" | "md" | "lg";

export interface BrutalistButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: BrutalistButtonVariant;
  size?: BrutalistButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  cursorState?: "clickable" | "view" | "drag";
}

const VARIANT_CLASSES: Record<BrutalistButtonVariant, string> = {
  primary: "bg-[var(--ink)] text-[var(--bg-primary)] hover:bg-[var(--accent-signal)] hover:text-[var(--accent-signal-ink)]",
  secondary: "bg-[var(--bg-surface)] text-[var(--ink)] hover:bg-[var(--bg-surface-alt)]",
  accent: "bg-[var(--accent-signal)] text-[var(--accent-signal-ink)] hover:bg-[var(--status-warning)] hover:text-[var(--status-warning-ink)]",
  danger: "bg-[var(--status-error)] text-[var(--status-error-ink)]",
  ghost: "bg-transparent text-[var(--ink)] border-transparent shadow-none hover:border-[var(--border-ink)] hover:bg-[var(--bg-surface)]",
};

const SIZE_CLASSES: Record<BrutalistButtonSize, string> = {
  sm: "min-h-[38px] px-3 py-1.5 text-xs",
  md: "min-h-[44px] px-5 py-2.5 text-xs sm:text-sm",
  lg: "min-h-[52px] px-7 py-3.5 text-sm sm:text-base",
};

export const BrutalistButton = React.forwardRef<HTMLButtonElement, BrutalistButtonProps>(
  function BrutalistButton(
    {
      variant = "primary",
      size = "md",
      loading = false,
      fullWidth = false,
      cursorState = "clickable",
      className = "",
      disabled,
      children,
      type = "button",
      ...props
    },
    ref,
  ) {
    const isDisabled = Boolean(disabled || loading);

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        data-cursor={cursorState}
        className={`brutal-btn ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${
          fullWidth ? "w-full" : ""
        } ${className}`}
        {...props}
      >
        {loading ? (
          <span className="inline-flex items-center gap-2 font-mono-tech" aria-live="polite">
            <span className="inline-block animate-pulse">[ &gt;&gt;&gt; ]</span>
            <span>PROCESSING</span>
          </span>
        ) : (
          children
        )}
      </button>
    );
  },
);

export interface BrutalistIconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: BrutalistButtonVariant;
}

export const BrutalistIconButton = React.forwardRef<HTMLButtonElement, BrutalistIconButtonProps>(
  function BrutalistIconButton(
    { label, variant = "secondary", className = "", type = "button", children, ...props },
    ref,
  ) {
    return (
      <button
        ref={ref}
        type={type}
        aria-label={label}
        data-cursor="clickable"
        className={`brutal-btn min-w-[44px] min-h-[44px] p-2 ${VARIANT_CLASSES[variant]} ${className}`}
        {...props}
      >
        {children}
      </button>
    );
  },
);
