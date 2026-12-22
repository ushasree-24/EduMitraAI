import api from './api'

export const adminService = {
  getDashboard: async () => {
    const { data } = await api.get('/admin/dashboard')
    return data
  },
  listStudents: async () => {
    const { data } = await api.get('/admin/students')
    return data
  },
  fetchStudentPhotoBlob: async (studentId) => {
    const { data } = await api.get(`/admin/students/${studentId}/photo`, { responseType: 'blob' })
    return data
  },
  toggleStudentActive: async (studentId) => {
    const { data } = await api.patch(`/admin/students/${studentId}/toggle-active`)
    return data
  },
  listProviders: async () => {
    const { data } = await api.get('/admin/providers')
    return data
  },
  createProvider: async (payload) => {
    const { data } = await api.post('/admin/providers', payload)
    return data
  },
  verifyProvider: async (providerId, payload) => {
    const { data } = await api.post(`/admin/providers/${providerId}/verify`, payload)
    return data
  },
  listScholarships: async () => {
    const { data } = await api.get('/admin/scholarships')
    return data
  },
  createScholarship: async (payload) => {
    const { data } = await api.post('/admin/scholarships', payload)
    return data
  },
  updateScholarship: async (id, payload) => {
    const { data } = await api.put(`/admin/scholarships/${id}`, payload)
    return data
  },
  deleteScholarship: async (id) => {
    await api.delete(`/admin/scholarships/${id}`)
  },
  approveScholarship: async (id, payload) => {
    const { data } = await api.post(`/admin/scholarships/${id}/approve`, payload)
    return data
  },
  rejectScholarship: async (id, payload) => {
    const { data } = await api.post(`/admin/scholarships/${id}/reject`, payload)
    return data
  },
  requestMoreInfo: async (id, payload) => {
    const { data } = await api.post(`/admin/scholarships/${id}/request-info`, payload)
    return data
  },
  listAuditLogs: async (limit = 100) => {
    const { data } = await api.get('/admin/audit-logs', { params: { limit } })
    return data
  },
  listCriteria: async () => {
    const { data } = await api.get('/admin/criteria')
    return data
  },
  updateCriteria: async (scholarshipId, payload) => {
    const { data } = await api.put(`/admin/criteria/${scholarshipId}`, payload)
    return data
  },
  listDocumentsOverview: async () => {
    const { data } = await api.get('/admin/documents')
    return data
  },
  updateScholarshipDocuments: async (scholarshipId, payload) => {
    const { data } = await api.put(`/admin/documents/scholarship/${scholarshipId}`, payload)
    return data
  },
  updateStudentDocumentStatus: async (documentId, status) => {
    const { data } = await api.patch(`/admin/documents/student/${documentId}`, { status })
    return data
  },
  fetchStudentDocumentPreviewBlob: async (documentId, pdfPassword = '') => {
    const headers = pdfPassword ? { 'X-PDF-Password': pdfPassword } : {}
    const { data } = await api.get(`/admin/documents/student/${documentId}/preview`, {
      responseType: 'blob',
      headers,
    })
    return data
  },
  deleteStudentDocument: async (documentId) => {
    const { data } = await api.delete(`/admin/documents/student/${documentId}`)
    return data
  },
  getAgentMonitoring: async (limit = 100) => {
    const { data } = await api.get('/admin/agent-logs', { params: { limit } })
    return data
  },
  getReportsAnalytics: async () => {
    const { data } = await api.get('/admin/reports')
    return data
  },
  getApiKeysUsage: async () => {
    const { data } = await api.get('/admin/api-keys')
    return data
  },
}
