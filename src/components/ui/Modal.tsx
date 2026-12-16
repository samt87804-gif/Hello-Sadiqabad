import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  titleUr?: string;
  description?: string;
  maxWidthClass?: string;
  mobileSheet?: boolean;
  manageFocus?: boolean;
  children: React.ReactNode;
}

export function Modal({
  open, onClose, title, titleUr, description, maxWidthClass = 'max-w-lg',
  mobileSheet = false, manageFocus = false, children,
}: ModalProps) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousActiveElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousBodyOverflow = document.body.style.overflow;
    if (manageFocus) {
      document.body.style.overflow = 'hidden';
      closeButtonRef.current?.focus();
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { onClose(); return; }
      if (!manageFocus || event.key !== 'Tab') return;
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
      );
      if (!focusable?.length) { event.preventDefault(); dialogRef.current?.focus(); return; }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialogRef.current?.contains(document.activeElement))) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (manageFocus) {
        document.body.style.overflow = previousBodyOverflow;
        previousActiveElement?.focus();
      }
    };
  }, [open, onClose, manageFocus]);

  if (!open) return null;
  return createPortal(
    <div
      ref={dialogRef}
      className={`hs-modal-backdrop fixed inset-0 z-50 flex justify-center ${mobileSheet ? 'items-end sm:items-center p-0 sm:p-4' : 'items-center p-3 sm:p-4'} bg-black/55 backdrop-blur-xs`}
      role="dialog" aria-modal="true" aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined} tabIndex={-1}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className={`hs-modal-panel w-full ${maxWidthClass} bg-surface-container-lowest text-on-surface ${mobileSheet ? 'h-[94dvh] sm:h-auto rounded-t-3xl rounded-b-none sm:rounded-2xl max-h-[94dvh] sm:max-h-[calc(100dvh-2rem)] pb-[env(safe-area-inset-bottom)]' : 'rounded-2xl max-h-[calc(100dvh-1.5rem)]'} shadow-2xl border border-outline-variant/40 min-h-0 flex flex-col overflow-hidden`}>
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-outline-variant/30 shrink-0">
          <div className="min-w-0">
            <h3 id={titleId} className="text-base sm:text-lg font-bold text-on-surface truncate">{title}</h3>
            {titleUr && <p className="font-urdu text-xs text-primary leading-relaxed" dir="rtl">{titleUr}</p>}
            {description && <p id={descriptionId} className="mt-1 text-xs text-on-surface-variant">{description}</p>}
          </div>
          <button ref={closeButtonRef} type="button" aria-label="Close modal" onClick={onClose}
            className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low cursor-pointer shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>,
    document.body
  );
}

export function ConfirmDialog({
  open, onClose, onConfirm, title, message, confirmLabel = 'Confirm',
  cancelLabel = 'Cancel', destructive = false, loading = false,
}: {
  open: boolean; onClose: () => void; onConfirm: () => void; title: string; message: string;
  confirmLabel?: string; cancelLabel?: string; destructive?: boolean; loading?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidthClass="max-w-md">
      <p className="text-sm text-on-surface-variant mb-5 leading-relaxed">{message}</p>
      <div className="flex items-center justify-end gap-2.5">
        <button type="button" onClick={onClose} className="min-h-[42px] px-4 rounded-xl border border-outline-variant text-sm font-semibold text-on-surface hover:bg-surface-container-low cursor-pointer">{cancelLabel}</button>
        <button type="button" disabled={loading} onClick={onConfirm}
          className={`min-h-[42px] px-4 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-50 ${destructive ? 'bg-error text-on-error hover:opacity-95' : 'bg-primary text-on-primary hover:bg-primary-container'}`}>
          {loading ? 'Processing…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
