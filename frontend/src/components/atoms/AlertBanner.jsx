import React from 'react';
import { AlertCircle, Check } from 'lucide-react';

const VARIANTS = {
  success: {
    container: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    icon: Check,
    iconClass: 'text-emerald-700',
  },
  error: {
    container: 'bg-red-50 border-red-200 text-red-900',
    icon: AlertCircle,
    iconClass: 'text-red-700',
  },
};

export default function AlertBanner({ variant = 'error', children, className = '' }) {
  if (!children) return null;
  const cfg = VARIANTS[variant] || VARIANTS.error;
  const Icon = cfg.icon;

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`p-3 border rounded text-xs sm:text-sm flex items-start space-x-2 ${cfg.container} ${className}`}
    >
      <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${cfg.iconClass}`} />
      <span>{children}</span>
    </div>
  );
}
