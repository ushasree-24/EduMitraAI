import api from './api'

export const studentService = {
  getProfile: async () => {
    const { data } = await api.get('/profile')
    return data
  },
  updateProfile: async (payload) => {
    const { data } = await api.patch('/profile', payload)
    return data
  },
  getDashboard: async () => {
    const { data } = await api.get('/dashboard')
    return data
  },
  uploadProfilePhoto: async (file) => {
    const formData = new FormData()
    formData.append('file', file)
    const { data } = await api.post('/profile/photo', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return data
  },
  deleteProfilePhoto: async () => {
    const { data } = await api.delete('/profile/photo')
    return data
  },
  fetchProfilePhotoBlob: async () => {
    const { data } = await api.get('/profile/photo', { responseType: 'blob' })
    return data
  },
}
