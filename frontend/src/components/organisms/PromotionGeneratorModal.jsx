import React from 'react';
import { Sparkles, Copy, Check, History, MessageCircle, Camera, Loader2, ChevronDown } from 'lucide-react';
import { usePromotionGenerator } from '../../hooks/usePromotionGenerator.js';
import AlertBanner from '../atoms/AlertBanner.jsx';
import { ThemedModal, ThemedField, btnSolid, focusRing } from '../molecules/ThemedModal.jsx';

const CHANNELS = [
  { id: 'WHATSAPP_STATUS', label: 'Status WhatsApp', icon: MessageCircle, active: 'border-[#4E8752] bg-[#4E8752]/12 text-[#3E7342] dark:text-[#8CC490]' },
  { id: 'INSTAGRAM_CAPTION', label: 'Caption Instagram', icon: Camera, active: 'border-[#C85A4B] bg-[#C85A4B]/12 text-[#A94738] dark:text-[#E08A7D]' },
];

// Nilai id harus sama dengan kunci STYLES di ai-service/app/promo.py
const STYLES = [
  { id: 'santai', label: 'Santai', hint: 'Akrab, seperti ngobrol' },
  { id: 'formal', label: 'Formal', hint: 'Sopan dan profesional' },
  { id: 'promo', label: 'Promo', hint: 'Semangat, ajak langsung beli' },
];

export default function PromotionGeneratorModal({ isOpen, onClose, initialProductId = '', products = [] }) {
  const {
    productId,
    setProductId,
    channel,
    setChannel,
    style,
    setStyle,
    customNote,
    setCustomNote,
    loading,
    generatedText,
    setGeneratedText,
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
    <ThemedModal
      isOpen={isOpen}
      onClose={onClose}
      titleId="promo-generator-title"
      title="Buat Teks Promosi Toko"
      subtitle="Tulis caption promosi otomatis untuk status WhatsApp atau Instagram menu Anda"
      maxWidthClass="max-w-2xl"
      disabled={loading}
      closeAriaLabel="Tutup form promosi"
      icon={
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D4A338]/20 text-[#B58A22] dark:text-[#E3BB5C]">
          <Sparkles className="h-4 w-4" />
        </span>
      }
    >
      <div className="space-y-5 px-6 pb-6 pt-2">
        <AlertBanner variant="error">{errorMessage}</AlertBanner>

        <form onSubmit={handleGenerate} className="space-y-4">
          <ThemedField id="target-product" label="Pilih Menu yang Dipromosikan" as="select" value={productId} onChange={(e) => setProductId(e.target.value)}>
            <option value="">Promosikan Seluruh Toko (Semua Menu)</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — Rp {Number(p.price).toLocaleString('id-ID')}
              </option>
            ))}
          </ThemedField>

          <div>
            <p className="mb-1.5 text-xs font-semibold">Kanal Publikasi</p>
            <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Kanal publikasi">
              {CHANNELS.map(({ id, label, icon: Icon, active }) => {
                const on = channel === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setChannel(id)}
                    className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 px-3 text-sm font-semibold transition cursor-pointer ${focusRing} ${
                      on ? active : 'border-line bg-card text-muted hover:text-ink'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-semibold">Gaya Bahasa</p>
            <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Gaya bahasa">
              {STYLES.map(({ id, label, hint }) => {
                const on = style === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setStyle(id)}
                    className={`flex min-h-[48px] flex-col items-center justify-center rounded-2xl border-2 px-2 py-1.5 text-center transition cursor-pointer ${focusRing} ${
                      on ? 'border-[#D4A338] bg-[#D4A338]/12 text-ink' : 'border-line bg-card text-muted hover:text-ink'
                    }`}
                  >
                    <span className="text-sm font-semibold">{label}</span>
                    <span className="text-[11px] leading-tight opacity-80">{hint}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <ThemedField
            id="promo-note"
            label="Pesan Khusus Tambahan (opsional)"
            type="text"
            value={customNote}
            onChange={(e) => setCustomNote(e.target.value)}
            placeholder="Misal: beli 2 gratis ongkir, stok terbatas hari ini"
          />

          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => setShowHistory(!showHistory)}
              className={`inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-muted transition hover:bg-card hover:text-ink cursor-pointer ${focusRing}`}
            >
              <History className="h-4 w-4" />
              {showHistory ? 'Sembunyikan Riwayat' : `Riwayat Promosi (${history.length})`}
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showHistory ? 'rotate-180' : ''}`} />
            </button>
            <button type="submit" disabled={loading} className={btnSolid}>
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menyusun Teks...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Buat Teks Promosi
                </>
              )}
            </button>
          </div>
        </form>

        {/* Generated text */}
        {generatedText && (
          <div className="animate-modal-in space-y-3 rounded-3xl border border-line bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold">Draf Teks Promosi (dapat diedit langsung)</span>
              {source && (
                <span className="inline-flex items-center gap-1 rounded-full bg-page px-2.5 py-0.5 text-[11px] text-muted">
                  {source === 'AI_MODEL' && <Sparkles className="h-3 w-3" />}
                  {source === 'AI_MODEL' ? 'Dihasilkan oleh model AI' : 'Dihasilkan dari pola kalimat'}
                </span>
              )}
            </div>
            <textarea
              rows={6}
              value={generatedText}
              onChange={(e) => setGeneratedText?.(e.target.value)}
              aria-label="Hasil teks promosi"
              className="w-full resize-y rounded-2xl border border-line bg-page p-3.5 text-sm leading-relaxed text-ink outline-none focus:border-ink/40 focus:ring-2 focus:ring-ink/10"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleCopy}
                className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition cursor-pointer ${focusRing} ${
                  copied ? 'bg-[#4E8752] text-[#FAF7F0]' : 'bg-ink text-page hover:opacity-90'
                }`}
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Sudah Tersalin' : 'Salin ke WhatsApp'}
              </button>
            </div>
          </div>
        )}

        {/* History */}
        {showHistory && (
          <div className="animate-dropdown-in space-y-2.5">
            <h3 className="text-xs font-semibold">Riwayat Promosi Tersimpan</h3>
            {loadingHistory ? (
              <div className="py-3 text-center text-xs text-muted">
                <Loader2 className="mr-1 inline-block h-4 w-4 animate-spin" />
                Memuat riwayat...
              </div>
            ) : history.length === 0 ? (
              <p className="text-xs text-muted">Belum ada riwayat promosi.</p>
            ) : (
              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {history.map((item) => (
                  <div key={item.id} className="space-y-1.5 rounded-2xl border border-line bg-card p-3.5 text-xs">
                    <div className="flex items-center justify-between text-muted">
                      <span className="font-semibold text-ink">
                        {item.channel === 'WHATSAPP_STATUS' ? 'WhatsApp Status' : 'Instagram Caption'}
                      </span>
                      <span className="text-[11px]">{new Date(item.created_at).toLocaleDateString('id-ID')}</span>
                    </div>
                    <p className="line-clamp-2 whitespace-pre-line text-muted">{item.generated_text}</p>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleUseHistoryItem(item)}
                        className={`rounded-full px-3 py-1 font-semibold text-ink transition hover:bg-line cursor-pointer ${focusRing}`}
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
    </ThemedModal>
  );
}