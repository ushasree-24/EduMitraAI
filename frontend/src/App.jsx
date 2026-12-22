import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import { ToastProvider } from './context/ToastContext'
import { ProtectedRoute } from './routes/ProtectedRoute'
import GlobalBackground from './components/common/GlobalBackground'

import PublicLayout from './layouts/PublicLayout'
import StudentLayout from './layouts/StudentLayout'
import AdminLayout from './layouts/AdminLayout'

import HomePage from './pages/public/HomePage'
import AboutPage from './pages/public/AboutPage'
import HowItWorksPage from './pages/public/HowItWorksPage'
import FeaturesPage from './pages/public/FeaturesPage'
import ScholarshipsPage from './pages/public/ScholarshipsPage'
import ScholarshipDetailPage from './pages/public/ScholarshipDetailPage'
import ContactPage from './pages/public/ContactPage'
import { PrivacyPolicyPage, TermsPage } from './pages/public/LegalPages'

import RegisterPage from './pages/auth/RegisterPage'
import StudentLoginPage from './pages/auth/StudentLoginPage'
import AdminLoginPage from './pages/auth/AdminLoginPage'

import StudentDashboardPage from './pages/student/StudentDashboardPage'
import StudentProfilePage from './pages/student/StudentProfilePage'
import StudentDiscoverPage from './pages/student/StudentDiscoverPage'
import StudentAssistantPage from './pages/student/StudentAssistantPage'
import StudentEligibilityPage from './pages/student/StudentEligibilityPage'
import StudentRecommendationsPage from './pages/student/StudentRecommendationsPage'
import StudentDocumentsPage from './pages/student/StudentDocumentsPage'
import StudentSavedPage from './pages/student/StudentSavedPage'
import StudentApplicationsPage from './pages/student/StudentApplicationsPage'
import StudentNotificationsPage from './pages/student/StudentNotificationsPage'
import { StudentSettingsPage } from './pages/student/StudentUpcomingPages'

import AdminDashboardPage from './pages/admin/AdminDashboardPage'
import AdminScholarshipsPage from './pages/admin/AdminScholarshipsPage'
import AdminProvidersPage from './pages/admin/AdminProvidersPage'
import AdminStudentsPage from './pages/admin/AdminStudentsPage'
import AdminAuditLogsPage from './pages/admin/AdminAuditLogsPage'
import AdminApiKeysPage from './pages/admin/AdminApiKeysPage'
import {
  AdminAgentMonitoringPage,
  AdminDocumentsPage,
  AdminReportsPage,
  AdminSettingsPage,
} from './pages/admin/AdminUpcomingPages'

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
        <BrowserRouter>
          <GlobalBackground />
          <div className="relative z-10 min-h-screen w-full overflow-x-clip">
            <Routes>
          {/* Public Pages */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/features" element={<FeaturesPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/privacy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<StudentLoginPage />} />
          </Route>

          {/* Authenticated Scholarship Pages */}
          <Route element={<ProtectedRoute allowedRoles={['STUDENT', 'ADMIN']} redirectTo="/login" />}>
            <Route element={<PublicLayout />}>
              <Route path="/scholarships" element={<ScholarshipsPage />} />
              <Route path="/scholarships/:id" element={<ScholarshipDetailPage />} />
            </Route>
          </Route>

          {/* Separate Admin Login */}
          <Route path="/admin/login" element={<AdminLoginPage />} />

          {/* Student Portal (Role: STUDENT) */}
          <Route element={<ProtectedRoute allowedRoles={['STUDENT']} redirectTo="/login" />}>
            <Route path="/student" element={<StudentLayout />}>
              <Route index element={<Navigate to="/student/dashboard" replace />} />
              <Route path="dashboard" element={<StudentDashboardPage />} />
              <Route path="profile" element={<StudentProfilePage />} />
              <Route path="assistant" element={<StudentAssistantPage />} />
              <Route path="discover" element={<StudentDiscoverPage />} />
              <Route path="eligibility" element={<StudentEligibilityPage />} />
              <Route path="recommendations" element={<StudentRecommendationsPage />} />
              <Route path="documents" element={<StudentDocumentsPage />} />
              <Route path="checklist" element={<StudentDocumentsPage />} />
              <Route path="saved" element={<StudentSavedPage />} />
              <Route path="applications" element={<StudentApplicationsPage />} />
              <Route path="notifications" element={<StudentNotificationsPage />} />
              <Route path="settings" element={<StudentSettingsPage />} />
            </Route>
          </Route>

          {/* Admin Portal (Role: ADMIN) */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN']} redirectTo="/admin/login" />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="dashboard" element={<AdminDashboardPage />} />
              <Route path="students" element={<Navigate to="/admin/users" replace />} />
              <Route path="scholarships" element={<AdminScholarshipsPage pageTitle="Scholarship Management" />} />
              <Route path="providers" element={<AdminProvidersPage pageTitle="Provider Management" />} />
              <Route
                path="provider-verification"
                element={<AdminProvidersPage pageTitle="Provider Verification" />}
              />
              <Route
                path="scholarship-verification"
                element={<AdminScholarshipsPage pageTitle="Scholarship Verification" />}
              />
              <Route
                path="pending-approvals"
                element={<AdminScholarshipsPage pageTitle="Pending Approvals" filterMode="PENDING" />}
              />
              <Route path="criteria" element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="documents" element={<AdminDocumentsPage />} />
              <Route path="agent-monitoring" element={<AdminAgentMonitoringPage />} />
              <Route path="reports" element={<AdminReportsPage />} />
              <Route path="api-keys" element={<AdminApiKeysPage />} />
              <Route path="users" element={<AdminStudentsPage pageTitle="User Management" />} />
              <Route path="audit-logs" element={<AdminAuditLogsPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}
