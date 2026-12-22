import api from './api'

export const authService = {
  requestRegistrationOtp: async (payload) => {
    const { data } = await api.post('/auth/register/request-otp', payload)
    return data
  },
  verifyRegistrationOtp: async (payload) => {
    const { data } = await api.post('/auth/register/verify-otp', payload)
    return data
  },
  registerStudent: async (payload) => {
    const { data } = await api.post('/auth/register', payload)
    return data
  },
  requestForgotPasswordOtp: async (payload) => {
    const { data } = await api.post('/auth/forgot-password/request-otp', payload)
    return data
  },
  verifyForgotPasswordOtp: async (payload) => {
    const { data } = await api.post('/auth/forgot-password/verify-otp', payload)
    return data
  },
  resetPasswordWithOtp: async (payload) => {
    const { data } = await api.post('/auth/forgot-password/reset', payload)
    return data
  },
  loginStudent: async (payload) => {
    const { data } = await api.post('/auth/login', payload)
    return data
  },
  loginAdmin: async (payload) => {
    const { data } = await api.post('/auth/admin/login', payload)
    return data
  },
  getMe: async () => {
    const { data } = await api.get('/auth/me')
    return data
  },
}
