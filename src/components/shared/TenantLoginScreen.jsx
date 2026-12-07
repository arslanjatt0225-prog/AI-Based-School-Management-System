'use client';

import { useState, useEffect } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  GraduationCap,
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  ShieldCheck,
  KeyRound,
  Loader2,
  Sun,
  Moon,
  Phone,
  MessageCircle,
} from 'lucide-react';
import { useSchoolData } from '../../context/SchoolDataContext';
import { SchoolLogo, hasCustomSchoolLogo } from './SchoolLogo';
import { apiRequest } from '../../services/apiClient';
import { DEFAULT_SCHOOL_THEME } from '../../lib/theme';
import { useThemeMode } from '../../hooks/useThemeMode';
import { MAIN_ADMIN_CONTACT } from '../../lib/subscriptionUtils';
import { saveSplashBranding } from '../../lib/splashCache';

const PRIMARY_MAIN_ADMIN_EMAIL = 'arslanjatt0225@gmail.com';

function evaluatePasswordStrength(password) {
  if (!password) return { score: 0, label: '', barColor: 'bg-slate-200', textColor: 'text-slate-500' };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  if (score <= 1) return { score: 1, label: 'Weak', barColor: 'bg-rose-500', textColor: 'text-rose-600' };
  if (score === 2) return { score: 2, label: 'Fair', barColor: 'bg-amber-500', textColor: 'text-amber-600' };
  if (score === 3) return { score: 3, label: 'Good', barColor: 'bg-blue-500', textColor: 'text-blue-600' };
  return { score: 4, label: 'Strong', barColor: 'bg-emerald-500', textColor: 'text-emerald-600' };
}

export const TenantLoginScreen = ({ onSignIn }) => {
  const { loginWithPassword, claimAdminPassword } = useSchoolData();
  const { colorMode, toggleColorMode } = useThemeMode();

  // Strictly login, forgot-password, reset-password, or first-run Main Admin setup (NO public signup!)
  const [authView, setAuthView] = useState('login');
  const [isLoading, setIsLoading] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [authSuccess, setAuthSuccess] = useState(null);

  // Login fields
  const [loginEmail, setLoginEmail] = useState(() => {
    try {
      return localStorage.getItem('schoolpro_remembered_email') || '';
    } catch {
      return '';
    }
  });
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // First-run Main Admin password setup (only available when Main Admin has no password configured yet)
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [showSetupPwd, setShowSetupPwd] = useState(false);

  // Forgot / Reset password
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  // Optional dynamic branding ONLY when launched with explicit ?portal=main-admin or ?schoolId= (installed PWA)
  const [pwaSchoolBranding, setPwaSchoolBranding] = useState(null);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const portal = String(params.get('portal') || '').trim().toLowerCase();
    const sid = String(params.get('schoolId') || '').trim();
    const isMainAdminLaunch = portal === 'main-admin';
    const isSchoolLaunch = !isMainAdminLaunch && sid && /^[a-zA-Z0-9_-]{1,64}$/.test(sid);
    if (!isMainAdminLaunch && !isSchoolLaunch) return;

    const endpoint = isMainAdminLaunch
      ? '/api/public/school-branding?portal=main-admin'
      : `/api/public/school-branding?schoolId=${encodeURIComponent(sid)}`;

    let cancelled = false;
    fetch(endpoint, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!cancelled && json?.success && json.branding) {
          const b = json.branding;
          setPwaSchoolBranding(b);
          saveSplashBranding(b, { setAsActive: false });
          const v = b.brandingVersion || b.logoVersion || '';
          const vQuery = v ? `?v=${encodeURIComponent(v)}` : '';
          document.querySelectorAll('link[rel="manifest"]').forEach((n) => n.remove());
          const link = document.createElement('link');
          link.rel = 'manifest';
          link.setAttribute('crossorigin', 'use-credentials');
          link.href = isMainAdminLaunch
            ? `/api/pwa/manifest/main-admin${vQuery}`
            : `/api/pwa/manifest/${encodeURIComponent(b.id)}${vQuery}`;
          document.head.appendChild(link);

          const effectiveIconUrl = isMainAdminLaunch ? b.logoUrl : (b.mobileAppLogoUrl || b.logoUrl);
          if (effectiveIconUrl) {
            const rawVer = b.iconVersion || (isMainAdminLaunch ? b.logoVersion : (b.mobileAppLogoVersion || b.logoVersion));
            const lv = rawVer ? `&v=${encodeURIComponent(rawVer)}` : '';
            const idParam = isMainAdminLaunch
              ? 'portal=main-admin'
              : `schoolId=${encodeURIComponent(b.id)}`;
            document.querySelectorAll('link[rel="icon"]').forEach((n) => n.remove());
            const iconLink = document.createElement('link');
            iconLink.rel = 'icon';
            iconLink.type = 'image/png';
            iconLink.sizes = '192x192';
            iconLink.href = `/api/pwa/icon?${idParam}&size=192&purpose=any${lv}`;
            document.head.appendChild(iconLink);

            document.querySelectorAll('link[rel="apple-touch-icon"]').forEach((n) => n.remove());
            const appleLink = document.createElement('link');
            appleLink.rel = 'apple-touch-icon';
            appleLink.sizes = '180x180';
            appleLink.href = `/api/pwa/icon?${idParam}&size=180&purpose=any${lv}`;
            document.head.appendChild(appleLink);
          }

          if (b.appShortName) {
            const appleMeta = document.querySelector('meta[name="apple-mobile-web-app-title"]');
            if (appleMeta) appleMeta.setAttribute('content', b.appShortName);
            const appMeta = document.querySelector('meta[name="application-name"]');
            if (appMeta) appMeta.setAttribute('content', b.appShortName);
          }
          if (b.name) {
            document.title = isMainAdminLaunch
              ? b.name
              : b.appShortName
                ? `${b.name} (${b.appShortName})`
                : b.name;
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const primary = pwaSchoolBranding?.primaryColor || DEFAULT_SCHOOL_THEME.primaryColor;
  const accent = pwaSchoolBranding?.accentColor || DEFAULT_SCHOOL_THEME.accentColor;
  const headerBrandName = pwaSchoolBranding?.name || 'SchoolPro';
  const headerBrandSub = pwaSchoolBranding?.campusName
    ? `${pwaSchoolBranding.campusName} · Official Portal`
    : 'School Management SaaS Platform';

  const switchView = (next) => {
    setAuthError(null);
    setAuthSuccess(null);
    setAuthView(next);
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);

    const trimmedEmail = loginEmail.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setAuthError('Please enter a valid account email address.');
      return;
    }
    if (!loginPassword) {
      setAuthError('Please enter your password.');
      return;
    }

    setIsLoading(true);
    try {
      if (rememberMe) localStorage.setItem('schoolpro_remembered_email', trimmedEmail);
      else localStorage.removeItem('schoolpro_remembered_email');
    } catch {}

    const res = await loginWithPassword({
      email: trimmedEmail,
      password: loginPassword,
      rememberMe,
    });
    setIsLoading(false);

    if (!res.success) {
      if (res.code === 'ADMIN_SETUP_REQUIRED' && trimmedEmail === PRIMARY_MAIN_ADMIN_EMAIL) {
        setAuthView('setup-admin');
        setAuthError(null);
        setAuthSuccess('Set your initial Main Admin password below to secure the platform.');
        return;
      }
      setAuthError(res.error || 'Invalid email or password.');
      return;
    }

    onSignIn(res.user);
  };

  const handleFirstRunSetup = async (e) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);

    if (setupPassword.length < 8) {
      setAuthError('Main Admin password must be at least 8 characters long.');
      return;
    }
    if (setupPassword !== setupConfirm) {
      setAuthError('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    const res = await claimAdminPassword({
      email: PRIMARY_MAIN_ADMIN_EMAIL,
      fullName: 'Main Admin',
      password: setupPassword,
    });
    setIsLoading(false);

    if (!res.success) {
      setAuthError(res.error || 'Failed to complete Main Admin setup.');
      return;
    }

    onSignIn(res.user);
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);
    const trimmed = forgotEmail.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setAuthError('Please enter a valid email address.');
      return;
    }

    setIsLoading(true);
    const res = await apiRequest('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: trimmed }),
    });
    setIsLoading(false);

    if (!res.ok) {
      setAuthError(res.error || 'Unable to process password reset request.');
      return;
    }

    setAuthSuccess(
      res.data?.message ||
        'If an active account matches that email, a password reset verification token has been issued.'
    );
    setAuthView('reset');
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);

    if (!resetToken.trim()) {
      setAuthError('Enter the verification token sent to your email.');
      return;
    }
    if (newPassword.length < 8) {
      setAuthError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setAuthError('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    const res = await apiRequest('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({
        email: forgotEmail.trim().toLowerCase(),
        token: resetToken.trim(),
        newPassword,
      }),
    });
    setIsLoading(false);

    if (!res.ok) {
      setAuthError(res.error || 'Invalid or expired reset token.');
      return;
    }

    setLoginEmail(forgotEmail.trim().toLowerCase());
    setLoginPassword('');
    setResetToken('');
    setNewPassword('');
    setConfirmNewPassword('');
    setAuthView('login');
    setAuthSuccess('Password updated successfully. Please sign in with your new password.');
  };

  const setupStrength = evaluatePasswordStrength(setupPassword);
  const resetStrength = evaluatePasswordStrength(newPassword);

  return (
    <div className="min-h-dvh flex flex-col justify-between bg-[#F3F6FC] dark:bg-[#0B0D19] text-[#14182E] dark:text-[#F1F5F9] transition-colors duration-200 relative overflow-hidden">
      {/* Subtle Ambient Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -left-24 w-96 h-96 rounded-full opacity-20 dark:opacity-15 blur-3xl"
        style={{ backgroundColor: primary }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -right-24 w-96 h-96 rounded-full opacity-20 dark:opacity-15 blur-3xl"
        style={{ backgroundColor: accent }}
      />

      {/* Top Bar */}
      <header className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          {pwaSchoolBranding ? (
            <SchoolLogo
              school={pwaSchoolBranding}
              logoUrl={pwaSchoolBranding.mobileAppLogoUrl || pwaSchoolBranding.logoUrl}
              logoShape={pwaSchoolBranding.mobileAppLogoUrl ? pwaSchoolBranding.mobileAppLogoShape : pwaSchoolBranding.logoShape}
              size="md"
              className="border border-[#E2E8F0] dark:border-[#262C47] shadow-sm"
            />
          ) : (
            <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] flex items-center justify-center shadow-sm p-1.5">
              <img
                src="/logo/schoolpro-logo.svg"
                alt="SchoolPro"
                className="w-full h-full object-contain"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            </div>
          )}
          <div>
            <p className="font-extrabold text-sm sm:text-base tracking-tight leading-tight">
              {headerBrandName}
            </p>
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              {headerBrandSub}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleColorMode}
          aria-label="Toggle color mode"
          className="w-9 h-9 rounded-xl border border-[#E2E8F0] dark:border-[#262C47] bg-white/90 dark:bg-[#141729]/90 flex items-center justify-center text-[#475569] dark:text-[#CBD5E1] hover:text-indigo-600 dark:hover:text-indigo-300 transition cursor-pointer shadow-xs"
        >
          {colorMode === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      {/* Main Centered Login Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] rounded-2xl shadow-xl overflow-hidden">
          <div
            className="h-1.5 w-full"
            style={{ background: `linear-gradient(90deg, ${primary} 0%, ${accent} 100%)` }}
          />

          <div className="p-6 sm:p-8 space-y-5">
            {/* Heading */}
            <div className="space-y-1.5 text-center">
              {authView === 'login' && pwaSchoolBranding && hasCustomSchoolLogo(pwaSchoolBranding.mobileAppLogoUrl || pwaSchoolBranding.logoUrl) ? (
                <SchoolLogo
                  school={pwaSchoolBranding}
                  logoUrl={pwaSchoolBranding.mobileAppLogoUrl || pwaSchoolBranding.logoUrl}
                  logoShape={pwaSchoolBranding.mobileAppLogoUrl ? pwaSchoolBranding.mobileAppLogoShape : pwaSchoolBranding.logoShape}
                  size="lg"
                  className="mx-auto mb-2 border border-[#E2E8F0] dark:border-[#262C47] shadow-md"
                />
              ) : (
                <div
                  className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center text-white shadow-md mb-2"
                  style={{ background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }}
                >
                  {authView === 'login' ? (
                    <GraduationCap className="w-6 h-6" />
                  ) : authView === 'setup-admin' ? (
                    <ShieldCheck className="w-6 h-6" />
                  ) : (
                    <KeyRound className="w-6 h-6" />
                  )}
                </div>
              )}
              <h1 className="text-xl font-extrabold tracking-tight">
                {authView === 'login' && 'Sign In to Your Portal'}
                {authView === 'setup-admin' && 'Main Admin Initial Setup'}
                {authView === 'forgot' && 'Reset Your Password'}
                {authView === 'reset' && 'Enter Verification Token'}
              </h1>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                {authView === 'login' &&
                  'Enter the email and password assigned to your account. You will be redirected to your role dashboard automatically.'}
                {authView === 'setup-admin' &&
                  'Set your initial password to lock and secure the primary Main Admin account.'}
                {authView === 'forgot' &&
                  'Enter your registered email address to request a one-time password reset token.'}
                {authView === 'reset' &&
                  'Enter your email, one-time verification token, and choose a strong new password.'}
              </p>
            </div>

            {/* Alerts */}
            {authError && (
              <div
                role="alert"
                className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}
            {authSuccess && (
              <div
                role="status"
                className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authSuccess}</span>
              </div>
            )}

            {/* VIEW 1: LOGIN */}
            {authView === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-semibold mb-1.5 text-[#14182E] dark:text-[#E2E8F0]"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="name@school.edu.pk"
                      className="w-full h-11 pl-10 pr-3 rounded-xl text-sm bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-semibold text-[#14182E] dark:text-[#E2E8F0]"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotEmail(loginEmail);
                        switchView('forgot');
                      }}
                      className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-password"
                      type={showLoginPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full h-11 pl-10 pr-10 rounded-xl text-sm bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((v) => !v)}
                      aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#14182E] dark:hover:text-white cursor-pointer"
                    >
                      {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-[#475569] dark:text-[#CBD5E1] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-[#CBD5E1] text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Keep me signed in on this device</span>
                </label>

                <button
                  type="submit"
                  disabled={isLoading}
                  style={{ background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }}
                  className="w-full h-11 rounded-xl text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/25 hover:brightness-105 disabled:opacity-70 transition cursor-pointer"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Signing In...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                {/* Authorized Roles Note */}
                <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#262C47] space-y-2.5 text-center">
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                    Authorized access for <strong>Main Admin</strong>, <strong>School Admin</strong>,{' '}
                    <strong>Principal</strong>, <strong>Teacher</strong>, and <strong>Parent</strong> accounts.
                    Public registration is disabled.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] font-semibold">
                    <a
                      href={`tel:${MAIN_ADMIN_CONTACT.phone}`}
                      className="inline-flex items-center gap-1 text-[#475569] dark:text-[#CBD5E1] hover:text-indigo-600"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Support: {MAIN_ADMIN_CONTACT.phone}</span>
                    </a>
                    <a
                      href={MAIN_ADMIN_CONTACT.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 hover:underline"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  </div>
                </div>
              </form>
            )}

            {/* VIEW 2: FIRST-RUN MAIN ADMIN SETUP */}
            {authView === 'setup-admin' && (
              <form onSubmit={handleFirstRunSetup} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Authorized Main Admin Email</label>
                  <input
                    type="email"
                    readOnly
                    value={PRIMARY_MAIN_ADMIN_EMAIL}
                    className="w-full h-11 px-3 rounded-xl text-sm font-mono bg-[#F1F5F9] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] text-[#475569] dark:text-[#CBD5E1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Initial Password (min 8 characters) *
                  </label>
                  <div className="relative">
                    <input
                      type={showSetupPwd ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={setupPassword}
                      onChange={(e) => setSetupPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className="w-full h-11 px-3 pr-10 rounded-xl text-sm bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSetupPwd((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] cursor-pointer"
                    >
                      {showSetupPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {setupPassword && (
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          className={`h-full transition-all ${setupStrength.barColor}`}
                          style={{ width: `${(setupStrength.score / 4) * 100}%` }}
                        />
                      </div>
                      <span className={`text-[10px] font-bold ${setupStrength.textColor}`}>
                        {setupStrength.label}
                      </span>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Confirm Password *</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={setupConfirm}
                    onChange={(e) => setSetupConfirm(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full h-11 px-3 rounded-xl text-sm bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoading}
                  style={{ background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }}
                  className="w-full h-11 rounded-xl text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-70"
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  <span>{isLoading ? 'Securing Account...' : 'Set Main Admin Password & Sign In'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchView('login')}
                  className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#14182E] dark:hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </button>
              </form>
            )}

            {/* VIEW 3: FORGOT PASSWORD */}
            {authView === 'forgot' && (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Registered Email Address *</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="name@school.edu.pk"
                      className="w-full h-11 pl-10 pr-3 rounded-xl text-sm bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={isLoading}
                  style={{ background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }}
                  className="w-full h-11 rounded-xl text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                  <span>{isLoading ? 'Sending...' : 'Request Reset Token'}</span>
                </button>
                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => switchView('login')}
                    className="inline-flex items-center gap-1 text-[#64748B] hover:text-[#14182E] dark:hover:text-white font-semibold cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Sign In</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchView('reset')}
                    className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline cursor-pointer"
                  >
                    Already have a token?
                  </button>
                </div>
              </form>
            )}

            {/* VIEW 4: RESET PASSWORD WITH TOKEN */}
            {authView === 'reset' && (
              <form onSubmit={handleResetSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold mb-1">Account Email *</label>
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="name@school.edu.pk"
                    className="w-full h-10 px-3 rounded-xl text-sm bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Reset Verification Token *</label>
                  <input
                    type="text"
                    required
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    placeholder="Paste your one-time token"
                    className="w-full h-10 px-3 rounded-xl text-sm font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">New Password (min 8 chars) *</label>
                  <div className="relative">
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new strong password"
                      className="w-full h-10 px-3 pr-10 rounded-xl text-sm bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] cursor-pointer"
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {newPassword && (
                    <div className="mt-1 flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          className={`h-full transition-all ${resetStrength.barColor}`}
                          style={{ width: `${(resetStrength.score / 4) * 100}%` }}
                        />
                      </div>
                      <span className={`text-[10px] font-bold ${resetStrength.textColor}`}>
                        {resetStrength.label}
                      </span>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Confirm New Password *</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full h-10 px-3 rounded-xl text-sm bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoading}
                  style={{ background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }}
                  className="w-full h-11 rounded-xl text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  <span>{isLoading ? 'Updating Password...' : 'Reset Password'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchView('login')}
                  className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#14182E] dark:hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 py-4 px-4 text-center text-[11px] text-[#64748B] dark:text-[#94A3B8]">
        &copy; {new Date().getFullYear()} Al Miftah Academy Cloud ERP · Secured by HTTP-only JWT &amp; bcrypt
      </footer>
    </div>
  );
};

export default TenantLoginScreen;
