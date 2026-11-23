import React from 'react';
import { AlertTriangle } from 'lucide-react';
import Button from '../atoms/Button.jsx';
import ModalShell from './ModalShell.jsx';

export default function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title = 'Konfirmasi Tindakan',
  message,
  confirmLabel = 'Ya, Lanjutkan',
  cancelLabel = 'Batal',
  confirmVariant = 'primary',
  loading = false,
  icon = null,
}) {
  const iconBgClass =
    confirmVariant === 'danger'
      ? 'bg-red-50 text-red-700'
      : confirmVariant === 'emerald'
      ? 'bg-emerald-50 text-emerald-700'
      : 'bg-amber-50 text-amber-700';

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      titleId="confirm-modal-title"
      title={title}
      maxWidthClass="max-w-md"
      disabled={loading}
      closeAriaLabel="Tutup konfirmasi"
      icon={
        icon || (
          <div className={`p-1.5 rounded shrink-0 ${iconBgClass}`}>
            <AlertTriangle className="w-4 h-4" />
          </div>
        )
      }
    >
      <div className="p-5 space-y-5 text-xs sm:text-sm text-stone-700">
        <p className="leading-relaxed">{message}</p>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-stone-100">
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={loading}
            className="min-h-[44px] sm:min-h-0"
          >
            {cancelLabel}
          </Button>
          <Button
            variant={confirmVariant}
            loading={loading}
            onClick={onConfirm}
            className="min-h-[44px] sm:min-h-0"
          >
            <span>{confirmLabel}</span>
          </Button>
        </div>
      </div>
    </ModalShell>
  );
}
