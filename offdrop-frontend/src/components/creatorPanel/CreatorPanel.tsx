import { useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Globe,
  Lightbulb,
  Send,
} from 'lucide-react';

interface CreatorPanelProps {
  userHandle?: string;
}

const PORTFOLIO_URL = 'https://mohsplace.vercel.app';
const CONTACT_EMAIL = 'offdropdev@gmail.com';

export function CreatorPanel({ userHandle }: CreatorPanelProps) {
  const [ideaTitle, setIdeaTitle] = useState('');
  const [ideaDetails, setIdeaDetails] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [copiedIdea, setCopiedIdea] = useState(false);

  const buildIdeaText = () => {
    const senderTag = userHandle ? `@${userHandle}` : 'OffDrop user';
    return [
      `Website Idea from ${senderTag}`,
      ideaTitle.trim() ? `Title: ${ideaTitle.trim()}` : null,
      '',
      ideaDetails.trim(),
    ]
      .filter((line) => line !== null)
      .join('\n');
  };

  const handleSubmitIdea = (e: FormEvent) => {
    e.preventDefault();
    if (!ideaDetails.trim()) return;

    const subject = encodeURIComponent(
      ideaTitle.trim()
        ? `Website Idea: ${ideaTitle.trim()}`
        : `Website Idea${userHandle ? ` from @${userHandle}` : ''}`
    );
    const body = encodeURIComponent(buildIdeaText());
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
    setSubmitted(true);
  };

  const handleCopyIdea = async () => {
    try {
      await navigator.clipboard.writeText(
        `To: ${CONTACT_EMAIL}\n\n${buildIdeaText()}`
      );
      setCopiedIdea(true);
      setTimeout(() => setCopiedIdea(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const inputClass =
    'w-full rounded-lg border border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-zinc-900 dark:focus:border-zinc-300 focus:bg-white dark:focus:bg-zinc-950 focus:outline-none transition';

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Creator Profile Card */}
      <section className="rounded-xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-[#111114] divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="h-11 w-11 rounded-lg bg-[#0A0A0E] text-white dark:bg-zinc-100 dark:text-[#09090B] flex items-center justify-center font-display text-base font-bold shrink-0">
              M
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
                  Mohit
                </h2>
                <span className="rounded border border-zinc-200 bg-zinc-100/80 dark:border-zinc-800 dark:bg-zinc-900 px-1.5 py-0.5 text-[10px] font-mono text-zinc-600 dark:text-zinc-400">
                  Creator
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Full-stack developer · Builder of OffDrop
              </p>
            </div>
          </div>

          <a
            href={PORTFOLIO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800 px-3.5 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-100 transition shrink-0"
          >
            <Globe className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
            <span className="font-mono">mohsplace.vercel.app</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-zinc-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
          </a>
        </div>

        <div className="p-5 sm:p-6">
          <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
            Hey, I&apos;m Mohit — I enjoy crafting minimal, purposeful web apps that solve everyday
            problems without bloat. I built OffDrop so quick file handoffs between people and
            personal devices stay private, consent-gated, and temporary by default. Explore my other
            builds on{' '}
            <a
              href={PORTFOLIO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-zinc-900 underline underline-offset-2 hover:text-zinc-600 dark:text-zinc-100 dark:hover:text-zinc-300"
            >
              mohsplace.vercel.app
            </a>
            .
          </p>
        </div>
      </section>

      {/* Website Ideas Card */}
      <section className="rounded-xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-[#111114] p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-lg border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 flex items-center justify-center text-zinc-600 dark:text-zinc-300 shrink-0">
            <Lightbulb className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-zinc-950 dark:text-zinc-50">
              Got any website ideas?
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
              Have a tool, feature, or web app concept you&apos;d love to see built? Send it
              straight to <span className="font-mono text-zinc-700 dark:text-zinc-300">{CONTACT_EMAIL}</span>.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmitIdea} className="space-y-4">
          <div>
            <label
              htmlFor="idea-title"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
            >
              Idea name <span className="text-zinc-400 dark:text-zinc-500 font-normal">(optional)</span>
            </label>
            <input
              id="idea-title"
              type="text"
              maxLength={100}
              value={ideaTitle}
              onChange={(e) => {
                setSubmitted(false);
                setIdeaTitle(e.target.value);
              }}
              placeholder="e.g. Ephemeral pasteboard, quick URL clipper..."
              className={inputClass}
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="idea-details"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Your idea
              </label>
              <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500 tabular-nums">
                {ideaDetails.length}/600
              </span>
            </div>
            <textarea
              id="idea-details"
              rows={3}
              required
              maxLength={600}
              value={ideaDetails}
              onChange={(e) => {
                setSubmitted(false);
                setIdeaDetails(e.target.value);
              }}
              placeholder="Describe the problem it solves or what you'd like it to do..."
              className={`${inputClass} resize-none leading-relaxed`}
            />
          </div>

          {submitted && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/8 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200 animate-fade-in"
            >
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>
                  Email draft opened to <span className="font-mono">{CONTACT_EMAIL}</span>.
                </span>
              </span>
              <button
                type="button"
                onClick={handleCopyIdea}
                className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-white dark:bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition cursor-pointer"
              >
                {copiedIdea ? (
                  <>
                    <Check className="h-3 w-3" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Copy instead</span>
                  </>
                )}
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              disabled={!ideaDetails.trim()}
              onClick={handleCopyIdea}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800 disabled:opacity-45 disabled:cursor-not-allowed px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition cursor-pointer"
            >
              {copiedIdea ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400">Copied pitch</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-zinc-400" />
                  <span>Copy pitch</span>
                </>
              )}
            </button>

            <button
              type="submit"
              disabled={!ideaDetails.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A0A0E] hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-[#09090B] disabled:opacity-45 disabled:cursor-not-allowed px-3.5 py-1.5 text-xs font-medium transition cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Submit idea</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
