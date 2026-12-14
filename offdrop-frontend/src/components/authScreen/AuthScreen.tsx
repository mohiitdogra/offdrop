import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  MailCheck,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { formatCountdown } from '../../lib/format';
import { BrandLogo } from '../brandLogo/BrandLogo';
import { ForgotPasswordView } from '../forgotPassword/ForgotPasswordView';
import { DropHeroGraphic } from '../motion/DropHeroGraphic';
import {
  ConsentGateIcon,
  CrossDeviceIcon,
  EphemeralTimerIcon,
} from '../motion/FeatureIcons';
import { InteractiveDotMesh } from '../motion/InteractiveDotMesh';
import { OtpInput } from '../otpInput/OtpInput';
import { SpotlightCard } from '../spotlightCard/SpotlightCard';
import { ThemeToggle } from '../themeToggle/ThemeToggle';

const HANDLE_PATTERN = /^[a-z0-9_]{3,20}$/;

const RESERVED_SUBSTRINGS = [
  'admin',
  'administrator',
  'owner',
  'founder',
  'cofounder',
  'superuser',
  'sysadmin',
  'webmaster',
  'moderator',
  'staff',
  'support',
  'helpdesk',
  'official',
  'offdrop',
  'security',
  'system',
  'operator',
  'maintainer',
];

const RESERVED_TOKENS = new Set([
  'mod',
  'root',
  'ceo',
  'cto',
  'cfo',
  'coo',
  'dev',
  'team',
  'host',
  'boss',
  'master',
  'super',
  'corp',
  'noreply',
  'postmaster',
]);

function containsReservedKeyword(raw: string): boolean {
  const lower = raw.trim().toLowerCase();
  if (!lower) return false;

  const compact = lower.replace(/[^a-z0-9]+/g, '');
  const deLeeted = compact
    .replaceAll('0', 'o')
    .replaceAll('1', 'i')
    .replaceAll('3', 'e')
    .replaceAll('4', 'a')
    .replaceAll('5', 's');

  if (RESERVED_SUBSTRINGS.some((k) => compact.includes(k) || deLeeted.includes(k))) {
    return true;
  }

  return lower
    .split(/[^a-z]+/)
    .some((token) => token.length > 0 && RESERVED_TOKENS.has(token));
}

export function AuthScreen() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [registerStep, setRegisterStep] = useState<'details' | 'otp'>('details');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [handle, setHandle] = useState('');
  const [displayName, setDisplayName] = useState('');

  const [otp, setOtp] = useState('');
  const [otpExpiresAt, setOtpExpiresAt] = useState<number>(0);
  const [resendAvailableAt, setResendAvailableAt] = useState<number>(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [resending, setResending] = useState(false);
  const [otpInfo, setOtpInfo] = useState<string | null>(null);

  const [handleStatus, setHandleStatus] = useState<
    'idle' | 'invalid' | 'checking' | 'available' | 'taken'
  >('idle');
  const [handleHint, setHandleHint] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== 'register') return;
    const normalized = handle.trim().replace(/^@+/, '').toLowerCase();
    if (!normalized || !HANDLE_PATTERN.test(normalized) || containsReservedKeyword(normalized)) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await api.auth.checkHandle(normalized);
        if (cancelled) return;
        setHandleStatus(res.available ? 'available' : 'taken');
        setHandleHint(
          res.available ? `@${res.handle} is available` : `@${res.handle} is already taken`
        );
      } catch (err) {
        if (cancelled) return;
        setHandleStatus('taken');
        setHandleHint(err instanceof Error ? err.message : 'Unable to verify handle');
      }
    }, 320);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [handle, mode]);

  useEffect(() => {
    if (mode !== 'register' || registerStep !== 'otp') return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [mode, registerStep]);

  const handleHandleChange = (raw: string) => {
    const normalized = raw.replace(/^@+/, '').toLowerCase();
    setHandle(normalized);
    if (!normalized) {
      setHandleStatus('idle');
      setHandleHint('');
    } else if (!HANDLE_PATTERN.test(normalized)) {
      setHandleStatus('invalid');
      setHandleHint('Use 3–20 lowercase letters, numbers, or underscores.');
    } else if (containsReservedKeyword(normalized)) {
      setHandleStatus('invalid');
      setHandleHint('This handle uses a reserved word and is unavailable.');
    } else {
      setHandleStatus('checking');
      setHandleHint('Checking availability...');
    }
  };

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setRegisterStep('details');
    setOtp('');
    setOtpInfo(null);
    setError(null);
    setSuccessNotice(null);
  };

  const requestOtp = async () => {
    const normalizedHandle = handle.trim().replace(/^@+/, '').toLowerCase();
    const res = await api.auth.sendOtp({
      email: email.trim(),
      handle: normalizedHandle,
      displayName: displayName.trim(),
    });
    const now = Date.now();
    setNowMs(now);
    setOtpExpiresAt(now + res.expiresInSeconds * 1000);
    setResendAvailableAt(now + res.resendCooldownSeconds * 1000);
    setOtpInfo(res.message);
  };

  const handleResendOtp = async () => {
    if (resending || resendSecondsLeft > 0) return;
    setError(null);
    setOtpInfo(null);
    setResending(true);
    try {
      await requestOtp();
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
    setSuccessNotice(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else if (registerStep === 'details') {
        if (containsReservedKeyword(displayName)) {
          setError('Display name cannot contain reserved terms such as admin or owner.');
          return;
        }
        await requestOtp();
        setRegisterStep('otp');
      } else {
        const normalizedHandle = handle.trim().replace(/^@+/, '').toLowerCase();
        await register({
          email: email.trim(),
          password,
          handle: normalizedHandle,
          displayName: displayName.trim(),
          otp: otp.trim(),
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const expiresSecondsLeft = Math.max(0, Math.ceil((otpExpiresAt - nowMs) / 1000));
  const resendSecondsLeft = Math.max(0, Math.ceil((resendAvailableAt - nowMs) / 1000));
  const otpExpired = registerStep === 'otp' && expiresSecondsLeft === 0;

  const registerBlocked =
    mode === 'register' &&
    registerStep === 'details' &&
    (handleStatus === 'taken' || handleStatus === 'invalid' || handleStatus === 'checking');

  if (showForgotPassword) {
    return (
      <ForgotPasswordView
        initialEmail={email}
        onBackToSignIn={() => setShowForgotPassword(false)}
        onResetSuccess={(resetEmail, message) => {
          setShowForgotPassword(false);
          setMode('login');
          setEmail(resetEmail);
          setPassword('');
          setError(null);
          setSuccessNotice(message);
        }}
      />
    );
  }

  const inputClass =
    'w-full rounded-xl border border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-indigo-500 focus:bg-white dark:focus:bg-zinc-950 focus:outline-none transition';

  return (
    <div className="relative min-h-screen flex flex-col px-4 py-6">
      <InteractiveDotMesh />

      {/* Top utility header */}
      <div className="relative z-10 max-w-5xl w-full mx-auto flex items-center justify-between">
        <BrandLogo size="sm" animated subtitle="Ephemeral file drops" />
        <ThemeToggle />
      </div>

      {/* Main Content */}
      <div className="relative z-10 flex-1 flex items-center justify-center py-8">
        <div className="max-w-5xl w-full grid gap-8 lg:grid-cols-[1.08fr_1fr] lg:items-center">
          {/* Editorial Showcase (left on desktop, condensed below on mobile) */}
          <div className="hidden lg:block space-y-6 animate-fade-in">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Zero clutter · Zero forced downloads</span>
              </span>
              <h1 className="text-4xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 leading-[1.12]">
                Intentional file handoffs,{' '}
                <span className="text-indigo-600 dark:text-indigo-400">gated by consent.</span>
              </h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-md leading-relaxed">
                Drop up to 5 files directly to any{' '}
                <span className="font-mono text-zinc-900 dark:text-zinc-200">@handle</span>—or
                between your own devices. Recipients review every bundle before a single byte
                unlocks.
              </p>
            </div>

            <DropHeroGraphic />

            <div className="grid grid-cols-3 gap-3">
              <div className="group rounded-xl border border-zinc-200/80 bg-white/80 hover:border-indigo-500/35 dark:border-zinc-800/80 dark:bg-zinc-900/45 dark:hover:border-indigo-500/35 p-3.5 transition hover:-translate-y-0.5">
                <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-indigo-500/20 bg-indigo-500/8 dark:bg-indigo-500/10">
                  <ConsentGateIcon />
                </div>
                <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Consent gate
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Approve or purge on sight
                </p>
              </div>
              <div className="group rounded-xl border border-zinc-200/80 bg-white/80 hover:border-amber-500/35 dark:border-zinc-800/80 dark:bg-zinc-900/45 dark:hover:border-amber-500/35 p-3.5 transition hover:-translate-y-0.5">
                <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/20 bg-amber-500/8 dark:bg-amber-500/10">
                  <EphemeralTimerIcon />
                </div>
                <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Auto-expiring
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                  3d pending · 24h unlock
                </p>
              </div>
              <div className="group rounded-xl border border-zinc-200/80 bg-white/80 hover:border-emerald-500/35 dark:border-zinc-800/80 dark:bg-zinc-900/45 dark:hover:border-emerald-500/35 p-3.5 transition hover:-translate-y-0.5">
                <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/8 dark:bg-emerald-500/10">
                  <CrossDeviceIcon />
                </div>
                <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Self-drops
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                  PC to phone in seconds
                </p>
              </div>
            </div>
          </div>

          {/* Auth Card */}
          <div className="w-full max-w-md mx-auto lg:max-w-none space-y-5 animate-fade-in">
            <div className="lg:hidden text-center space-y-2">
              <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                Consent-gated file drops
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Fast, temporary handoffs via{' '}
                <span className="font-mono text-zinc-800 dark:text-zinc-200">@handles</span>.
              </p>
            </div>

            <SpotlightCard className="p-6 sm:p-7">
              {/* Sliding Segmented Tab Switcher */}
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="relative grid grid-cols-2 rounded-xl bg-zinc-100 dark:bg-zinc-950/90 p-1 mb-5 border border-zinc-200/80 dark:border-zinc-800/80"
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-white shadow-xs dark:bg-zinc-800 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    mode === 'register' ? 'translate-x-full' : 'translate-x-0'
                  }`}
                />
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => switchMode('login')}
                  className={`relative z-10 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                    mode === 'login'
                      ? 'text-zinc-900 dark:text-zinc-50'
                      : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'register'}
                  onClick={() => switchMode('register')}
                  className={`relative z-10 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                    mode === 'register'
                      ? 'text-zinc-900 dark:text-zinc-50'
                      : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  Create account
                </button>
              </div>

              {/* Interactive live status / identity preview strip */}
              {mode === 'login' ? (
                <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-zinc-200/80 bg-zinc-50/70 dark:border-zinc-800/80 dark:bg-zinc-950/60 px-3 py-2 text-[11px]">
                  <span className="text-zinc-500 dark:text-zinc-400 font-medium">
                    Session readiness
                  </span>
                  <div className="flex items-center gap-3 font-mono">
                    <span className="inline-flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
                      <span
                        className={`h-1.5 w-1.5 rounded-full transition-colors ${
                          email.includes('@') && email.includes('.')
                            ? 'bg-emerald-500'
                            : 'bg-zinc-300 dark:bg-zinc-700'
                        }`}
                      />
                      email
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
                      <span
                        className={`h-1.5 w-1.5 rounded-full transition-colors ${
                          password.length >= 6
                            ? 'bg-emerald-500'
                            : 'bg-zinc-300 dark:bg-zinc-700'
                        }`}
                      />
                      pass
                    </span>
                  </div>
                </div>
              ) : (
                registerStep === 'details' && (
                  <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50/75 dark:border-zinc-800/80 dark:bg-zinc-950/65 px-3 py-2.5 animate-fade-in">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-8 w-8 rounded-lg border border-indigo-500/30 bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 flex items-center justify-center text-xs font-bold shrink-0">
                        {(displayName.trim() || handle.trim() || '?').charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-100 truncate">
                          {displayName.trim() || 'Your Name'}
                        </p>
                        <p className="text-[11px] font-mono text-zinc-500 truncate">
                          @{handle || 'your_handle'}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-mono font-medium transition-colors ${
                        handleStatus === 'available'
                          ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : handleStatus === 'checking'
                            ? 'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                            : handleStatus === 'taken' || handleStatus === 'invalid'
                              ? 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                              : 'border-zinc-200 bg-white text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
                      }`}
                    >
                      {handleStatus === 'available'
                        ? 'Available'
                        : handleStatus === 'checking'
                          ? 'Checking'
                          : handleStatus === 'taken' || handleStatus === 'invalid'
                            ? 'Unavailable'
                            : 'Preview'}
                    </span>
                  </div>
                )
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'register' && registerStep === 'otp' ? (
                  <div className="space-y-4 animate-fade-in">
                    <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/8 dark:bg-indigo-500/10 p-3.5 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <MailCheck className="h-4 w-4 text-indigo-500 dark:text-indigo-400 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-200">
                              Verify your email address
                            </p>
                            <p className="text-xs font-mono text-zinc-700 dark:text-zinc-300 truncate mt-0.5">
                              {email.trim()}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setRegisterStep('details');
                            setOtp('');
                            setOtpInfo(null);
                            setError(null);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-300 dark:hover:text-indigo-200 shrink-0 cursor-pointer"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                      </div>
                      {otpInfo && (
                        <p className="text-[11px] text-zinc-600 dark:text-zinc-400">{otpInfo}</p>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label
                          htmlFor="auth-otp"
                          className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          6-digit verification code
                        </label>
                        <span
                          className={`text-[11px] font-mono tabular-nums ${
                            otpExpired
                              ? 'text-rose-500 dark:text-rose-400 font-medium'
                              : 'text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          {otpExpired ? 'Expired' : formatCountdown(expiresSecondsLeft)}
                        </span>
                      </div>
                      <OtpInput id="auth-otp" value={otp} onChange={setOtp} />
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-500">Didn&apos;t receive the email?</span>
                      <button
                        type="button"
                        disabled={resending || resendSecondsLeft > 0}
                        onClick={handleResendOtp}
                        className="font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300 disabled:text-zinc-400 dark:disabled:text-zinc-600 disabled:cursor-not-allowed transition cursor-pointer"
                      >
                        {resending
                          ? 'Sending...'
                          : resendSecondsLeft > 0
                            ? `Resend in ${resendSecondsLeft}s`
                            : 'Resend code'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {mode === 'register' && (
                      <>
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label
                              htmlFor="auth-handle"
                              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                            >
                              Handle
                            </label>
                            <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500">
                              a-z, 0-9, _
                            </span>
                          </div>
                          <div className="relative">
                            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-zinc-500 font-mono text-sm font-medium">
                              @
                            </span>
                            <input
                              id="auth-handle"
                              type="text"
                              required
                              autoComplete="username"
                              autoCapitalize="none"
                              spellCheck={false}
                              value={handle}
                              onChange={(e) => handleHandleChange(e.target.value)}
                              placeholder="your offdrop username"
                              className={`${inputClass} pl-8 pr-9 font-mono`}
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2">
                              {handleStatus === 'checking' && (
                                <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
                              )}
                              {handleStatus === 'available' && (
                                <CheckCircle2 className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
                              )}
                              {(handleStatus === 'taken' || handleStatus === 'invalid') && (
                                <XCircle className="h-4 w-4 text-rose-500 dark:text-rose-400" />
                              )}
                            </span>
                          </div>
                          {handleHint && (
                            <p
                              className={`mt-1.5 text-xs ${
                                handleStatus === 'available'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : handleStatus === 'checking'
                                    ? 'text-zinc-500 dark:text-zinc-400'
                                    : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {handleHint}
                            </p>
                          )}
                        </div>

                        <div>
                          <label
                            htmlFor="auth-display-name"
                            className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                          >
                            Display name
                          </label>
                          <input
                            id="auth-display-name"
                            type="text"
                            required
                            autoComplete="name"
                            value={displayName}
                            onChange={(e) => setDisplayName(e.target.value)}
                            placeholder="Your display name"
                            className={inputClass}
                          />
                        </div>
                      </>
                    )}

                    <div>
                      <label
                        htmlFor="auth-email"
                        className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                      >
                        Email
                      </label>
                      <input
                        id="auth-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className={inputClass}
                      />
                      {mode === 'register' && (
                        <p className="mt-1.5 text-[11px] text-zinc-500">
                          We&apos;ll send a 6-digit verification code (valid for 5 min).
                        </p>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label
                          htmlFor="auth-password"
                          className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          Password
                        </label>
                        {mode === 'login' && (
                          <button
                            type="button"
                            onClick={() => {
                              setError(null);
                              setSuccessNotice(null);
                              setShowForgotPassword(true);
                            }}
                            className="text-xs font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300 transition cursor-pointer"
                          >
                            Forgot password?
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <input
                          id="auth-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className={`${inputClass} pr-10`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:text-zinc-500 dark:hover:text-zinc-300 transition cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      {mode === 'register' && (
                        <p className="mt-1.5 text-[11px] text-zinc-500">Minimum 6 characters.</p>
                      )}
                    </div>
                  </>
                )}

                {successNotice && (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-500 dark:text-emerald-400" />
                    <span>{successNotice}</span>
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-500 dark:text-rose-400" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    submitting ||
                    registerBlocked ||
                    (mode === 'register' && registerStep === 'otp' && (otp.length !== 6 || otpExpired))
                  }
                  className="group w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400 active:scale-[0.985] disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2.5 text-sm font-medium text-white shadow-sm shadow-indigo-500/20 transition cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>
                        {mode === 'login'
                          ? 'Signing in...'
                          : registerStep === 'details'
                            ? 'Sending code...'
                            : 'Verifying & creating account...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <span>
                        {mode === 'login'
                          ? 'Sign in'
                          : registerStep === 'details'
                            ? 'Send verification code'
                            : 'Verify & Create account'}
                      </span>
                      <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </>
                  )}
                </button>
              </form>
            </SpotlightCard>

            <p className="text-center text-[11px] text-zinc-500 dark:text-zinc-400">
              Need help? Contact{' '}
              <a
                href="mailto:offdropdev@gmail.com?subject=OffDrop%20Support"
                className="font-mono text-indigo-600 hover:underline dark:text-indigo-300"
              >
                offdropdev@gmail.com
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
