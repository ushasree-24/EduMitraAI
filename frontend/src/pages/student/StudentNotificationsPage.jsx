import { useEffect, useState } from 'react'
import { Bell, Check, RefreshCw } from 'lucide-react'
import { module2Service } from '../../services/module2Service'
import { extractErrorMessage } from '../../services/api'
import Button from '../../components/common/Button'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Alert from '../../components/common/Alert'
import EmptyState from '../../components/common/EmptyState'
import { formatDate, formatDateTime } from '../../utils/formatters'

export default function StudentNotificationsPage() {
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadNotifications = async () => {
    setLoading(true)
    setError('')
    try {
      const list = await module2Service.getNotifications()
      setNotifications(list || [])
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load notifications.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadNotifications()
  }, [])

  const handleRefresh = async () => {
    await module2Service.refreshNotifications()
    await loadNotifications()
  }

  const handleMarkRead = async (id) => {
    try {
      const updated = await module2Service.markNotificationRead(id)
      setNotifications((prev) => prev.map((n) => (n.id === updated.id ? updated : n)))
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to mark notification as read.'))
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-primary">Notifications &amp; Deadline Alerts</h1>
          <p className="text-xs text-ink-muted mt-1">
            Automated reminders for approaching deadlines across verified, saved, and tracked scholarships.
          </p>
        </div>
        <Button variant="outline" onClick={handleRefresh} disabled={loading}>
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Check Deadlines</span>
        </Button>
      </div>

      {error && <Alert type="error" message={error} />}

      {loading ? (
        <LoadingSpinner label="Checking approaching scholarship deadlines..." />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No Deadline Alerts Right Now"
          description="You're all caught up! Save or track scholarships to receive automated deadline reminders."
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                n.is_read
                  ? 'bg-white border-slate-200 opacity-80'
                  : n.severity === 'urgent'
                  ? 'bg-red-50/70 border-red-200'
                  : n.severity === 'warning'
                  ? 'bg-amber-50/70 border-amber-200'
                  : 'bg-primary-50/60 border-blue-200'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-primary">{n.title}</span>
                  {!n.is_read && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-secondary text-white">
                      NEW
                    </span>
                  )}
                </div>
                <p className="text-xs text-ink-muted">{n.message}</p>
                <p className="text-[11px] text-ink-subtle">
                  {n.due_date ? `Due: ${formatDate(n.due_date)} • ` : ''}
                  Created {formatDateTime(n.created_at)}
                </p>
              </div>

              {!n.is_read && (
                <Button size="sm" variant="outline" onClick={() => handleMarkRead(n.id)}>
                  <Check className="w-3.5 h-3.5" />
                  <span>Mark Read</span>
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
