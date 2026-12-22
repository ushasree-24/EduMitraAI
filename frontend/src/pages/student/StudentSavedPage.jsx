import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bookmark } from 'lucide-react'
import { module2Service } from '../../services/module2Service'
import { extractErrorMessage } from '../../services/api'
import { useToast } from '../../context/ToastContext'
import ScholarshipCard from '../../components/cards/ScholarshipCard'
import {
  DocumentChecklistModal,
  EligibilityModal,
  ScholarshipDetailModal,
} from '../../components/modals/ScholarshipActionModals'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import EmptyState from '../../components/common/EmptyState'
import Alert from '../../components/common/Alert'

export default function StudentSavedPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [detailItem, setDetailItem] = useState(null)
  const [eligResult, setEligResult] = useState(null)
  const [checklistResult, setChecklistResult] = useState(null)

  const loadSaved = async () => {
    setLoading(true)
    try {
      const res = await module2Service.getSavedScholarships()
      setItems(res.items || [])
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load saved scholarships.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSaved()
  }, [])

  const handleUnsave = async (scholarship) => {
    try {
      await module2Service.unsaveScholarship(scholarship.id)
      setItems((prev) => prev.filter((s) => s.id !== scholarship.id))
      showToast({
        type: 'info',
        title: 'Removed Saved Scholarship',
        message: `Removed "${scholarship.scholarship_name}" from saved scholarships.`,
      })
    } catch (err) {
      const msg = extractErrorMessage(err, 'Unable to remove saved scholarship.')
      setError(msg)
      showToast({ type: 'error', title: 'Action Failed', message: msg })
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-extrabold text-primary">Saved Scholarships</h1>
        <p className="text-xs text-ink-muted mt-1">
          Bookmarked opportunities synced with deadline alerts and your application tracker.
        </p>
      </div>

      {error && <Alert type="error" message={error} />}

      {loading ? (
        <LoadingSpinner label="Loading saved scholarships..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="No Saved Scholarships Yet"
          description="Save scholarships from Discover or Recommendations to monitor their deadlines and start applications."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => (
            <ScholarshipCard
              key={item.id}
              scholarship={item}
              studentMode
              isSaved
              onViewDetails={setDetailItem}
              onCheckEligibility={async (sch) => {
                const r = await module2Service.checkEligibility(sch.id)
                if (r.results?.length) setEligResult(r.results[0])
              }}
              onToggleSave={handleUnsave}
              onAskAI={(sch) =>
                navigate(
                  `/student/assistant?scholarshipId=${sch.id}&q=${encodeURIComponent(
                    `How can I apply for ${sch.scholarship_name}?`
                  )}`
                )
              }
              onCheckDocuments={async (sch) => {
                const c = await module2Service.getDocumentChecklist(sch.id)
                setChecklistResult(c)
              }}
              onTrackApplication={async (sch) => {
                await module2Service.createApplication({
                  scholarship_id: sch.id,
                  status: 'Preparing documents',
                })
                showToast({
                  type: 'success',
                  celebrate: true,
                  title: 'Scholarship Applied!',
                  message: `Added "${sch.scholarship_name}" to Application Tracker.`,
                })
              }}
            />
          ))}
        </div>
      )}

      <ScholarshipDetailModal
        scholarship={detailItem}
        isOpen={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        onStartTracking={async (sch) => {
          await module2Service.createApplication({ scholarship_id: sch.id, status: 'Preparing documents' })
          showToast({
            type: 'success',
            celebrate: true,
            title: 'Scholarship Applied!',
            message: `Tracking "${sch.scholarship_name}" in Application Tracker.`,
          })
          navigate('/student/applications')
        }}
      />
      <EligibilityModal
        result={eligResult}
        isOpen={Boolean(eligResult)}
        onClose={() => setEligResult(null)}
      />
      <DocumentChecklistModal
        checklist={checklistResult}
        isOpen={Boolean(checklistResult)}
        onClose={() => setChecklistResult(null)}
      />
    </div>
  )
}
