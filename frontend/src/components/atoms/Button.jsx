import React from 'react';
import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary: 'bg-amber-600 hover:bg-amber-700 disabled:bg-stone-300 text-white',
  secondary: 'bg-white hover:bg-stone-100 text-stone-700 border border-stone-300',
  danger: 'bg-red-50 hover:bg-red-100 text-red-800 border border-red-200',
  emerald: 'bg-emerald-700 hover:bg-emerald-800 text-white',
};

export default function Button({
  variant = 'primary',
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  children,
  ...props
}) {
  const variantClass = VARIANTS[variant] || VARIANTS.primary;

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center space-x-1.5 text-xs sm:text-sm font-semibold px-3.5 py-2 rounded transition cursor-pointer disabled:opacity-50 ${variantClass} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
      {children}
    </button>
  );
}
