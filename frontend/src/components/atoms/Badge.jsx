import React from 'react';

const VARIANTS = {
  neutral: 'bg-stone-100 text-stone-800 border-stone-200',
  amber: 'bg-amber-50 text-amber-900 border-amber-200',
  emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  red: 'bg-red-50 text-red-800 border-red-200',
};

export default function Badge({ variant = 'neutral', children, className = '' }) {
  const variantClass = VARIANTS[variant] || VARIANTS.neutral;
  return (
    <span
      className={`inline-flex items-center text-[11px] font-medium px-2 py-0.5 rounded border ${variantClass} ${className}`}
    >
      {children}
    </span>
  );
}
