// Shared popup + form field in the site's design (theme colours, dark mode, rounded, pill buttons).
// Used by the seller popups (product form, product detail, promotion generator).
import React, { useEffect } from 'react';
import { X, ChevronDown } from 'lucide-react';

export const display = { fontFamily: "'Inter Tight', 'Inter', sans-serif" };
export const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4A7C9B]';

// Popup frame: dimmed backdrop, rounded panel (a bottom sheet on phones), Escape / backdrop click to close.
// `disabled` blocks closing while something is saving.
export function ThemedModal({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  disabled = false,
  maxWidthClass = 'max-w-lg',
  titleId = 'themed-modal-title',
  closeAriaLabel = 'Tutup',
  children,
}) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => e.key === 'Escape' && !disabled && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [isOpen, disabled, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div
        className="animate-backdrop-in fixed inset-0 bg-[#1C1A17]/55 backdrop-blur-[2px]"
        onClick={() => !disabled && onClose()}
        aria-hidden="true"
      />
      <div
        className={`animate-modal-in relative flex max-h-[92vh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-t-[28px] border border-line bg-page text-ink shadow-[0_24px_60px_-20px_rgba(28,26,23,0.6)] sm:rounded-[28px]`}
      >
        <div className="flex items-start justify-between gap-3 px-6 pb-3 pt-6">
          <div className="flex min-w-0 items-start gap-3">
            {icon}
            <div className="min-w-0">
              <h3 id={titleId} className="truncate text-xl font-medium tracking-[-0.02em]" style={display}>
                {title}
              </h3>
              {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={disabled}
            aria-label={closeAriaLabel}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line transition hover:bg-card disabled:opacity-50 cursor-pointer ${focusRing}`}
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

const fieldBase =
  'w-full rounded-2xl border bg-card px-3.5 text-sm text-ink outline-none transition placeholder:text-muted focus:ring-2 ' +
  'autofill:shadow-[inset_0_0_0_1000px_rgb(var(--card))] autofill:[-webkit-text-fill-color:rgb(var(--ink))]';

// Labelled input / textarea / select with optional icon, hint and error.
export function ThemedField({ id, label, required, hint, error, icon, as = 'input', className = '', children, ...props }) {
  const Tag = as;
  const tone = error ? 'border-[#C85A4B] focus:ring-[#C85A4B]/20' : 'border-line focus:border-ink/40 focus:ring-ink/10';
  const size = as === 'textarea' ? 'py-2.5 resize-y' : 'min-h-[44px]';
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-ink">
          {label}
          {required && <span className="text-[#C85A4B]"> *</span>}
        </label>
      )}
      <div className="relative">
        {icon && <span className="pointer-events-none absolute left-3.5 top-3 text-muted">{icon}</span>}
        <Tag
          id={id}
          required={required}
          aria-invalid={Boolean(error)}
          className={`${fieldBase} ${tone} ${size} ${icon ? 'pl-10' : ''} ${as === 'select' ? 'appearance-none pr-10 cursor-pointer' : ''}`}
          {...props}
        >
          {children}
        </Tag>
        {as === 'select' && (
          <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        )}
      </div>
      {error ? (
        <p className="mt-1 text-xs text-[#C85A4B]">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

const btnBase = `inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-5 text-sm font-semibold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${focusRing}`;
export const btnSolid = `${btnBase} bg-ink text-page hover:opacity-90`;
export const btnOutline = `${btnBase} border border-line bg-card text-ink hover:bg-line`;
export const btnSuccess = `${btnBase} bg-[#4E8752] text-[#FAF7F0] hover:bg-[#447A48]`;