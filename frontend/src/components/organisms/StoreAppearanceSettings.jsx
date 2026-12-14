import React, { useState } from 'react';
import { Type, RotateCcw } from 'lucide-react';
import { Tile, PillButton, display } from '../molecules/SellerUI.jsx';
import { ThemedField, btnSuccess } from '../molecules/ThemedModal.jsx';
import StoreBanner from './StoreBanner.jsx';

const MAX_TAGLINE = 70;

/**
 * Seller-facing setting for the banner tagline, with a live preview.
 *
 * The seller types their own line; if they leave it blank it saves as null and
 * the banner falls back to "Pesan langsung dari <store name>." on its own.
 *
 * Props:
 *   store    the seller's own store object (needs at least name, theme, etc.)
 *   onSave   async ({ tagline }) => void, wires to your store-update endpoint
 */
export default function StoreAppearanceSettings({ store, onSave }) {
  const [draft, setDraft] = useState(store?.tagline || '');
  const [savedTagline, setSavedTagline] = useState(store?.tagline || '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);

  const trimmed = draft.trim();
  const fallback = `Pesan langsung dari ${store?.name || 'toko ini'}.`;
  const dirty = trimmed !== savedTagline.trim();

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      // Blank -> null, so the banner uses its own fallback.
      await onSave?.({ tagline: trimmed || null });
      setSavedTagline(trimmed);
      setSaved(true);
      setTimeout(() => setSaved(false), 1600);
    } catch (e) {
      setError('Gagal menyimpan. Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Tile className="v7-rinci v7-tagline space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-medium tracking-[-0.01em] text-ink" style={display}>
            <Type className="h-5 w-5 text-muted" />
            Tagline banner toko
          </h3>
          <p className="mt-1 text-sm text-muted">
            Satu kalimat yang tampil besar di banner tokomu. Kosongkan untuk memakai kalimat bawaan.
          </p>
        </div>
        {/* Tombol sebaris dengan judul supaya terlihat tanpa menggulir melewati pratinjau */}
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <button type="button" onClick={handleSave} disabled={!dirty || saving} className={`${btnSuccess} disabled:opacity-50`}>
            {saving ? 'Menyimpan...' : saved ? 'Tersimpan' : 'Simpan'}
          </button>
          {dirty && !saving && (
            <PillButton variant="outline" onClick={() => setDraft(savedTagline)}>
              <RotateCcw className="h-4 w-4" />
              Batalkan
            </PillButton>
          )}
          {error && <span className="text-sm font-medium text-[#C85A4B]">{error}</span>}
        </div>
      </div>

      <div>
        <ThemedField
          id="store-tagline"
          label="Tagline"
          as="textarea"
          rows={2}
          maxLength={MAX_TAGLINE}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={fallback}
          hint="Contoh: Pizza panas, langsung dari oven ke pintumu."
        />
        <div className="mt-1.5 flex items-center justify-between text-xs text-muted">
          <span>{trimmed ? 'Tampil di banner tokomu.' : `Bawaan: "${fallback}"`}</span>
          <span>{draft.length}/{MAX_TAGLINE}</span>
        </div>
      </div>

      {/* Live preview: exactly how the banner will read */}
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-muted">Pratinjau</p>
        <StoreBanner store={{ ...store, tagline: trimmed || undefined }} />
      </div>
    </Tile>
  );
}