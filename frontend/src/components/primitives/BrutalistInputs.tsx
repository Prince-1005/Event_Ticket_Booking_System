import React, { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

interface BaseFieldProps {
  label: string;
  fieldNumber?: string;
  error?: string;
  hint?: React.ReactNode;
}

export interface BrutalistInputProps
  extends React.InputHTMLAttributes<HTMLInputElement>,
    BaseFieldProps {
  enablePasswordToggle?: boolean;
}

export const BrutalistInput = React.forwardRef<HTMLInputElement, BrutalistInputProps>(
  function BrutalistInput(
    {
      label,
      fieldNumber,
      error,
      hint,
      id,
      type = "text",
      enablePasswordToggle = false,
      className = "",
      ...props
    },
    ref,
  ) {
    const autoId = useId();
    const inputId = id ?? `field-${autoId}`;
    const hintId = `${inputId}-hint`;
    const errId = `${inputId}-err`;
    const [showPassword, setShowPassword] = useState(false);

    const describedByParts: string[] = [];
    if (hint) describedByParts.push(hintId);
    if (error) describedByParts.push(errId);

    const resolvedType = enablePasswordToggle && type === "password" ? (showPassword ? "text" : "password") : type;

    return (
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <label
            htmlFor={inputId}
            className="block font-mono-tech text-xs font-bold uppercase tracking-wider text-[var(--ink)]"
          >
            {fieldNumber ? <span className="text-[var(--accent-signal)] mr-1.5">{fieldNumber}</span> : null}
            {label}
          </label>
        </div>

        {/* Hint intentionally placed above input so assistive tech reads instructions prior to typing */}
        {hint ? (
          <div id={hintId} className="text-xs text-[var(--ink-muted)] font-mono-tech">
            {hint}
          </div>
        ) : null}

        <div className="relative flex items-center">
          <input
            ref={ref}
            id={inputId}
            type={resolvedType}
            aria-invalid={error ? "true" : undefined}
            aria-describedby={describedByParts.length > 0 ? describedByParts.join(" ") : undefined}
            className={`brutal-input ${enablePasswordToggle ? "pr-24" : ""} ${className}`}
            {...props}
          />
          {enablePasswordToggle ? (
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-pressed={showPassword}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-1.5 min-h-[34px] px-2.5 inline-flex items-center gap-1 border border-[var(--border-ink)] bg-[var(--bg-surface-alt)] font-mono-tech text-xs font-bold uppercase cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-3.5 h-3.5" aria-hidden="true" /> : <Eye className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>{showPassword ? "HIDE" : "SHOW"}</span>
            </button>
          ) : null}
        </div>

        {error ? (
          <p id={errId} className="text-xs font-mono-tech font-bold text-[var(--status-error)]">
            [ ! ] {error}
          </p>
        ) : null}
      </div>
    );
  },
);

export interface BrutalistSelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement>,
    BaseFieldProps {
  options: Array<{ value: string; label: string }>;
  placeholderOption?: string;
}

export function BrutalistSelect({
  label,
  fieldNumber,
  error,
  hint,
  id,
  options,
  placeholderOption,
  className = "",
  ...props
}: BrutalistSelectProps) {
  const autoId = useId();
  const selectId = id ?? `select-${autoId}`;
  const errId = `${selectId}-err`;
  const hintId = `${selectId}-hint`;

  const describedByParts: string[] = [];
  if (hint) describedByParts.push(hintId);
  if (error) describedByParts.push(errId);

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={selectId}
        className="block font-mono-tech text-xs font-bold uppercase tracking-wider text-[var(--ink)]"
      >
        {fieldNumber ? <span className="text-[var(--accent-signal)] mr-1.5">{fieldNumber}</span> : null}
        {label}
      </label>

      {hint ? (
        <div id={hintId} className="text-xs text-[var(--ink-muted)] font-mono-tech">
          {hint}
        </div>
      ) : null}

      <select
        id={selectId}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={describedByParts.length > 0 ? describedByParts.join(" ") : undefined}
        className={`brutal-input cursor-pointer ${className}`}
        {...props}
      >
        {placeholderOption ? <option value="">{placeholderOption}</option> : null}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

      {error ? (
        <p id={errId} className="text-xs font-mono-tech font-bold text-[var(--status-error)]">
          [ ! ] {error}
        </p>
      ) : null}
    </div>
  );
}

export type BrutalistDateInputProps = Omit<BrutalistInputProps, "type"> & {
  type?: "date" | "datetime-local" | "time";
};

export const BrutalistDateInput = React.forwardRef<HTMLInputElement, BrutalistDateInputProps>(
  function BrutalistDateInput({ type = "date", ...props }, ref) {
    return <BrutalistInput ref={ref} type={type} {...props} />;
  },
);
