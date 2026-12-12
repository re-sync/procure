import React from 'react';
import { Loader2, Upload, Package, Trash2, ImagePlus } from 'lucide-react';
import { useProductForm } from '../../hooks/useProductForm.js';
import AlertBanner from '../atoms/AlertBanner.jsx';
import { ThemedModal, ThemedField, btnSolid, btnOutline, focusRing } from '../molecules/ThemedModal.jsx';

export default function ProductFormModal({ isOpen, onClose, editingProduct, onSaved }) {
  const {
    formData,
    setFormData,
    submitting,
    uploadingImage,
    isDragging,
    setIsDragging,
    formError,
    handleImageUpload,
    handleSubmit,
  } = useProductForm({ isOpen, editingProduct, onSaved, onClose });

  const busy = submitting || uploadingImage;
  const set = (key) => (e) => setFormData({ ...formData, [key]: e.target.value });

  return (
    <ThemedModal
      isOpen={isOpen}
      onClose={onClose}
      titleId="product-form-title"
      title={editingProduct ? 'Ubah Data Menu' : 'Tambah Menu Baru'}
      subtitle={editingProduct ? 'Perbarui detail menu di etalase' : 'Menu baru langsung muncul di etalase tokomu'}
      icon={
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-page">
          <Package className="h-4 w-4" />
        </span>
      }
      disabled={busy}
      closeAriaLabel="Tutup form produk"
    >
      <form onSubmit={handleSubmit} className="space-y-4 px-6 pb-6 pt-2 text-left">
        <ThemedField id="p_name" label="Nama Menu" type="text" required value={formData.name} onChange={set('name')} placeholder="Contoh: Pizza Daging Asap" />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <ThemedField id="p_category" label="Kategori" type="text" required value={formData.category} onChange={set('category')} placeholder="Pizza, Frozen, Minuman" />
          <ThemedField id="p_price" label="Harga (Rp)" type="number" min="1" required value={formData.price} onChange={set('price')} placeholder="Contoh: 45000" />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <ThemedField id="p_stock" label="Stok Tersedia" type="number" min="0" required value={formData.stock} onChange={set('stock')} placeholder="Jumlah porsi/stok" />
          <ThemedField
            id="p_active"
            label="Status Menu"
            as="select"
            value={formData.is_active ? 'true' : 'false'}
            onChange={(e) => setFormData({ ...formData, is_active: e.target.value === 'true' })}
          >
            <option value="true">Tampil di Etalase</option>
            <option value="false">Sembunyikan Sementara</option>
          </ThemedField>
        </div>

        <ThemedField id="p_desc" label="Deskripsi Menu" as="textarea" rows={2} value={formData.description} onChange={set('description')} placeholder="Keterangan porsi, topping, atau cara saji" />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <ThemedField id="p_taste" label="Profil Rasa" type="text" value={formData.taste_profile} onChange={set('taste_profile')} placeholder="Gurih, Pedas, Keju" hint="Pisahkan dengan koma" />
          <ThemedField id="p_ingredients" label="Bahan Utama" type="text" value={formData.main_ingredients} onChange={set('main_ingredients')} placeholder="Daging sapi, keju mozzarella" />
        </div>

        {/* Photo: drag and drop, or click to pick */}
        <div>
          <label htmlFor="p_img_file" className="mb-1.5 block text-xs font-semibold">
            Foto Menu
          </label>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) handleImageUpload(file);
            }}
            className={`relative rounded-3xl border-2 border-dashed p-4 text-center transition ${
              isDragging ? 'scale-[1.01] border-[#D4A338] bg-[#D4A338]/10' : 'border-line bg-card hover:border-ink/30'
            }`}
          >
            <input
              id="p_img_file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleImageUpload(file);
              }}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
            {uploadingImage ? (
              <div className="flex items-center justify-center gap-2 py-3 text-sm text-muted">
                <Loader2 className="h-4 w-4 animate-spin" />
                Mengunggah foto...
              </div>
            ) : formData.image_url ? (
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img src={formData.image_url} alt="Preview" className="h-16 w-16 shrink-0 rounded-2xl border border-line object-cover" />
                  <span className="text-left text-xs text-muted">
                    <span className="flex items-center gap-1 font-semibold text-ink">
                      <ImagePlus className="h-3.5 w-3.5" /> Foto terpasang
                    </span>
                    Klik atau seret foto lain untuk mengganti
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFormData({ ...formData, image_url: '' });
                  }}
                  className={`relative z-10 inline-flex h-9 items-center gap-1 rounded-full px-3 text-xs font-semibold text-[#C85A4B] transition hover:bg-[#C85A4B] hover:text-[#FAF7F0] cursor-pointer ${focusRing}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center py-2 text-muted">
                <span className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-page">
                  <Upload className="h-5 w-5" />
                </span>
                <p className="text-sm font-medium text-ink">Seret & lepas foto ke sini, atau klik untuk pilih file</p>
                <p className="mt-0.5 text-[11px]">JPG, PNG, WEBP (Maks. 5MB)</p>
              </div>
            )}
          </div>

          <ThemedField
            id="p_img"
            label="Atau masukkan tautan gambar (opsional)"
            className="mt-3 [&_label]:font-normal [&_label]:text-muted"
            type="text"
            value={formData.image_url?.startsWith('/uploads/') ? '' : formData.image_url}
            onChange={set('image_url')}
            placeholder="https://... (misal link penyimpanan cloud)"
          />

          <AlertBanner variant="error" className="mt-2">
            {formError}
          </AlertBanner>
        </div>

        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <button type="button" onClick={onClose} disabled={busy} className={btnOutline}>
            Batal
          </button>
          <button type="submit" disabled={busy} className={btnSolid}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {editingProduct ? 'Simpan Menu' : 'Tambah Menu'}
          </button>
        </div>
      </form>
    </ThemedModal>
  );
}