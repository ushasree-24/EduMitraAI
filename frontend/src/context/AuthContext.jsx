import { createContext, useCallback, useEffect, useRef, useState } from 'react'
import { authService } from '../services/authService'
import { studentService } from '../services/studentService'

export const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('seda_user')
      return stored ? JSON.parse(stored) : null
    } catch {
      return null
    }
  })
  const [loading, setLoading] = useState(true)
  const [profilePhotoUrl, setProfilePhotoUrl] = useState('')
  const photoUrlRef = useRef('')

  const clearPhotoUrl = useCallback(() => {
    if (photoUrlRef.current) {
      URL.revokeObjectURL(photoUrlRef.current)
      photoUrlRef.current = ''
    }
    setProfilePhotoUrl('')
  }, [])

  const loadProfilePhoto = useCallback(
    async (targetUser) => {
      if (!targetUser || targetUser.role !== 'STUDENT' || !targetUser.has_profile_photo) {
        clearPhotoUrl()
        return
      }
      try {
        const blob = await studentService.fetchProfilePhotoBlob()
        const nextUrl = URL.createObjectURL(blob)
        if (photoUrlRef.current) {
          URL.revokeObjectURL(photoUrlRef.current)
        }
        photoUrlRef.current = nextUrl
        setProfilePhotoUrl(nextUrl)
      } catch {
        clearPhotoUrl()
      }
    },
    [clearPhotoUrl],
  )

  const syncUser = useCallback(async () => {
    const token = localStorage.getItem('seda_token')
    if (!token) {
      setUser(null)
      clearPhotoUrl()
      setLoading(false)
      return
    }
    try {
      const me = await authService.getMe()
      setUser(me)
      localStorage.setItem('seda_user', JSON.stringify(me))
      await loadProfilePhoto(me)
    } catch {
      localStorage.removeItem('seda_token')
      localStorage.removeItem('seda_user')
      setUser(null)
      clearPhotoUrl()
    } finally {
      setLoading(false)
    }
  }, [clearPhotoUrl, loadProfilePhoto])

  useEffect(() => {
    syncUser()
    return () => {
      if (photoUrlRef.current) {
        URL.revokeObjectURL(photoUrlRef.current)
        photoUrlRef.current = ''
      }
    }
  }, [syncUser])

  const loginWithToken = (tokenResponse) => {
    localStorage.setItem('seda_token', tokenResponse.access_token)
    localStorage.setItem('seda_user', JSON.stringify(tokenResponse.user))
    setUser(tokenResponse.user)
    loadProfilePhoto(tokenResponse.user)
  }

  const logout = () => {
    localStorage.removeItem('seda_token')
    localStorage.removeItem('seda_user')
    setUser(null)
    clearPhotoUrl()
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        profilePhotoUrl,
        refreshProfilePhoto: () => loadProfilePhoto(user),
        loginWithToken,
        logout,
        refreshUser: syncUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
