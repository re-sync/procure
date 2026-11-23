import React from 'react';

const BASE_CONTROL_CLASS =
  'w-full py-2 text-sm bg-white border rounded focus:outline-none focus:ring-2 transition';

export default function FormField({
  id,
  label,
  required = false,
  as = 'input',
  icon = null,
  error = null,
  hint = null,
  className = '',
  children,
  ...props
}) {
  const Tag = as;
  const paddingClass = icon ? 'pl-9 pr-3' : 'px-3';
  const borderClass = error
    ? 'border-red-400 focus:ring-red-500 focus:border-red-500'
    : 'border-stone-300 focus:ring-amber-500 focus:border-amber-500';
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold text-stone-800 mb-1">
          {label} {required && <span className="text-red-600">*</span>}
        </label>
      )}

      <div className="relative">
        {icon && (
          <span
            className={`text-stone-400 absolute left-3 pointer-events-none ${
              as === 'textarea' ? 'top-2.5' : 'top-1/2 -translate-y-1/2'
            }`}
          >
            {icon}
          </span>
        )}
        <Tag
          id={id}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={errorId}
          className={`${BASE_CONTROL_CLASS} ${paddingClass} ${borderClass}`}
          {...props}
        >
          {children}
        </Tag>
      </div>

      {hint && !error && <p className="mt-1 text-[11px] text-stone-500">{hint}</p>}
      {error && (
        <p id={errorId} className="mt-1 text-xs text-red-600 font-medium">
          {error}
        </p>
      )}
    </div>
  );
}
