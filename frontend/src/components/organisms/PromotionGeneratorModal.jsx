import React from 'react';
import {
  Sparkles,
  Copy,
  Check,
  Send,
  History,
  MessageCircle,
  Instagram,
  Loader2,
} from 'lucide-react';
import { usePromotionGenerator } from '../../hooks/usePromotionGenerator.js';
import AlertBanner from '../atoms/AlertBanner.jsx';
import ModalShell from '../molecules/ModalShell.jsx';

export default function PromotionGeneratorModal({
  isOpen,
  onClose,
  initialProductId = '',
  products = [],
}) {
  const {
    productId,
    setProductId,
    channel,
    setChannel,
    customNote,
    setCustomNote,
    loading,
    generatedText,
    source,
    copied,
    errorMessage,
    history,
    loadingHistory,
    showHistory,
    setShowHistory,
    handleGenerate,
    handleCopy,
    handleUseHistoryItem,
  } = usePromotionGenerator({ isOpen, initialProductId });

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      titleId="promo-generator-title"
      title="Buat Teks Promosi Toko"
      subtitle="Tulis caption promosi otomatis untuk status WhatsApp atau Instagram menu Anda"
      maxWidthClass="max-w-2xl"
      disabled={loading}
      closeAriaLabel="Tutup form promosi"
    >
      <div className="p-5 overflow-y-auto space-y-4 flex-1">
        <AlertBanner variant="error">{errorMessage}</AlertBanner>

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
      </ModalShell>
  );
}
