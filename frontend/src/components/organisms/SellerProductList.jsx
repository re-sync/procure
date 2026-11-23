import React from 'react';
import { Package, Sparkles, Edit2, Eye, Trash2 } from 'lucide-react';
import Badge from '../atoms/Badge.jsx';
import { formatRupiah } from '../../utils/format.js';

const stockBadgeVariant = (stock) => (stock > 5 ? 'emerald' : stock > 0 ? 'amber' : 'red');

function ProductThumb({ product, sizeClass = 'w-10 h-10' }) {
  if (product.image_url) {
    return (
      <img
        src={product.image_url}
        alt={product.name}
        className={`${sizeClass} object-cover rounded border border-stone-200 shrink-0`}
      />
    );
  }
  return (
    <div
      className={`${sizeClass} bg-stone-100 text-stone-500 rounded flex items-center justify-center shrink-0`}
    >
      <Package className="w-4 h-4" />
    </div>
  );
}

function StatusToggleButton({ product, onToggle }) {
  return (
    <button
      type="button"
      onClick={() => onToggle(product)}
      className={`inline-flex items-center space-x-1.5 text-xs font-medium px-2.5 py-1 rounded border transition cursor-pointer ${
        product.is_active
          ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
          : 'bg-stone-100 text-stone-700 border-stone-200 hover:bg-stone-200'
      }`}
      title={`Klik untuk ${product.is_active ? 'sembunyikan' : 'tampilkan'} menu`}
      aria-label={`Ubah status ketersediaan ${product.name}`}
    >
      <span
        className={`w-2 h-2 rounded-full ${product.is_active ? 'bg-emerald-600' : 'bg-stone-500'}`}
      />
      <span>{product.is_active ? 'Tampil' : 'Disembunyikan'}</span>
    </button>
  );
}

export default function SellerProductList({
  products,
  onToggleActive,
  onViewDetail,
  onEdit,
  onDelete,
  onPromo,
}) {
  return (
    <>
      <div className="md:hidden space-y-3">
        {products.map((product) => (
          <div key={product.id} className="bg-white border border-stone-200 rounded-lg p-3.5 space-y-3">
            <div className="flex items-start gap-3">
              <ProductThumb product={product} sizeClass="w-12 h-12" />
              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => onViewDetail(product)}
                  className="font-semibold text-sm text-stone-900 hover:text-amber-700 truncate block text-left w-full cursor-pointer"
                >
                  {product.name}
                </button>
                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                  <Badge variant="neutral">{product.category}</Badge>
                  <Badge variant={stockBadgeVariant(product.stock)}>{product.stock} porsi</Badge>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-stone-100">
              <span className="text-sm font-bold text-stone-900">{formatRupiah(product.price)}</span>
              <StatusToggleButton product={product} onToggle={onToggleActive} />
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onViewDetail(product)}
                className="min-h-[44px] inline-flex items-center justify-center space-x-1.5 text-xs font-medium text-stone-700 bg-white hover:bg-stone-100 border border-stone-300 px-3 py-2 rounded transition cursor-pointer tap-press-sm"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Detail</span>
              </button>
              <button
                type="button"
                onClick={() => onPromo(product.id)}
                className="min-h-[44px] inline-flex items-center justify-center space-x-1.5 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-3 py-2 rounded transition cursor-pointer tap-press-sm"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-700" />
                <span>Promosi</span>
              </button>
              <button
                type="button"
                onClick={() => onEdit(product)}
                className="min-h-[44px] inline-flex items-center justify-center space-x-1.5 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 border border-stone-300 px-3 py-2 rounded transition cursor-pointer tap-press-sm"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={() => onDelete(product)}
                className="min-h-[44px] inline-flex items-center justify-center space-x-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 px-3 py-2 rounded transition cursor-pointer tap-press-sm"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="hidden md:block bg-white rounded-lg border border-stone-200 overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-label="Daftar menu toko"
          className="overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        >
          <table className="w-full text-left text-xs sm:text-sm text-stone-700">
            <thead className="bg-stone-50 border-b border-stone-200 text-xs font-semibold text-stone-700">
              <tr>
                <th className="px-4 py-3">Menu</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Harga</th>
                <th className="px-4 py-3">Stok</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {products.map((product) => (
                <tr key={product.id} className="hover:bg-stone-50 transition">
                  <td className="px-4 py-3">
                    <div className="flex items-center space-x-2.5">
                      <ProductThumb product={product} />
                      <div className="min-w-0">
                        <p className="font-semibold text-stone-900 truncate">{product.name}</p>
                        {product.taste_profile && (
                          <p className="text-[11px] text-stone-600 truncate">
                            Rasa: {product.taste_profile}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <Badge variant="neutral" className="text-xs">
                      {product.category}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap font-bold text-stone-900">
                    {formatRupiah(product.price)}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <Badge variant={stockBadgeVariant(product.stock)} className="text-xs">
                      {product.stock} porsi
                    </Badge>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <StatusToggleButton product={product} onToggle={onToggleActive} />
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-right">
                    <div className="inline-flex items-center space-x-1.5">
                      <button
                        type="button"
                        onClick={() => onViewDetail(product)}
                        title={`Lihat detail ${product.name}`}
                        aria-label={`Lihat detail ${product.name}`}
                        className="inline-flex items-center space-x-1 text-xs font-medium text-stone-700 bg-white hover:bg-stone-100 border border-stone-300 px-2.5 py-1 rounded transition cursor-pointer"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Detail</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onPromo(product.id)}
                        className="inline-flex items-center space-x-1 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2.5 py-1 rounded transition cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3 text-amber-700" />
                        <span>Promosi</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onEdit(product)}
                        className="inline-flex items-center space-x-1 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 border border-stone-300 px-2.5 py-1 rounded transition cursor-pointer"
                      >
                        <Edit2 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(product)}
                        title={`Hapus ${product.name}`}
                        aria-label={`Hapus ${product.name}`}
                        className="inline-flex items-center space-x-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 px-2.5 py-1 rounded transition cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
