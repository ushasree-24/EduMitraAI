import api from './api'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

export const module2Service = {
  // Chat & Multi-Agent Assistant
  sendChat: async (payload) => {
    const { data } = await api.post('/agents/chat', { ...payload, stream: false }, { timeout: 60000 })
    return data
  },

  streamChat: async (payload, { onStep, onResult, onError, onDone } = {}) => {
    const token = localStorage.getItem('seda_token')
    const response = await fetch(`${API_BASE_URL}/agents/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ ...payload, stream: true }),
    })

    if (!response.ok || !response.body) {
      const errText = await response.text()
      let message = `Chat request failed with status ${response.status}`
      try {
        const parsedErr = JSON.parse(errText)
        if (parsedErr?.detail) {
          message = typeof parsedErr.detail === 'string' ? parsedErr.detail : JSON.stringify(parsedErr.detail)
        }
      } catch {
        if (errText) message = errText
      }
      throw new Error(message)
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    const processBlocks = (blocks) => {
      for (const block of blocks) {
        if (!block.trim()) continue
        const lines = block.split(/\r?\n/)
        let eventName = 'message'
        let dataStr = ''
        for (const line of lines) {
          if (line.startsWith('event:')) {
            eventName = line.slice(6).trim()
          } else if (line.startsWith('data:')) {
            dataStr += line.slice(5).trim()
          }
        }
        if (!dataStr) continue
        try {
          const parsed = JSON.parse(dataStr)
          if (eventName === 'step' && onStep) onStep(parsed)
          else if (eventName === 'result' && onResult) onResult(parsed)
          else if (eventName === 'error' && onError) onError(parsed)
          else if (eventName === 'done' && onDone) onDone(parsed)
        } catch {
          // Ignore malformed partial SSE frame
        }
      }
    }

    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })

      const parts = buffer.split(/\r?\n\r?\n/)
      buffer = parts.pop() || ''
      processBlocks(parts)
    }

    buffer += decoder.decode()
    if (buffer.trim()) {
      processBlocks(buffer.split(/\r?\n\r?\n/))
    }
  },

  confirmProfileUpdates: async (updates, confirmed = true) => {
    const { data } = await api.post('/agents/profile-confirm', { updates, confirmed })
    return data
  },

  getChatHistory: async () => {
    const { data } = await api.get('/chat/history')
    return data
  },

  // Search, Save, Eligibility, Recommendations
  searchScholarships: async (payload) => {
    const { data } = await api.post('/scholarships/search', payload, { timeout: 30000 })
    return data
  },

  saveScholarship: async (scholarshipId, notes = null) => {
    const { data } = await api.post('/scholarships/save', { scholarship_id: scholarshipId, notes })
    return data
  },

  getSavedScholarships: async () => {
    const { data } = await api.get('/scholarships/saved')
    return data
  },

  unsaveScholarship: async (scholarshipId) => {
    const { data } = await api.delete(`/scholarships/saved/${scholarshipId}`)
    return data
  },

  checkEligibility: async (scholarshipId = null, useLlmExplanation = false) => {
    const { data } = await api.post('/eligibility/check', {
      scholarship_id: scholarshipId,
      use_llm_explanation: useLlmExplanation,
    })
    return data
  },

  getRecommendations: async () => {
    const { data } = await api.get('/recommendations')
    return data
  },

  // Documents & Checklists
  uploadDocument: async (file, documentType = '', pdfPassword = '', confirmPdfPassword = '') => {
    const formData = new FormData()
    formData.append('file', file)
    if (documentType) {
      formData.append('document_type', documentType)
    }
    if (pdfPassword) {
      formData.append('pdf_password', pdfPassword)
      formData.append('confirm_pdf_password', confirmPdfPassword || pdfPassword)
    }
    const { data } = await api.post('/documents/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 30000,
    })
    return data
  },

  getDocuments: async () => {
    const { data } = await api.get('/documents')
    return data
  },

  fetchDocumentPreviewBlob: async (documentId, pdfPassword = '') => {
    const headers = pdfPassword ? { 'X-PDF-Password': pdfPassword } : {}
    const { data } = await api.get(`/documents/${documentId}/preview`, {
      responseType: 'blob',
      headers,
    })
    return data
  },

  confirmDocument: async (documentId, confirmedFields = {}, applyToProfile = false) => {
    const { data } = await api.post(`/documents/${documentId}/confirm`, {
      confirmed_fields: confirmedFields,
      apply_to_profile: applyToProfile,
    })
    return data
  },

  deleteDocument: async (documentId) => {
    const { data } = await api.delete(`/documents/${documentId}`)
    return data
  },

  getDocumentChecklist: async (scholarshipId) => {
    const { data } = await api.get(`/documents/checklist/${scholarshipId}`)
    return data
  },

  // Applications & Notifications
  createApplication: async (payload) => {
    const { data } = await api.post('/applications', payload)
    return data
  },

  updateApplication: async (applicationId, payload) => {
    const { data } = await api.patch(`/applications/${applicationId}`, payload)
    return data
  },

  getApplications: async () => {
    const { data } = await api.get('/applications')
    return data
  },

  getNotifications: async () => {
    const { data } = await api.get('/notifications')
    return data
  },

  markNotificationRead: async (notificationId) => {
    const { data } = await api.patch(`/notifications/${notificationId}/read`)
    return data
  },

  refreshNotifications: async () => {
    const { data } = await api.post('/notifications/refresh')
    return data
  },
}
