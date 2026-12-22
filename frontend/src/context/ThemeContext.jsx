import { createContext, useContext, useEffect, useState } from 'react'

const STORAGE_KEY = 'edumitra_theme'

const applyThemeToDom = (mode) => {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (mode === 'dark') {
    root.classList.add('dark')
    root.setAttribute('data-theme', 'dark')
  } else {
    root.classList.remove('dark')
    root.setAttribute('data-theme', 'day')
  }
}

const getInitialTheme = () => {
  try {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null
    if (saved === 'dark' || saved === 'day') return saved
  } catch {
    // Ignore storage access errors
  }
  return 'day'
}

export const ThemeContext = createContext({
  theme: 'day',
  isDark: false,
  setTheme: () => {},
  toggleTheme: () => {},
})

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(getInitialTheme)

  useEffect(() => {
    applyThemeToDom(theme)
    try {
      window.localStorage.setItem(STORAGE_KEY, theme)
    } catch {
      // Ignore storage write errors
    }
  }, [theme])

  const setTheme = (next) => {
    const normalized = next === 'dark' ? 'dark' : 'day'
    setThemeState(normalized)
    applyThemeToDom(normalized)
    try {
      window.localStorage.setItem(STORAGE_KEY, normalized)
    } catch {
      // Ignore storage write errors
    }
  }

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'day' : 'dark')
  }

  return (
    <ThemeContext.Provider value={{ theme, isDark: theme === 'dark', setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  return useContext(ThemeContext)
}
