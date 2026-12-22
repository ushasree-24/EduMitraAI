import { useLocation } from 'react-router-dom'
import { useTheme } from '../../context/ThemeContext'

export default function GlobalBackground() {
  const { isDark } = useTheme()
  const location = useLocation()
  const isPortal =
    location.pathname.startsWith('/student') || location.pathname.startsWith('/admin')
  const isAuthPage =
    location.pathname === '/login' ||
    location.pathname === '/admin/login' ||
    location.pathname === '/register'

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Centered EduMitra AI crest aligned to the active content container */}
      {!isAuthPage && (
        <div
          className={`absolute inset-0 flex items-center justify-center ${
            isPortal ? 'lg:pl-64 pt-12' : ''
          }`}
        >
          <img
            src="/edumitra-logo.png"
            alt=""
            data-testid="global-bg-logo"
            className={`${
              isPortal
                ? 'w-[16rem] sm:w-[20rem] lg:w-[24rem]'
                : 'w-[22rem] sm:w-[30rem] lg:w-[38rem]'
            } max-w-[78vw] object-contain transition-all duration-300 ${
              isDark
                ? 'opacity-[0.22] invert grayscale brightness-200 contrast-150 mix-blend-screen'
                : 'opacity-[0.11] contrast-125 brightness-75 mix-blend-multiply'
            }`}
          />
        </div>
      )}

      {/* Minimalistic scholarship graphics positioned at the four outer page ends */}
      {/* Top-Left Corner: Open Book & North Star */}
      <svg
        data-testid="bg-graphic-top-left"
        className={`absolute top-3 left-3 w-36 h-36 sm:w-44 sm:h-44 transition-colors duration-300 ${
          isDark ? 'text-white opacity-[0.20]' : 'text-primary opacity-[0.10]'
        }`}
        viewBox="0 0 160 160"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M20 48 C45 38 65 43 80 55 C95 43 115 38 140 48 V122 C115 112 95 117 80 127 C65 117 45 112 20 122 Z" />
        <path d="M80 55 V127" />
        <path d="M80 14 L84 25 L95 27 L86 35 L89 46 L80 40 L71 46 L74 35 L65 27 L76 25 Z" />
      </svg>

      {/* Top-Right Corner: Graduation Cap */}
      <svg
        data-testid="bg-graphic-top-right"
        className={`absolute top-3 right-3 w-40 h-40 sm:w-52 sm:h-52 transition-colors duration-300 ${
          isDark ? 'text-white opacity-[0.20]' : 'text-primary opacity-[0.10]'
        }`}
        viewBox="0 0 200 200"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M25 85 L100 50 L175 85 L100 120 Z" />
        <path d="M55 100 V135 C55 150 145 150 145 135 V100" />
        <path d="M165 90 V134" />
        <circle cx="165" cy="140" r="5" />
      </svg>

      {/* Bottom-Left Corner: Scholarship Award Medal */}
      <svg
        data-testid="bg-graphic-bottom-left"
        className={`absolute bottom-3 left-3 w-36 h-36 sm:w-48 sm:h-48 transition-colors duration-300 ${
          isDark ? 'text-white opacity-[0.20]' : 'text-teal-700 opacity-[0.10]'
        }`}
        viewBox="0 0 200 200"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="95" cy="76" r="36" />
        <path d="M76 107 L64 162 L95 145 L126 162 L114 107" />
        <path d="M81 76 L91 86 L112 65" />
      </svg>

      {/* Bottom-Right Corner: Scholarship Certificate & Verified Seal */}
      <svg
        data-testid="bg-graphic-bottom-right"
        className={`absolute bottom-3 right-3 w-40 h-40 sm:w-52 sm:h-52 transition-colors duration-300 ${
          isDark ? 'text-white opacity-[0.20]' : 'text-teal-800 opacity-[0.10]'
        }`}
        viewBox="0 0 200 200"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="34" y="46" width="132" height="96" rx="12" />
        <path d="M54 74 H120" />
        <path d="M54 94 H104" />
        <path d="M54 114 H88" />
        <circle cx="136" cy="110" r="18" />
        <path d="M128 110 L134 116 L145 104" />
        <path d="M128 126 L124 152 L136 144 L148 152 L144 126" />
      </svg>
    </div>
  )
}
