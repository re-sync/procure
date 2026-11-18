import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  Copy,
  Check,
  Send,
  History,
  MessageCircle,
  Instagram,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import apiClient from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function PromotionGeneratorModal({
  isOpen,
  onClose,
  initialProductId = '',
  products = [],
}) {
  const { seller } = useAuth();
  const storeId = seller?.store?.id;

  const [productId, setProductId] = useState(initialProductId || '');
  const [channel, setChannel] = useState('WHATSAPP_STATUS');
  const [customNote, setCustomNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [generatedText, setGeneratedText] = useState('');
  const [source, setSource] = useState(null);
  const [copied, setCopied] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  // History state
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  // Sync initialProductId when modal opens
  useEffect(() => {
    if (isOpen) {
      setProductId(initialProductId || '');
      setCopied(false);
      setErrorMessage(null);
      fetchHistory();
    }
  }, [isOpen, initialProductId]);

  const fetchHistory = async () => {
    try {
      setLoadingHistory(true);
      const res = await apiClient.get('/promotions');
      setHistory(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.warn('Gagal memuat riwayat promosi:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  if (!isOpen) return null;

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!storeId) {
      setErrorMessage('Informasi toko tidak ditemukan. Silakan login ulang.');
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    setCopied(false);

    try {
      const payload = {
        store_id: storeId,
        product_id: productId || null,
        channel,
        custom_note: customNote.trim() || null,
      };

      const res = await apiClient.post('/promotions/generate', payload);
      setGeneratedText(res.data.generated_text || '');
      setSource(res.data.source || 'GEMINI_LLM');
      // Refresh history
      fetchHistory();
    } catch (err) {
      const detail =
        err.response?.data?.detail || 'Terjadi kesalahan saat memproses generator promosi AI.';
      setErrorMessage(detail);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!generatedText) return;
    try {
      await navigator.clipboard.writeText(generatedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      console.error('Gagal menyalin:', err);
    }
  };

  const handleUseHistoryItem = (item) => {
    setGeneratedText(item.generated_text);
    setChannel(item.channel);
    setSource(null);
    setShowHistory(false);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 flex items-center justify-center p-3 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="promo-generator-title">
      <div className="bg-white rounded-lg border border-stone-200 shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between bg-stone-50">
          <div>
            <h2 id="promo-generator-title" className="text-base font-bold text-stone-900">
              Buat Teks Promosi Toko
            </h2>
            <p className="text-xs text-stone-600">
              Tulis caption promosi otomatis untuk status WhatsApp atau Instagram menu Anda
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 rounded transition cursor-pointer"
            aria-label="Tutup form promosi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {errorMessage && (
            <div className="p-3 bg-red-50 border border-red-200 rounded flex items-start space-x-2 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleGenerate} className="space-y-3.5">
            <div>
              <label htmlFor="target-product" className="block text-xs font-semibold text-stone-800 mb-1">
                Pilih Menu yang Dipromosikan
              </label>
              <select
                id="target-product"
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-stone-300 rounded focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition"
              >
                <option value="">Promosikan Seluruh Toko (Semua Menu)</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — Rp {Number(p.price).toLocaleString('id-ID')}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-800 mb-1">
                Kanal Publikasi
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setChannel('WHATSAPP_STATUS')}
                  className={`flex items-center justify-center space-x-2 px-3 py-2 rounded border text-xs sm:text-sm font-medium transition cursor-pointer ${
                    channel === 'WHATSAPP_STATUS'
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-900 font-semibold'
                      : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  <MessageCircle className="w-4 h-4 text-emerald-700" />
                  <span>Status WhatsApp</span>
                </button>
                <button
                  type="button"
                  onClick={() => setChannel('INSTAGRAM_CAPTION')}
                  className={`flex items-center justify-center space-x-2 px-3 py-2 rounded border text-xs sm:text-sm font-medium transition cursor-pointer ${
                    channel === 'INSTAGRAM_CAPTION'
                      ? 'border-stone-800 bg-stone-100 text-stone-900 font-semibold'
                      : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  <Instagram className="w-4 h-4 text-stone-700" />
                  <span>Caption Instagram</span>
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="promo-note" className="block text-xs font-semibold text-stone-800 mb-1">
                Pesan Khusus Tambahan <span className="text-stone-500 font-normal">(opsional)</span>
              </label>
              <input
                id="promo-note"
                type="text"
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="Misal: beli 2 gratis ongkir, stok terbatas hari ini"
                className="w-full px-3 py-2 text-sm bg-white border border-stone-300 rounded focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition placeholder:text-stone-400"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setShowHistory(!showHistory)}
                className="inline-flex items-center space-x-1.5 text-xs font-medium text-stone-600 hover:text-stone-900 py-1.5 px-2 rounded hover:bg-stone-100 transition cursor-pointer"
              >
                <History className="w-3.5 h-3.5 text-stone-500" />
                <span>{showHistory ? 'Sembunyikan Riwayat' : `Riwayat Promosi (${history.length})`}</span>
              </button>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center space-x-1.5 bg-amber-600 hover:bg-amber-700 disabled:bg-stone-300 text-white font-medium px-4 py-2 rounded text-xs sm:text-sm transition cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Menyusun Teks...</span>
                  </>
                ) : (
                  <span>Buat Teks Promosi</span>
                )}
              </button>
            </div>
          </form>

          {/* Output Teks */}
          {generatedText && (
            <div className="mt-4 pt-3.5 border-t border-stone-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-stone-800">
                  Draf Teks Promosi (Dapat diedit langsung)
                </span>
                {source && (
                  <span className="text-[11px] text-stone-500">
                    {source === 'GEMINI_LLM' ? 'Dihasilkan oleh model AI' : 'Dihasilkan dari pola kalimat'}
                  </span>
                )}
              </div>

              <textarea
                rows={5}
                value={generatedText}
                onChange={(e) => setGeneratedText(e.target.value)}
                aria-label="Hasil teks promosi"
                className="w-full p-3 text-xs sm:text-sm bg-stone-50 border border-stone-300 rounded focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-sans leading-relaxed text-stone-900"
              />

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center space-x-1.5 bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium px-3.5 py-1.5 rounded transition cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Sudah Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin ke WhatsApp</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Riwayat */}
          {showHistory && (
            <div className="mt-4 pt-3 border-t border-stone-200 space-y-2">
              <h3 className="text-xs font-semibold text-stone-800">
                Riwayat Promosi Tersimpan
              </h3>
              {loadingHistory ? (
                <div className="text-center py-3 text-xs text-stone-500">
                  <Loader2 className="w-4 h-4 animate-spin inline-block mr-1" />
                  Memuat riwayat...
                </div>
              ) : history.length === 0 ? (
                <p className="text-xs text-stone-500">Belum ada riwayat promosi.</p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 bg-stone-50 border border-stone-200 rounded text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between text-stone-500">
                        <span className="font-semibold text-stone-800">
                          {item.channel === 'WHATSAPP_STATUS' ? 'WhatsApp Status' : 'Instagram Caption'}
                        </span>
                        <span className="text-[11px]">{new Date(item.created_at).toLocaleDateString('id-ID')}</span>
                      </div>
                      <p className="text-stone-700 line-clamp-2 whitespace-pre-line">
                        {item.generated_text}
                      </p>
                      <div className="flex justify-end pt-0.5">
                        <button
                          type="button"
                          onClick={() => handleUseHistoryItem(item)}
                          className="text-amber-700 hover:text-amber-900 font-medium"
                        >
                          Pakai Teks Ini
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
