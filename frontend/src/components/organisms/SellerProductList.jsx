import React from 'react';
import { Package, Sparkles, Edit2, Eye, Trash2 } from 'lucide-react';
import { formatRupiah } from '../../utils/format.js';

const display = { fontFamily: "'Inter Tight', 'Inter', sans-serif" };
const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4A7C9B]';

// Small rounded labels. Stock uses the palette's status colours: Success, Warning, Error.
function Chip({ tone = 'neutral', children }) {
  const tones = {
    neutral: 'border-line bg-page text-muted',
    success: 'border-[#4E8752]/30 bg-[#4E8752]/12 text-[#3E7342] dark:text-[#8CC490]',
    warning: 'border-[#D4A338]/35 bg-[#D4A338]/15 text-[#9A7418] dark:text-[#E3BB5C]',
    error: 'border-[#C85A4B]/35 bg-[#C85A4B]/12 text-[#A94738] dark:text-[#E08A7D]',
  };
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
}

const stockTone = (stock) => (stock > 5 ? 'success' : stock > 0 ? 'warning' : 'error');

function ProductThumb({ product, sizeClass = 'w-11 h-11' }) {
  if (product.image_url) {
    return (
      <img
        src={product.image_url}
        alt={product.name}
        className={`${sizeClass} shrink-0 rounded-2xl border border-line object-cover`}
      />
    );
  }
  return (
    <div className={`${sizeClass} flex shrink-0 items-center justify-center rounded-2xl border border-line bg-page text-muted`}>
      <Package className="h-4 w-4" />
    </div>
  );
}

// Show/hide toggle as a real switch: the knob slides and the label changes.
function StatusToggleButton({ product, onToggle }) {
  const on = Boolean(product.is_active);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onToggle(product)}
      title={`Klik untuk ${on ? 'sembunyikan' : 'tampilkan'} menu`}
      aria-label={`Ubah status ketersediaan ${product.name}`}
      className={`group inline-flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-xs font-semibold transition cursor-pointer ${focusRing} ${
        on ? 'bg-[#4E8752]/12 text-[#3E7342] dark:text-[#8CC490]' : 'bg-line text-muted'
      }`}
    >
      <span
        className={`relative h-5 w-9 rounded-full transition-colors duration-300 ${on ? 'bg-[#4E8752]' : 'bg-muted/40'}`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-[#FAF7F0] shadow transition-[left] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
            on ? 'left-[18px]' : 'left-0.5'
          }`}
        />
      </span>
      <span>{on ? 'Tampil' : 'Disembunyikan'}</span>
    </button>
  );
}

// Round icon button with a hidden-but-readable label for screen readers.
function IconAction({ label, onClick, danger = false, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition cursor-pointer ${focusRing} ${
        danger
          ? 'border-[#C85A4B]/30 text-[#C85A4B] hover:bg-[#C85A4B] hover:text-[#FAF7F0]'
          : 'border-line text-ink hover:bg-ink hover:text-page'
      }`}
    >
      {children}
    </button>
  );
}

function PromoButton({ onClick, className = '' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1.5 rounded-full bg-ink px-3.5 text-xs font-semibold text-page transition hover:opacity-90 cursor-pointer ${focusRing} ${className}`}
    >
      <Sparkles className="h-3.5 w-3.5" />
      <span>Promosi</span>
    </button>
  );
}

export default function SellerProductList({ products, onToggleActive, onViewDetail, onEdit, onDelete, onPromo }) {
  return (
    <>
      {/* Phones: one card per menu item */}
      <div className="space-y-3 md:hidden">
        {products.map((product, i) => (
          <div
            key={product.id}
            className="space-y-4 rounded-3xl border border-line bg-card p-4 text-ink"
          >
            <div className="flex items-start gap-3">
              <ProductThumb product={product} sizeClass="w-14 h-14" />
              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => onViewDetail(product)}
                  className={`block w-full truncate rounded text-left text-base font-medium tracking-[-0.01em] hover:underline cursor-pointer ${focusRing}`}
                  style={display}
                >
                  {product.name}
                </button>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <Chip>{product.category}</Chip>
                  <Chip tone={stockTone(product.stock)}>{product.stock} porsi</Chip>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-line pt-3">
              <span className="text-lg font-medium tracking-[-0.02em]" style={display}>
                {formatRupiah(product.price)}
              </span>
              <StatusToggleButton product={product} onToggle={onToggleActive} />
            </div>

            <div className="flex items-center gap-2">
              <PromoButton onClick={() => onPromo(product.id)} className="min-h-[44px] flex-1" />
              <IconAction label={`Lihat detail ${product.name}`} onClick={() => onViewDetail(product)}>
                <Eye className="h-4 w-4" />
              </IconAction>
              <IconAction label={`Edit ${product.name}`} onClick={() => onEdit(product)}>
                <Edit2 className="h-4 w-4" />
              </IconAction>
              <IconAction label={`Hapus ${product.name}`} onClick={() => onDelete(product)} danger>
                <Trash2 className="h-4 w-4" />
              </IconAction>
            </div>
          </div>
        ))}
      </div>

      {/* Tablet and up: table inside a rounded tile */}
      <div className="hidden overflow-hidden rounded-[28px] border border-line bg-card text-ink md:block">
        <div
          tabIndex={0}
          role="region"
          aria-label="Daftar menu toko"
          className="overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A7C9B]"
        >
          <table className="w-full text-left text-sm text-ink">
            <thead className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-muted">
              <tr>
                <th className="px-5 py-4">Menu</th>
                <th className="px-5 py-4">Kategori</th>
                <th className="px-5 py-4">Harga</th>
                <th className="px-5 py-4">Stok</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {products.map((product, i) => (
                <tr
                  key={product.id}
                  className="transition-colors hover:bg-page/60"
                >
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <ProductThumb product={product} />
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onViewDetail(product)}
                          className={`block max-w-[260px] truncate rounded text-left font-semibold hover:underline cursor-pointer ${focusRing}`}
                        >
                          {product.name}
                        </button>
                        {product.taste_profile && (
                          <p className="max-w-[260px] truncate text-[11px] text-muted">Rasa: {product.taste_profile}</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5">
                    <Chip>{product.category}</Chip>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 font-medium tracking-[-0.01em]" style={display}>
                    {formatRupiah(product.price)}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5">
                    <Chip tone={stockTone(product.stock)}>{product.stock} porsi</Chip>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5">
                    <StatusToggleButton product={product} onToggle={onToggleActive} />
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5">
                    <div className="flex items-center justify-end gap-1.5">
                      <PromoButton onClick={() => onPromo(product.id)} className="h-9" />
                      <IconAction label={`Lihat detail ${product.name}`} onClick={() => onViewDetail(product)}>
                        <Eye className="h-4 w-4" />
                      </IconAction>
                      <IconAction label={`Edit ${product.name}`} onClick={() => onEdit(product)}>
                        <Edit2 className="h-4 w-4" />
                      </IconAction>
                      <IconAction label={`Hapus ${product.name}`} onClick={() => onDelete(product)} danger>
                        <Trash2 className="h-4 w-4" />
                      </IconAction>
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