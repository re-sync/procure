import React from 'react';

export default function EmptyState({ icon, title, description, action = null, className = '' }) {
  return (
    <div className={`bg-white border border-stone-200 rounded-lg p-8 sm:p-10 text-center ${className}`}>
      {icon && (
        <div className="inline-flex items-center justify-center w-12 h-12 bg-stone-100 text-stone-500 rounded-full mb-3">
          {icon}
        </div>
      )}
      <h2 className="text-sm sm:text-base font-bold text-stone-900 mb-1">{title}</h2>
      {description && (
        <p className="text-xs text-stone-600 max-w-sm mx-auto mb-4">{description}</p>
      )}
      {action}
    </div>
  );
}
