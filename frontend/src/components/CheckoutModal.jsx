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
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* Backdrop */}
      <div
        onClick={!loading ? onClose : undefined}
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
        aria-hidden="true"
      />

      <div className="flex min-h-full items-center justify-center p-4 text-center sm:p-0">
        <div className="relative transform overflow-hidden rounded-2xl bg-white text-left shadow-2xl transition-all sm:my-8 w-full max-w-lg border border-gray-200">
          {/* Header Modal */}
          <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4 bg-slate-50/70">
            <div className="flex items-center space-x-2.5">
              <div className="p-2 bg-indigo-600 text-white rounded-xl shadow-xs">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  {orderResult ? 'Konfirmasi Pesanan' : 'Form Pemesanan'}
                </h3>
                <p className="text-xs text-gray-500 font-medium">
                  {orderResult
                    ? 'Pesanan siap diteruskan ke WhatsApp'
                    : storeName
                    ? `Pesan langsung dari ${storeName}`
                    : 'Lengkapi data pengiriman Anda'}
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              disabled={loading}
              className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-200/60 rounded-lg transition cursor-pointer disabled:opacity-50"
              aria-label="Tutup modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* TAMPILAN SUKSES PESANAN DIBUAT */}
          {orderResult ? (
            <div className="p-6 sm:p-8 text-center animate-in fade-in zoom-in-95 duration-200">
              <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4 border border-emerald-100 shadow-xs">
                <CheckCircle2 className="w-10 h-10" />
              </div>

              <h4 className="text-2xl font-black text-gray-900 mb-1">
                Pesanan Berhasil Dibuat!
              </h4>
              <p className="text-sm text-gray-600 mb-6">
                Terima kasih <span className="font-semibold text-gray-900">{orderResult.customer_name}</span>.
                Pesanan Anda telah dicatat di sistem kami.
              </p>

              {/* Kartu Ringkasan Info Order */}
              <div className="bg-slate-50 border border-gray-200 rounded-xl p-4 text-left mb-6 space-y-2.5 text-sm">
                <div className="flex justify-between items-center pb-2 border-b border-gray-200/80">
                  <span className="text-gray-500 text-xs">ID Pesanan:</span>
                  <span className="font-mono font-bold text-indigo-700 text-xs bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                    {orderResult.id}
                  </span>
                </div>

                <div className="flex justify-between items-center pb-2 border-b border-gray-200/80">
                  <span className="text-gray-500 text-xs">Total Pembayaran:</span>
                  <span className="font-extrabold text-base text-gray-900">
                    {formatRupiah(orderResult.total_amount)}
                  </span>
                </div>

                <div className="flex justify-between items-start pt-0.5 text-xs">
                  <span className="text-gray-500 shrink-0 mr-2">Alamat Kirim:</span>
                  <span className="font-medium text-gray-700 text-right line-clamp-2">
                    {orderResult.customer_address}
                  </span>
                </div>
              </div>

              {/* Aksi Utama: Tombol WhatsApp & Cek Status */}
              <div className="space-y-3">
                {orderResult.whatsapp_redirect_url && (
                  <button
                    type="button"
                    onClick={handleWhatsAppClick}
                    className="w-full flex items-center justify-center space-x-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white py-3.5 px-4 rounded-xl font-bold shadow-md hover:shadow-emerald-200 transition cursor-pointer text-sm"
                  >
                    <MessageCircle className="w-5 h-5" />
                    <span>Konfirmasi Pesanan via WhatsApp 💬</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleTrackOrderClick}
                  className="w-full flex items-center justify-center space-x-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 py-3 px-4 rounded-xl font-semibold border border-indigo-200 transition cursor-pointer text-sm"
                >
                  <span>Cek Status Pesanan</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <p className="text-[11px] text-gray-400 mt-4">
                Tip: Kirimkan pesan konfirmasi WhatsApp ke penjual agar pesanan segera diproses.
              </p>
            </div>
          ) : (
            /* FORM CHECKOUT */
            <form onSubmit={handleSubmit} className="p-6 space-y-5 text-left">
              {/* Alert Error API Backend */}
              {apiError && (
                <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl flex items-start space-x-2.5 text-red-700 text-xs animate-in fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="font-medium">{apiError}</div>
                </div>
              )}

              {/* Ringkasan Pesanan Ringkas */}
              <div className="bg-slate-50 rounded-xl p-3.5 border border-gray-200/80">
                <div className="flex justify-between items-center text-xs text-gray-600 mb-2">
                  <span className="font-semibold text-gray-700">Ringkasan Pesanan</span>
                  <span className="text-gray-500">{items.length} jenis item</span>
                </div>
                <div className="max-h-24 overflow-y-auto space-y-1 pr-1 text-xs text-gray-600">
                  {items.map((item) => (
                    <div key={item.id} className="flex justify-between items-center">
                      <span className="truncate pr-2">
                        {item.name} <span className="text-gray-400 font-mono">x{item.quantity}</span>
                      </span>
                      <span className="font-medium text-gray-800 shrink-0">
                        {formatRupiah((Number(item.price) || 0) * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-gray-200 mt-2.5 pt-2 flex justify-between items-center text-sm">
                  <span className="font-bold text-gray-800">Total Pembayaran</span>
                  <span className="font-extrabold text-indigo-700 text-base">
                    {formatRupiah(totalAmount)}
                  </span>
                </div>
              </div>

              {/* Form Input fields */}
              <div className="space-y-4">
                {/* Nama Lengkap */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Nama Lengkap <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={formData.customer_name}
                      onChange={(e) => handleChange('customer_name', e.target.value)}
                      placeholder="Contoh: Budi Santoso"
                      className={`w-full pl-9 pr-3 py-2.5 text-sm bg-white border rounded-xl focus:outline-none transition ${
                        formErrors.customer_name
                          ? 'border-red-400 focus:ring-2 focus:ring-red-400'
                          : 'border-gray-200 focus:ring-2 focus:ring-indigo-500'
                      }`}
                    />
                  </div>
                  {formErrors.customer_name && (
                    <p className="text-[11px] text-red-600 mt-1">{formErrors.customer_name}</p>
                  )}
                </div>

                {/* Nomor WhatsApp */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Nomor WhatsApp <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      value={formData.customer_phone}
                      onChange={(e) => handleChange('customer_phone', e.target.value)}
                      placeholder="081234567890"
                      className={`w-full pl-9 pr-3 py-2.5 text-sm bg-white border rounded-xl focus:outline-none transition ${
                        formErrors.customer_phone
                          ? 'border-red-400 focus:ring-2 focus:ring-red-400'
                          : 'border-gray-200 focus:ring-2 focus:ring-indigo-500'
                      }`}
                    />
                  </div>
                  {formErrors.customer_phone ? (
                    <p className="text-[11px] text-red-600 mt-1">{formErrors.customer_phone}</p>
                  ) : (
                    <p className="text-[11px] text-gray-400 mt-1">
                      Nomor akan digunakan penjual untuk konfirmasi dan update pesanan.
                    </p>
                  )}
                </div>

                {/* Alamat Pengiriman */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Alamat Lengkap Pengiriman <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                    <textarea
                      required
                      rows={2}
                      value={formData.customer_address}
                      onChange={(e) => handleChange('customer_address', e.target.value)}
                      placeholder="Nama jalan, nomor rumah, RT/RW, kelurahan, kecamatan, patokan..."
                      className={`w-full pl-9 pr-3 py-2 text-sm bg-white border rounded-xl focus:outline-none transition ${
                        formErrors.customer_address
                          ? 'border-red-400 focus:ring-2 focus:ring-red-400'
                          : 'border-gray-200 focus:ring-2 focus:ring-indigo-500'
                      }`}
                    />
                  </div>
                  {formErrors.customer_address && (
                    <p className="text-[11px] text-red-600 mt-1">{formErrors.customer_address}</p>
                  )}
                </div>

                {/* Catatan Pesanan (Opsional) */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Catatan Pesanan <span className="text-gray-400 font-normal">(opsional)</span>
                  </label>
                  <div className="relative">
                    <FileText className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={formData.customer_note}
                      onChange={(e) => handleChange('customer_note', e.target.value)}
                      placeholder="Contoh: Tolong pisahkan saus sambalnya"
                      className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                    />
                  </div>
                </div>
              </div>

              {/* Tombol Submit */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center space-x-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white py-3.5 px-4 rounded-xl font-bold shadow-md hover:shadow-indigo-200 transition cursor-pointer text-sm"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Memproses Pesanan...</span>
                    </>
                  ) : (
                    <>
                      <span>Buat Pesanan Sekarang</span>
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
