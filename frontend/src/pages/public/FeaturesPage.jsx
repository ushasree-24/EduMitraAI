import { useState } from 'react'
import {
  Search,
  Building2,
  ShieldCheck,
  FileSearch,
  CheckSquare,
  Sparkles,
  FileText,
  ListChecks,
  Bell,
  Bot,
} from 'lucide-react'
import FeatureCard from '../../components/cards/FeatureCard'
import Modal from '../../components/common/Modal'
import Button from '../../components/common/Button'

const FEATURE_LIST = [
  {
    icon: Search,
    badge: 'Live',
    title: 'Scholarship Discovery',
    desc: 'Search and filter scholarships by education level, course, category, location, and deadline.',
    details: 'Browse government, university, and foundation scholarships in one organized dashboard with clear source links.',
  },
  {
    icon: Building2,
    badge: 'Live',
    title: 'Source & Provider Verification',
    desc: 'See exactly where every scholarship was taken from and its official application URL.',
    details: 'Providers and listings are reviewed with supporting portal evidence before appearing to students.',
  },
  {
    icon: ShieldCheck,
    badge: 'Live',
    title: 'Email OTP Security',
    desc: 'Student registration and password resets are protected with 6-digit email OTP verification.',
    details: 'Accounts require email OTP confirmation during registration and support secure self-service password reset.',
  },
  {
    icon: CheckSquare,
    badge: 'Live',
    title: 'Eligibility Checker',
    desc: 'Check CGPA, family income, state, category, and deadline rules with clear reasons.',
    details: 'Classifies scholarships as Eligible, Potentially eligible, Insufficient information, or Not eligible.',
  },
  {
    icon: Sparkles,
    badge: 'Live',
    title: 'Personalized Recommendations',
    desc: 'View scholarships ranked by profile match, deadline urgency, award value, and ready documents.',
    details: 'Focus immediately on the best-fitting scholarships with transparent scoring explanations.',
  },
  {
    icon: FileText,
    badge: 'Live',
    title: 'Document Upload & Scan',
    desc: 'Upload marks memos and certificates to extract key details and compare with your profile.',
    details: 'Supports PDF, JPG, and PNG files with student review before updating your profile.',
  },
  {
    icon: ListChecks,
    badge: 'Live',
    title: 'Required Document Checklists',
    desc: 'See every document required for a scholarship and track which ones you have already uploaded.',
    details: 'Shows Uploaded, Needs review, or Missing status for every required certificate.',
  },
  {
    icon: FileSearch,
    badge: 'Live',
    title: 'Application Tracker & Charts',
    desc: 'Monitor your applications with interactive Pie, Bar, and Deadline charts.',
    details: 'Track progress across Not started, Preparing documents, Applied, Under review, and Approved.',
  },
  {
    icon: Bell,
    badge: 'Live',
    title: 'Deadline Reminders',
    desc: 'Automatic alerts when closing dates approach for verified and saved scholarships.',
    details: 'Marks urgent deadlines within 3 or 7 days so you can submit on time.',
  },
  {
    icon: Bot,
    badge: 'Live',
    title: 'AI Scholarship Assistant',
    desc: 'Ask questions in plain English to discover scholarships, check eligibility, and prepare documents.',
    details: 'Shows live progress steps while searching scholarships, checking rules, and building your checklist.',
  },
]

export default function FeaturesPage() {
  const [selectedFeature, setSelectedFeature] = useState(null)

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 animate-fade-in">
      <div className="max-w-3xl mb-12">
        <p className="text-xs font-bold uppercase tracking-widest text-secondary mb-2">Features</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-primary mb-4">
          Everything You Need to Find &amp; Apply for Scholarships
        </h1>
        <p className="text-base text-ink-muted leading-relaxed">
          Explore the tools available in your Student Portal and Admin Console.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {FEATURE_LIST.map((feature) => (
          <FeatureCard
            key={feature.title}
            icon={feature.icon}
            title={feature.title}
            description={feature.desc}
            badge={feature.badge}
            onLearnMore={() => setSelectedFeature(feature)}
          />
        ))}
      </div>

      <Modal
        isOpen={Boolean(selectedFeature)}
        onClose={() => setSelectedFeature(null)}
        title={selectedFeature?.title || ''}
      >
        {selectedFeature && (
          <div className="space-y-4">
            <span className="inline-block text-xs font-semibold px-3 py-1 rounded-full bg-success-50 text-success">
              {selectedFeature.badge}
            </span>
            <p className="text-sm text-ink-muted leading-relaxed">{selectedFeature.details}</p>
            <div className="pt-2 flex justify-end">
              <Button variant="primary" onClick={() => setSelectedFeature(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
