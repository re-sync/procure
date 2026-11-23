import React from 'react';
import {
  CheckCircle2,
  MessageCircle,
  AlertCircle,
  Loader2,
  ShoppingBag,
  ArrowRight,
  User,
  Phone,
  MapPin,
  FileText,
} from 'lucide-react';
import { useCheckoutForm } from '../../hooks/useCheckoutForm.js';
import AlertBanner from '../atoms/AlertBanner.jsx';
import FormField from '../molecules/FormField.jsx';
import ModalShell from '../molecules/ModalShell.jsx';
import { formatRupiah } from '../../utils/format.js';

export default function CheckoutModal({ isOpen, onClose, storeId: propStoreId, storeName }) {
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
  } = useCheckoutForm({ isOpen, onClose, propStoreId });

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      titleId="checkout-modal-title"
      title={orderResult ? 'Pesanan Berhasil Dicatat' : 'Data Pemesan'}
      subtitle={
        orderResult
          ? 'Lanjutkan konfirmasi langsung ke penjual via WhatsApp'
          : storeName
          ? `Pesanan langsung dikirim ke penjual ${storeName}`
          : 'Isi nama dan alamat pengiriman'
      }
      icon={
        <div className="p-1.5 bg-amber-600 text-white rounded shrink-0">
          <ShoppingBag className="w-4 h-4" />
        </div>
      }
      disabled={loading}
      closeAriaLabel="Tutup form pemesanan"
    >

          {orderResult ? (
            <div className="p-5 sm:p-6 text-center">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-700 rounded-full flex items-center justify-center mx-auto mb-3 border border-emerald-200">
                <CheckCircle2 className="w-7 h-7" />
              </div>

              <h4 className="text-xl font-bold text-stone-900 mb-1">
                Pesanan Siap Dikirim ke WhatsApp
              </h4>
              <p className="text-xs sm:text-sm text-stone-600 mb-5">
                Halo <span className="font-semibold text-stone-900">{orderResult.customer_name}</span>, data pesanan sudah kami simpan. Silakan klik tombol di bawah untuk membuka obrolan WhatsApp dengan penjual.
              </p>

              <div className="bg-stone-50 border border-stone-200 rounded p-3.5 text-left mb-5 space-y-2 text-xs sm:text-sm">
                <div className="flex justify-between items-center pb-2 border-b border-stone-200">
                  <span className="text-stone-500 text-xs">Nomor Pesanan:</span>
                  <span className="font-mono font-bold text-stone-900 text-xs bg-stone-100 px-2 py-0.5 rounded border border-stone-300">
                    {orderResult.id}
                  </span>
                </div>

                <div className="flex justify-between items-center pb-2 border-b border-stone-200">
                  <span className="text-stone-500 text-xs">Total Pembayaran:</span>
                  <span className="font-bold text-sm text-stone-900">
                    {formatRupiah(orderResult.total_amount)}
                  </span>
                </div>

                <div className="flex justify-between items-start pt-0.5 text-xs">
                  <span className="text-stone-500 shrink-0 mr-2">Alamat Antar:</span>
                  <span className="font-medium text-stone-800 text-right line-clamp-2">
                    {orderResult.customer_address}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5">
                {orderResult.whatsapp_redirect_url && (
                  <button
                    type="button"
                    onClick={handleWhatsAppClick}
                    className="w-full min-h-[44px] flex items-center justify-center space-x-2 bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white px-4 py-2.5 rounded font-semibold transition cursor-pointer text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Buka WhatsApp Sekarang</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleTrackOrderClick}
                  className="w-full min-h-[40px] flex items-center justify-center space-x-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 px-4 py-2 rounded font-medium border border-stone-300 transition cursor-pointer text-xs sm:text-sm"
                >
                  <span>Pantau Status Pesanan</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <p className="text-[11px] text-stone-500 mt-4">
                Pesan akan otomatis terisi format rincian menu di WhatsApp penjual.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-5 space-y-4 text-left">
              <AlertBanner variant="error">{apiError}</AlertBanner>

              <div className="bg-stone-50 rounded p-3 border border-stone-200">
                <div className="flex justify-between items-center text-xs text-stone-600 mb-1.5">
                  <span className="font-semibold text-stone-800">Rincian Menu</span>
                  <span>{items.length} macam</span>
                </div>
                <div className="max-h-24 overflow-y-auto space-y-1 pr-1 text-xs text-stone-700">
                  {items.map((item) => (
                    <div key={item.id} className="flex justify-between items-center">
                      <span className="truncate pr-2">
                        {item.name} <span className="text-stone-500 font-mono">x{item.quantity}</span>
                      </span>
                      <span className="font-semibold text-stone-900 shrink-0">
                        {formatRupiah((Number(item.price) || 0) * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-stone-200 mt-2 pt-1.5 flex justify-between items-center">
                  <span className="font-semibold text-xs text-stone-700">Total</span>
                  <span className="font-bold text-sm text-stone-900">
                    {formatRupiah(totalAmount)}
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                <FormField
                  id="customer_name"
                  label="Nama Pemesan"
                  required
                  type="text"
                  icon={<User className="w-4 h-4" />}
                  value={formData.customer_name}
                  onChange={(e) => handleChange('customer_name', e.target.value)}
                  placeholder="Nama lengkap pemesan"
                  error={formErrors.customer_name}
                />
                <FormField
                  id="customer_phone"
                  label="Nomor WhatsApp"
                  required
                  type="tel"
                  icon={<Phone className="w-4 h-4" />}
                  value={formData.customer_phone}
                  onChange={(e) => handleChange('customer_phone', e.target.value)}
                  placeholder="08xxxxxxxxxx"
                  hint="Nomor aktif agar penjual dapat mengonfirmasi pengiriman."
                  error={formErrors.customer_phone}
                />
                <FormField
                  id="customer_address"
                  label="Alamat Pengantaran"
                  required
                  as="textarea"
                  rows={2}
                  icon={<MapPin className="w-4 h-4" />}
                  value={formData.customer_address}
                  onChange={(e) => handleChange('customer_address', e.target.value)}
                  placeholder="Jalan, nomor rumah, patokan..."
                  error={formErrors.customer_address}
                />
                <FormField
                  id="customer_note"
                  label="Catatan untuk Penjual (opsional)"
                  type="text"
                  icon={<FileText className="w-4 h-4" />}
                  value={formData.customer_note}
                  onChange={(e) => handleChange('customer_note', e.target.value)}
                  placeholder="Misal: sambal dipisah, diantar jam 12"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[44px] flex items-center justify-center space-x-2 bg-amber-600 hover:bg-amber-700 disabled:bg-stone-300 text-white py-2.5 px-4 rounded font-semibold transition cursor-pointer text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 tap-press"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Menyiapkan Pesanan...</span>
                    </>
                  ) : (
                    <>
                      <span>Lanjut Pesan via WhatsApp</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
    </ModalShell>
  );
}
