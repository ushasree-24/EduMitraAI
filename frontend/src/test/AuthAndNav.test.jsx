import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Navbar from '../components/layout/Navbar'
import StudentLayout from '../layouts/StudentLayout'
import AdminLayout from '../layouts/AdminLayout'
import StudentProfilePage from '../pages/student/StudentProfilePage'
import AdminApiKeysPage from '../pages/admin/AdminApiKeysPage'
import {
  AdminCriteriaPage,
  AdminDocumentsPage,
  AdminAgentMonitoringPage,
  AdminReportsPage,
} from '../pages/admin/AdminUpcomingPages'
import RegisterPage from '../pages/auth/RegisterPage'
import StudentLoginPage from '../pages/auth/StudentLoginPage'
import AdminLoginPage from '../pages/auth/AdminLoginPage'
import { AuthContext } from '../context/AuthContext'
import { authService } from '../services/authService'
import { adminService } from '../services/adminService'
import { studentService } from '../services/studentService'
import { module2Service } from '../services/module2Service'

function renderWithAuth(ui, authValue) {
  return render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter>{ui}</MemoryRouter>
    </AuthContext.Provider>
  )
}

describe('Navbar Access Control & OTP Auth UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('hides Scholarships link from Navbar when logged out and shows it when logged in', () => {
    const { rerender } = render(
      <AuthContext.Provider
        value={{ user: null, isAuthenticated: false, loading: false, logout: vi.fn(), loginWithToken: vi.fn() }}
      >
        <MemoryRouter>
          <Navbar />
        </MemoryRouter>
      </AuthContext.Provider>
    )

    expect(screen.queryByRole('link', { name: /^Scholarships$/i })).not.toBeInTheDocument()

    rerender(
      <AuthContext.Provider
        value={{
          user: { full_name: 'Student', role: 'STUDENT' },
          isAuthenticated: true,
          loading: false,
          logout: vi.fn(),
          loginWithToken: vi.fn(),
        }}
      >
        <MemoryRouter>
          <Navbar />
        </MemoryRouter>
      </AuthContext.Provider>
    )

    expect(screen.getByRole('link', { name: /^Scholarships$/i })).toBeInTheDocument()
  })

  it('requires OTP verification step on RegisterPage', async () => {
    vi.spyOn(authService, 'requestRegistrationOtp').mockResolvedValue({
      sent: true,
      message: 'Verification OTP sent to student@test.edu.',
    })
    const regSpy = vi.spyOn(authService, 'registerStudent').mockResolvedValue({
      id: 1,
      email: 'student@test.edu',
      role: 'STUDENT',
    })

    renderWithAuth(<RegisterPage />, {
      user: null,
      isAuthenticated: false,
      loading: false,
      logout: vi.fn(),
      loginWithToken: vi.fn(),
    })

    fireEvent.change(screen.getByPlaceholderText(/e.g., Moluguri Ushasree/i), {
      target: { value: 'Test Student' },
    })
    fireEvent.change(screen.getByPlaceholderText(/student@university.edu/i), {
      target: { value: 'student@test.edu' },
    })
    fireEvent.change(screen.getByPlaceholderText(/\+91 9876543210/i), {
      target: { value: '9876543210' },
    })
    fireEvent.change(screen.getByPlaceholderText(/Create a strong password/i), {
      target: { value: 'Password@123' },
    })
    fireEvent.change(screen.getByPlaceholderText(/Re-enter your password/i), {
      target: { value: 'Password@123' },
    })
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: /Send Verification OTP/i }))

    await waitFor(() => {
      expect(screen.getByText('Verify Your Email Address')).toBeInTheDocument()
    })

    fireEvent.change(screen.getByPlaceholderText(/Enter 6-digit OTP/i), {
      target: { value: '654321' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Verify OTP & Create Account/i }))

    await waitFor(() => {
      expect(regSpy).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'student@test.edu', otp_code: '654321' })
      )
    })
  })

  it('supports Forgot Password OTP reset modal on StudentLoginPage', async () => {
    vi.spyOn(authService, 'requestForgotPasswordOtp').mockResolvedValue({
      sent: true,
      message: 'Reset OTP sent.',
    })
    const resetSpy = vi.spyOn(authService, 'resetPasswordWithOtp').mockResolvedValue({
      reset: true,
      message: 'Password reset successfully.',
    })

    renderWithAuth(<StudentLoginPage />, {
      user: null,
      isAuthenticated: false,
      loading: false,
      logout: vi.fn(),
      loginWithToken: vi.fn(),
    })

    fireEvent.click(screen.getByRole('button', { name: /Forgot Password\?/i }))
    fireEvent.change(screen.getByLabelText(/Registered Email Address/i), {
      target: { value: 'student@test.edu' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Send Reset OTP/i }))

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Enter 6-digit OTP/i)).toBeInTheDocument()
    })

    fireEvent.change(screen.getByPlaceholderText(/Enter 6-digit OTP/i), {
      target: { value: '112233' },
    })
    fireEvent.change(screen.getByPlaceholderText(/Enter new strong password/i), {
      target: { value: 'NewPass@1234' },
    })
    fireEvent.change(screen.getByPlaceholderText(/Re-enter new password/i), {
      target: { value: 'NewPass@1234' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Reset Password/i }))

    await waitFor(() => {
      expect(resetSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'student@test.edu',
          otp_code: '112233',
          new_password: 'NewPass@1234',
        })
      )
    })
  })

  it('removes Student Management, Eligibility Criteria, Provider Management, and header theme button from AdminLayout', async () => {
    renderWithAuth(<AdminLayout />, {
      user: { full_name: 'Admin', role: 'ADMIN' },
      isAuthenticated: true,
      loading: false,
      logout: vi.fn(),
      loginWithToken: vi.fn(),
    })

    expect(screen.queryByRole('link', { name: /Provider Management/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Scholarship Management/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Student Management/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Eligibility Criteria/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Switch to Dark Mode|Switch to Day Mode/i })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Document Management/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Agent Monitoring/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Reports and Analytics/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /API Keys & Usage/i })).toBeInTheDocument()

    vi.spyOn(adminService, 'listCriteria').mockResolvedValue([
      {
        scholarship_id: 1,
        scholarship_name: 'STEM Merit Grant',
        provider_name: 'State Trust',
        verification_status: 'VERIFIED',
        education_levels: ['Undergraduate'],
        courses: ['B.Tech'],
        min_cgpa: 7.5,
        max_family_income: 500000,
        allowed_states: ['Telangana'],
        allowed_categories: [],
        mandatory_conditions: [],
      },
    ])
    vi.spyOn(adminService, 'listDocumentsOverview').mockResolvedValue({
      scholarship_documents: [
        {
          scholarship_id: 1,
          scholarship_name: 'STEM Merit Grant',
          provider_name: 'State Trust',
          official_source_url: 'https://scholarships.gov.in',
          verification_status: 'VERIFIED',
          required_documents: ['Income certificate'],
        },
      ],
      scholarship_sources: [
        {
          id: 1,
          scholarship_id: 1,
          scholarship_name: 'STEM Merit Grant',
          source_url: 'https://scholarships.gov.in',
          source_type: 'PORTAL',
          is_verified: true,
          required_documents: ['Income certificate'],
        },
      ],
      student_documents: [
        {
          id: 5,
          student_name: 'Ananya',
          student_email: 'ananya@test.edu',
          document_type: 'Income certificate',
          original_filename: 'income.pdf',
          status: 'Uploaded',
          file_size: 2048,
          uploaded_at: '2026-12-16T05:00:00Z',
        },
      ],
    })
    vi.spyOn(adminService, 'getAgentMonitoring').mockResolvedValue({
      total_runs: 1,
      limits: { max_steps_per_request: 12, max_retries: 2, rate_limit_rpm: 120, daily_soft_limit: 1200 },
      summary: [{ agent_name: 'OrchestrationAgent', runs: 1, completed: 1, failed: 0, avg_ms: 10, usage_limit: 1200, utilization_pct: 0.1 }],
      logs: [
        {
          id: 1,
          trace_id: 't1',
          agent_name: 'OrchestrationAgent',
          step_label: 'Completed',
          status: 'completed',
          duration_ms: 10,
          summary: 'Done',
          created_at: '2026-12-16T05:00:00Z',
        },
      ],
    })
    vi.spyOn(adminService, 'getApiKeysUsage').mockResolvedValue({
      generated_at: '2026-12-16T05:00:00Z',
      summary_chart: [{ label: 'AI / Agent Calls', value: 1 }],
      categories: [
        {
          category: 'AI & LLM',
          keys: [
            {
              key_name: 'GEMINI_API_KEY',
              status: 'Not Set',
              masked_value: 'Not Configured',
              model: 'gemini-2.5-flash',
              used: 0,
              limit: 1500,
              limit_unit: 'requests / day',
            },
          ],
        },
      ],
    })
    vi.spyOn(adminService, 'getReportsAnalytics').mockResolvedValue({
      totals: { students: 2, scholarships: 6, active_scholarships: 5, expired_scholarships: 1, applications: 1 },
      scholarships_by_education_level: { Undergraduate: 5 },
      scholarships_by_type: { 'Central Government': 3 },
      student_profile_completion: { '100%': 1 },
      applications_by_status: { Applied: 1 },
    })

    renderWithAuth(<AdminCriteriaPage />, { user: { role: 'ADMIN' }, isAuthenticated: true })
    await waitFor(() => expect(screen.getByText('STEM Merit Grant')).toBeInTheDocument())

    renderWithAuth(<AdminDocumentsPage />, { user: { role: 'ADMIN' }, isAuthenticated: true })
    await waitFor(() => expect(screen.getByText(/Scholarship Required Documents/i)).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: /User Uploaded Documents/i }))
    await waitFor(() => expect(screen.getByText('income.pdf')).toBeInTheDocument())

    renderWithAuth(<AdminAgentMonitoringPage />, { user: { role: 'ADMIN' }, isAuthenticated: true })
    await waitFor(() => expect(screen.getByText(/Per-Agent Usage & Limit Utilization/i)).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: /Execution Step Logs/i }))
    await waitFor(() => expect(screen.getByText('Recent Step Logs (1)')).toBeInTheDocument())

    renderWithAuth(<AdminReportsPage />, { user: { role: 'ADMIN' }, isAuthenticated: true })
    await waitFor(() => expect(screen.getByText('Export CSV')).toBeInTheDocument())

    renderWithAuth(<AdminApiKeysPage />, { user: { role: 'ADMIN' }, isAuthenticated: true })
    await waitFor(() => expect(screen.getByText('GEMINI_API_KEY')).toBeInTheDocument())
  })

  it('renders top-right header Logout buttons in StudentLayout and AdminLayout', async () => {
    vi.spyOn(module2Service, 'getNotifications').mockResolvedValue([])
    const studentLogout = vi.fn()
    const studentView = renderWithAuth(<StudentLayout />, {
      user: { full_name: 'Prajwal', role: 'STUDENT' },
      isAuthenticated: true,
      loading: false,
      logout: studentLogout,
      loginWithToken: vi.fn(),
    })

    const studentLogoLink = await screen.findByRole('link', { name: /EduMitra AI Home/i })
    expect(studentLogoLink).toHaveAttribute('href', '/')
    expect(screen.getByAltText('EduMitra AI logo')).toHaveAttribute('src', '/edumitra-logo.png')

    const studentLogoutButtons = await screen.findAllByRole('button', { name: /Logout/i })
    expect(studentLogoutButtons.length).toBeGreaterThanOrEqual(2)
    fireEvent.click(studentLogoutButtons[1])
    expect(studentLogout).toHaveBeenCalledTimes(1)
    studentView.unmount()

    const adminLogout = vi.fn()
    renderWithAuth(<AdminLayout />, {
      user: { full_name: 'Administrator', role: 'ADMIN' },
      isAuthenticated: true,
      loading: false,
      logout: adminLogout,
      loginWithToken: vi.fn(),
    })

    const adminLogoLink = screen.getByRole('link', { name: /EduMitra AI Home/i })
    expect(adminLogoLink).toHaveAttribute('href', '/')
    expect(screen.getByAltText('EduMitra AI logo')).toHaveAttribute('src', '/edumitra-logo.png')

    const adminLogoutButtons = screen.getAllByRole('button', { name: /Logout/i })
    expect(adminLogoutButtons.length).toBeGreaterThanOrEqual(2)
    fireEvent.click(adminLogoutButtons[1])
    expect(adminLogout).toHaveBeenCalledTimes(1)
  })

  it('renders StudentProfilePage dropdowns for State, District, Category, Course, Branch, and Year', async () => {
    vi.spyOn(studentService, 'getProfile').mockResolvedValue({
      full_name: 'Prajwal',
      phone: '9502633020',
      date_of_birth: '2005-06-09',
      state: 'TELANGANA',
      city: 'kairmnagar',
      education_level: 'Undergraduate',
      course: 'Btech',
      branch: 'cse',
      institution: 'KITS',
      academic_year: '4th year',
      cgpa: 8,
      annual_family_income: 120000,
      category: 'OC',
      gender: 'Male',
      consent_external_ai: false,
      profile_completion: 100,
    })

    renderWithAuth(<StudentProfilePage />, {
      user: { full_name: 'Prajwal', role: 'STUDENT' },
      isAuthenticated: true,
      loading: false,
      logout: vi.fn(),
      refreshUser: vi.fn(),
    })

    const stateSelect = await screen.findByLabelText(/State \/ Union Territory/i)
    const districtSelect = screen.getByLabelText(/District \/ City/i)
    const courseSelect = screen.getByLabelText(/Course \/ Degree/i)
    const categorySelect = screen.getByLabelText(/Category/i)

    expect(stateSelect.tagName).toBe('SELECT')
    expect(districtSelect.tagName).toBe('SELECT')
    expect(courseSelect.tagName).toBe('SELECT')
    expect(categorySelect.tagName).toBe('SELECT')

    expect(stateSelect.value).toBe('Telangana')
    expect(districtSelect.value).toBe('Karimnagar')
    expect(courseSelect.value).toBe('B.Tech')
    expect(categorySelect.value).toBe('General / OC')

    fireEvent.change(stateSelect, { target: { value: 'Karnataka' } })
    expect(screen.getByRole('option', { name: 'Bengaluru Urban' })).toBeInTheDocument()
  })

  it('renders left background logo without duplicate card logo on StudentLoginPage and AdminLoginPage', () => {
    renderWithAuth(
      <>
        <StudentLoginPage />
        <AdminLoginPage />
      </>,
      { user: null, isAuthenticated: false, loading: false, loginWithToken: vi.fn() }
    )

    expect(screen.queryByAltText('EduMitra AI logo')).not.toBeInTheDocument()

    const leftBgLogos = screen.getAllByAltText('EduMitra AI background logo')
    expect(leftBgLogos).toHaveLength(2)
    leftBgLogos.forEach((img) => {
      expect(img).toHaveAttribute('src', '/edumitra-logo.png')
    })
    expect(screen.getAllByTestId('auth-left-logo-panel')).toHaveLength(2)

    const studentCard = screen.getByRole('heading', { name: /Student Login/i }).closest('.max-w-md')
    const adminCard = screen.getByRole('heading', { name: /Administrator Login/i }).closest('.max-w-md')
    expect(studentCard.className).toContain('bg-white/55')
    expect(adminCard.className).toContain('bg-white/55')
  })
})
