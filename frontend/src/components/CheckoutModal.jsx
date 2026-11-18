import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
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
import apiClient from '../api/client.js';
import { useCart } from '../context/CartContext.jsx';
import { formatRupiah } from '../utils/format.js';
import { validateCheckoutForm, buildOrderPayload } from '../utils/checkoutValidation.js';

export default function CheckoutModal({ isOpen, onClose, storeId: propStoreId, storeName }) {
  const navigate = useNavigate();
  const { items, totalAmount, clearCart, storeId: cartStoreId } = useCart();
  const effectiveStoreId = propStoreId || cartStoreId;

  // Form State
  const [formData, setFormData] = useState({
    customer_name: '',
    customer_phone: '',
    customer_address: '',
    customer_note: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState(null);
  const [orderResult, setOrderResult] = useState(null);

  // Reset form saat modal dibuka kembali
  useEffect(() => {
    if (isOpen) {
      setFormErrors({});
      setApiError(null);
      setOrderResult(null);
    }
  }, [isOpen]);

  // Tutup dengan tombol Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen && !loading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, loading, onClose]);

  // Kunci scroll body saat modal aktif
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Hapus error field saat user mengetik
    if (formErrors[field]) {
      setFormErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
    if (apiError) setApiError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validasi form
    const validation = validateCheckoutForm(formData);
    if (!validation.isValid) {
      setFormErrors(validation.errors);
      return;
    }

    if (!items || items.length === 0) {
      setApiError('Keranjang belanja kosong. Silakan tambahkan menu terlebih dahulu.');
      return;
    }

    if (!effectiveStoreId) {
      setApiError('Informasi toko tidak ditemukan. Silakan refresh halaman.');
      return;
    }

    setLoading(true);
    setApiError(null);

    try {
      const payload = buildOrderPayload({
        storeId: effectiveStoreId,
        formData,
        items,
      });

      const response = await apiClient.post('/orders/checkout', payload);
      const createdOrder = response.data;

      // Sukses: Bersihkan keranjang dan tampilkan layar konfirmasi
      clearCart();
      setOrderResult(createdOrder);
    } catch (err) {
      console.error('Checkout failed:', err);
      const message =
        err.response?.data?.detail ||
        err.response?.data?.message ||
        'Gagal memproses pesanan. Silakan periksa kembali data Anda dan coba lagi.';
      setApiError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleWhatsAppClick = () => {
    if (orderResult?.whatsapp_redirect_url) {
      window.open(orderResult.whatsapp_redirect_url, '_blank', 'noopener,noreferrer');
    }
  };

  const handleTrackOrderClick = () => {
    if (orderResult?.id) {
      onClose();
      navigate(`/order/${orderResult.id}`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="checkout-modal-title">
      <div
        onClick={!loading ? onClose : undefined}
        className="fixed inset-0 bg-stone-900/60 transition-opacity"
        aria-hidden="true"
      />

      <div className="flex min-h-full items-center justify-center p-3 sm:p-4 text-center">
        <div className="relative transform overflow-hidden rounded-lg bg-white text-left shadow-xl transition-all sm:my-8 w-full max-w-lg border border-stone-200 animate-modal-in">
          <div className="flex items-center justify-between border-b border-stone-200 px-5 py-3.5 bg-stone-50">
            <div className="flex items-center space-x-2.5">
              <div className="p-1.5 bg-amber-600 text-white rounded">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div>
                <h3 id="checkout-modal-title" className="text-sm sm:text-base font-bold text-stone-900">
                  {orderResult ? 'Pesanan Berhasil Dicatat' : 'Data Pemesan'}
                </h3>
                <p className="text-xs text-stone-600">
                  {orderResult
                    ? 'Lanjutkan konfirmasi langsung ke penjual via WhatsApp'
                    : storeName
                    ? `Pesanan langsung dikirim ke penjual ${storeName}`
                    : 'Isi nama dan alamat pengiriman'}
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              disabled={loading}
              className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 rounded transition cursor-pointer disabled:opacity-50"
              aria-label="Tutup form pemesanan"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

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
              {apiError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded flex items-start space-x-2 text-red-800 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <div className="font-medium">{apiError}</div>
                </div>
              )}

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
                <div>
                  <label htmlFor="customer_name" className="block text-xs font-semibold text-stone-800 mb-1">
                    Nama Pemesan <span className="text-red-600">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="customer_name"
                      type="text"
                      required
                      value={formData.customer_name}
                      onChange={(e) => handleChange('customer_name', e.target.value)}
                      placeholder="Nama lengkap pemesan"
                      className={`w-full pl-9 pr-3 py-2 text-sm bg-white border rounded focus:outline-none transition ${
                        formErrors.customer_name
                          ? 'border-red-500 focus:ring-2 focus:ring-red-300'
                          : 'border-stone-300 focus:ring-2 focus:ring-amber-500 focus:border-amber-500'
                      }`}
                    />
                  </div>
                  {formErrors.customer_name && (
                    <p className="text-[11px] text-red-700 mt-1">{formErrors.customer_name}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="customer_phone" className="block text-xs font-semibold text-stone-800 mb-1">
                    Nomor WhatsApp <span className="text-red-600">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="customer_phone"
                      type="tel"
                      required
                      value={formData.customer_phone}
                      onChange={(e) => handleChange('customer_phone', e.target.value)}
                      placeholder="08xxxxxxxxxx"
                      className={`w-full pl-9 pr-3 py-2 text-sm bg-white border rounded focus:outline-none transition ${
                        formErrors.customer_phone
                          ? 'border-red-500 focus:ring-2 focus:ring-red-300'
                          : 'border-stone-300 focus:ring-2 focus:ring-amber-500 focus:border-amber-500'
                      }`}
                    />
                  </div>
                  {formErrors.customer_phone ? (
                    <p className="text-[11px] text-red-700 mt-1">{formErrors.customer_phone}</p>
                  ) : (
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      Nomor aktif agar penjual dapat mengonfirmasi pengiriman.
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="customer_address" className="block text-xs font-semibold text-stone-800 mb-1">
                    Alamat Pengantaran <span className="text-red-600">*</span>
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
                    <textarea
                      id="customer_address"
                      required
                      rows={2}
                      value={formData.customer_address}
                      onChange={(e) => handleChange('customer_address', e.target.value)}
                      placeholder="Jalan, nomor rumah, patokan..."
                      className={`w-full pl-9 pr-3 py-2 text-sm bg-white border rounded focus:outline-none transition ${
                        formErrors.customer_address
                          ? 'border-red-500 focus:ring-2 focus:ring-red-300'
                          : 'border-stone-300 focus:ring-2 focus:ring-amber-500 focus:border-amber-500'
                      }`}
                    />
                  </div>
                  {formErrors.customer_address && (
                    <p className="text-[11px] text-red-700 mt-1">{formErrors.customer_address}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="customer_note" className="block text-xs font-semibold text-stone-800 mb-1">
                    Catatan untuk Penjual <span className="text-stone-500 font-normal">(opsional)</span>
                  </label>
                  <div className="relative">
                    <FileText className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="customer_note"
                      type="text"
                      value={formData.customer_note}
                      onChange={(e) => handleChange('customer_note', e.target.value)}
                      placeholder="Misal: sambal dipisah, diantar jam 12"
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-stone-300 rounded focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition"
                    />
                  </div>
                </div>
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
        </div>
      </div>
    </div>
  );
}
