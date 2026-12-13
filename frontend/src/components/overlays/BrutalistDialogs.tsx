import React, { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { BrutalistButton, BrutalistIconButton } from "../primitives/BrutalistButton";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  codeTag?: string;
  children: React.ReactNode;
}

export function Modal({ open, onClose, title, subtitle, codeTag, children }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      onClose();
    };

    dialog.addEventListener("close", handleClose);
    return () => dialog.removeEventListener("close", handleClose);
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      {open ? (
        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-4 border-b-2 border-[var(--border-ink)] pb-4">
            <div className="space-y-1 min-w-0">
              {codeTag ? (
                <div className="font-mono-tech text-xs font-extrabold uppercase tracking-wider text-[var(--accent-signal)]">
                  {codeTag}
                </div>
              ) : null}
              <h1 id={titleId} className="font-display text-3xl sm:text-4xl uppercase leading-none">
                {title}
              </h1>
              {subtitle ? (
                <p className="font-mono-tech text-xs text-[var(--ink-muted)]">{subtitle}</p>
              ) : null}
            </div>
            <BrutalistIconButton label="Close dialog" variant="secondary" onClick={onClose}>
              <X className="w-4 h-4" aria-hidden="true" />
            </BrutalistIconButton>
          </div>
          <div>{children}</div>
        </div>
      ) : null}
    </dialog>
  );
}

export interface ConfirmationPanelProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title: string;
  codeTag?: string;
  description: string;
  facts?: Array<{ label: string; value: string }>;
  keepLabel: string;
  confirmLabel: string;
  loading?: boolean;
  destructive?: boolean;
}

export function ConfirmationPanel({
  open,
  onCancel,
  onConfirm,
  title,
  codeTag = "CONFIRMATION // CHECK",
  description,
  facts,
  keepLabel,
  confirmLabel,
  loading = false,
  destructive = true,
}: ConfirmationPanelProps) {
  return (
    <Modal open={open} onClose={onCancel} title={title} codeTag={codeTag}>
      <div className="space-y-5">
        <p className="text-sm sm:text-base font-medium text-[var(--ink)]">{description}</p>

        {facts && facts.length > 0 ? (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-2 border-[var(--border-ink)] bg-[var(--bg-primary)] p-4">
            {facts.map((fact) => (
              <div key={fact.label}>
                <dt className="font-mono-tech text-xs font-bold uppercase text-[var(--ink-muted)]">
                  {fact.label}
                </dt>
                <dd className="font-mono-tech text-sm font-extrabold uppercase mt-0.5">
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}

        <div className="flex flex-wrap justify-end gap-3 pt-2 border-t-2 border-[var(--border-ink)]">
          {/* Safe cancellation option receives autofocus for destructive confirmations */}
          <BrutalistButton autoFocus variant="secondary" onClick={onCancel} disabled={loading}>
            {keepLabel}
          </BrutalistButton>
          <BrutalistButton
            variant={destructive ? "danger" : "accent"}
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </BrutalistButton>
        </div>
      </div>
    </Modal>
  );
}

export function BottomSheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} codeTag="MOBILE // FILTERS">
      <div className="max-h-[70vh] overflow-y-auto pr-1">{children}</div>
    </Modal>
  );
}
