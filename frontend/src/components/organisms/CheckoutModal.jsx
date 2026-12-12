import React, { useEffect } from 'react';
import { CheckCircle2, MessageCircle, Loader2, ShoppingBag, ArrowRight, User, Phone, MapPin, FileText, X } from 'lucide-react';
import { useCheckoutForm } from '../../hooks/useCheckoutForm.js';
import AlertBanner from '../atoms/AlertBanner.jsx';
import { getOrderStatusConfig } from '../../utils/checkoutValidation.js';
import { formatRupiah } from '../../utils/format.js';

const display = { fontFamily: "'Inter Tight', 'Inter', sans-serif" };
const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4A7C9B]';

// Themed modal frame: backdrop, rounded panel (a bottom sheet on phones), Escape and backdrop click to close.
function Modal({ isOpen, onClose, disabled, title, subtitle, icon, children, labelledBy }) {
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
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
      <div
        className="animate-backdrop-in fixed inset-0 bg-[#1C1A17]/55 backdrop-blur-[2px]"
        onClick={() => !disabled && onClose()}
        aria-hidden="true"
      />
      <div className="animate-modal-in relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] border border-line bg-page text-ink shadow-[0_24px_60px_-20px_rgba(28,26,23,0.6)] sm:rounded-[28px]">
        <div className="flex items-start justify-between gap-3 px-6 pb-2 pt-6">
          <div className="flex items-start gap-3">
            {icon}
            <div>
              <h3 id={labelledBy} className="text-xl font-medium tracking-[-0.02em]" style={display}>
                {title}
              </h3>
              {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={disabled}
            aria-label="Tutup form pemesanan"
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line transition hover:bg-card disabled:opacity-50 cursor-pointer ${focusRing}`}
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

// Themed input with icon, hint and error (replaces the shared FormField inside this modal).
function Field({ id, label, required, icon, hint, error, as = 'input', ...props }) {
  const Tag = as;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-ink">
        {label}
        {required && <span className="text-[#C85A4B]"> *</span>}
      </label>
      <div className="relative">
        {icon && <span className="pointer-events-none absolute left-3.5 top-3 text-muted">{icon}</span>}
        <Tag
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className={`w-full rounded-2xl border bg-card py-2.5 pl-10 pr-3.5 text-sm text-ink outline-none transition placeholder:text-muted focus:ring-2 ${
            error ? 'border-[#C85A4B] focus:ring-[#C85A4B]/20' : 'border-line focus:border-ink/40 focus:ring-ink/10'
          } ${as === 'textarea' ? 'resize-y' : 'min-h-[44px]'} autofill:shadow-[inset_0_0_0_1000px_rgb(var(--card))] autofill:[-webkit-text-fill-color:rgb(var(--ink))]`}
          {...props}
        />
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs text-[#C85A4B]">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1 text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export default function CheckoutModal({ isOpen, onClose, storeName }) {
  const {
    items,
    totalAmount,
    formData,
    formErrors,
    loading,
    apiError,
    orderResult,
    handleChange,
    handleSubmit,
    handleWhatsAppClick,
    handleTrackOrderClick,
  } = useCheckoutForm({ isOpen, onClose });
  const orderStatus = orderResult && getOrderStatusConfig(orderResult.status);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      disabled={loading}
      labelledBy="checkout-modal-title"
      title={orderResult ? 'Pesanan Berhasil Dicatat' : 'Data Pemesan'}
      subtitle={
        orderResult
          ? 'Lanjutkan konfirmasi langsung ke penjual via WhatsApp'
          : storeName
            ? `Lengkapi data untuk memesan dari ${storeName}`
            : 'Isi nama dan alamat pengiriman'
      }
      icon={
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-page">
          <ShoppingBag className="h-4 w-4" />
        </span>
      }
    >
      {orderResult ? (
        <div className="px-6 pb-6 pt-4 text-center">
          <div className="animate-badge-pop mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#4E8752]/15 text-[#4E8752]">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h4 className="mb-1 text-2xl font-medium tracking-[-0.02em]" style={display}>
            Pesanan siap dikirim ke WhatsApp
          </h4>
          <p className="mb-6 text-sm text-muted" role="status">
            Halo <span className="font-semibold text-ink">{orderResult.customer_name}</span>, data pesanan sudah kami simpan.
            Klik tombol di bawah untuk membuka obrolan WhatsApp dengan penjual.
          </p>

          <div className="mb-6 space-y-3 rounded-3xl border border-line bg-card p-4 text-left text-sm">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <span className="text-xs text-muted">Nomor pesanan</span>
              <span className="break-all text-right font-mono text-xs font-bold">{orderResult.id}</span>
            </div>
            <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
              <span className="text-xs text-muted">Status</span>
              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${orderStatus.badgeClass}`}>
                {orderStatus.label}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-line pb-3">
              <span className="text-xs text-muted">Total pembayaran</span>
              <span className="text-lg font-medium tracking-[-0.02em]" style={display}>
                {formatRupiah(orderResult.total_amount)}
              </span>
            </div>
            <div className="flex items-start justify-between text-xs">
              <span className="mr-2 shrink-0 text-muted">Alamat antar</span>
              <span className="line-clamp-2 text-right font-medium">{orderResult.customer_address}</span>
            </div>
          </div>

          <div className="space-y-2.5">
            {orderResult.whatsapp_redirect_url && (
              <button
                type="button"
                onClick={handleWhatsAppClick}
                className={`flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#4E8752] px-5 text-sm font-semibold text-[#FAF7F0] transition hover:bg-[#447A48] cursor-pointer tap-press ${focusRing}`}
              >
                <MessageCircle className="h-4 w-4" />
                Buka WhatsApp Sekarang
              </button>
            )}
            <button
              type="button"
              onClick={handleTrackOrderClick}
              className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full border border-line bg-card px-5 text-sm font-semibold transition hover:bg-line cursor-pointer ${focusRing}`}
            >
              Pantau Status Pesanan
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <p className="mt-4 text-[11px] text-muted">Pesan akan otomatis terisi format rincian menu di WhatsApp penjual.</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5 px-6 pb-6 pt-4 text-left">
          <AlertBanner variant="error">{apiError}</AlertBanner>

          {/* Order summary */}
          <div className="rounded-3xl border border-line bg-card p-4">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-semibold">Rincian Menu</span>
              <span className="text-muted">{items.length} macam</span>
            </div>
            <div className="max-h-28 space-y-1.5 overflow-y-auto pr-1 text-sm">
              {items.map((item) => (
                <div key={item.id} className="flex items-center justify-between">
                  <span className="truncate pr-2">
                    {item.name} <span className="font-mono text-xs text-muted">x{item.quantity}</span>
                  </span>
                  <span className="shrink-0 font-semibold">{formatRupiah((Number(item.price) || 0) * item.quantity)}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-end justify-between border-t border-line pt-3">
              <span className="text-xs font-semibold text-muted">Total</span>
              <span className="text-xl font-medium tracking-[-0.02em]" style={display}>
                {formatRupiah(totalAmount)}
              </span>
            </div>
          </div>

          <fieldset disabled={loading} className="space-y-3.5">
            <Field
              id="customer_name"
              label="Nama Pemesan"
              required
              type="text"
              icon={<User className="h-4 w-4" />}
              value={formData.customer_name}
              onChange={(e) => handleChange('customer_name', e.target.value)}
              placeholder="Nama lengkap pemesan"
              error={formErrors.customer_name}
            />
            <Field
              id="customer_phone"
              label="Nomor WhatsApp"
              required
              type="tel"
              icon={<Phone className="h-4 w-4" />}
              value={formData.customer_phone}
              onChange={(e) => handleChange('customer_phone', e.target.value)}
              placeholder="08xxxxxxxxxx"
              hint="Nomor aktif agar penjual dapat mengonfirmasi pengiriman."
              error={formErrors.customer_phone}
            />
            <Field
              id="customer_address"
              label="Alamat Pengantaran"
              required
              as="textarea"
              rows={2}
              icon={<MapPin className="h-4 w-4" />}
              value={formData.customer_address}
              onChange={(e) => handleChange('customer_address', e.target.value)}
              placeholder="Jalan, nomor rumah, patokan..."
              error={formErrors.customer_address}
            />
            <Field
              id="customer_note"
              label="Catatan untuk Penjual (opsional)"
              type="text"
              icon={<FileText className="h-4 w-4" />}
              value={formData.customer_note}
              onChange={(e) => handleChange('customer_note', e.target.value)}
              placeholder="Misal: sambal dipisah, diantar jam 12"
            />
          </fieldset>

          <button
            type="submit"
            disabled={loading || items.length === 0}
            className={`flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-page transition hover:opacity-90 disabled:opacity-50 cursor-pointer tap-press ${focusRing}`}
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span role="status">Pesanan sedang diproses…</span>
              </>
            ) : (
              <>
                Buat Pesanan
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      )}
    </Modal>
  );
}
