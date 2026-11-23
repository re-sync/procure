import React from 'react';
import { Loader2, Upload } from 'lucide-react';
import { useProductForm } from '../../hooks/useProductForm.js';
import AlertBanner from '../atoms/AlertBanner.jsx';
import FormField from '../molecules/FormField.jsx';
import ModalShell from '../molecules/ModalShell.jsx';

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

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      titleId="product-form-title"
      title={editingProduct ? 'Ubah Data Menu' : 'Tambah Menu Baru'}
      disabled={submitting || uploadingImage}
      closeAriaLabel="Tutup form produk"
    >
      <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-3.5 text-left text-xs sm:text-sm">
          <FormField
            id="p_name"
            label="Nama Menu"
            type="text"
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="Contoh: Pizza Daging Asap"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField
              id="p_category"
              label="Kategori"
              type="text"
              required
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              placeholder="Pizza, Frozen, Minuman"
            />
            <FormField
              id="p_price"
              label="Harga (Rp)"
              type="number"
              min="1"
              required
              value={formData.price}
              onChange={(e) => setFormData({ ...formData, price: e.target.value })}
              placeholder="Contoh: 45000"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField
              id="p_stock"
              label="Stok Tersedia"
              type="number"
              min="0"
              required
              value={formData.stock}
              onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
              placeholder="Jumlah porsi/stok"
            />
            <FormField
              id="p_active"
              label="Status Menu"
              as="select"
              value={formData.is_active ? 'true' : 'false'}
              onChange={(e) => setFormData({ ...formData, is_active: e.target.value === 'true' })}
            >
              <option value="true">Tampil di Etalase</option>
              <option value="false">Sembunyikan Sementara</option>
            </FormField>
          </div>

          <FormField
            id="p_desc"
            label="Deskripsi Menu"
            as="textarea"
            rows={2}
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Keterangan porsi, topping, atau cara saji"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField
              id="p_taste"
              label="Profil Rasa"
              type="text"
              value={formData.taste_profile}
              onChange={(e) => setFormData({ ...formData, taste_profile: e.target.value })}
              placeholder="Gurih, Pedas, Keju"
            />
            <FormField
              id="p_ingredients"
              label="Bahan Utama"
              type="text"
              value={formData.main_ingredients}
              onChange={(e) => setFormData({ ...formData, main_ingredients: e.target.value })}
              placeholder="Daging sapi, keju mozzarella"
            />
          </div>

          <div>
            <label htmlFor="p_img_file" className="block text-xs font-semibold text-stone-800 mb-1">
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
              className={`relative border-2 border-dashed rounded-lg p-3 text-center transition ${
                isDragging
                  ? 'border-amber-500 bg-amber-50'
                  : 'border-stone-300 hover:border-amber-400 bg-stone-50/50'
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
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              {uploadingImage ? (
                <div className="flex items-center justify-center space-x-2 py-2 text-xs text-amber-700">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Mengunggah foto...</span>
                </div>
              ) : formData.image_url ? (
                <div className="flex items-center justify-between gap-3">
                  <img
                    src={formData.image_url}
                    alt="Preview"
                    className="w-12 h-12 rounded object-cover border border-stone-200 shrink-0"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFormData({ ...formData, image_url: '' });
                    }}
                    className="relative z-10 text-xs text-red-700 hover:text-red-800 font-medium px-2 py-1 rounded hover:bg-red-50 cursor-pointer"
                  >
                    Hapus
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center py-1.5 text-stone-600">
                  <Upload className="w-5 h-5 mb-1 text-stone-500" />
                  <p className="text-xs font-medium text-stone-700">
                    Seret & lepas foto ke sini, atau klik untuk pilih file
                  </p>
                  <p className="text-[11px] text-stone-500 mt-0.5">JPG, PNG, WEBP (Maks. 5MB)</p>
                </div>
              )}
            </div>

            <div className="mt-2">
              <label htmlFor="p_img" className="block text-[11px] text-stone-600 mb-1">
                Atau masukkan tautan gambar (opsional)
              </label>
              <input
                id="p_img"
                type="text"
                value={formData.image_url?.startsWith('/uploads/') ? '' : formData.image_url}
                onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                placeholder="https://... (misal link penyimpanan cloud)"
                className="w-full px-3 py-1.5 text-xs border border-stone-300 rounded focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <AlertBanner variant="error" className="mt-2">
              {formError}
            </AlertBanner>
          </div>

          <div className="flex justify-end space-x-2 pt-3 border-t border-stone-100">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting || uploadingImage}
              className="px-3.5 py-2 border border-stone-300 text-stone-700 rounded text-xs sm:text-sm font-medium hover:bg-stone-50 transition cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || uploadingImage}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 disabled:bg-stone-300 text-white rounded text-xs sm:text-sm font-semibold transition inline-flex items-center space-x-1.5 cursor-pointer"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{editingProduct ? 'Simpan Menu' : 'Tambah Menu'}</span>
            </button>
          </div>
        </form>
    </ModalShell>
  );
}
