import React from 'react';
import { Search, X } from 'lucide-react';

export default function SearchInput({
  value,
  onChange,
  placeholder = 'Cari...',
  ariaLabel,
  clearAriaLabel = 'Hapus pencarian',
  className = '',
}) {
  return (
    <div className={`relative ${className}`}>
      <Search className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="text"
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        className="w-full pl-9 pr-8 py-2 text-sm bg-stone-50 border border-stone-200 rounded focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          title={clearAriaLabel}
          aria-label={clearAriaLabel}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-800 p-1 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
