import { AnimatePresence, motion } from "framer-motion";
import { Minus, Plus } from "lucide-react";
import { formatINR } from "../../utils/format";

export interface TicketQuantitySelectorProps {
  quantity: number;
  maxAvailable: number;
  unitPrice: number;
  onChange: (nextQty: number) => void;
  disabled?: boolean;
}

export function TicketQuantitySelector({
  quantity,
  maxAvailable,
  unitPrice,
  onChange,
  disabled = false,
}: TicketQuantitySelectorProps) {
  const safeMax = Math.max(1, maxAvailable);
  const canDec = !disabled && quantity > 1;
  const canInc = !disabled && quantity < safeMax;

  return (
    <div className="border-2 border-[var(--border-ink)] bg-[var(--bg-primary)] p-4 space-y-4">
      <div className="flex items-center justify-between">
        <span className="font-mono-tech text-xs font-bold uppercase tracking-widest text-[var(--ink-muted)]">
          TICKETS
        </span>
        <span className="font-mono-tech text-xs font-extrabold uppercase">
          AVAILABLE: {maxAvailable}
        </span>
      </div>

      <div className="flex items-center justify-between border-2 border-[var(--border-ink)] bg-[var(--bg-surface)]">
        <button
          type="button"
          onClick={() => canDec && onChange(quantity - 1)}
          disabled={!canDec}
          aria-label="Decrease ticket quantity"
          className="min-w-[56px] min-h-[56px] flex items-center justify-center border-r-2 border-[var(--border-ink)] font-mono-tech font-bold cursor-pointer hover:bg-[var(--accent-signal)] hover:text-[var(--accent-signal-ink)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <Minus className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="flex-1 flex items-center justify-center overflow-hidden min-h-[56px]" aria-live="polite">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={quantity}
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -14, opacity: 0 }}
              transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
              className="font-display text-4xl sm:text-5xl leading-none tracking-wider"
            >
              {String(quantity).padStart(2, "0")}
            </motion.span>
          </AnimatePresence>
        </div>

        <button
          type="button"
          onClick={() => canInc && onChange(quantity + 1)}
          disabled={!canInc}
          aria-label="Increase ticket quantity"
          className="min-w-[56px] min-h-[56px] flex items-center justify-center border-l-2 border-[var(--border-ink)] font-mono-tech font-bold cursor-pointer hover:bg-[var(--accent-signal)] hover:text-[var(--accent-signal-ink)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <Plus className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <div className="flex items-baseline justify-between pt-2 border-t-2 border-[var(--border-ink)]">
        <div>
          <div className="font-mono-tech text-xs font-bold uppercase text-[var(--ink-muted)]">
            TOTAL ({quantity} &times; {formatINR(unitPrice)})
          </div>
        </div>
        <div className="font-display text-4xl leading-none text-[var(--accent-signal)]">
          {formatINR(unitPrice * quantity)}
        </div>
      </div>
    </div>
  );
}
