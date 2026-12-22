import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

export default function PasswordInput({
  label,
  name,
  value,
  onChange,
  placeholder,
  required = false,
  error,
  helpText,
}) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={name} className="block text-sm font-semibold text-primary">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}
      <div className="relative">
        <input
          id={name}
          name={name}
          type={visible ? 'text' : 'password'}
          value={value ?? ''}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          className={`w-full rounded-xl border px-3.5 py-2.5 pr-11 text-sm text-ink bg-white transition-colors focus:outline-none focus:ring-2 ${
            error
              ? 'border-red-400 focus:ring-red-200'
              : 'border-slate-300 focus:border-secondary focus:ring-secondary/20'
          }`}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-subtle hover:text-primary"
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
      {helpText && !error && <p className="text-xs text-ink-subtle">{helpText}</p>}
      {error && <p className="text-xs text-red-600 font-medium">{error}</p>}
    </div>
  )
}
