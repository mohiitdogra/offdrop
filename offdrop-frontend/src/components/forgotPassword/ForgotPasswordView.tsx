import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  MailCheck,
} from 'lucide-react';
import { api } from '../../lib/api';
import { formatCountdown } from '../../lib/format';
import { BrandLogo } from '../brandLogo/BrandLogo';
import { InteractiveDotMesh } from '../motion/InteractiveDotMesh';
import { OtpInput } from '../otpInput/OtpInput';
import { SpotlightCard } from '../spotlightCard/SpotlightCard';
import { ThemeToggle } from '../themeToggle/ThemeToggle';

interface ForgotPasswordViewProps {
  initialEmail?: string;
  embedded?: boolean;
  onBackToSignIn: () => void;
  onResetSuccess: (email: string, message: string) => void;
}

export function ForgotPasswordView({
  initialEmail = '',
  embedded = false,
  onBackToSignIn,
  onResetSuccess,
}: ForgotPasswordViewProps) {
  const [step, setStep] = useState<'email' | 'reset'>('email');
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [otpExpiresAt, setOtpExpiresAt] = useState<number>(0);
  const [resendAvailableAt, setResendAvailableAt] = useState<number>(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [otpInfo, setOtpInfo] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (step !== 'reset') return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [step]);

  const expiresSecondsLeft = Math.max(0, Math.ceil((otpExpiresAt - nowMs) / 1000));
  const resendSecondsLeft = Math.max(0, Math.ceil((resendAvailableAt - nowMs) / 1000));
  const otpExpired = step === 'reset' && expiresSecondsLeft === 0;

  const dispatchResetOtp = async () => {
    const res = await api.auth.forgotPassword({ email: email.trim() });
    const now = Date.now();
    setNowMs(now);
    setOtpExpiresAt(now + res.expiresInSeconds * 1000);
    setResendAvailableAt(now + res.resendCooldownSeconds * 1000);
    setOtpInfo(res.message);
  };

  const handleResend = async () => {
    if (resending || resendSecondsLeft > 0) return;
    setError(null);
    setOtpInfo(null);
    setResending(true);
    try {
      await dispatchResetOtp();
      setOtp('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resend code');
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (step === 'reset' && newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      if (step === 'email') {
        await dispatchResetOtp();
        setStep('reset');
      } else {
        const trimmedEmail = email.trim();
        const res = await api.auth.resetPassword({
          email: trimmedEmail,
          otp: otp.trim(),
          newPassword,
        });
        onResetSuccess(trimmedEmail, res.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = embedded
    ? 'w-full rounded-xl border-[1.5px] border-zinc-300 bg-zinc-50/70 px-3.5 py-2 text-sm text-[#0A0A0E] placeholder:text-zinc-400 focus:border-[#0A0A0E] focus:bg-white focus:outline-none transition'
    : 'w-full rounded-xl border border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-indigo-500 focus:bg-white dark:focus:bg-zinc-950 focus:outline-none transition';

  const cardContent = (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToSignIn}
          className={`inline-flex items-center gap-1.5 text-xs font-medium transition cursor-pointer ${
            embedded
              ? 'text-zinc-600 hover:text-zinc-950'
              : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
          }`}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to sign in</span>
        </button>

        <span
          className={`inline-flex items-center gap-1.5 text-[11px] font-mono font-medium rounded-full px-2.5 py-0.5 ${
            embedded
              ? 'text-zinc-700 bg-zinc-100 border border-zinc-200'
              : 'text-indigo-600 bg-indigo-500/10 border border-indigo-500/20 dark:text-indigo-300 dark:border-indigo-500/25'
          }`}
        >
          <KeyRound className="h-3 w-3" />
          <span>Account recovery</span>
        </span>
      </div>

      <div>
        <h2
          className={`font-display text-xl font-bold tracking-tight ${
            embedded ? 'text-[#0A0A0E]' : 'text-zinc-900 dark:text-zinc-50'
          }`}
        >
          {step === 'email' ? 'Forgot your password?' : 'Verify & set new password'}
        </h2>
        <p
          className={`text-xs mt-1.5 leading-relaxed ${
            embedded ? 'text-zinc-500' : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          {step === 'email'
            ? "Enter your account email and we'll dispatch a 6-digit reset code valid for 5 minutes."
            : 'Enter the 6-digit code sent to your email, then choose a new password.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {step === 'email' ? (
          <div>
            <label
              htmlFor="forgot-email"
              className={`block text-xs font-medium mb-1.5 ${
                embedded ? 'text-zinc-700' : 'text-zinc-700 dark:text-zinc-300'
              }`}
            >
              Account email
            </label>
            <input
              id="forgot-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={inputClass}
            />
          </div>
        ) : (
          <div className="space-y-4 animate-fade-in">
            <div
              className={`rounded-xl p-3.5 space-y-1.5 ${
                embedded
                  ? 'border border-zinc-200 bg-zinc-50'
                  : 'border border-indigo-500/25 bg-indigo-500/8'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <MailCheck
                    className={`h-4 w-4 shrink-0 mt-0.5 ${
                      embedded ? 'text-[#0A0A0E]' : 'text-indigo-600'
                    }`}
                  />
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-semibold ${
                        embedded ? 'text-[#0A0A0E]' : 'text-indigo-800'
                      }`}
                    >
                      Reset code dispatched
                    </p>
                    <p className="text-xs font-mono text-zinc-700 truncate mt-0.5">
                      {email.trim()}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStep('email');
                    setOtp('');
                    setOtpInfo(null);
                    setError(null);
                  }}
                  className={`text-xs font-semibold shrink-0 cursor-pointer ${
                    embedded
                      ? 'text-[#0A0A0E] underline hover:text-zinc-600'
                      : 'text-indigo-600 hover:text-indigo-500'
                  }`}
                >
                  Change
                </button>
              </div>
              {otpInfo && <p className="text-[11px] text-zinc-600">{otpInfo}</p>}
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label
                  htmlFor="reset-otp"
                  className={`block text-xs font-medium ${
                    embedded ? 'text-zinc-700' : 'text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  6-digit verification code
                </label>
                <span
                  className={`text-[11px] font-mono tabular-nums ${
                    otpExpired ? 'text-rose-600 font-medium' : 'text-zinc-500'
                  }`}
                >
                  {otpExpired ? 'Expired' : formatCountdown(expiresSecondsLeft)}
                </span>
              </div>
              <OtpInput
                id="reset-otp"
                value={otp}
                onChange={setOtp}
                tone={embedded ? 'light' : 'auto'}
              />
              <div className="flex items-center justify-between text-xs mt-2.5">
                <span className="text-zinc-500">Didn&apos;t receive the code?</span>
                <button
                  type="button"
                  disabled={resending || resendSecondsLeft > 0}
                  onClick={handleResend}
                  className="font-medium text-indigo-600 hover:text-indigo-500 disabled:text-zinc-400 disabled:cursor-not-allowed transition cursor-pointer"
                >
                  {resending
                    ? 'Sending...'
                    : resendSecondsLeft > 0
                      ? `Resend in ${resendSecondsLeft}s`
                      : 'Resend code'}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="reset-new-password"
                className={`block text-xs font-medium mb-1.5 ${
                  embedded ? 'text-zinc-700' : 'text-zinc-700 dark:text-zinc-300'
                }`}
              >
                New password
              </label>
              <div className="relative">
                <input
                  id="reset-new-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`${inputClass} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-zinc-400 hover:text-zinc-700 transition cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-zinc-500">Minimum 6 characters.</p>
            </div>

            <div>
              <label
                htmlFor="reset-confirm-password"
                className={`block text-xs font-medium mb-1.5 ${
                  embedded ? 'text-zinc-700' : 'text-zinc-700 dark:text-zinc-300'
                }`}
              >
                Confirm new password
              </label>
              <input
                id="reset-confirm-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className={inputClass}
              />
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-500" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || (step === 'reset' && (otp.length !== 6 || otpExpired))}
          className={`group w-full flex items-center justify-center gap-2 rounded-xl active:scale-[0.985] disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2.5 text-sm font-semibold text-white transition cursor-pointer ${
            embedded
              ? 'bg-[#0A0A0E] hover:bg-zinc-800 shadow-sm'
              : 'bg-indigo-600 hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400 shadow-sm shadow-indigo-500/20'
          }`}
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>
                {step === 'email' ? 'Sending reset code...' : 'Updating password...'}
              </span>
            </>
          ) : (
            <>
              <span>{step === 'email' ? 'Send reset code' : 'Reset password'}</span>
              <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </>
          )}
        </button>
      </form>
    </div>
  );

  if (embedded) {
    return (
      <div className="space-y-4">
        {cardContent}
        <p className="text-center text-[11px] text-zinc-500">
          Still locked out? Contact{' '}
          <a
            href="mailto:offdropdev@gmail.com?subject=OffDrop%20Account%20Recovery"
            className="font-mono text-zinc-900 underline hover:text-zinc-600"
          >
            offdropdev@gmail.com
          </a>
        </p>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen flex flex-col px-4 py-6">
      <InteractiveDotMesh />

      <div className="relative z-10 max-w-5xl w-full mx-auto flex items-center justify-between">
        <BrandLogo size="sm" animated />
        <ThemeToggle />
      </div>

      <div className="relative z-10 flex-1 flex items-center justify-center py-8">
        <div className="w-full max-w-md space-y-5 animate-fade-in">
          <SpotlightCard className="p-6 sm:p-7 space-y-5">{cardContent}</SpotlightCard>

          <p className="text-center text-[11px] text-zinc-500 dark:text-zinc-400">
            Still locked out? Contact{' '}
            <a
              href="mailto:offdropdev@gmail.com?subject=OffDrop%20Account%20Recovery"
              className="font-mono text-indigo-600 hover:underline dark:text-indigo-300"
            >
              offdropdev@gmail.com
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
