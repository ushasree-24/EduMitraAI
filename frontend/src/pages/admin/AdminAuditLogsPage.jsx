import { useEffect, useState } from 'react'
import { adminService } from '../../services/adminService'
import { extractErrorMessage } from '../../services/api'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Alert from '../../components/common/Alert'
import { formatDateTime } from '../../utils/formatters'

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const loadLogs = async () => {
      setLoading(true)
      try {
        const data = await adminService.listAuditLogs(100)
        setLogs(data)
      } catch (err) {
        setError(extractErrorMessage(err, 'Unable to load audit logs.'))
      } finally {
        setLoading(false)
      }
    }
    loadLogs()
  }, [])

  if (loading) return <LoadingSpinner label="Loading audit trail..." />

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-extrabold text-primary">Audit Logs</h1>
        <p className="text-xs text-ink-muted mt-1">
          Immutable administrative and authentication event trail (UTC timestamps).
        </p>
      </div>

      {error && <Alert type="error" message={error} />}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface text-xs font-bold uppercase text-ink-subtle border-b border-slate-200">
              <tr>
                <th className="px-6 py-3.5">Timestamp (UTC)</th>
                <th className="px-6 py-3.5">Action</th>
                <th className="px-6 py-3.5">Entity</th>
                <th className="px-6 py-3.5">Actor</th>
                <th className="px-6 py-3.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-ink-muted">
                    No audit entries yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 text-xs text-ink-muted">{formatDateTime(log.timestamp)}</td>
                    <td className="px-6 py-3.5 text-xs font-bold text-primary">{log.action}</td>
                    <td className="px-6 py-3.5 text-xs text-ink-muted">
                      {log.entity_type} #{log.entity_id ?? '—'}
                    </td>
                    <td className="px-6 py-3.5 text-xs text-secondary">{log.user_email || 'System'}</td>
                    <td className="px-6 py-3.5 text-xs text-ink-muted">{log.details || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
