import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Bot,
  Send,
  Plus,
  CheckCircle2,
  Loader2,
  AlertCircle,
  ExternalLink,
  BookOpen,
  UserCheck,
  Globe,
  Clock,
  FileCheck2,
  Sparkles,
} from 'lucide-react'
import { module2Service } from '../../services/module2Service'
import { extractErrorMessage } from '../../services/api'
import ScholarshipCard from '../../components/cards/ScholarshipCard'
import {
  DocumentChecklistModal,
  EligibilityModal,
  ScholarshipDetailModal,
} from '../../components/modals/ScholarshipActionModals'
import Alert from '../../components/common/Alert'
import Button from '../../components/common/Button'
import FormattedChatText from '../../components/common/FormattedChatText'

const EXAMPLE_PROMPTS = [
  'I want to apply for a scholarship.',
  'Find scholarships for engineering students.',
  'Am I eligible for this scholarship?',
  'Find scholarships available in Telangana.',
  'What documents are required?',
  'Show scholarships with upcoming deadlines.',
  'How can I apply for this scholarship?',
]

export default function StudentAssistantPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [sessions, setSessions] = useState([])
  const [activeSessionId, setActiveSessionId] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState(searchParams.get('q') || '')
  const [targetScholarshipId, setTargetScholarshipId] = useState(
    searchParams.get('scholarshipId') ? Number(searchParams.get('scholarshipId')) : null
  )
  const [includeWebSearch, setIncludeWebSearch] = useState(false)
  const [sending, setSending] = useState(false)
  const [liveSteps, setLiveSteps] = useState([])
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [savedIds, setSavedIds] = useState(new Set())

  const [detailItem, setDetailItem] = useState(null)
  const [eligResult, setEligResult] = useState(null)
  const [checklistResult, setChecklistResult] = useState(null)

  const bottomRef = useRef(null)

  useEffect(() => {
    const loadHistory = async () => {
      try {
        const [hist, saved] = await Promise.all([
          module2Service.getChatHistory(),
          module2Service.getSavedScholarships().catch(() => ({ items: [] })),
        ])
        setSessions(hist || [])
        setSavedIds(new Set((saved.items || []).map((s) => s.id)))
        if (hist && hist.length > 0 && !searchParams.get('q')) {
          setActiveSessionId(hist[0].id)
          setMessages(hist[0].messages || [])
        }
      } catch {
        // Non-fatal on initial empty history
      }
    }
    loadHistory()
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, liveSteps])

  const sendMessage = async (textOverride) => {
    const text = (textOverride ?? input).trim()
    if (!text || sending) return

    setError('')
    setToast('')
    setSending(true)
    setLiveSteps([])
    if (!textOverride) setInput('')

    const optimisticUserMsg = {
      id: `tmp-u-${Date.now()}`,
      role: 'user',
      content: text,
      created_at: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, optimisticUserMsg])

    try {
      let finalPayload = null
      let streamErrMessage = ''
      await module2Service.streamChat(
        {
          message: text,
          session_id: activeSessionId,
          target_scholarship_id: targetScholarshipId,
          include_web_search: includeWebSearch,
        },
        {
          onStep: (stepEv) => {
            setLiveSteps((prev) => {
              const filtered = prev.filter(
                (p) => !(p.agent_name === stepEv.agent_name && p.step_label === stepEv.step_label)
              )
              return [...filtered, stepEv]
            })
          },
          onResult: (res) => {
            finalPayload = res
          },
          onError: (errData) => {
            streamErrMessage = errData?.detail || 'Agent execution encountered an error.'
          },
        }
      )

      if (!finalPayload) {
        if (streamErrMessage) {
          throw new Error(streamErrMessage)
        }
        finalPayload = await module2Service.sendChat({
          message: text,
          session_id: activeSessionId,
          target_scholarship_id: targetScholarshipId,
          include_web_search: includeWebSearch,
        })
      }

      if (finalPayload) {
        setActiveSessionId(finalPayload.session_id)
        const assistantMsg = {
          id: `tmp-a-${Date.now()}`,
          role: 'assistant',
          content: finalPayload.reply,
          intent: finalPayload.intent,
          metadata: finalPayload,
          created_at: new Date().toISOString(),
        }
        setMessages((prev) => [...prev, assistantMsg])
        const hist = await module2Service.getChatHistory().catch(() => null)
        if (hist) setSessions(hist)
      }
    } catch (err) {
      // Fallback to non-streaming call if streaming fails
      try {
        const res = await module2Service.sendChat({
          message: text,
          session_id: activeSessionId,
          target_scholarship_id: targetScholarshipId,
          include_web_search: includeWebSearch,
        })
        setActiveSessionId(res.session_id)
        setLiveSteps(res.execution_events || [])
        setMessages((prev) => [
          ...prev,
          {
            id: `tmp-a-${Date.now()}`,
            role: 'assistant',
            content: res.reply,
            intent: res.intent,
            metadata: res,
            created_at: new Date().toISOString(),
          },
        ])
      } catch (innerErr) {
        const friendlyErr = extractErrorMessage(innerErr, extractErrorMessage(err, 'Unable to reach AI Assistant.'))
        setError(friendlyErr)
        setMessages((prev) => [
          ...prev,
          {
            id: `tmp-err-${Date.now()}`,
            role: 'assistant',
            content: `Sorry, I encountered a temporary issue while processing your request: ${friendlyErr}. Please try sending your question again.`,
            created_at: new Date().toISOString(),
          },
        ])
      }
    } finally {
      setSending(false)
    }
  }

  const handleConfirmProfile = async (updates) => {
    try {
      const res = await module2Service.confirmProfileUpdates(updates, true)
      setToast(
        `Saved confirmed profile updates (${Object.keys(res.applied || {}).join(', ')}). Profile completion is now ${res.profile_completion}%.`
      )
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to confirm profile updates.'))
    }
  }

  const handleToggleSave = async (scholarship) => {
    try {
      if (savedIds.has(scholarship.id)) {
        await module2Service.unsaveScholarship(scholarship.id)
        setSavedIds((prev) => {
          const next = new Set(prev)
          next.delete(scholarship.id)
          return next
        })
      } else {
        await module2Service.saveScholarship(scholarship.id)
        setSavedIds((prev) => new Set(prev).add(scholarship.id))
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to save scholarship.'))
    }
  }

  const startNewChat = () => {
    setActiveSessionId(null)
    setMessages([])
    setLiveSteps([])
    setTargetScholarshipId(null)
    setError('')
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 animate-fade-in">
      {/* Left Sidebar: Conversation History */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-4 flex flex-col gap-3 lg:h-[calc(100vh-10rem)]">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-primary">Conversations</h2>
          <button
            type="button"
            onClick={startNewChat}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary-700"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-1.5">
          {sessions.length === 0 ? (
            <p className="text-xs text-ink-subtle p-2">
              Your conversation history will appear here once you ask a question.
            </p>
          ) : (
            sessions.map((sess) => (
              <button
                key={sess.id}
                type="button"
                onClick={() => {
                  setActiveSessionId(sess.id)
                  setMessages(sess.messages || [])
                  setLiveSteps([])
                }}
                className={`w-full text-left px-3 py-2.5 rounded-xl text-xs transition-colors ${
                  activeSessionId === sess.id
                    ? 'bg-primary-50 text-primary font-bold border border-blue-200'
                    : 'text-ink-muted hover:bg-slate-50'
                }`}
              >
                <p className="truncate">{sess.title}</p>
                <p className="text-[10px] text-ink-subtle mt-0.5">
                  {sess.messages?.length || 0} messages
                </p>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Main Conversational Panel */}
      <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 shadow-card flex flex-col lg:h-[calc(100vh-10rem)] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-secondary-50 text-secondary flex items-center justify-center">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-primary">AI Scholarship Assistant</h1>
              <p className="text-xs text-ink-muted">
                Ask about scholarships, eligibility, required documents, and deadlines
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-ink-muted cursor-pointer">
            <input
              type="checkbox"
              checked={includeWebSearch}
              onChange={(e) => setIncludeWebSearch(e.target.checked)}
              className="rounded border-slate-300 text-secondary focus:ring-secondary"
            />
            <Globe className="w-3.5 h-3.5 text-secondary" />
            <span>Include Live Web Search (Tavily)</span>
          </label>
        </div>

        {error && (
          <div className="px-5 pt-3">
            <Alert type="error" message={error} />
          </div>
        )}
        {toast && (
          <div className="px-5 pt-3">
            <Alert type="success" message={toast} />
          </div>
        )}

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-surface/50">
          {messages.length === 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center gap-2 text-primary font-bold text-sm">
                <Sparkles className="w-4 h-4 text-secondary" />
                <span>Ask anything about scholarships, eligibility, documents, or deadlines</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {EXAMPLE_PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => sendMessage(p)}
                    className="text-xs px-3 py-2 rounded-xl border border-blue-100 bg-primary-50/70 text-primary font-medium hover:bg-secondary hover:text-white transition-colors text-left"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => {
            const isUser = msg.role === 'user'
            const meta = msg.metadata || {}
            const scholarships = meta.scholarships || []
            const ragSources = meta.rag_sources || []
            const proposed = meta.proposed_profile_updates || {}
            const checklist = meta.document_checklist
            const guidance = meta.application_guidance

            return (
              <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} space-y-3`}>
                <div
                  className={`max-w-3xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    isUser
                      ? 'bg-primary text-white rounded-br-sm'
                      : 'bg-white border border-slate-200 text-ink shadow-xs rounded-bl-sm'
                  }`}
                >
                  <FormattedChatText text={msg.content} isUser={isUser} />
                </div>

                {/* Proposed Profile Updates Confirmation Card */}
                {!isUser && Object.keys(proposed).length > 0 && (
                  <div className="max-w-2xl w-full bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                        <UserCheck className="w-4 h-4" />
                        Confirm Profile Update
                      </p>
                      <p className="text-xs text-amber-800">
                        Detected: {Object.entries(proposed).map(([k, v]) => `${k}: ${v}`).join(' • ')}
                      </p>
                    </div>
                    <Button size="sm" variant="primary" onClick={() => handleConfirmProfile(proposed)}>
                      Confirm &amp; Save
                    </Button>
                  </div>
                )}

                {/* Document Checklist Preview */}
                {!isUser && checklist && (
                  <div className="max-w-2xl w-full bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-primary flex items-center gap-1.5">
                        <FileCheck2 className="w-4 h-4 text-secondary" />
                        Checklist: {checklist.scholarship_name}
                      </span>
                      <span className="text-xs font-bold text-secondary">
                        {checklist.readiness_percent}% Ready
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(checklist.items || []).map((it, idx) => (
                        <span
                          key={idx}
                          className={`text-[11px] px-2.5 py-1 rounded-full font-semibold ${
                            it.status === 'Missing'
                              ? 'bg-red-50 text-red-700'
                              : 'bg-success-50 text-success'
                          }`}
                        >
                          {it.document_name}: {it.status}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Application Guidance Preview */}
                {!isUser && guidance && (
                  <div className="max-w-2xl w-full bg-primary-50/60 border border-blue-100 rounded-2xl p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-primary">
                        Official Portal Guidance: {guidance.scholarship_name}
                      </span>
                      {guidance.official_portal_url && (
                        <a
                          href={guidance.official_portal_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-secondary hover:underline"
                        >
                          <span>Open Portal</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    <ol className="text-xs text-ink-muted space-y-1 list-decimal list-inside">
                      {(guidance.steps || []).map((st) => (
                        <li key={st.step}>
                          <strong className="text-primary">{st.title}:</strong> {st.detail}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {/* RAG Sources */}
                {!isUser && ragSources.length > 0 && (
                  <div className="max-w-2xl w-full bg-white border border-slate-200 rounded-xl p-3 space-y-1.5">
                    <p className="text-[11px] font-bold text-primary flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-secondary" />
                      Grounded Guideline Sources
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {ragSources.map((src, i) => (
                        <span
                          key={i}
                          className="text-[11px] px-2.5 py-1 rounded-lg bg-surface border border-slate-200 text-ink-muted"
                        >
                          {src.title} ({src.verification_status})
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Embedded Scholarship Cards */}
                {!isUser && scholarships.length > 0 && (
                  <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                    {scholarships.slice(0, 4).map((s) => (
                      <ScholarshipCard
                        key={s.id}
                        scholarship={s}
                        studentMode
                        isSaved={savedIds.has(s.id)}
                        onViewDetails={setDetailItem}
                        onCheckEligibility={async (sch) => {
                          try {
                            const r = await module2Service.checkEligibility(sch.id)
                            if (r.results?.length) setEligResult(r.results[0])
                          } catch (err) {
                            setError(extractErrorMessage(err, 'Unable to evaluate eligibility right now.'))
                          }
                        }}
                        onToggleSave={handleToggleSave}
                        onAskAI={(sch) => {
                          setTargetScholarshipId(sch.id)
                          setInput(`What documents are required for ${sch.scholarship_name}?`)
                        }}
                        onCheckDocuments={async (sch) => {
                          try {
                            const c = await module2Service.getDocumentChecklist(sch.id)
                            setChecklistResult(c)
                          } catch (err) {
                            setError(extractErrorMessage(err, 'Unable to load document checklist.'))
                          }
                        }}
                        onTrackApplication={async (sch) => {
                          await module2Service.createApplication({
                            scholarship_id: sch.id,
                            status: 'Preparing documents',
                          })
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            )
          })}

          {/* Real-Time Agent Execution Visualization (SSE) — shown only while searching */}
          {sending && (
            <div className="bg-white border border-blue-200 rounded-2xl p-4 max-w-2xl space-y-2.5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-primary flex items-center gap-2">
                  {sending ? (
                    <Loader2 className="w-4 h-4 text-secondary animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-success" />
                  )}
                  <span>Multi-Agent Execution Progress</span>
                </span>
                <span className="text-[11px] text-ink-subtle">Live Backend Trace</span>
              </div>
              <ul className="space-y-1.5">
                {liveSteps.map((step, idx) => (
                  <li key={`${step.agent_name}-${idx}`} className="flex items-start justify-between gap-3 text-xs">
                    <div className="flex items-start gap-2">
                      {step.status === 'running' ? (
                        <Loader2 className="w-3.5 h-3.5 text-secondary animate-spin mt-0.5 shrink-0" />
                      ) : step.status === 'failed' ? (
                        <AlertCircle className="w-3.5 h-3.5 text-red-600 mt-0.5 shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-success mt-0.5 shrink-0" />
                      )}
                      <div>
                        <span className="font-semibold text-primary">{step.step_label}</span>
                        {step.summary && (
                          <span className="text-ink-muted ml-1.5">— {step.summary}</span>
                        )}
                      </div>
                    </div>
                    {step.duration_ms > 0 && (
                      <span className="text-[10px] text-ink-subtle flex items-center gap-0.5 shrink-0">
                        <Clock className="w-3 h-3" />
                        {step.duration_ms}ms
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            sendMessage()
          }}
          className="p-4 border-t border-slate-200 bg-white space-y-2"
        >
          {targetScholarshipId && (
            <div className="flex items-center justify-between text-xs bg-primary-50 px-3 py-1.5 rounded-lg text-primary">
              <span>Focused on Scholarship ID #{targetScholarshipId}</span>
              <button
                type="button"
                onClick={() => setTargetScholarshipId(null)}
                className="font-bold text-secondary hover:underline"
              >
                Clear Focus
              </button>
            </div>
          )}
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about scholarships, eligibility, Telangana grants, documents, or deadlines..."
              className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:outline-none focus:border-secondary"
            />
            <Button type="submit" variant="primary" disabled={sending || !input.trim()}>
              <Send className="w-4 h-4" />
              <span>{sending ? 'Running...' : 'Send'}</span>
            </Button>
          </div>
        </form>
      </div>

      <ScholarshipDetailModal
        scholarship={detailItem}
        isOpen={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        onStartTracking={async (sch) => {
          await module2Service.createApplication({ scholarship_id: sch.id, status: 'Preparing documents' })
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
