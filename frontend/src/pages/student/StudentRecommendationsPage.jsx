import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Sparkles, RefreshCw } from 'lucide-react'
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
import Alert from '../../components/common/Alert'
import Button from '../../components/common/Button'

export default function StudentRecommendationsPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [items, setItems] = useState([])
  const [scoringNote, setScoringNote] = useState('')
  const [savedIds, setSavedIds] = useState(new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [detailItem, setDetailItem] = useState(null)
  const [eligResult, setEligResult] = useState(null)
  const [checklistResult, setChecklistResult] = useState(null)

  const loadRecommendations = async () => {
    setLoading(true)
    setError('')
    try {
      const [recRes, savedRes] = await Promise.all([
        module2Service.getRecommendations(),
        module2Service.getSavedScholarships().catch(() => ({ items: [] })),
      ])
      setItems(recRes.items || [])
      setScoringNote(recRes.scoring_note || '')
      setSavedIds(new Set((savedRes.items || []).map((s) => s.id)))
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load recommendations.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadRecommendations()
  }, [])

  const handleToggleSave = async (scholarship) => {
    try {
      if (savedIds.has(scholarship.id)) {
        await module2Service.unsaveScholarship(scholarship.id)
        setSavedIds((prev) => {
          const next = new Set(prev)
          next.delete(scholarship.id)
          return next
        })
        showToast({ type: 'info', title: 'Scholarship Unsaved', message: `Removed "${scholarship.scholarship_name}".` })
      } else {
        await module2Service.saveScholarship(scholarship.id)
        setSavedIds((prev) => new Set(prev).add(scholarship.id))
        showToast({ type: 'success', title: 'Scholarship Saved', message: `Saved "${scholarship.scholarship_name}".` })
      }
    } catch (err) {
      showToast({ type: 'error', title: 'Save Failed', message: extractErrorMessage(err, 'Unable to update saved scholarship.') })
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-primary flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-secondary" />
            <span>Recommended Scholarships</span>
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            {scoringNote || 'Sorted by how well each scholarship fits your profile, deadlines, award value, and ready documents.'}
          </p>
        </div>
        <Button variant="outline" onClick={loadRecommendations} disabled={loading}>
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Ranking</span>
        </Button>
      </div>

      {error && <Alert type="error" message={error} />}

      {loading ? (
        <LoadingSpinner label="Ranking verified scholarships for your profile..." />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.map((rec) => (
              <div key={rec.scholarship_id} className="space-y-2">
                <ScholarshipCard
                  scholarship={rec.scholarship}
                  eligibilityStatus={rec.eligibility_status}
                  recommendationScore={rec.relevance_score}
                  studentMode
                  isSaved={savedIds.has(rec.scholarship_id)}
                  onViewDetails={setDetailItem}
                  onCheckEligibility={async (sch) => {
                    const r = await module2Service.checkEligibility(sch.id)
                    if (r.results?.length) setEligResult(r.results[0])
                  }}
                  onToggleSave={handleToggleSave}
                  onAskAI={(sch) =>
                    navigate(
                      `/student/assistant?scholarshipId=${sch.id}&q=${encodeURIComponent(
                        `Why is ${sch.scholarship_name} recommended for me?`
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
                <div className="bg-white border border-slate-200 rounded-xl p-3 text-[11px] text-ink-muted">
                  <strong className="text-primary">Why recommended:</strong>{' '}
                  {(rec.reasons || []).join(' ')}
                </div>
              </div>
            ))}
          </div>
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
