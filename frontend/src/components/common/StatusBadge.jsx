import { CheckCircle2, Clock, AlertTriangle, XCircle } from 'lucide-react'

const STATUS_MAP = {
  VERIFIED: {
    label: 'Verified & Approved',
    classes: 'bg-success-50 text-success border-green-200',
    Icon: CheckCircle2,
  },
  PENDING: {
    label: 'Pending Verification',
    classes: 'bg-warning-50 text-amber-700 border-amber-200',
    Icon: Clock,
  },
  INFO_REQUESTED: {
    label: 'Info Requested',
    classes: 'bg-secondary-50 text-secondary border-blue-200',
    Icon: AlertTriangle,
  },
  REJECTED: {
    label: 'Rejected',
    classes: 'bg-red-50 text-red-700 border-red-200',
    Icon: XCircle,
  },
}

export default function StatusBadge({ status, customLabel }) {
  const cfg = STATUS_MAP[status] || {
    label: customLabel || status,
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
    Icon: Clock,
  }
  const Icon = cfg.Icon
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${cfg.classes}`}
    >
      <Icon className="w-3.5 h-3.5" />
      <span>{customLabel || cfg.label}</span>
    </span>
  )
}
