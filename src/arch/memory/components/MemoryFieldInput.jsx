import { AlertCircle } from 'lucide-react';

export default function MemoryFieldInput({
  id,
  label,
  value,
  onChange,
  error = '',
  type = 'text',
  placeholder = '',
  min,
  max,
  maxLength,
  actionButton = null,
}) {
  const errorId = `${id}-error`;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
        <label htmlFor={id} className="text-textMuted block">
          {label}
        </label>
        {error && (
          <span id={errorId} className="text-red-500 dark:text-red-400 text-[10px] flex items-center gap-1">
            <AlertCircle size={10} /> {error}
          </span>
        )}
      </div>

      <div className="flex gap-2">
        <input
          id={id}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          min={min}
          max={max}
          maxLength={maxLength}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={`w-full py-1.5 px-3 rounded border font-mono text-xs bg-background transition-all outline-none ${
            error
              ? 'border-red-500/80 focus:border-red-500 text-red-500 dark:text-red-400'
              : 'border-borderLine focus:border-primary text-textMain'
          }`}
        />
        {actionButton}
      </div>
    </div>
  );
}
