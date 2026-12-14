import { useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Globe,
  Lightbulb,
  Send,
  Sparkles,
} from 'lucide-react';
import { SpotlightCard } from '../spotlightCard/SpotlightCard';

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
    'w-full rounded-xl border border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-indigo-500 focus:bg-white dark:focus:bg-zinc-950 focus:outline-none transition';

  return (
    <div className="space-y-5 animate-fade-in">
      {/* About the Creator + Portfolio Card */}
      <SpotlightCard className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-2xl border border-indigo-500/30 bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 flex items-center justify-center font-display text-lg font-bold shrink-0">
              M
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50">
                  Mohit
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-0.5 text-[10px] font-medium text-indigo-600 dark:text-indigo-300">
                  <Sparkles className="h-2.5 w-2.5" />
                  <span>Creator</span>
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
            className="group inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 hover:border-indigo-500/40 hover:bg-indigo-500/8 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/10 px-4 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-100 transition shrink-0"
          >
            <Globe className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400" />
            <span className="font-mono">mohsplace.vercel.app</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-zinc-400 group-hover:text-indigo-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
          </a>
        </div>

        <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/75 dark:border-zinc-800/80 dark:bg-zinc-950/60 p-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
            About me
          </p>
          <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
            Hey, I&apos;m Mohit — I enjoy crafting minimal, purposeful web apps that solve everyday
            problems without bloat. I built OffDrop so quick file handoffs between people and
            personal devices stay private, consent-gated, and temporary by default. You can explore
            my other builds over on{' '}
            <a
              href={PORTFOLIO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-indigo-600 hover:underline dark:text-indigo-300"
            >
              mohsplace.vercel.app
            </a>
            .
          </p>
        </div>
      </SpotlightCard>

      {/* Website Ideas Submission Card */}
      <section className="rounded-2xl border border-zinc-200/90 bg-white/90 dark:border-zinc-800/90 dark:bg-zinc-900/65 p-5 sm:p-6 shadow-lg shadow-zinc-200/40 dark:shadow-black/25 backdrop-blur-sm space-y-4">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl border border-amber-500/30 bg-amber-500/10 flex items-center justify-center text-amber-600 dark:text-amber-300 shrink-0">
            <Lightbulb className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
              Got any website ideas? Submit them here
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
              Have a cool tool, feature, or web app concept you&apos;d love to see built? Drop your
              pitch below and send it straight to{' '}
              <span className="font-mono text-zinc-700 dark:text-zinc-300">{CONTACT_EMAIL}</span>.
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
              className={`${inputClass} resize-none py-2 leading-relaxed`}
            />
          </div>

          {submitted && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200 animate-fade-in"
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
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-white/70 dark:bg-zinc-950/60 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 hover:bg-white dark:hover:bg-zinc-900 transition cursor-pointer"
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-700 disabled:opacity-45 disabled:cursor-not-allowed px-3.5 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition cursor-pointer"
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
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2 text-xs sm:text-sm font-medium text-white shadow-xs shadow-indigo-500/20 transition cursor-pointer"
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
