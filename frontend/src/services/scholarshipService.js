import api from './api'

export const scholarshipService = {
  listVerified: async (params = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== '' && value !== null && value !== undefined)
    )
    const { data } = await api.get('/scholarships', { params: cleanParams })
    return data
  },
  getVerifiedById: async (id) => {
    const { data } = await api.get(`/scholarships/${id}`)
    return data
  },
  submitContact: async (payload) => {
    const { data } = await api.post('/contact', payload)
    return data
  },
}
