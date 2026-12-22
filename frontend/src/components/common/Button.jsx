export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  type = 'button',
  ...props
}) {
  const base =
    'inline-flex items-center justify-center gap-2 font-semibold rounded-xl transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed disabled:transform-none'

  const variants = {
    primary: 'bg-primary text-white hover:bg-primary-700 focus:ring-primary shadow-sm',
    secondary: 'bg-secondary text-white hover:bg-secondary-700 focus:ring-secondary shadow-sm',
    outline:
      'border border-slate-300 bg-white text-primary hover:bg-primary-50 focus:ring-secondary',
    ghost: 'text-ink-muted hover:text-primary hover:bg-primary-50 focus:ring-secondary',
    success: 'bg-success text-white hover:bg-green-700 focus:ring-success shadow-sm',
    danger: 'bg-red-600 text-white hover:bg-red-700 focus:ring-red-500 shadow-sm',
    warning: 'bg-warning text-white hover:bg-amber-600 focus:ring-warning shadow-sm',
  }

  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-6 py-3 text-base',
  }

  return (
    <button
      type={type}
      disabled={disabled}
      className={`${base} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
