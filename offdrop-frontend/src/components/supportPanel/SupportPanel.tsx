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

interface SupportPanelProps {
  userHandle?: string;
}

const SUPPORT_EMAIL = 'offdropdev@gmail.com';

const SUPPORT_TOPICS = [
  {
    icon: Clock,
    tone: 'text-amber-600 dark:text-amber-400',
    title: 'Expiry windows',
    body: 'Pending drops wait up to 3 days for recipient consent. Once approved, downloads stay unlocked for 24 hours before auto-purging.',
  },
  {
    icon: UploadCloud,
    tone: 'text-indigo-600 dark:text-indigo-400',
    title: 'Upload caps & blocked types',
    body: 'Send up to 5 files per bundle (25 MB per file, 50 MB total). Executables and scripts (.exe, .bat, .ps1, .sh, etc.) are blocked.',
  },
  {
    icon: ShieldCheck,
    tone: 'text-emerald-600 dark:text-emerald-400',
    title: 'Account & email OTPs',
    body: 'Signup and password-reset codes expire after 5 minutes. Check spam or promotions if delayed, or use Resend after 60 seconds.',
  },
  {
    icon: Trash2,
    tone: 'text-rose-600 dark:text-rose-400',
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
      {/* Primary Contact Card */}
      <section className="rounded-2xl border border-zinc-200/90 bg-white/90 dark:border-zinc-800/90 dark:bg-zinc-900/65 p-5 sm:p-6 shadow-lg shadow-zinc-200/40 dark:shadow-black/25 backdrop-blur-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="h-10 w-10 rounded-xl border border-indigo-500/30 bg-indigo-500/10 flex items-center justify-center text-indigo-600 dark:text-indigo-300 shrink-0">
              <LifeBuoy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                Contact OffDrop Support
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed max-w-md">
                Need help with a transfer, OTP delivery, or account issue? Reach out directly via
                email and include your <span className="font-mono">@handle</span> if relevant.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={copySupportEmail}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 transition cursor-pointer"
            >
              {copiedEmail ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400">Copied email</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500" />
                  <span>Copy email</span>
                </>
              )}
            </button>

            <a
              href={`mailto:${SUPPORT_EMAIL}?subject=${mailtoSubject}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400 px-4 py-2 text-xs font-medium text-white shadow-xs shadow-indigo-500/20 transition"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>Email support</span>
            </a>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/80 dark:border-zinc-800 dark:bg-zinc-950/70 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-zinc-500 dark:text-zinc-400">Direct support address</span>
          <a
            href={`mailto:${SUPPORT_EMAIL}?subject=${mailtoSubject}`}
            className="font-mono font-medium text-indigo-600 hover:underline dark:text-indigo-300"
          >
            {SUPPORT_EMAIL}
          </a>
        </div>
      </section>

      {/* Quick Reference FAQ */}
      <section className="grid gap-3 sm:grid-cols-2">
        {SUPPORT_TOPICS.map((topic) => {
          const Icon = topic.icon;
          return (
            <div
              key={topic.title}
              className="rounded-2xl border border-zinc-200/85 bg-white/80 dark:border-zinc-800/80 dark:bg-zinc-900/45 p-4 space-y-2"
            >
              <div className="flex items-center gap-2">
                <Icon className={`h-4 w-4 ${topic.tone}`} />
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {topic.title}
                </h3>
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
