import React from "react";

export interface FilterChipOption {
  value: string;
  label: string;
}

export interface FilterChipProps {
  label: string;
  selected: boolean;
  onClick: () => void;
}

export function FilterChip({ label, selected, onClick }: FilterChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      data-cursor="clickable"
      className={`min-h-[38px] px-3 py-1.5 border-2 border-[var(--border-ink)] font-mono-tech text-xs font-bold uppercase tracking-wider shrink-0 cursor-pointer transition-transform duration-150 ${
        selected
          ? "bg-[var(--accent-signal)] text-[var(--accent-signal-ink)] -translate-y-0.5 shadow-[3px_3px_0_var(--border-ink)]"
          : "bg-[var(--bg-surface)] text-[var(--ink)] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[3px_3px_0_var(--border-ink)]"
      }`}
    >
      [ {label} ]
    </button>
  );
}

export interface FilterStripProps {
  label: string;
  options: FilterChipOption[];
  value: string;
  onChange: (value: string) => void;
  rightSlot?: React.ReactNode;
}

export function FilterStrip({ label, options, value, onChange, rightSlot }: FilterStripProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
          {label}
        </span>
        {rightSlot}
      </div>
      <div className="filter-strip" role="group" aria-label={label}>
        {options.map((opt) => (
          <FilterChip
            key={opt.value}
            label={opt.label}
            selected={value === opt.value}
            onClick={() => onChange(opt.value)}
          />
        ))}
      </div>
    </div>
  );
}
