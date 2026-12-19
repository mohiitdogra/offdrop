import { useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  LifeBuoy,
  Mail,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { UPLOAD_LIMITS } from '../../lib/format';

interface SupportPanelProps {
  userHandle?: string;
}

const SUPPORT_EMAIL = 'offdropdev@gmail.com';

const SUPPORT_TOPICS = [
  {
    icon: Clock,
    title: 'Expiry windows',
    body: 'Pending drops wait up to 3 days for recipient consent. Once approved, downloads stay unlocked for 24 hours before auto-purging.',
  },
  {
    icon: UploadCloud,
    title: 'Supported & blocked formats',
    body: `Send images, PDFs, notes, .zip archives, documents, media & more (up to ${UPLOAD_LIMITS.maxFiles} files, ${UPLOAD_LIMITS.maxSubmissionMb} MB total). Harmful executables and scripts (.exe, .bat, .ps1, .sh, etc.) are blocked, including inside .zip files, and recipients are warned before accepting archives or unverified formats.`,
  },
  {
    icon: ShieldCheck,
    title: 'Account & email OTPs',
    body: 'Signup and password-reset codes expire after 5 minutes. Check spam or promotions if delayed, or use Resend after 60 seconds.',
  },
  {
    icon: Trash2,
    title: 'Purging & history cleanup',
    body: 'Cancel pending drops from Sent or reject them in Inbox to delete files immediately. Approved bundles and finished history support bulk deletion.',
  },
];

export function SupportPanel({ userHandle }: SupportPanelProps) {
  const [copiedEmail, setCopiedEmail] = useState(false);

  const copySupportEmail = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // Clipboard may be blocked in restricted contexts; mailto link remains available
    }
  };

  const mailtoSubject = userHandle
    ? encodeURIComponent(`OffDrop Support (@${userHandle})`)
    : encodeURIComponent('OffDrop Support');

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Direct Contact Card */}
      <section className="rounded-xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-[#111114] divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="h-9 w-9 rounded-lg border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 flex items-center justify-center text-zinc-600 dark:text-zinc-300 shrink-0">
              <LifeBuoy className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-zinc-950 dark:text-zinc-50">
                Contact OffDrop Support
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed max-w-md">
                Need help with a transfer, OTP delivery, or account issue? Email us directly and
                include your <span className="font-mono">@handle</span> if relevant.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={copySupportEmail}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 transition cursor-pointer"
            >
              {copiedEmail ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-zinc-400" />
                  <span>Copy email</span>
                </>
              )}
            </button>

            <a
              href={`mailto:${SUPPORT_EMAIL}?subject=${mailtoSubject}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A0A0E] hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-[#09090B] px-3.5 py-1.5 text-xs font-medium transition"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>Email support</span>
            </a>
          </div>
        </div>

        <div className="px-5 py-3 sm:px-6 flex flex-wrap items-center justify-between gap-2 text-xs bg-zinc-50/60 dark:bg-zinc-950/40 rounded-b-xl">
          <span className="text-zinc-500 dark:text-zinc-400">Support address</span>
          <a
            href={`mailto:${SUPPORT_EMAIL}?subject=${mailtoSubject}`}
            className="font-mono font-medium text-zinc-900 hover:underline dark:text-zinc-200"
          >
            {SUPPORT_EMAIL}
          </a>
        </div>
      </section>

      {/* Architectural 2x2 Reference Grid */}
      <section className="rounded-xl border border-zinc-200/90 dark:border-zinc-800 bg-zinc-200/80 dark:bg-zinc-800/80 grid gap-px sm:grid-cols-2 overflow-hidden">
        {SUPPORT_TOPICS.map((topic) => {
          const Icon = topic.icon;
          return (
            <div
              key={topic.title}
              className="bg-white dark:bg-[#111114] p-5 space-y-2"
            >
              <div className="flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
                <Icon className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
                <h3 className="text-sm font-medium">{topic.title}</h3>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                {topic.body}
              </p>
            </div>
          );
        })}
      </section>
    </div>
  );
}
