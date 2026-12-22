export default function StudentAvatar({
  name = 'Student',
  photoUrl = '',
  size = 'md',
  className = '',
}) {
  const sizes = {
    sm: 'w-7 h-7 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-14 h-14 text-lg',
    xl: 'w-20 h-20 text-2xl',
  }

  const sizeCls = sizes[size] || sizes.md
  const initial = (name || 'S').trim().charAt(0).toUpperCase() || 'S'

  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt={`${name || 'Student'} profile`}
        className={`${sizeCls} rounded-full object-cover border-2 border-blue-200 shadow-xs shrink-0 ${className}`}
      />
    )
  }

  return (
    <div
      className={`${sizeCls} rounded-full bg-gradient-to-br from-primary to-secondary text-white font-bold flex items-center justify-center shrink-0 shadow-xs ${className}`}
    >
      {initial}
    </div>
  )
}
