import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  UserCircle,
  Search,
  CheckSquare,
  Sparkles,
  FileText,
  Bookmark,
  ClipboardList,
  Bell,
  Bot,
  Settings,
  LogOut,
  GraduationCap,
  Menu,
  X,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { module2Service } from '../services/module2Service'
import StudentAvatar from '../components/common/StudentAvatar'

const STUDENT_MENU = [
  { to: '/student/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/student/profile', label: 'My Profile', icon: UserCircle },
  { to: '/student/assistant', label: 'AI Scholarship Assistant', icon: Bot },
  { to: '/student/discover', label: 'Discover Scholarships', icon: Search },
  { to: '/student/eligibility', label: 'Eligible Scholarships', icon: CheckSquare },
  { to: '/student/recommendations', label: 'Recommended Scholarships', icon: Sparkles },
  { to: '/student/documents', label: 'My Documents', icon: FileText },
  { to: '/student/saved', label: 'Saved Scholarships', icon: Bookmark },
  { to: '/student/applications', label: 'Application Tracker', icon: ClipboardList },
  { to: '/student/notifications', label: 'Notifications', icon: Bell, showUnread: true },
  { to: '/student/settings', label: 'Settings', icon: Settings },
]

export default function StudentLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const { user, logout, profilePhotoUrl } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    module2Service
      .getNotifications()
      .then((list) => {
        if (active && Array.isArray(list)) {
          setUnreadCount(list.filter((n) => !n.is_read).length)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen w-full overflow-x-clip flex bg-transparent">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-primary text-white flex flex-col transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="min-h-[4.75rem] px-4 py-2.5 flex items-center justify-between border-b border-white/15">
          <Link
            to="/"
            onClick={() => setSidebarOpen(false)}
            title="Return to Home Page"
            aria-label="EduMitra AI Home"
            className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-white/10 transition-colors group min-w-0 flex-1"
          >
            <span className="brand-logo-box w-11 h-11 inline-flex items-center justify-center rounded-xl bg-white p-1 shadow-sm shrink-0 overflow-hidden">
              <img
                src="/edumitra-logo.png"
                alt="EduMitra AI logo"
                className="brand-logo-img w-full h-full object-contain group-hover:scale-105 transition-transform"
              />
            </span>
            <div className="leading-tight min-w-0">
              <p className="text-base font-black tracking-tight text-white truncate">EduMitra AI</p>
              <p className="text-[11px] text-blue-200 truncate">Home Page &rarr;</p>
            </div>
          </Link>
          <button
            type="button"
            className="lg:hidden p-1 text-blue-200 hover:text-white"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {STUDENT_MENU.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-secondary text-white shadow-sm'
                      : 'text-blue-100 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.showUnread && unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-warning text-primary">
                    {unreadCount}
                  </span>
                )}
              </NavLink>
            )
          })}
        </nav>

        <div className="p-3 border-t border-white/15">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-red-200 hover:bg-red-500/20 hover:text-white transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 w-full">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-primary hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-primary truncate">
                Welcome back, {user?.full_name || 'Student'}!
              </h1>
              <p className="text-xs text-ink-subtle hidden sm:block">
                EduMitra AI &bull; An intelligent companion for educational funding
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center bg-surface border border-slate-200 rounded-xl px-3 py-1.5 w-64">
              <Search className="w-4 h-4 text-ink-subtle mr-2" />
              <input
                type="text"
                placeholder="Search scholarships..."
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && e.target.value.trim()) {
                    navigate(`/student/discover?q=${encodeURIComponent(e.target.value.trim())}`)
                  }
                }}
                className="bg-transparent text-xs text-ink focus:outline-none w-full"
              />
            </div>

            <button
              type="button"
              onClick={() => navigate('/student/notifications')}
              className="relative p-2 rounded-xl text-ink-muted hover:bg-slate-100 hover:text-primary transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-warning" />
              )}
            </button>

            <div className="flex items-center rounded-xl border border-slate-200 bg-surface/60 p-1 gap-1">
              <button
                type="button"
                onClick={() => navigate('/student/profile')}
                className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-lg hover:bg-white transition-colors"
                title="View or edit your profile"
              >
                <StudentAvatar name={user?.full_name || 'Student'} photoUrl={profilePhotoUrl} size="sm" />
                <span className="hidden sm:inline text-xs font-semibold text-primary">
                  {user?.full_name?.split(' ')[0] || 'Student'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Logout"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-danger hover:bg-red-50 transition-colors border-l border-slate-200"
                title="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
