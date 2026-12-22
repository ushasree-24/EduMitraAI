import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import ScholarshipCard from '../components/cards/ScholarshipCard'
import Modal from '../components/common/Modal'
import DocumentPreviewModal from '../components/modals/DocumentPreviewModal'
import { ToastProvider, useToast } from '../context/ToastContext'
import { ThemeProvider } from '../context/ThemeContext'
import { AuthContext } from '../context/AuthContext'
import StudentProfilePage from '../pages/student/StudentProfilePage'
import { StudentSettingsPage } from '../pages/student/StudentUpcomingPages'
import AdminLayout from '../layouts/AdminLayout'
import Footer from '../components/layout/Footer'
import StatCard from '../components/cards/StatCard'
import StudentLayout from '../layouts/StudentLayout'
import StudentEligibilityPage from '../pages/student/StudentEligibilityPage'
import StudentDocumentsPage from '../pages/student/StudentDocumentsPage'
import StudentDashboardPage from '../pages/student/StudentDashboardPage'
import HomePage from '../pages/public/HomePage'
import AboutPage from '../pages/public/AboutPage'
import ScholarshipsPage from '../pages/public/ScholarshipsPage'
import GlobalBackground from '../components/common/GlobalBackground'
import StudentApplicationsPage from '../pages/student/StudentApplicationsPage'
import StudentAssistantPage from '../pages/student/StudentAssistantPage'
import AdminDashboardPage from '../pages/admin/AdminDashboardPage'
import { studentService } from '../services/studentService'
import { module2Service } from '../services/module2Service'
import { adminService } from '../services/adminService'
import { scholarshipService } from '../services/scholarshipService'

describe('Module 2 Frontend Components & Visualizations', () => {
  it('renders ScholarshipCard with source origin, apply URL, required documents, and 5 action buttons (without Apply button)', () => {
    const onViewDetails = vi.fn()
    const onCheckEligibility = vi.fn()
    const onToggleSave = vi.fn()
    const onAskAI = vi.fn()
    const onCheckDocuments = vi.fn()
    const onTrackApplication = vi.fn()

    const scholarship = {
      id: 10,
      scholarship_name: 'Telangana STEM Grant',
      provider: { provider_name: 'Telangana Higher Education Trust', verification_status: 'VERIFIED' },
      benefits: 'INR 50,000 annual tuition support',
      scholarship_amount: 50000,
      education_level: 'Undergraduate',
      geographic_restrictions: 'Telangana',
      eligibility_summary: 'Minimum 7.5 CGPA',
      application_deadline: '2027-01-20',
      required_documents: ['Academic marks memo', 'Income certificate'],
      official_source_url: 'https://telanganaepass.cgg.gov.in',
      sources: [{ source_type: 'PORTAL', source_url: 'https://telanganaepass.cgg.gov.in' }],
      verification_status: 'VERIFIED',
      admin_approved: true,
      last_verified_at: '2026-12-15T10:00:00Z',
    }

    render(
      <MemoryRouter>
        <ScholarshipCard
          scholarship={scholarship}
          eligibilityStatus="Eligible"
          recommendationScore={92}
          studentMode
          onViewDetails={onViewDetails}
          onCheckEligibility={onCheckEligibility}
          onToggleSave={onToggleSave}
          onAskAI={onAskAI}
          onCheckDocuments={onCheckDocuments}
          onTrackApplication={onTrackApplication}
        />
      </MemoryRouter>
    )

    expect(screen.getByText('Telangana STEM Grant')).toBeInTheDocument()
    expect(screen.getByText('Eligible')).toBeInTheDocument()
    expect(screen.getByText('92/100')).toBeInTheDocument()
    expect(screen.getByText(/Taken From:/i)).toBeInTheDocument()
    expect(screen.getByText(/Apply URL:/i)).toBeInTheDocument()
    expect(screen.getByText(/Documents Required/i)).toBeInTheDocument()
    expect(screen.getByText(/Academic marks memo/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /View Details/i }))
    fireEvent.click(screen.getByRole('button', { name: /Check Eligibility/i }))
    fireEvent.click(screen.getByRole('button', { name: /Save Scholarship/i }))
    fireEvent.click(screen.getByRole('button', { name: /Ask AI/i }))
    fireEvent.click(screen.getByRole('button', { name: /Check Documents/i }))
    expect(screen.queryByRole('link', { name: /Apply on Official Website/i })).not.toBeInTheDocument()

    expect(onViewDetails).toHaveBeenCalledTimes(1)
    expect(onCheckEligibility).toHaveBeenCalledTimes(1)
    expect(onToggleSave).toHaveBeenCalledTimes(1)
    expect(onAskAI).toHaveBeenCalledTimes(1)
    expect(onCheckDocuments).toHaveBeenCalledTimes(1)
  })

  it('renders StudentDashboardPage stats and Pie/Bar/Line charts from backend data', async () => {
    vi.spyOn(studentService, 'getDashboard').mockResolvedValue({
      student_name: 'Ananya Sharma',
      profile_completion: 80,
      total_verified_scholarships: 6,
      eligible_scholarships: 3,
      potentially_eligible_scholarships: 2,
      upcoming_deadlines_count: 2,
      saved_scholarships_count: 1,
      applications_count: 2,
      documents_count: 2,
      unread_notifications_count: 1,
      application_status_breakdown: { 'Preparing documents': 1, Applied: 1 },
      eligibility_overview: {
        eligible: 3,
        potentially_eligible: 2,
        insufficient_information: 0,
        not_eligible: 1,
        note: 'Matched automatically using your profile.',
      },
      recommended_scholarships: [],
      upcoming_deadlines: [
        {
          id: 1,
          scholarship_name: 'STEM Grant',
          provider_name: 'Trust',
          application_deadline: '2027-01-10',
          days_left: 25,
        },
      ],
      recent_activities: [],
    })
    vi.spyOn(module2Service, 'getSavedScholarships').mockResolvedValue({ items: [] })

    render(
      <MemoryRouter>
        <StudentDashboardPage />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByText('Hello, Ananya Sharma')).toBeInTheDocument()
    })
    expect(screen.getByText('80%')).toBeInTheDocument()
    expect(screen.getByText('Applied Scholarships Breakdown')).toBeInTheDocument()
    expect(screen.getByText('Eligibility Match Breakdown')).toBeInTheDocument()
    expect(screen.getByText('Upcoming Deadlines (Days Left)')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Matching Verified: 6/i })).toHaveAttribute('href', '/student/discover')
    expect(screen.getByRole('link', { name: /Eligible: 3/i })).toHaveAttribute('href', '/student/eligibility')
    expect(screen.getByRole('link', { name: /Upcoming Deadlines: 2/i })).toHaveAttribute('href', '/student/notifications')
    expect(screen.getByRole('link', { name: /Saved Scholarships: 1/i })).toHaveAttribute('href', '/student/saved')
    expect(screen.getByRole('link', { name: /Tracked Applications: 2/i })).toHaveAttribute('href', '/student/applications')
    expect(screen.getByRole('link', { name: /Documents Uploaded: 2/i })).toHaveAttribute('href', '/student/documents')
  })

  it('renders AdminDashboardPage with live tracking visualizations', async () => {
    vi.spyOn(adminService, 'getDashboard').mockResolvedValue({
      total_registered_students: 5,
      total_scholarship_records: 7,
      verified_providers: 2,
      pending_providers: 1,
      verified_scholarships: 6,
      pending_verifications: 1,
      rejected_scholarships: 0,
      recent_activities: [],
      pending_approvals: [],
      verification_overview: {
        verified_providers: 2,
        pending_providers: 1,
        verified_scholarships: 6,
        pending_scholarships: 1,
        rejected_scholarships: 0,
      },
      applications_by_status: { Applied: 2, 'Preparing documents': 1, Approved: 1 },
      scholarships_by_source: { 'Official Portal': 6, 'Tavily Web Search': 1 },
      student_approval_messages: [
        {
          application_id: 42,
          student_id: 3,
          student_name: 'Prajwal',
          student_email: 'prajwal@student.edu',
          scholarship_id: 1,
          scholarship_name: 'NSP Central Sector Scheme',
          admin_message: 'I got scholarship regarding NSP Central Sector Scheme.',
          admin_notified_at: '2026-12-16T06:00:00Z',
        },
      ],
      agent_activity_summary: [{ agent_name: 'OrchestrationAgent', runs: 4, completed: 4, failed: 0, avg_ms: 45 }],
      activity_timeline: [{ date: '12-15', events: 3 }, { date: '12-16', events: 5 }],
      last_updated_at: '2026-12-16T04:30:00Z',
    })

    render(
      <MemoryRouter>
        <AdminDashboardPage />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByText('Live Tracking ON (15s)')).toBeInTheDocument()
    })
    expect(screen.getByText('Verification Pipeline Breakdown')).toBeInTheDocument()
    expect(screen.getByText('Live 7-Day Platform Activity')).toBeInTheDocument()
    expect(screen.getByText('Student Applications by Status')).toBeInTheDocument()
    expect(screen.getByText('Scholarship Sources (Where Gathered)')).toBeInTheDocument()
    expect(screen.getByText('Student Scholarship Approvals')).toBeInTheDocument()
    expect(screen.getByText(/I got scholarship regarding NSP Central Sector Scheme\./i)).toBeInTheDocument()
  })

  it('allows student in Application Tracker to send approval message to Admin', async () => {
    vi.spyOn(scholarshipService, 'listVerified').mockResolvedValue({ items: [] })
    vi.spyOn(module2Service, 'getApplications').mockResolvedValue([
      {
        id: 7,
        scholarship_id: 1,
        scholarship_name: 'Telangana ePASS',
        provider_name: 'Telangana Govt',
        application_deadline: '2027-01-31',
        status: 'Applied',
        official_portal_url: 'https://telanganaepass.cgg.gov.in',
        guidance_steps: [],
        checklist_progress: [],
        notes: '',
        admin_message: null,
        admin_notified_at: null,
      },
    ])
    const updateSpy = vi.spyOn(module2Service, 'updateApplication').mockResolvedValue({
      id: 7,
      scholarship_id: 1,
      scholarship_name: 'Telangana ePASS',
      provider_name: 'Telangana Govt',
      application_deadline: '2027-01-31',
      status: 'Approved',
      official_portal_url: 'https://telanganaepass.cgg.gov.in',
      guidance_steps: [],
      checklist_progress: [],
      notes: '',
      admin_message: 'I got scholarship regarding Telangana ePASS.',
      admin_notified_at: '2026-12-16T06:30:00Z',
    })

    render(
      <MemoryRouter>
        <StudentApplicationsPage />
      </MemoryRouter>
    )

    const statusSelect = await screen.findByDisplayValue('Applied')
    fireEvent.change(statusSelect, { target: { value: 'Approved' } })

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(7, {
        status: 'Approved',
        admin_message: 'I got scholarship regarding Telangana ePASS.',
      })
    })
    expect(await screen.findByText(/Scholarship Approved — Message to Admin/i)).toBeInTheDocument()
    expect(screen.getByText('Sent to Admin')).toBeInTheDocument()
  })

  it('renders StudentAssistantPage example prompts and streams agent response', async () => {
    vi.spyOn(module2Service, 'getChatHistory').mockResolvedValue([])
    vi.spyOn(module2Service, 'getSavedScholarships').mockResolvedValue({ items: [] })
    vi.spyOn(module2Service, 'streamChat').mockImplementation(async (_payload, callbacks) => {
      callbacks.onStep({
        agent_name: 'OrchestrationAgent',
        step_label: 'Routing your request',
        status: 'completed',
        summary: 'Intent discover',
        duration_ms: 12,
      })
      callbacks.onResult({
        session_id: 1,
        trace_id: 'abc123',
        intent: 'discover',
        reply: 'Found 2 verified scholarships for engineering students.',
        execution_events: [],
        scholarships: [],
        proposed_profile_updates: { state: 'Telangana' },
        rag_sources: [],
      })
    })

    render(
      <MemoryRouter>
        <StudentAssistantPage />
      </MemoryRouter>
    )

    const promptBtn = await screen.findByRole('button', { name: 'Find scholarships for engineering students.' })
    fireEvent.click(promptBtn)

    await waitFor(() => {
      expect(screen.getByText('Found 2 verified scholarships for engineering students.')).toBeInTheDocument()
    })
    expect(screen.queryByText('Multi-Agent Execution Progress')).not.toBeInTheDocument()
    expect(screen.getByText('Confirm Profile Update')).toBeInTheDocument()
  })

  it('renders Modal in a document.body portal centered above sticky headers', () => {
    const onClose = vi.fn()
    const { container } = render(
      <div className="animate-fade-in">
        <Modal isOpen title="UGC Postgraduate Merit Scholarship" onClose={onClose}>
          <p>Scholarship Benefits Content</p>
        </Modal>
      </div>
    )

    // Portal keeps dialog out of transformed parent containers so sticky headers never clip it
    expect(container.querySelector('[role="dialog"]')).toBeNull()
    const dialog = screen.getByRole('dialog', { name: 'UGC Postgraduate Merit Scholarship' })
    expect(dialog.parentElement).toBe(document.body)
    expect(dialog.className).toContain('z-[100]')

    fireEvent.click(screen.getByRole('button', { name: 'Close modal' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('requires all mandatory profile fields before saving and shows celebration popup when complete', async () => {
    vi.spyOn(studentService, 'getProfile').mockResolvedValue({
      full_name: 'Prajwal',
      phone: '',
      date_of_birth: '',
      gender: '',
      category: '',
      state: 'Telangana',
      city: 'Karimnagar',
      education_level: 'Undergraduate',
      course: 'B.Tech',
      branch: '',
      institution: '',
      academic_year: '',
      cgpa: null,
      annual_family_income: null,
      profile_completion: 40,
    })
    const updateSpy = vi.spyOn(studentService, 'updateProfile').mockResolvedValue({
      full_name: 'Prajwal',
      profile_completion: 100,
    })

    const { container } = render(
      <ToastProvider>
        <AuthContext.Provider value={{ user: { full_name: 'Prajwal', role: 'STUDENT' }, refreshUser: vi.fn() }}>
          <MemoryRouter>
            <StudentProfilePage />
          </MemoryRouter>
        </AuthContext.Provider>
      </ToastProvider>
    )

    const saveBtn = await screen.findByRole('button', { name: /Save Profile/i })
    // Submitting via form submit event checks our mandatory validation regardless of browser constraint popups
    fireEvent.submit(container.querySelector('form'))
    expect(updateSpy).not.toHaveBeenCalled()
    expect((await screen.findAllByText(/All profile fields are mandatory\./i)).length).toBeGreaterThanOrEqual(1)

    fireEvent.change(screen.getByLabelText(/Phone Number/i), { target: { value: '9876543210' } })
    fireEvent.change(screen.getByLabelText(/Date of Birth/i), { target: { value: '2004-06-15' } })
    fireEvent.change(screen.getByLabelText(/Gender/i), { target: { value: 'Male' } })
    fireEvent.change(screen.getByLabelText(/Category/i), { target: { value: 'General / OC' } })
    fireEvent.change(screen.getByLabelText(/Branch \/ Specialization/i), {
      target: { value: 'Computer Science & Engineering (CSE)' },
    })
    fireEvent.change(screen.getByLabelText(/Institution Name/i), { target: { value: 'KITS Warangal' } })
    fireEvent.change(screen.getByLabelText(/Academic Year/i), { target: { value: '4th Year' } })
    fireEvent.change(screen.getByLabelText(/CGPA/i), { target: { value: '8.7' } })
    fireEvent.change(screen.getByLabelText(/Annual Family Income/i), { target: { value: '180000' } })

    fireEvent.click(saveBtn)

    const statusBox = await screen.findByRole('status')
    expect(statusBox.className).toContain('items-center')
    expect(statusBox.className).toContain('justify-center')
    expect(screen.getByText('Profile Saved!')).toBeInTheDocument()
    expect(screen.getByTestId('cheer-papers')).toBeInTheDocument()
    expect(updateSpy).toHaveBeenCalledWith(expect.objectContaining({ require_all: true }))
  })

  it('shows big centered cheer-paper celebration popup when applying for a scholarship', () => {
    function TriggerApply() {
      const { showToast } = useToast()
      return (
        <button
          type="button"
          onClick={() =>
            showToast({
              type: 'success',
              celebrate: true,
              title: 'Scholarship Applied!',
              message: 'Added NSP Central Sector Scheme to Application Tracker.',
            })
          }
        >
          Apply Now
        </button>
      )
    }

    render(
      <ToastProvider>
        <TriggerApply />
      </ToastProvider>
    )

    fireEvent.click(screen.getByRole('button', { name: 'Apply Now' }))
    expect(screen.getByText('Scholarship Applied!')).toBeInTheDocument()
    expect(screen.getByTestId('cheer-papers')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Awesome, Continue/i })).toBeInTheDocument()
  })

  it('opens Document Preview modal cleanly on StudentDocumentsPage', async () => {
    vi.spyOn(module2Service, 'getDocuments').mockResolvedValue([
      {
        id: 12,
        document_type: 'Academic marks memo',
        original_filename: 'memo.pdf',
        mime_type: 'application/pdf',
        file_size: 2048,
        status: 'Extraction completed',
        extracted_fields: { cgpa: 8.8 },
        comparison: {},
        needs_confirmation: false,
        user_confirmed: true,
        ocr_disclaimer: 'Verify details.',
        uploaded_at: '2026-12-16T06:00:00Z',
      },
    ])
    vi.spyOn(scholarshipService, 'listVerified').mockResolvedValue({ items: [] })
    const blobSpy = vi
      .spyOn(module2Service, 'fetchDocumentPreviewBlob')
      .mockResolvedValue(new Blob(['%PDF-1.4'], { type: 'application/pdf' }))
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:mock-preview-url')
    globalThis.URL.revokeObjectURL = vi.fn()

    render(
      <MemoryRouter>
        <StudentDocumentsPage />
      </MemoryRouter>
    )

    const prevBtn = await screen.findByRole('button', { name: /Preview/i })
    fireEvent.click(prevBtn)

    await waitFor(() => expect(blobSpy).toHaveBeenCalledWith(12, ''))
    expect(await screen.findByText(/Document Preview: memo\.pdf/i)).toBeInTheDocument()
  })

  it('uploads student profile photo and exposes it for application download', async () => {
    vi.spyOn(studentService, 'getProfile').mockResolvedValue({
      full_name: 'Prajwal',
      has_profile_photo: false,
      profile_completion: 90,
    })
    const uploadSpy = vi.spyOn(studentService, 'uploadProfilePhoto').mockResolvedValue({
      full_name: 'Prajwal',
      has_profile_photo: true,
      profile_completion: 90,
    })

    const { unmount } = render(
      <ToastProvider>
        <AuthContext.Provider
          value={{ user: { full_name: 'Prajwal', role: 'STUDENT' }, profilePhotoUrl: '', refreshUser: vi.fn() }}
        >
          <MemoryRouter>
            <StudentProfilePage />
          </MemoryRouter>
        </AuthContext.Provider>
      </ToastProvider>
    )

    const photoInput = await screen.findByLabelText(/Upload profile photo/i)
    const pngFile = new File(['fake-png'], 'passport.png', { type: 'image/png' })
    fireEvent.change(photoInput, { target: { files: [pngFile] } })

    await waitFor(() => expect(uploadSpy).toHaveBeenCalledWith(pngFile))
    expect(await screen.findByText('Profile Photo Saved!')).toBeInTheDocument()
    unmount()

    vi.spyOn(scholarshipService, 'listVerified').mockResolvedValue({ items: [] })
    vi.spyOn(module2Service, 'getApplications').mockResolvedValue([])

    render(
      <AuthContext.Provider
        value={{
          user: { full_name: 'Prajwal', role: 'STUDENT', has_profile_photo: true },
          profilePhotoUrl: 'blob:mock-avatar',
          refreshUser: vi.fn(),
        }}
      >
        <MemoryRouter>
          <StudentApplicationsPage />
        </MemoryRouter>
      </AuthContext.Provider>
    )

    expect(await screen.findByText(/Applicant Passport Photo \(Prajwal\)/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Download Photo for Application/i })).toHaveAttribute(
      'href',
      'blob:mock-avatar'
    )
  })

  it('renders JPEG preview inline even without mime_type and supports PDF password unlock prompt', () => {
    const onUnlock = vi.fn()
    const { rerender } = render(
      <DocumentPreviewModal
        documentItem={{
          id: 99,
          original_filename: 'PASS PHOTO-530x690.jpeg',
          document_type: 'Other scholarship-specific document',
          file_size: 198000,
        }}
        previewUrl="blob:jpeg-preview"
        onClose={vi.fn()}
      />
    )

    const img = screen.getByAltText('PASS PHOTO-530x690.jpeg')
    expect(img).toBeInTheDocument()
    expect(img).toHaveAttribute('src', 'blob:jpeg-preview')

    rerender(
      <DocumentPreviewModal
        documentItem={{
          id: 100,
          original_filename: 'EAadhaar.pdf',
          mime_type: 'application/pdf',
          file_size: 120000,
        }}
        needsPassword
        error="This PDF is password-protected."
        onUnlockWithPassword={onUnlock}
        onClose={vi.fn()}
      />
    )

    const pwInput = screen.getByLabelText('PDF preview password')
    fireEvent.change(pwInput, { target: { value: 'MYPASS123' } })
    fireEvent.click(screen.getByRole('button', { name: /Show password/i }))
    expect(pwInput).toHaveAttribute('type', 'text')
    fireEvent.click(screen.getByRole('button', { name: /Unlock & Preview/i }))
    expect(onUnlock).toHaveBeenCalledWith('MYPASS123')
  })

  it('requires confirm password verification when setting a document upload password', async () => {
    vi.spyOn(module2Service, 'getDocuments').mockResolvedValue([])
    vi.spyOn(scholarshipService, 'listVerified').mockResolvedValue({ items: [] })
    const uploadSpy = vi.spyOn(module2Service, 'uploadDocument')

    render(
      <MemoryRouter>
        <StudentDocumentsPage />
      </MemoryRouter>
    )

    const fileInput = await screen.findByLabelText(/Select PDF, JPG, or PNG/i)
    const docFile = new File(['%PDF-1.4'], 'aadhaar.pdf', { type: 'application/pdf' })
    fireEvent.change(fileInput, { target: { files: [docFile] } })

    const pwInput = screen.getByLabelText(/Document \/ PDF Password/i)
    fireEvent.change(pwInput, { target: { value: 'SECRET99' } })

    const confirmInput = await screen.findByLabelText(/Confirm Document Password/i)
    fireEvent.change(confirmInput, { target: { value: 'WRONG99' } })

    fireEvent.click(screen.getByRole('button', { name: /Upload & Run OCR/i }))
    expect(uploadSpy).not.toHaveBeenCalled()
    expect(await screen.findByText(/Document password and confirm password do not match\./i)).toBeInTheDocument()
  })

  it('renders clean HomePage hero, global background watermark, clean Our Vision card, and filter dropdowns', async () => {
    render(
      <AuthContext.Provider value={{ user: null, isAuthenticated: false }}>
        <MemoryRouter>
          <GlobalBackground />
          <HomePage />
          <AboutPage />
        </MemoryRouter>
      </AuthContext.Provider>
    )

    expect(screen.getByText(/Smarter discovery,/i)).toBeInTheDocument()
    expect(screen.getByText(/verified scholarships\./i)).toBeInTheDocument()
    expect(screen.getByTestId('global-bg-logo')).toHaveAttribute('src', '/edumitra-logo.png')
    expect(screen.getByTestId('bg-graphic-top-left')).toBeInTheDocument()
    expect(screen.getByTestId('bg-graphic-top-right')).toBeInTheDocument()
    expect(screen.getByTestId('bg-graphic-bottom-left')).toBeInTheDocument()
    expect(screen.getByTestId('bg-graphic-bottom-right')).toBeInTheDocument()
    expect(
      screen.getByAltText(/University students applying for verified scholarships and receiving scholarship awards/i)
    ).toHaveAttribute('src', '/students-scholarship-hero.png')
    expect(screen.getByRole('button', { name: /Login to Explore Scholarships/i })).toBeInTheDocument()

    const visionHeading = screen.getByText('Our Vision')
    expect(visionHeading.closest('div')?.parentElement?.className).not.toContain('bg-primary')

    vi.spyOn(scholarshipService, 'listVerified').mockResolvedValue({ total: 0, items: [] })
    render(
      <MemoryRouter>
        <ScholarshipsPage />
      </MemoryRouter>
    )
    expect((await screen.findByLabelText('Filter by Course')).tagName).toBe('SELECT')
    expect(screen.getByLabelText('Filter by Category').tagName).toBe('SELECT')
  })

  it('renders StudentAssistantPage without raw markdown asterisks and falls back cleanly if stream fails', async () => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn()
    vi.spyOn(module2Service, 'getChatHistory').mockResolvedValue([])
    vi.spyOn(module2Service, 'getSavedScholarships').mockResolvedValue({ items: [] })
    vi.spyOn(module2Service, 'streamChat').mockRejectedValue(new Error('Stream error'))
    vi.spyOn(module2Service, 'sendChat').mockResolvedValue({
      session_id: 77,
      trace_id: 'trace-1',
      intent: 'rag_qa',
      reply:
        '**Central Sector Scheme** requires an annual family income of **up to INR 450,000**.\n- **Official Portal:** https://scholarships.gov.in',
      execution_events: [],
      scholarships: [],
      eligibility_results: [],
      recommendations: [],
      rag_sources: [],
      proposed_profile_updates: {},
      follow_up_questions: [],
      blocked_capabilities: [],
    })

    render(
      <MemoryRouter>
        <StudentAssistantPage />
      </MemoryRouter>
    )

    const input = screen.getByPlaceholderText(/Ask about scholarships/i)
    fireEvent.change(input, { target: { value: 'What is the maximum family income for Central Sector?' } })
    fireEvent.click(screen.getByRole('button', { name: /Send/i }))

    const boldTitle = await screen.findByText('Central Sector Scheme')
    expect(boldTitle.tagName).toBe('STRONG')
    expect(screen.queryByText(/\*\*Central Sector Scheme\*\*/)).not.toBeInTheDocument()
    const portalLink = screen.getByRole('link', { name: 'https://scholarships.gov.in' })
    expect(portalLink).toHaveAttribute('href', 'https://scholarships.gov.in')
  })

  it('switches between Day Mode and Dark Mode in Settings and persists theme', async () => {
    window.localStorage.removeItem('edumitra_theme')
    vi.spyOn(studentService, 'getProfile').mockResolvedValue({ consent_external_ai: false })

    render(
      <ThemeProvider>
        <ToastProvider>
          <AuthContext.Provider value={{ user: { full_name: 'Prajwal', email: 'p@test.edu', role: 'STUDENT', is_active: true } }}>
            <MemoryRouter>
              <GlobalBackground />
              <StudentSettingsPage />
            </MemoryRouter>
          </AuthContext.Provider>
        </ToastProvider>
      </ThemeProvider>
    )

    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(document.documentElement.getAttribute('data-theme')).toBe('day')

    fireEvent.click(screen.getByRole('button', { name: /Dark Mode/i }))
    await waitFor(() => {
      expect(document.documentElement.classList.contains('dark')).toBe(true)
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
      expect(window.localStorage.getItem('edumitra_theme')).toBe('dark')
      const bgLogo = screen.getByTestId('global-bg-logo')
      expect(bgLogo.className).toContain('invert')
      expect(bgLogo.className).toContain('mix-blend-screen')
      expect(screen.getByTestId('bg-graphic-top-left').getAttribute('class')).toContain('text-white')
    })

    fireEvent.click(screen.getByRole('button', { name: /Day Mode/i }))
    await waitFor(() => {
      expect(document.documentElement.classList.contains('dark')).toBe(false)
      expect(document.documentElement.getAttribute('data-theme')).toBe('day')
      expect(window.localStorage.getItem('edumitra_theme')).toBe('day')
    })
  })

  it('displays full StatCard labels without truncation and adaptive logos in AdminLayout and Footer', () => {
    render(
      <ThemeProvider>
        <AuthContext.Provider value={{ user: { full_name: 'Admin User', role: 'ADMIN' }, logout: vi.fn(), isAuthenticated: true }}>
          <MemoryRouter>
            <StatCard title="Matching Verified" value={5} subtitle="Verified scholarships" />
            <AdminLayout />
            <Footer />
          </MemoryRouter>
        </AuthContext.Provider>
      </ThemeProvider>
    )

    const statTitle = screen.getByText('Matching Verified')
    const statSub = screen.getByText('Verified scholarships')
    expect(statTitle.className).not.toContain('truncate')
    expect(statSub.className).not.toContain('truncate')

    const logos = screen.getAllByAltText('EduMitra AI logo')
    expect(logos.length).toBeGreaterThanOrEqual(2)
    logos.forEach((img) => {
      expect(img.className).toContain('brand-logo-img')
      expect(img.parentElement?.className).toContain('brand-logo-box')
    })
  })

  it('renders sticky sidebars & headers, workflow diagram with arrows, and categorized Education Level -> Course dropdowns', async () => {
    vi.spyOn(scholarshipService, 'listVerified').mockResolvedValue({ total: 0, items: [] })
    const { container } = render(
      <ThemeProvider>
        <AuthContext.Provider value={{ user: { full_name: 'Prajwal', role: 'STUDENT' }, logout: vi.fn(), isAuthenticated: true }}>
          <MemoryRouter>
            <HomePage />
            <ScholarshipsPage />
            <StudentLayout />
          </MemoryRouter>
        </AuthContext.Provider>
      </ThemeProvider>
    )

    expect(screen.getByTestId('workflow-diagram')).toBeInTheDocument()
    expect(screen.getByTestId('workflow-arrow-1')).toBeInTheDocument()
    expect(screen.getByTestId('workflow-arrow-4')).toBeInTheDocument()

    const aside = container.querySelector('aside')
    const header = container.querySelector('header')
    expect(aside.className).toContain('lg:sticky')
    expect(aside.className).toContain('lg:h-screen')
    expect(header.className).toContain('sticky')
    expect(header.className).toContain('top-0')

    const eduSelect = await screen.findByLabelText('Filter by Education Level')
    const levelValues = Array.from(eduSelect.querySelectorAll('option')).map((o) => o.value)
    expect(levelValues).toEqual([
      '',
      'PhD / Doctoral',
      'Postgraduate',
      'Undergraduate',
      'Diploma / Polytechnic',
      'Class 11-12 / Intermediate',
      'Class 10 / High School',
    ])

    const courseSelect = screen.getByLabelText('Filter by Course')
    const courseValues = Array.from(courseSelect.querySelectorAll('option')).map((o) => o.value)
    expect(courseValues).toEqual(expect.arrayContaining(['M.Tech', 'B.Tech', 'Polytechnic Diploma', 'PhD']))
    expect(courseValues.some((v) => /Class 10|Class 11|Class 12|Intermediate|MPC|BiPC|CEC/i.test(v))).toBe(false)

    // Selecting Postgraduate cascades Course dropdown strictly to PG courses
    fireEvent.change(eduSelect, { target: { value: 'Postgraduate' } })
    const pgCourses = Array.from(courseSelect.querySelectorAll('option')).map((o) => o.value)
    expect(pgCourses).toContain('M.Tech')
    expect(pgCourses).not.toContain('B.Tech')
  })

  it('hides Not eligible scholarships from Eligible Scholarships page', async () => {
    vi.spyOn(module2Service, 'checkEligibility').mockResolvedValue({
      results: [
        {
          scholarship_id: 1,
          scholarship_name: 'Central Sector Scheme',
          status: 'Eligible',
          match_score: 100,
          matched_rules: ['Undergraduate matched'],
          failed_rules: [],
          missing_fields: [],
          explanation: 'All criteria met.',
        },
        {
          scholarship_id: 2,
          scholarship_name: 'UGC Postgraduate Merit Scholarship',
          status: 'Not eligible',
          match_score: 33.3,
          matched_rules: [],
          failed_rules: ['Course mismatch'],
          missing_fields: [],
          explanation: 'Not eligible due to course.',
        },
      ],
    })

    render(
      <MemoryRouter>
        <StudentEligibilityPage />
      </MemoryRouter>
    )

    expect(await screen.findByText('Central Sector Scheme')).toBeInTheDocument()
    expect(screen.queryByText('UGC Postgraduate Merit Scholarship')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Not eligible/i })).not.toBeInTheDocument()
  })
})
