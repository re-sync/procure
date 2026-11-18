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
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-indigo-50 to-white">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 bg-indigo-600 text-white rounded-xl shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Generator Promosi AI</h2>
              <p className="text-xs text-gray-500">
                Buat materi copywriting promosi otomatis berbasis katalog produk Anda
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition"
            aria-label="Tutup modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {errorMessage && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start space-x-2 text-sm text-red-700">
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleGenerate} className="space-y-4">
            {/* Target Produk */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1.5">
                Target Produk
              </label>
              <select
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
              >
                <option value="">Promosi Toko Secara Umum (Semua Menu)</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — Rp {Number(p.price).toLocaleString('id-ID')}
                  </option>
                ))}
              </select>
            </div>

            {/* Kanal Promosi */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1.5">
                Kanal Media Sosial
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setChannel('WHATSAPP_STATUS')}
                  className={`flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition ${
                    channel === 'WHATSAPP_STATUS'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/30'
                      : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <MessageCircle className="w-4 h-4 text-emerald-600" />
                  <span>WhatsApp Status</span>
                </button>
                <button
                  type="button"
                  onClick={() => setChannel('INSTAGRAM_CAPTION')}
                  className={`flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition ${
                    channel === 'INSTAGRAM_CAPTION'
                      ? 'border-pink-500 bg-pink-50 text-pink-800 ring-2 ring-pink-500/30'
                      : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <Instagram className="w-4 h-4 text-pink-600" />
                  <span>Instagram Caption</span>
                </button>
              </div>
            </div>

            {/* Catatan Tambahan */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700 mb-1.5">
                Catatan Tambahan (Opsional)
              </label>
              <input
                type="text"
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="Contoh: Diskon 20% khusus hari ini, gratis ongkir, stok terbatas"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition placeholder:text-gray-400"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setShowHistory(!showHistory)}
                className="inline-flex items-center space-x-1.5 text-xs font-semibold text-gray-600 hover:text-indigo-600 py-2 px-2.5 rounded-lg hover:bg-gray-100 transition"
              >
                <History className="w-3.5 h-3.5" />
                <span>{showHistory ? 'Tutup Riwayat' : `Riwayat Promosi (${history.length})`}</span>
              </button>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-medium px-5 py-2.5 rounded-xl shadow-sm text-sm transition"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sedang Membuat Materi...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Generate Promosi</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Generated Result Output */}
          {generatedText && (
            <div className="mt-5 pt-4 border-t border-gray-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-gray-700">
                  Hasil Teks Promosi (Dapat Diedit)
                </span>
                {source && (
                  <span
                    className={`inline-flex items-center space-x-1 text-xs px-2.5 py-1 rounded-full font-medium ${
                      source === 'GEMINI_LLM'
                        ? 'bg-indigo-100 text-indigo-700 border border-indigo-200'
                        : 'bg-amber-100 text-amber-800 border border-amber-200'
                    }`}
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>
                      {source === 'GEMINI_LLM' ? 'Gemini AI Model' : 'Template Pintar (Fallback)'}
                    </span>
                  </span>
                )}
              </div>

              <textarea
                rows={5}
                value={generatedText}
                onChange={(e) => setGeneratedText(e.target.value)}
                className="w-full p-3.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-sans leading-relaxed text-gray-800"
              />

              <div className="flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2 rounded-xl shadow-sm transition"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Tersalin ke Clipboard!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Salin Teks</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* History Panel */}
          {showHistory && (
            <div className="mt-4 pt-4 border-t border-gray-200 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-700">
                Riwayat Promosi Sebelumnya
              </h3>
              {loadingHistory ? (
                <div className="text-center py-4 text-xs text-gray-500">
                  <Loader2 className="w-4 h-4 animate-spin inline-block mr-1" />
                  Memuat riwayat...
                </div>
              ) : history.length === 0 ? (
                <p className="text-xs text-gray-400 italic">Belum ada riwayat promosi.</p>
              ) : (
                <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-xl text-xs space-y-1.5 transition"
                    >
                      <div className="flex items-center justify-between text-gray-500">
                        <span className="font-semibold text-gray-700">
                          {item.channel === 'WHATSAPP_STATUS' ? 'WhatsApp Status' : 'Instagram Caption'}
                        </span>
                        <span>{new Date(item.created_at).toLocaleDateString('id-ID')}</span>
                      </div>
                      <p className="text-gray-800 line-clamp-2 whitespace-pre-line">
                        {item.generated_text}
                      </p>
                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          onClick={() => handleUseHistoryItem(item)}
                          className="text-indigo-600 hover:text-indigo-800 font-semibold"
                        >
                          Gunakan Teks Ini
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
