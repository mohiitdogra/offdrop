import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  MailCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { formatCountdown } from '../../lib/format';
import { BrandMark } from '../brandLogo/BrandLogo';
import { ForgotPasswordView } from '../forgotPassword/ForgotPasswordView';
import { BlackoutTypographyTrack, type PortalState } from '../landing/BlackoutTypographyTrack';
import { FallingFilesHeap } from '../landing/FallingFilesHeap';
import { InteractivePuddle, type PuddleShapeConfig } from '../landing/InteractivePuddle';
import { LiquidDefs, LiquidHeroStage, ScatteredViewportBlobs } from '../landing/LiquidHeroStage';
import { TransferFlowStage } from '../landing/TransferFlowStage';
import { OtpInput } from '../otpInput/OtpInput';

const INTRO_PHASE_END = 0.34;
const PORTAL_START = 0.56;
const WORKFLOW_START = 0.65;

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

const MODAL_BLOBS: Array<{
  id: string;
  tone: 'mint' | 'blue';
  className: string;
  idleClassName: string;
  shape: PuddleShapeConfig;
}> = [
  {
    id: 'tl-mint',
    tone: 'mint',
    className: '-top-9 -left-9 w-28 h-28 sm:-top-12 sm:-left-14 sm:w-36 sm:h-36',
    idleClassName: 'animate-blob-a',
    shape: {
      cx: 60,
      cy: 60,
      rx: 40,
      ry: 35,
      rotationDeg: -16,
      lobes: [
        { freq: 2, amp: 0.1, phase: 0.4 },
        { freq: 3, amp: 0.07, phase: 1.5 },
      ],
      shadowOffset: { x: -3.5, y: 5.5 },
    },
  },
  {
    id: 'tr-blue',
    tone: 'blue',
    className: 'top-14 -right-8 w-24 h-24 sm:top-16 sm:-right-14 sm:w-32 sm:h-32',
    idleClassName: 'animate-blob-b',
    shape: {
      cx: 60,
      cy: 60,
      rx: 37,
      ry: 33,
      rotationDeg: 18,
      lobes: [
        { freq: 2, amp: 0.08, phase: 0.9 },
        { freq: 3, amp: 0.07, phase: 2.1 },
      ],
      shadowOffset: { x: -3.5, y: 5.5 },
    },
  },
  {
    id: 'bl-blue',
    tone: 'blue',
    className: 'bottom-14 -left-8 w-24 h-24 sm:bottom-16 sm:-left-12 sm:w-30 sm:h-30',
    idleClassName: 'animate-blob-c',
    shape: {
      cx: 60,
      cy: 60,
      rx: 34,
      ry: 31,
      rotationDeg: 12,
      lobes: [
        { freq: 2, amp: 0.11, phase: 1.1 },
        { freq: 3, amp: 0.07, phase: 0.3 },
      ],
      shadowOffset: { x: -3, y: 5 },
    },
  },
  {
    id: 'br-mint',
    tone: 'mint',
    className: '-bottom-8 -right-8 w-26 h-26 sm:-bottom-11 sm:-right-12 sm:w-34 sm:h-34',
    idleClassName: 'animate-blob-a',
    shape: {
      cx: 60,
      cy: 60,
      rx: 38,
      ry: 32,
      rotationDeg: -20,
      lobes: [
        { freq: 2, amp: 0.12, phase: 0.6 },
        { freq: 3, amp: 0.08, phase: 2.2 },
      ],
      shadowOffset: { x: -3.5, y: 5.5 },
    },
  },
];

function AuthModalBackdropBlobs() {
  const uid = useId().replace(/:/g, '');
  const mintGradId = `${uid}-modal-mint`;
  const blueGradId = `${uid}-modal-blue`;

  return (
    <div className="pointer-events-none absolute inset-0 z-0 select-none" aria-hidden="true">
      {MODAL_BLOBS.map((blob) => (
        <div key={blob.id} className={`absolute ${blob.className}`}>
          <svg
            viewBox="0 0 120 120"
            className="w-full h-full overflow-visible pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              <LiquidDefs mintGradId={mintGradId} blueGradId={blueGradId} />
            </defs>
            <InteractivePuddle
              shape={blob.shape}
              tone={blob.tone}
              gradId={blob.tone === 'mint' ? mintGradId : blueGradId}
              strokeWidth={2.2}
              idleClassName={blob.idleClassName}
            />
          </svg>
        </div>
      ))}
    </div>
  );
}

function LandingHeader({
  registerScrollUpdater,
  onOpenAuth,
}: {
  registerScrollUpdater: (fn: (progress: number) => void) => () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
}) {
  const [headerDark, setHeaderDark] = useState(false);

  useEffect(() => {
    return registerScrollUpdater((p) => {
      const nextDark = p >= 0.27 && p < 0.635;
      setHeaderDark((prev) => (prev !== nextDark ? nextDark : prev));
    });
  }, [registerScrollUpdater]);

  return (
    <header className="fixed top-0 inset-x-0 z-40 pointer-events-none">
      <div className="w-full max-w-6xl mx-auto px-5 sm:px-8 lg:px-10 py-4 sm:py-5 flex items-center justify-between">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          aria-label="offDrop home"
          className="pointer-events-auto inline-flex items-center focus-visible:outline-2 focus-visible:outline-indigo-500 rounded-xl"
        >
          <BrandMark
            size="nav"
            className="drop-shadow-xs transition-transform duration-200 hover:scale-[1.03]"
          />
        </a>

        <div className="pointer-events-auto flex items-center gap-4 sm:gap-6">
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className={`text-xs sm:text-sm font-medium px-2 py-2 transition-colors duration-300 cursor-pointer ${
              headerDark
                ? 'text-zinc-200 hover:text-white'
                : 'text-zinc-800 hover:text-zinc-950'
            }`}
          >
            Log in
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth('register')}
            className={`rounded-[3px] active:scale-[0.98] text-xs sm:text-sm font-medium px-4 sm:px-5 py-2.5 transition-all duration-300 cursor-pointer shadow-xs ${
              headerDark
                ? 'bg-white text-[#0A0A0E] hover:bg-zinc-200'
                : 'bg-[#0A0A0E] text-white hover:bg-zinc-800'
            }`}
          >
            Sign up
          </button>
        </div>
      </div>
    </header>
  );
}

export function AuthScreen() {
  const { login, register } = useAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mode, setMode] = useState<'login' | 'register'>('register');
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

  const runwayRef = useRef<HTMLDivElement | null>(null);
  const scrollCueRef = useRef<HTMLDivElement | null>(null);
  const updatersRef = useRef<Set<(progress: number) => void>>(new Set());
  const progressRef = useRef({ current: 0, target: 0 });
  const authModalOpenRef = useRef(authModalOpen);
  const portalStateRef = useRef<PortalState>({
    x: 640,
    y: 400,
    rInner: 22,
    rOuter: 40,
    rEndOuter: 520,
  });

  useEffect(() => {
    authModalOpenRef.current = authModalOpen;
  }, [authModalOpen]);

  const handlePortalStateChange = useCallback((next: PortalState) => {
    portalStateRef.current = next;
  }, []);

  const getPortalState = useCallback(() => portalStateRef.current, []);

  const registerScrollUpdater = useCallback((fn: (progress: number) => void) => {
    updatersRef.current.add(fn);
    fn(progressRef.current.current);
    return () => {
      updatersRef.current.delete(fn);
    };
  }, []);

  const registerIntroUpdater = useCallback(
    (fn: (progress: number) => void) =>
      registerScrollUpdater((p) => {
        const scaled = p / INTRO_PHASE_END;
        fn(scaled < 0 ? 0 : scaled > 1 ? 1 : scaled);
      }),
    [registerScrollUpdater]
  );

  useEffect(() => {
    let animRafId: number | null = null;
    let wheelRafId: number | null = null;
    let lastAnimNow = performance.now();
    let lastWheelNow = performance.now();
    let isProgrammaticScroll = false;

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const getMaxScrollPx = () => {
      const runway = runwayRef.current;
      if (!runway) return 1;
      return Math.max(1, runway.offsetHeight - window.innerHeight);
    };

    const readScrollProgress = () => {
      const runway = runwayRef.current;
      if (!runway) return 0;
      const maxScroll = Math.max(1, runway.offsetHeight - window.innerHeight);
      const raw = -runway.getBoundingClientRect().top / maxScroll;
      return raw < 0 ? 0 : raw > 1 ? 1 : raw;
    };

    const applyProgress = (p: number) => {
      for (const fn of updatersRef.current) {
        fn(p);
      }
      if (scrollCueRef.current) {
        const cueOpacity = Math.max(0, 1 - p / 0.025);
        scrollCueRef.current.style.opacity = cueOpacity.toFixed(3);
      }
    };

    // Frame-rate-independent smooth progress follower with adaptive velocity cap
    // (keeps normal scroll paced while catching up crisply on fast mobile flings / scrollbar jumps)
    const tickProgress = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastAnimNow) / 1000));
      lastAnimNow = now;
      const state = progressRef.current;

      if (reduced) {
        state.current = state.target;
      } else {
        const diff = state.target - state.current;
        const smoothStep = diff * (1 - Math.exp(-13 * dt));
        const maxRate = 0.28 + Math.max(0, Math.abs(diff) - 0.1) * 1.5;
        const maxStep = maxRate * dt;
        const clampedStep =
          Math.abs(smoothStep) > maxStep ? Math.sign(smoothStep) * maxStep : smoothStep;
        state.current += clampedStep;
      }

      if (Math.abs(state.target - state.current) < 0.00035) {
        state.current = state.target;
        applyProgress(state.current);
        animRafId = null;
        return;
      }

      applyProgress(state.current);
      animRafId = requestAnimationFrame(tickProgress);
    };

    // Smooth wheel scroll limiter: keeps normal scrolling crisp while capping extreme bursts
    const wheelState = {
      currentY: typeof window !== 'undefined' ? window.scrollY : 0,
      targetY: typeof window !== 'undefined' ? window.scrollY : 0,
    };

    const tickWheel = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastWheelNow) / 1000));
      lastWheelNow = now;

      const diff = wheelState.targetY - wheelState.currentY;
      const maxScrollPxPerSec = Math.max(1550, window.innerHeight * 2.1);
      const rawStep = diff * (1 - Math.exp(-13 * dt));
      const maxStep = maxScrollPxPerSec * dt;
      const step = Math.abs(rawStep) > maxStep ? Math.sign(rawStep) * maxStep : rawStep;

      if (Math.abs(diff) < 0.5) {
        wheelState.currentY = wheelState.targetY;
        isProgrammaticScroll = true;
        window.scrollTo(0, wheelState.currentY);
        isProgrammaticScroll = false;
        wheelRafId = null;
        return;
      }

      wheelState.currentY += step;
      isProgrammaticScroll = true;
      window.scrollTo(0, wheelState.currentY);
      isProgrammaticScroll = false;
      wheelRafId = requestAnimationFrame(tickWheel);
    };

    const handleWheel = (e: WheelEvent) => {
      if (reduced || authModalOpenRef.current || e.ctrlKey) return;

      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 36;
      else if (e.deltaMode === 2) dy *= window.innerHeight;
      if (Math.abs(dy) < 0.5) return;

      if (wheelRafId === null) {
        wheelState.currentY = window.scrollY;
        wheelState.targetY = window.scrollY;
        lastWheelNow = performance.now();
      }

      const maxScroll = getMaxScrollPx();
      if ((wheelState.currentY <= 0.5 && dy < 0) || (wheelState.currentY >= maxScroll - 0.5 && dy > 0)) {
        return;
      }

      e.preventDefault();

      const clampedDelta = Math.sign(dy) * Math.min(Math.abs(dy), 125);
      const maxLead = Math.max(260, window.innerHeight * 0.42);

      const nextTarget = Math.max(0, Math.min(maxScroll, wheelState.targetY + clampedDelta));
      const minAllowed = Math.max(0, wheelState.currentY - maxLead);
      const maxAllowed = Math.min(maxScroll, wheelState.currentY + maxLead);
      wheelState.targetY = Math.max(minAllowed, Math.min(maxAllowed, nextTarget));

      if (wheelRafId === null) {
        wheelRafId = requestAnimationFrame(tickWheel);
      }
    };

    const handleScrollOrResize = () => {
      if (!isProgrammaticScroll && wheelRafId === null) {
        wheelState.currentY = window.scrollY;
        wheelState.targetY = window.scrollY;
      }
      progressRef.current.target = readScrollProgress();
      if (reduced) {
        progressRef.current.current = progressRef.current.target;
        applyProgress(progressRef.current.current);
        return;
      }
      if (animRafId === null) {
        lastAnimNow = performance.now();
        animRafId = requestAnimationFrame(tickProgress);
      }
    };

    handleScrollOrResize();
    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('scroll', handleScrollOrResize, { passive: true });
    window.addEventListener('resize', handleScrollOrResize, { passive: true });
    window.visualViewport?.addEventListener('resize', handleScrollOrResize, { passive: true });

    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('scroll', handleScrollOrResize);
      window.removeEventListener('resize', handleScrollOrResize);
      window.visualViewport?.removeEventListener('resize', handleScrollOrResize);
      if (animRafId !== null) cancelAnimationFrame(animRafId);
      if (wheelRafId !== null) cancelAnimationFrame(wheelRafId);
    };
  }, []);

  useEffect(() => {
    if (!authModalOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [authModalOpen]);

  const closeModal = useCallback(() => {
    if (submitting) return;
    setAuthModalOpen(false);
    setShowForgotPassword(false);
    setError(null);
  }, [submitting]);

  const openAuthModal = useCallback((nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setShowForgotPassword(false);
    setRegisterStep('details');
    setOtp('');
    setOtpInfo(null);
    setError(null);
    setSuccessNotice(null);
    setAuthModalOpen(true);
  }, []);

  const openSignUpModal = useCallback(() => {
    openAuthModal('register');
  }, [openAuthModal]);

  useEffect(() => {
    if (!authModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authModalOpen, closeModal]);

  useEffect(() => {
    if (!authModalOpen || mode !== 'register') return;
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
  }, [authModalOpen, handle, mode]);

  useEffect(() => {
    if (!authModalOpen || mode !== 'register' || registerStep !== 'otp') return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [authModalOpen, mode, registerStep]);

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

  const inputClass =
    'w-full rounded-xl border-[1.5px] border-zinc-300 bg-zinc-50/70 px-3.5 py-2 text-sm text-[#0A0A0E] placeholder:text-zinc-400 focus:border-[#0A0A0E] focus:bg-white focus:outline-none transition';

  return (
    <div ref={runwayRef} className="relative h-[1050svh] bg-white text-zinc-950 overflow-x-clip">
      {/* Clean Minimal Fixed Navbar (adapts to dark when files fill screen) */}
      <LandingHeader registerScrollUpdater={registerScrollUpdater} onOpenAuth={openAuthModal} />

      {/* Sticky Viewport Stage: drops rise -> title rises -> files pile to black -> mixed-type marquee */}
      <div className="sticky top-0 h-dvh w-full overflow-hidden">
        {/* Scattered interactive water-puddle droplets around the webpage */}
        <ScatteredViewportBlobs registerScrollUpdater={registerIntroUpdater} />

        {/* Center Hero: Giant offDrop Wordmark + Interactive Liquid Puddles */}
        <main className="relative z-10 h-full w-full flex flex-col items-center justify-center px-3 sm:px-8 pt-10 pb-14 sm:pb-20">
          <LiquidHeroStage registerScrollUpdater={registerIntroUpdater} />
        </main>

        {/* Subtle initial scroll prompt at bottom */}
        <div
          ref={scrollCueRef}
          aria-hidden="true"
          className="pointer-events-none absolute bottom-6 inset-x-0 z-10 flex flex-col items-center gap-1.5 text-[11px] font-medium tracking-wider uppercase text-zinc-400"
        >
          <span>Scroll</span>
          <ArrowDown className="h-3.5 w-3.5 animate-bounce" />
        </div>

        {/* Heap of falling images, PDFs & notes piling until screen turns black */}
        <FallingFilesHeap registerScrollUpdater={registerIntroUpdater} />

        {/* Mixed-typography cascade + zoom inside white 'o' of "drop?" */}
        <BlackoutTypographyTrack
          registerScrollUpdater={registerScrollUpdater}
          startAt={INTRO_PHASE_END}
          portalStartAt={PORTAL_START}
          portalEndAt={WORKFLOW_START}
          onPortalStateChange={handlePortalStateChange}
        />

        {/* Controlled-scroll SVG workflow revealed inside the white 'o' */}
        <TransferFlowStage
          registerScrollUpdater={registerScrollUpdater}
          portalStartAt={PORTAL_START}
          flowStartAt={WORKFLOW_START}
          getPortalState={getPortalState}
          onOpenSignUp={openSignUpModal}
        />
      </div>

      {/* Auth Modal (Sign in / Create account + OTP / Forgot Password) */}
      {authModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="offdrop-auth-title"
          className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden p-3 sm:p-4 bg-[#0A0A0E]/50 backdrop-blur-xs animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div className="relative w-full max-w-md">
            <AuthModalBackdropBlobs />

            <div className="relative z-10 w-full max-h-[93svh] flex flex-col overflow-hidden rounded-2xl border-2 border-[#0A0A0E] bg-white text-[#0A0A0E] shadow-[5px_5px_0px_#0A0A0E] sm:shadow-[7px_7px_0px_#0A0A0E]">
              {/* Clean Anchored Modal Header */}
              <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-3.5 border-b border-zinc-200 bg-white shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandMark size="sm" />
                <div className="min-w-0">
                  <h2
                    id="offdrop-auth-title"
                    className="font-display text-base font-bold tracking-tight text-[#0A0A0E] leading-tight"
                  >
                    offDrop
                  </h2>
                  <p className="text-[11px] font-medium text-zinc-500 truncate">
                    {showForgotPassword
                      ? 'Reset your password'
                      : mode === 'login'
                        ? 'Sign in to your workspace'
                        : 'Claim your @handle'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={submitting}
                aria-label="Close authentication modal"
                className="h-8 w-8 rounded-lg border border-zinc-200 bg-zinc-50 hover:border-zinc-300 hover:bg-zinc-100 text-zinc-600 hover:text-[#0A0A0E] flex items-center justify-center transition cursor-pointer disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto ink-modal-scroll px-4 pt-3 pb-4 sm:px-6 sm:pt-4 sm:pb-5">
              {showForgotPassword ? (
                <ForgotPasswordView
                  embedded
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
              ) : (
                <>
                  {/* Sliding Segmented Tab Switcher */}
                  <div
                    role="tablist"
                    aria-label="Authentication mode"
                    className="relative grid grid-cols-2 rounded-xl border-[1.5px] border-[#0A0A0E] bg-[#F4F4F5] p-1 mb-3"
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-[#0A0A0E] shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                        mode === 'register' ? 'translate-x-full' : 'translate-x-0'
                      }`}
                    />
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === 'login'}
                      onClick={() => switchMode('login')}
                      className={`relative z-10 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                        mode === 'login' ? 'text-white' : 'text-zinc-600 hover:text-[#0A0A0E]'
                      }`}
                    >
                      Log in
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === 'register'}
                      onClick={() => switchMode('register')}
                      className={`relative z-10 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                        mode === 'register' ? 'text-white' : 'text-zinc-600 hover:text-[#0A0A0E]'
                      }`}
                    >
                      Create account
                    </button>
                  </div>

                  {/* Interactive live identity preview / readiness strip */}
                  {mode === 'login' ? (
                    <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50/90 px-3 py-2 text-[11px]">
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        Session check
                      </span>
                      <div className="flex items-center gap-3 font-mono">
                        <span className="inline-flex items-center gap-1.5 text-[#0A0A0E]">
                          <span
                            className={`h-2 w-2 rounded-full transition-colors ${
                              email.includes('@') && email.includes('.')
                                ? 'bg-emerald-500'
                                : 'bg-zinc-300'
                            }`}
                          />
                          email
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[#0A0A0E]">
                          <span
                            className={`h-2 w-2 rounded-full transition-colors ${
                              password.length >= 6 ? 'bg-emerald-500' : 'bg-zinc-300'
                            }`}
                          />
                          pass
                        </span>
                      </div>
                    </div>
                  ) : (
                    registerStep === 'details' && (
                      <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50/90 px-3 py-2 animate-fade-in">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="h-8 w-8 rounded-lg border-[1.5px] border-[#0A0A0E] bg-white text-[#0A0A0E] flex items-center justify-center font-display text-xs font-bold shrink-0">
                            {(displayName.trim() || handle.trim() || '?').charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#0A0A0E] truncate">
                              {displayName.trim() || 'Your Name'}
                            </p>
                            <p className="text-[11px] font-mono text-zinc-500 truncate">
                              @{handle || 'your_handle'}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider transition-colors ${
                            handleStatus === 'available'
                              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700'
                              : handleStatus === 'checking'
                                ? 'border-amber-500/40 bg-amber-100 text-amber-800'
                                : handleStatus === 'taken' || handleStatus === 'invalid'
                                  ? 'border-rose-500/40 bg-rose-100 text-rose-700'
                                  : 'border-zinc-200 bg-white text-zinc-500'
                          }`}
                        >
                          {handleStatus === 'available'
                            ? 'Ready'
                            : handleStatus === 'checking'
                              ? 'Checking'
                              : handleStatus === 'taken' || handleStatus === 'invalid'
                                ? 'Taken'
                                : 'Preview'}
                        </span>
                      </div>
                    )
                  )}

                  <form onSubmit={handleSubmit} className="space-y-2.5 sm:space-y-3">
                    {mode === 'register' && registerStep === 'otp' ? (
                      <div className="space-y-4 animate-fade-in">
                        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2.5 min-w-0">
                              <MailCheck className="h-4 w-4 text-[#0A0A0E] shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-[#0A0A0E]">
                                  Verify your email address
                                </p>
                                <p className="text-xs font-mono text-zinc-700 truncate mt-0.5">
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
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0A0A0E] underline hover:text-zinc-600 shrink-0 cursor-pointer"
                            >
                              <ArrowLeft className="h-3.5 w-3.5" />
                              <span>Edit</span>
                            </button>
                          </div>
                          {otpInfo && <p className="text-[11px] text-zinc-600">{otpInfo}</p>}
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <label
                              htmlFor="auth-otp"
                              className="block text-xs font-semibold text-[#0A0A0E]"
                            >
                              6-digit verification code
                            </label>
                            <span
                              className={`text-[11px] font-mono tabular-nums ${
                                otpExpired ? 'text-rose-600 font-semibold' : 'text-zinc-500'
                              }`}
                            >
                              {otpExpired ? 'Expired' : formatCountdown(expiresSecondsLeft)}
                            </span>
                          </div>
                          <OtpInput id="auth-otp" value={otp} onChange={setOtp} tone="light" />
                        </div>

                        <div className="flex items-center justify-between text-xs">
                          <span className="text-zinc-500">Didn&apos;t receive the email?</span>
                          <button
                            type="button"
                            disabled={resending || resendSecondsLeft > 0}
                            onClick={handleResendOtp}
                            className="font-semibold text-[#0A0A0E] underline hover:text-zinc-600 disabled:text-zinc-400 disabled:no-underline disabled:cursor-not-allowed transition cursor-pointer"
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
                              <div className="flex items-center justify-between mb-1">
                                <label
                                  htmlFor="auth-handle"
                                  className="block text-xs font-semibold text-[#0A0A0E]"
                                >
                                  Handle
                                </label>
                                <span className="text-[11px] font-mono text-zinc-400">
                                  a-z, 0-9, _
                                </span>
                              </div>
                              <div className="relative">
                                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 font-mono text-sm font-medium">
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
                                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                                  )}
                                  {(handleStatus === 'taken' || handleStatus === 'invalid') && (
                                    <XCircle className="h-4 w-4 text-rose-500" />
                                  )}
                                </span>
                              </div>
                              {handleHint && (
                                <p
                                  className={`mt-1 text-xs ${
                                    handleStatus === 'available'
                                      ? 'text-emerald-600'
                                      : handleStatus === 'checking'
                                        ? 'text-zinc-500'
                                        : 'text-rose-600'
                                  }`}
                                >
                                  {handleHint}
                                </p>
                              )}
                            </div>

                            <div>
                              <label
                                htmlFor="auth-display-name"
                                className="block text-xs font-semibold text-[#0A0A0E] mb-1"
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
                          <div className="flex items-center justify-between mb-1">
                            <label
                              htmlFor="auth-email"
                              className="block text-xs font-semibold text-[#0A0A0E]"
                            >
                              Email
                            </label>
                            {mode === 'register' && (
                              <span className="text-[11px] font-mono text-zinc-400">
                                6-digit code · 5m
                              </span>
                            )}
                          </div>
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
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label
                              htmlFor="auth-password"
                              className="block text-xs font-semibold text-[#0A0A0E]"
                            >
                              Password
                            </label>
                            {mode === 'login' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setError(null);
                                  setSuccessNotice(null);
                                  setShowForgotPassword(true);
                                }}
                                className="text-xs font-semibold text-zinc-600 hover:text-[#0A0A0E] underline transition cursor-pointer"
                              >
                                Forgot password?
                              </button>
                            ) : (
                              <span className="text-[11px] font-mono text-zinc-400">
                                min 6 chars
                              </span>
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
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-zinc-400 hover:text-[#0A0A0E] transition cursor-pointer"
                            >
                              {showPassword ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        </div>
                      </>
                    )}

                    {successNotice && (
                      <div
                        role="status"
                        className="flex items-start gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-800"
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
                        <span>{successNotice}</span>
                      </div>
                    )}

                    {error && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700"
                      >
                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-500" />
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
                      className="group w-full flex items-center justify-center gap-2 rounded-xl bg-[#0A0A0E] hover:bg-zinc-800 active:scale-[0.985] disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition cursor-pointer"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>
                            {mode === 'login'
                              ? 'Logging in...'
                              : registerStep === 'details'
                                ? 'Sending code...'
                                : 'Verifying & creating account...'}
                          </span>
                        </>
                      ) : (
                        <>
                          <span>
                            {mode === 'login'
                              ? 'Log in'
                              : registerStep === 'details'
                                ? 'Send verification code'
                                : 'Verify & Create account'}
                          </span>
                          <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                        </>
                      )}
                    </button>
                  </form>

                  <p className="mt-3 text-center text-[11px] text-zinc-500">
                    Need help? Contact{' '}
                    <a
                      href="mailto:offdropdev@gmail.com?subject=OffDrop%20Support"
                      className="font-mono font-medium text-[#0A0A0E] underline hover:text-zinc-600"
                    >
                      offdropdev@gmail.com
                    </a>
                  </p>
                </>
              )}
            </div>
          </div>
          </div>
        </div>
      )}
    </div>
  );
}
