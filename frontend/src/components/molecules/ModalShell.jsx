import React, { useRef } from 'react';
import { X } from 'lucide-react';
import { useModalBehavior } from '../../hooks/useModalBehavior.js';

export default function ModalShell({
  isOpen,
  onClose,
  titleId,
  title,
  subtitle = null,
  icon = null,
  headerExtra = null,
  maxWidthClass = 'max-w-lg',
  disabled = false,
  closeAriaLabel = 'Tutup dialog',
  children,
}) {
  const modalRef = useRef(null);
  useModalBehavior({ isOpen, onClose, modalRef, disabled });

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 flex items-end sm:items-center justify-center p-0 sm:p-4 animate-backdrop-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget && !disabled) onClose();
      }}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className={`bg-white rounded-t-2xl sm:rounded-lg border border-stone-200 shadow-xl w-full ${maxWidthClass} max-h-[92dvh] flex flex-col overflow-hidden overscroll-contain focus:outline-none animate-modal-in`}
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-stone-200 flex items-center justify-between gap-2 bg-stone-50 shrink-0">
          <div className="flex items-center space-x-2.5 min-w-0">
            {icon}
            <div className="min-w-0">
              <h2 id={titleId} className="text-sm sm:text-base font-bold text-stone-900 truncate">
                {title}
              </h2>
              {subtitle && <p className="text-xs text-stone-600 truncate">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            {headerExtra}
            <button
              type="button"
              onClick={onClose}
              disabled={disabled}
              className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 flex items-center justify-center p-1.5 text-stone-500 hover:text-stone-800 rounded transition cursor-pointer disabled:opacity-50 tap-press-sm"
              aria-label={closeAriaLabel}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {children}
      </div>
    </div>
  );
}
