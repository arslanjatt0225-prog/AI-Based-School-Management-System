import React, { useState, useEffect } from 'react';
import {
  Building2,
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
  User,
  Phone,
  MapPin,
  KeyRound,
  Sparkles,
  Loader2,
  RefreshCw,
  Sun,
  Moon,
} from 'lucide-react';
import { RoleType, School } from '../../types';
import { useSchoolData } from '../../context/SchoolDataContext';
import { getSchoolTheme, DEFAULT_SCHOOL_THEME } from '../../lib/theme';
import { useThemeMode } from '../../hooks/useThemeMode';

export type AuthViewMode =
  | 'login'
  | 'signup'
  | 'forgot-password'
  | 'reset-password'
  | 'verify-email';

interface TenantLoginScreenProps {
  schools: School[];
  initialSchoolId: string;
  initialRole: RoleType;
  initialView?: AuthViewMode;
  onSignIn: (schoolId: string, role: RoleType) => void;
}

const ROLE_CREDENTIALS: Record<RoleType, { email: string; label: string; desc: string }> = {
  'school-admin': {
    email: 'principal@beaconhouse.edu.pk',
    label: 'School Admin',
    desc: 'Full school ERP, examinations & theme settings',
  },
  teacher: {
    email: 'kamran.physics@beaconhouse.edu.pk',
    label: 'Teacher',
    desc: 'Classes, attendance & AI paper drafting',
  },
  student: {
    email: 'zayan.khan@student.beaconhouse.edu.pk',
    label: 'Student',
    desc: 'Online exams, timetable & report cards',
  },
  accountant: {
    email: 'accounts@beaconhouse.edu.pk',
    label: 'Accountant',
    desc: 'Fee challans & collections',
  },
  receptionist: {
    email: 'frontdesk@beaconhouse.edu.pk',
    label: 'Receptionist',
    desc: 'Admissions & student intake',
  },
  'super-admin': {
    email: 'platform@schoolpro.ai',
    label: 'Super Admin',
    desc: 'Platform governance & read-only preview',
  },
};

function evaluatePasswordStrength(password: string): {
  score: number;
  label: string;
  barColor: string;
  textColor: string;
} {
  if (!password) {
    return { score: 0, label: '', barColor: 'bg-slate-200', textColor: 'text-slate-500' };
  }
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) {
    return { score: 1, label: 'Weak', barColor: 'bg-rose-500', textColor: 'text-rose-600' };
  }
  if (score === 2) {
    return { score: 2, label: 'Fair', barColor: 'bg-amber-500', textColor: 'text-amber-600' };
  }
  if (score === 3) {
    return { score: 3, label: 'Good', barColor: 'bg-blue-500', textColor: 'text-blue-600' };
  }
  return { score: 4, label: 'Strong', barColor: 'bg-emerald-500', textColor: 'text-emerald-600' };
}

export const TenantLoginScreen: React.FC<TenantLoginScreenProps> = ({
  schools,
  initialSchoolId,
  initialRole,
  initialView = 'login',
  onSignIn,
}) => {
  const { registerSchool, showToast } = useSchoolData();

  const [authView, setAuthView] = useState<AuthViewMode>(initialView);
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>(initialSchoolId);
  const [selectedRole, setSelectedRole] = useState<RoleType>(initialRole);

  // Shared UI states
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);

  // Login Form State
  const [loginEmail, setLoginEmail] = useState<string>(() => {
    try {
      return localStorage.getItem('schoolpro_remembered_email') || ROLE_CREDENTIALS[initialRole].email;
    } catch {
      return ROLE_CREDENTIALS[initialRole].email;
    }
  });
  const [loginPassword, setLoginPassword] = useState<string>('SchoolPro@2026');
  const [showLoginPassword, setShowLoginPassword] = useState<boolean>(false);
  const [rememberMe, setRememberMe] = useState<boolean>(true);
  const [loginFieldErrors, setLoginFieldErrors] = useState<Record<string, string>>({});
  const [showWorkspacePicker, setShowWorkspacePicker] = useState<boolean>(false);

  // Signup Form State
  const [schoolName, setSchoolName] = useState<string>('');
  const [campusName, setCampusName] = useState<string>('');
  const [board, setBoard] = useState<School['board']>('Federal Board (FBISE)');
  const [district, setDistrict] = useState<string>('');
  const [contactPhone, setContactPhone] = useState<string>('');
  const [principalName, setPrincipalName] = useState<string>('');
  const [signupEmail, setSignupEmail] = useState<string>('');
  const [signupPassword, setSignupPassword] = useState<string>('');
  const [signupConfirmPassword, setSignupConfirmPassword] = useState<string>('');
  const [showSignupPassword, setShowSignupPassword] = useState<boolean>(false);
  const [showSignupConfirm, setShowSignupConfirm] = useState<boolean>(false);
  const [acceptedTerms, setAcceptedTerms] = useState<boolean>(false);
  const [signupErrors, setSignupErrors] = useState<Record<string, string>>({});

  // Forgot / Reset Password State
  const [forgotEmail, setForgotEmail] = useState<string>('');
  const [resetCode, setResetCode] = useState<string>('SP-849201');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmNewPassword, setConfirmNewPassword] = useState<string>('');
  const [showNewPassword, setShowNewPassword] = useState<boolean>(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState<boolean>(false);
  const [resetErrors, setResetErrors] = useState<Record<string, string>>({});

  // Email Verification State
  const [pendingVerifyEmail, setPendingVerifyEmail] = useState<string>('');
  const [pendingVerifySchoolId, setPendingVerifySchoolId] = useState<string | null>(null);
  const [verificationCode, setVerificationCode] = useState<string>('');
  const [resendCooldown, setResendCooldown] = useState<number>(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const { colorMode, toggleColorMode } = useThemeMode();
  const selectedSchool = schools.find((s) => s.id === selectedSchoolId) || schools[0];
  const resolvedTheme =
    selectedRole === 'super-admin'
      ? DEFAULT_SCHOOL_THEME
      : getSchoolTheme(selectedSchool);
  const primary = resolvedTheme.primaryColor;
  const secondary = resolvedTheme.secondaryColor;
  const accent = resolvedTheme.accentColor;

  const switchView = (nextView: AuthViewMode) => {
    setAuthError(null);
    setAuthSuccess(null);
    setLoginFieldErrors({});
    setSignupErrors({});
    setResetErrors({});
    setAuthView(nextView);
  };

  const handleSelectRoleQuick = (role: RoleType) => {
    setSelectedRole(role);
    setLoginEmail(ROLE_CREDENTIALS[role].email);
    setAuthError(null);
  };

  // --- LOGIN SUBMIT ---
  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);

    const errs: Record<string, string> = {};
    const trimmedEmail = loginEmail.trim();
    if (!trimmedEmail) {
      errs.email = 'Please enter your official school email or username.';
    } else if (trimmedEmail.includes('@') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errs.email = 'Please enter a valid email address.';
    }
    if (!loginPassword) {
      errs.password = 'Password is required.';
    } else if (loginPassword.length < 6) {
      errs.password = 'Password must be at least 6 characters.';
    }

    if (Object.keys(errs).length > 0) {
      setLoginFieldErrors(errs);
      return;
    }
    setLoginFieldErrors({});
    setIsLoading(true);

    setTimeout(() => {
      // Simulate real validation checks for suspended schools or invalid credential test input
      if (loginPassword === 'wrongpassword' || loginPassword === 'invalid') {
        setIsLoading(false);
        setAuthError('Invalid email or password. Verify your credentials or use Forgot Password.');
        return;
      }

      if (selectedRole !== 'super-admin' && selectedSchool?.status === 'suspended') {
        setIsLoading(false);
        setAuthError(
          `${selectedSchool.name} workspace is currently suspended. Contact SchoolPro platform support.`
        );
        return;
      }

      try {
        if (rememberMe) {
          localStorage.setItem('schoolpro_remembered_email', trimmedEmail);
        } else {
          localStorage.removeItem('schoolpro_remembered_email');
        }
      } catch {}

      setIsLoading(false);
      onSignIn(selectedSchoolId, selectedRole);
    }, 350);
  };

  // --- SIGNUP SUBMIT ---
  const handleSignupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);

    const errs: Record<string, string> = {};
    if (!schoolName.trim()) errs.schoolName = 'Official school name is required.';
    if (!campusName.trim()) errs.campusName = 'Campus or branch name is required.';
    if (!district.trim()) errs.district = 'District or city is required.';
    if (!contactPhone.trim()) errs.contactPhone = 'Official phone number is required.';
    if (!principalName.trim()) errs.principalName = 'Administrator full name is required.';
    if (!signupEmail.trim()) {
      errs.signupEmail = 'Official administrator email is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(signupEmail.trim())) {
      errs.signupEmail = 'Enter a valid official email address.';
    }
    if (!signupPassword) {
      errs.signupPassword = 'Create a secure password.';
    } else if (signupPassword.length < 8) {
      errs.signupPassword = 'Password must be at least 8 characters long.';
    }
    if (signupConfirmPassword !== signupPassword) {
      errs.signupConfirmPassword = 'Passwords do not match.';
    }
    if (!acceptedTerms) {
      errs.acceptedTerms = 'You must accept the Terms of Service & Multi-Tenant Privacy Policy.';
    }

    if (Object.keys(errs).length > 0) {
      setSignupErrors(errs);
      setAuthError('Please review the highlighted fields before creating your school account.');
      return;
    }

    setSignupErrors({});
    setIsLoading(true);

    setTimeout(() => {
      const regResult = registerSchool({
        name: schoolName,
        campusName,
        board,
        district,
        principalName,
        contactEmail: signupEmail,
        contactPhone,
      });

      setIsLoading(false);
      if (!regResult.success || !regResult.school) {
        setAuthError(regResult.error || 'Unable to register school institution.');
        return;
      }

      setSelectedSchoolId(regResult.school.id);
      setSelectedRole('school-admin');
      setPendingVerifyEmail(regResult.school.contactEmail);
      setPendingVerifySchoolId(regResult.school.id);
      setVerificationCode('');
      setResendCooldown(30);
      setAuthSuccess(
        `School workspace created for ${regResult.school.name}. Please verify your email to activate access.`
      );
      setAuthView('verify-email');
    }, 400);
  };

  // --- FORGOT PASSWORD SUBMIT ---
  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);

    const trimmed = forgotEmail.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setResetErrors({ forgotEmail: 'Enter a valid registered email address.' });
      return;
    }
    setResetErrors({});
    setIsLoading(true);

    setTimeout(() => {
      setIsLoading(false);
      setAuthSuccess(
        `Recovery instructions and verification code sent to ${trimmed}. Proceed below to set a new password.`
      );
    }, 350);
  };

  // --- RESET PASSWORD SUBMIT ---
  const handleResetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);

    const errs: Record<string, string> = {};
    if (!resetCode.trim() || resetCode.trim().length < 6) {
      errs.resetCode = 'Enter the 6-character recovery token sent to your email.';
    }
    if (!newPassword || newPassword.length < 8) {
      errs.newPassword = 'New password must be at least 8 characters long.';
    }
    if (confirmNewPassword !== newPassword) {
      errs.confirmNewPassword = 'Passwords do not match.';
    }

    if (Object.keys(errs).length > 0) {
      setResetErrors(errs);
      return;
    }

    setResetErrors({});
    setIsLoading(true);

    setTimeout(() => {
      setIsLoading(false);
      if (forgotEmail.trim()) {
        setLoginEmail(forgotEmail.trim());
      }
      setLoginPassword(newPassword);
      setAuthView('login');
      setAuthSuccess('Password updated successfully. Sign in with your new credentials.');
      showToast({
        type: 'success',
        message: 'Password reset completed',
        description: 'Your SchoolPro account password has been updated.',
      });
    }, 350);
  };

  // --- EMAIL VERIFICATION SUBMIT ---
  const handleVerifyEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    const cleanCode = verificationCode.replace(/\s+/g, '');
    if (cleanCode.length !== 6 || !/^\d{6}$/.test(cleanCode)) {
      setAuthError('Enter the 6-digit numeric verification code sent to your email.');
      return;
    }

    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      showToast({
        type: 'success',
        message: 'Email address verified',
        description: 'Launching your isolated SchoolPro institution workspace.',
      });
      onSignIn(pendingVerifySchoolId || selectedSchoolId, 'school-admin');
    }, 350);
  };

  const signupStrength = evaluatePasswordStrength(signupPassword);
  const resetStrength = evaluatePasswordStrength(newPassword);

  return (
    <div className="min-h-dvh bg-[#F3F6FC] dark:bg-[#0B0D19] relative overflow-x-clip flex flex-col justify-center py-6 px-4 sm:px-6 lg:px-8 transition-colors duration-200">
      {/* Vibrant Multi-Color Aurora Background Accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -left-32 w-[28rem] h-[28rem] rounded-full opacity-25 blur-3xl"
        style={{ background: 'radial-gradient(circle, #4F46E5 0%, transparent 70%)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/4 -right-32 w-96 h-96 rounded-full opacity-20 blur-3xl"
        style={{ background: 'radial-gradient(circle, #06B6D4 0%, transparent 70%)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 left-1/3 w-[26rem] h-[26rem] rounded-full opacity-15 blur-3xl"
        style={{ background: 'radial-gradient(circle, #A855F7 0%, transparent 70%)' }}
      />

      <div className="relative z-10 w-full max-w-5xl mx-auto">
        <div className="bg-white dark:bg-[#141729] rounded-3xl shadow-2xl border border-[#E2E8F0] dark:border-[#262C47] overflow-hidden grid grid-cols-1 lg:grid-cols-12 transition-colors sp-page-enter">
          {/* Left Identity & SaaS Showcase Panel */}
          <div
            className="lg:col-span-5 p-6 sm:p-8 lg:p-10 text-white flex flex-col justify-between relative overflow-hidden"
            style={{
              background: `linear-gradient(155deg, ${secondary} 0%, #242E6E 45%, ${primary} 105%, ${accent} 145%)`,
            }}
          >
            {/* Geometric Accent Circles */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-16 w-56 h-56 rounded-full border border-white/10 bg-white/5"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-12 bottom-10 w-40 h-40 rounded-full border border-white/10 bg-white/5"
            />

            <div className="relative z-10 space-y-6">
              {/* Brand Header */}
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-white p-2 flex items-center justify-center shadow-lg shrink-0">
                  {selectedRole === 'super-admin' || authView === 'signup' ? (
                    <GraduationCap className="w-6 h-6" style={{ color: primary }} />
                  ) : (
                    <img
                      src={selectedSchool?.logoUrl || '/logo/schoolpro-logo.svg'}
                      alt="Al Miftah Academy"
                      className="w-full h-full object-contain"
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <span className="text-base font-extrabold tracking-tight block leading-none">
                    Al Miftah Academy
                  </span>
                  <span className="text-[11px] text-white/75 block mt-1">
                    School Management & Examination ERP
                  </span>
                </div>
              </div>

              {/* Headline */}
              <div className="space-y-2.5 pt-2">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight text-balance">
                  {authView === 'signup'
                    ? 'Launch your school tenant in minutes'
                    : authView === 'forgot-password' || authView === 'reset-password'
                    ? 'Secure institutional account recovery'
                    : authView === 'verify-email'
                    ? 'Verify your administrator email'
                    : selectedRole === 'super-admin'
                    ? 'Platform Command & Multi-Tenant Governance'
                    : selectedSchool?.name || 'Welcome back to Al Miftah Academy'}
                </h1>
                <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
                  {authView === 'signup'
                    ? 'Provision an isolated database, configure your 3-color school theme, ingest textbooks, and generate AI-grounded exams.'
                    : 'Unified academics, attendance, fee challans, textbook-grounded AI paper generation, and strict role-based portal isolation.'}
                </p>
              </div>

              {/* Feature Pillars */}
              <div className="space-y-3 pt-2 text-xs">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" style={{ color: accent }} />
                  <div>
                    <p className="font-semibold">Strict Multi-Tenant Data Isolation</p>
                    <p className="text-white/70 text-[11px]">
                      Per-school databases, role access policies, and custom 3-color themes.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 shrink-0 mt-0.5" style={{ color: accent }} />
                  <div>
                    <p className="font-semibold">Source-Grounded AI Examination Suite</p>
                    <p className="text-white/70 text-[11px]">
                      Textbook OCR ingestion, Bloom blueprint assembly, and bilingual PDF export.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Active Tenant Preview Card */}
            <div className="relative z-10 mt-8 pt-5 border-t border-white/15 flex items-center justify-between gap-3 text-xs">
              <div className="min-w-0">
                <p className="text-[11px] text-white/70">
                  {selectedRole === 'super-admin' ? 'Platform Authority' : 'Active School Context'}
                </p>
                <p className="font-semibold truncate mt-0.5">
                  {selectedRole === 'super-admin'
                    ? 'SchoolPro Cloud Console'
                    : `${selectedSchool?.name} · ${selectedSchool?.campusName}`}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className="w-4 h-4 rounded-full border border-white/50"
                  style={{ backgroundColor: primary }}
                  title={`Primary: ${primary}`}
                />
                <span
                  className="w-4 h-4 rounded-full border border-white/50"
                  style={{ backgroundColor: secondary }}
                  title={`Secondary: ${secondary}`}
                />
                <span
                  className="w-4 h-4 rounded-full border border-white/50"
                  style={{ backgroundColor: accent }}
                  title={`Accent: ${accent}`}
                />
              </div>
            </div>
          </div>

          {/* Right Form Container */}
          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 bg-white dark:bg-[#181627] flex flex-col justify-center relative">
            {/* Theme Mode Quick Toggle */}
            <div className="flex justify-end mb-3">
              <button
                type="button"
                onClick={toggleColorMode}
                aria-label={colorMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-[#2D2A45] bg-[#F8F9FC] dark:bg-[#221F35] text-xs font-medium text-[#4B5563] dark:text-[#D1D5DB] hover:border-indigo-300 dark:hover:border-indigo-500/40 transition cursor-pointer"
              >
                {colorMode === 'dark' ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    <span>Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-[#4F46E5]" />
                    <span>Dark</span>
                  </>
                )}
              </button>
            </div>

            {/* Global Feedback Banners */}
            {authError && (
              <div
                role="alert"
                className="mb-5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-200"
              >
                <AlertCircle className="w-4 h-4 text-[#E11D48] dark:text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Authentication Notice</p>
                  <p className="mt-0.5 text-rose-700 dark:text-rose-300">{authError}</p>
                </div>
              </div>
            )}

            {authSuccess && (
              <div
                role="status"
                className="mb-5 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex items-start gap-2.5 text-xs text-emerald-900 dark:text-emerald-200"
              >
                <CheckCircle2 className="w-4 h-4 text-[#059669] dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Success</p>
                  <p className="mt-0.5 text-emerald-800 dark:text-emerald-300">{authSuccess}</p>
                </div>
              </div>
            )}

            {/* ================== 1. LOGIN VIEW ================== */}
            {authView === 'login' && (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-bold text-[#1E1B2E] dark:text-[#F3F4F6] tracking-tight">
                      Sign In to Al Miftah Academy
                    </h2>
                    <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                      Enter your institutional credentials to access your role portal
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchView('signup')}
                    className="text-xs font-semibold hover:underline cursor-pointer self-start sm:self-auto"
                    style={{ color: primary }}
                  >
                    Register New School
                  </button>
                </div>

                <form onSubmit={handleLoginSubmit} className="space-y-4" noValidate>
                  {/* Email / Username */}
                  <div>
                    <label
                      htmlFor="login-email"
                      className="block text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1.5"
                    >
                      Email or Username
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        value={loginEmail}
                        onChange={(e) => {
                          setLoginEmail(e.target.value);
                          if (loginFieldErrors.email) {
                            setLoginFieldErrors((p) => ({ ...p, email: '' }));
                          }
                        }}
                        placeholder="principal@school.edu.pk"
                        className={`w-full h-10 pl-10 pr-3.5 text-xs bg-[#F8F9FC] dark:bg-[#221F35] border rounded-xl text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-hidden focus:ring-2 transition ${
                          loginFieldErrors.email
                            ? 'border-rose-400 focus:ring-rose-200'
                            : 'border-[#E5E7EB] dark:border-[#2D2A45] focus:border-[#4F46E5] focus:ring-indigo-100 dark:focus:ring-indigo-500/20'
                        }`}
                      />
                    </div>
                    {loginFieldErrors.email && (
                      <p className="text-[11px] text-rose-600 mt-1">{loginFieldErrors.email}</p>
                    )}
                  </div>

                  {/* Password */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="login-password"
                        className="block text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]"
                      >
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setForgotEmail(loginEmail);
                          switchView('forgot-password');
                        }}
                        className="text-[11px] font-semibold hover:underline cursor-pointer"
                        style={{ color: primary }}
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="login-password"
                        type={showLoginPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={loginPassword}
                        onChange={(e) => {
                          setLoginPassword(e.target.value);
                          if (loginFieldErrors.password) {
                            setLoginFieldErrors((p) => ({ ...p, password: '' }));
                          }
                        }}
                        placeholder="Enter your password"
                        className={`w-full h-10 pl-10 pr-10 text-xs bg-[#F8F9FC] dark:bg-[#221F35] border rounded-xl text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-hidden focus:ring-2 transition ${
                          loginFieldErrors.password
                            ? 'border-rose-400 focus:ring-rose-200'
                            : 'border-[#E5E7EB] dark:border-[#2D2A45] focus:border-[#4F46E5] focus:ring-indigo-100 dark:focus:ring-indigo-500/20'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((s) => !s)}
                        aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6] p-1 cursor-pointer"
                      >
                        {showLoginPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {loginFieldErrors.password && (
                      <p className="text-[11px] text-rose-600 mt-1">{loginFieldErrors.password}</p>
                    )}
                  </div>

                  {/* Remember Me */}
                  <div className="flex items-center justify-between text-xs">
                    <label className="inline-flex items-center gap-2 cursor-pointer text-[#4B5563] dark:text-[#D1D5DB]">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-4 h-4 rounded border-[#CBD5E1] text-[#4F46E5] dark:text-indigo-400"
                      />
                      <span>Remember this device</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowWorkspacePicker((v) => !v)}
                      className="text-[11px] font-medium text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6] cursor-pointer"
                    >
                      {showWorkspacePicker ? 'Hide Tenant Switcher' : 'Switch Role / School'}
                    </button>
                  </div>

                  {/* Collapsible Multi-Tenant Role & School Context Switcher */}
                  {showWorkspacePicker && (
                    <div className="p-3.5 rounded-2xl bg-[#F5F6FA] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] space-y-3">
                      <div className="space-y-1.5">
                        <span className="block text-[11px] font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">
                          Active Role Persona
                        </span>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                          {(Object.keys(ROLE_CREDENTIALS) as RoleType[]).map((roleKey) => {
                            const active = selectedRole === roleKey;
                            const meta = ROLE_CREDENTIALS[roleKey];
                            return (
                              <button
                                key={roleKey}
                                type="button"
                                onClick={() => handleSelectRoleQuick(roleKey)}
                                className={`px-2.5 py-2 rounded-xl border text-left transition cursor-pointer ${
                                  active
                                    ? 'border-[#4F46E5] dark:border-indigo-400 bg-white dark:bg-[#181627] shadow-2xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]'
                                    : 'border-[#E5E7EB] dark:border-[#2D2A45] text-[#6B7280] dark:text-[#9CA3AF] hover:bg-white dark:hover:bg-[#181627]'
                                }`}
                              >
                                <span className="text-[11px] block truncate">{meta.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {selectedRole !== 'super-admin' && (
                        <div className="space-y-1.5">
                          <span className="block text-[11px] font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">
                            School Tenant
                          </span>
                          <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                            {schools.filter((sch) => sch.status !== 'deleted').map((sch) => {
                              const active = selectedSchoolId === sch.id;
                              return (
                                <button
                                  key={sch.id}
                                  type="button"
                                  onClick={() => setSelectedSchoolId(sch.id)}
                                  className={`w-full flex items-center justify-between p-2 rounded-xl border text-left transition cursor-pointer ${
                                    active
                                      ? 'border-[#4F46E5] dark:border-indigo-400 bg-white dark:bg-[#181627] shadow-2xs'
                                      : 'border-[#E5E7EB] dark:border-[#2D2A45] hover:bg-white dark:hover:bg-[#181627]'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <Building2
                                      className="w-3.5 h-3.5 shrink-0"
                                      style={{ color: sch.primaryColor || '#4F46E5' }}
                                    />
                                    <span className="text-[11px] font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] truncate">
                                      {sch.name}
                                    </span>
                                  </div>
                                  <span className="text-[10px] font-mono text-[#6B7280] dark:text-[#9CA3AF] shrink-0 ml-2">
                                    {sch.campusName}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Primary Submit CTA */}
                  <button
                    type="submit"
                    disabled={isLoading}
                    style={{
                      background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)`,
                    }}
                    className="w-full h-11 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/25 hover:brightness-105 disabled:opacity-70 transition cursor-pointer"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Signing In...</span>
                      </>
                    ) : (
                      <>
                        <span>Sign In to Workspace</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                {/* Bottom Links */}
                <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#2D2A45] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                  <span>
                    New institution onboarding?{' '}
                    <button
                      type="button"
                      onClick={() => switchView('signup')}
                      className="font-bold hover:underline cursor-pointer"
                      style={{ color: primary }}
                    >
                      Create School Account
                    </button>
                  </span>
                  <span className="font-mono text-[11px] text-[#94A3B8]">
                    Portal: {ROLE_CREDENTIALS[selectedRole].label}
                  </span>
                </div>
              </div>
            )}

            {/* ================== 2. SIGNUP / SCHOOL REGISTRATION VIEW ================== */}
            {authView === 'signup' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-bold text-[#1E1B2E] dark:text-[#F3F4F6] tracking-tight">
                      Register Your School
                    </h2>
                    <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                      Create an isolated multi-tenant workspace for your school campus
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchView('login')}
                    className="text-xs font-semibold hover:underline cursor-pointer shrink-0"
                    style={{ color: primary }}
                  >
                    Sign In
                  </button>
                </div>

                <form onSubmit={handleSignupSubmit} className="space-y-4" noValidate>
                  {/* School Information Section */}
                  <div className="space-y-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#9CA3AF]">
                      School Information
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="signup-school-name"
                          className="block text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1"
                        >
                          Official School Name *
                        </label>
                        <div className="relative">
                          <Building2 className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            id="signup-school-name"
                            type="text"
                            value={schoolName}
                            onChange={(e) => setSchoolName(e.target.value)}
                            placeholder="e.g. Margalla Scholars Academy"
                            className={`w-full h-9 pl-9 pr-3 text-xs bg-[#F8F9FC] dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border rounded-xl focus:outline-hidden ${
                              signupErrors.schoolName ? 'border-rose-400' : 'border-[#E5E7EB] dark:border-[#2D2A45]'
                            }`}
                          />
                        </div>
                        {signupErrors.schoolName && (
                          <p className="text-[11px] text-rose-600 mt-0.5">{signupErrors.schoolName}</p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="signup-campus"
                          className="block text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1"
                        >
                          Campus Name *
                        </label>
                        <input
                          id="signup-campus"
                          type="text"
                          value={campusName}
                          onChange={(e) => setCampusName(e.target.value)}
                          placeholder="e.g. F-10 Main Campus"
                          className={`w-full h-9 px-3 text-xs bg-[#F8F9FC] dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border rounded-xl focus:outline-hidden ${
                            signupErrors.campusName ? 'border-rose-400' : 'border-[#E5E7EB] dark:border-[#2D2A45]'
                          }`}
                        />
                        {signupErrors.campusName && (
                          <p className="text-[11px] text-rose-600 mt-0.5">{signupErrors.campusName}</p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="signup-board"
                          className="block text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1"
                        >
                          Examination Board *
                        </label>
                        <select
                          id="signup-board"
                          value={board}
                          onChange={(e) => setBoard(e.target.value as School['board'])}
                          className="w-full h-9 px-3 text-xs bg-[#F8F9FC] dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl focus:outline-hidden"
                        >
                          <option value="Federal Board (FBISE)">Federal Board (FBISE)</option>
                          <option value="Punjab Board">Punjab Board</option>
                          <option value="Cambridge (CAIE)">Cambridge (CAIE)</option>
                          <option value="Sindh Board">Sindh Board</option>
                          <option value="KPK Board">KPK Board</option>
                        </select>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label
                            htmlFor="signup-district"
                            className="block text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1"
                          >
                            City / District *
                          </label>
                          <div className="relative">
                            <MapPin className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2.5 top-1/2 -translate-y-1/2" />
                            <input
                              id="signup-district"
                              type="text"
                              value={district}
                              onChange={(e) => setDistrict(e.target.value)}
                              placeholder="Islamabad"
                              className={`w-full h-9 pl-8 pr-2 text-xs bg-[#F8F9FC] dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border rounded-xl focus:outline-hidden ${
                                signupErrors.district ? 'border-rose-400' : 'border-[#E5E7EB] dark:border-[#2D2A45]'
                              }`}
                            />
                          </div>
                          {signupErrors.district && (
                            <p className="text-[10px] text-rose-600 mt-0.5">{signupErrors.district}</p>
                          )}
                        </div>
                        <div>
                          <label
                            htmlFor="signup-phone"
                            className="block text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1"
                          >
                            Phone *
                          </label>
                          <div className="relative">
                            <Phone className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2.5 top-1/2 -translate-y-1/2" />
                            <input
                              id="signup-phone"
                              type="tel"
                              value={contactPhone}
                              onChange={(e) => setContactPhone(e.target.value)}
                              placeholder="051-111222"
                              className={`w-full h-9 pl-8 pr-2 text-xs bg-[#F8F9FC] dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border rounded-xl focus:outline-hidden ${
                                signupErrors.contactPhone ? 'border-rose-400' : 'border-[#E5E7EB] dark:border-[#2D2A45]'
                              }`}
                            />
                          </div>
                          {signupErrors.contactPhone && (
                            <p className="text-[10px] text-rose-600 mt-0.5">{signupErrors.contactPhone}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Account Information Section */}
                  <div className="space-y-3 pt-2 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#9CA3AF]">
                      Administrator Account
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="signup-admin-name"
                          className="block text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1"
                        >
                          Principal / Admin Name *
                        </label>
                        <div className="relative">
                          <User className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            id="signup-admin-name"
                            type="text"
                            value={principalName}
                            onChange={(e) => setPrincipalName(e.target.value)}
                            placeholder="Dr. Tariq Mahmood"
                            className={`w-full h-9 pl-9 pr-3 text-xs bg-[#F8F9FC] dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border rounded-xl focus:outline-hidden ${
                              signupErrors.principalName ? 'border-rose-400' : 'border-[#E5E7EB] dark:border-[#2D2A45]'
                            }`}
                          />
                        </div>
                        {signupErrors.principalName && (
                          <p className="text-[11px] text-rose-600 mt-0.5">{signupErrors.principalName}</p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="signup-email"
                          className="block text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1"
                        >
                          Official Email *
                        </label>
                        <div className="relative">
                          <Mail className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            id="signup-email"
                            type="email"
                            value={signupEmail}
                            onChange={(e) => setSignupEmail(e.target.value)}
                            placeholder="admin@academy.edu.pk"
                            className={`w-full h-9 pl-9 pr-3 text-xs bg-[#F8F9FC] dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border rounded-xl focus:outline-hidden ${
                              signupErrors.signupEmail ? 'border-rose-400' : 'border-[#E5E7EB] dark:border-[#2D2A45]'
                            }`}
                          />
                        </div>
                        {signupErrors.signupEmail && (
                          <p className="text-[11px] text-rose-600 mt-0.5">{signupErrors.signupEmail}</p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="signup-password"
                          className="block text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1"
                        >
                          Password *
                        </label>
                        <div className="relative">
                          <Lock className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            id="signup-password"
                            type={showSignupPassword ? 'text' : 'password'}
                            value={signupPassword}
                            onChange={(e) => setSignupPassword(e.target.value)}
                            placeholder="Min. 8 characters"
                            className={`w-full h-9 pl-9 pr-9 text-xs bg-[#F8F9FC] dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border rounded-xl focus:outline-hidden ${
                              signupErrors.signupPassword ? 'border-rose-400' : 'border-[#E5E7EB] dark:border-[#2D2A45]'
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowSignupPassword((v) => !v)}
                            aria-label={showSignupPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6] cursor-pointer"
                          >
                            {showSignupPassword ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                        {signupPassword && (
                          <div className="mt-1.5 space-y-1">
                            <div className="flex gap-1 h-1">
                              {[1, 2, 3, 4].map((level) => (
                                <span
                                  key={level}
                                  className={`flex-1 rounded-full transition-colors ${
                                    signupStrength.score >= level
                                      ? signupStrength.barColor
                                      : 'bg-slate-200'
                                  }`}
                                />
                              ))}
                            </div>
                            <p className={`text-[10px] font-semibold ${signupStrength.textColor}`}>
                              Password strength: {signupStrength.label}
                            </p>
                          </div>
                        )}
                        {signupErrors.signupPassword && (
                          <p className="text-[11px] text-rose-600 mt-0.5">{signupErrors.signupPassword}</p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="signup-confirm-password"
                          className="block text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1"
                        >
                          Confirm Password *
                        </label>
                        <div className="relative">
                          <Lock className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            id="signup-confirm-password"
                            type={showSignupConfirm ? 'text' : 'password'}
                            value={signupConfirmPassword}
                            onChange={(e) => setSignupConfirmPassword(e.target.value)}
                            placeholder="Re-enter password"
                            className={`w-full h-9 pl-9 pr-9 text-xs bg-[#F8F9FC] dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border rounded-xl focus:outline-hidden ${
                              signupErrors.signupConfirmPassword
                                ? 'border-rose-400'
                                : 'border-[#E5E7EB] dark:border-[#2D2A45]'
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowSignupConfirm((v) => !v)}
                            aria-label={showSignupConfirm ? 'Hide confirm password' : 'Show confirm password'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6] cursor-pointer"
                          >
                            {showSignupConfirm ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                        {signupErrors.signupConfirmPassword && (
                          <p className="text-[11px] text-rose-600 mt-0.5">
                            {signupErrors.signupConfirmPassword}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Terms Checkbox */}
                  <div>
                    <label className="flex items-start gap-2 text-xs text-[#4B5563] dark:text-[#D1D5DB] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={acceptedTerms}
                        onChange={(e) => setAcceptedTerms(e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded border-[#CBD5E1] text-[#4F46E5] dark:text-indigo-400"
                      />
                      <span>
                        I agree to the SchoolPro Multi-Tenant Terms of Service and Student Data Protection Policy.
                      </span>
                    </label>
                    {signupErrors.acceptedTerms && (
                      <p className="text-[11px] text-rose-600 mt-1">{signupErrors.acceptedTerms}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    style={{ backgroundColor: primary }}
                    className="w-full h-11 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md hover:opacity-95 disabled:opacity-70 transition cursor-pointer"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Provisioning School Tenant...</span>
                      </>
                    ) : (
                      <>
                        <span>Create Account</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                <p className="text-center text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                  Already registered on SchoolPro?{' '}
                  <button
                    type="button"
                    onClick={() => switchView('login')}
                    className="font-bold hover:underline cursor-pointer"
                    style={{ color: primary }}
                  >
                    Sign in to existing school
                  </button>
                </p>
              </div>
            )}

            {/* ================== 3. FORGOT PASSWORD VIEW ================== */}
            {authView === 'forgot-password' && (
              <div className="space-y-5">
                <button
                  type="button"
                  onClick={() => switchView('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </button>

                <div>
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-[#4F46E5] dark:text-indigo-400 flex items-center justify-center mb-3">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <h2 className="text-xl font-bold text-[#1E1B2E] dark:text-[#F3F4F6] tracking-tight">
                    Forgot Password
                  </h2>
                  <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-1">
                    Enter your registered institutional email address to receive a password reset token.
                  </p>
                </div>

                <form onSubmit={handleForgotSubmit} className="space-y-4" noValidate>
                  <div>
                    <label
                      htmlFor="forgot-email"
                      className="block text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1.5"
                    >
                      Registered Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="forgot-email"
                        type="email"
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        placeholder="principal@beaconhouse.edu.pk"
                        className={`w-full h-10 pl-10 pr-3.5 text-xs bg-[#F8F9FC] dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border rounded-xl focus:outline-hidden ${
                          resetErrors.forgotEmail ? 'border-rose-400' : 'border-[#E5E7EB] dark:border-[#2D2A45]'
                        }`}
                      />
                    </div>
                    {resetErrors.forgotEmail && (
                      <p className="text-[11px] text-rose-600 mt-1">{resetErrors.forgotEmail}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    style={{ backgroundColor: primary }}
                    className="w-full h-11 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md hover:opacity-95 disabled:opacity-70 transition cursor-pointer"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Sending Reset Link...</span>
                      </>
                    ) : (
                      <span>Send Reset Instructions</span>
                    )}
                  </button>
                </form>

                {authSuccess && (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthSuccess(null);
                      setAuthView('reset-password');
                    }}
                    className="w-full h-10 rounded-xl border border-[#E5E7EB] dark:border-[#2D2A45] bg-[#F8F9FC] dark:bg-[#221F35] hover:bg-[#EEF2FF] dark:hover:bg-[#2D2A45] text-xs font-bold text-[#1E1B2E] dark:text-[#F3F4F6] flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <span>Continue to Reset Password</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}

            {/* ================== 4. RESET PASSWORD VIEW ================== */}
            {authView === 'reset-password' && (
              <div className="space-y-5">
                <button
                  type="button"
                  onClick={() => switchView('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </button>

                <div>
                  <h2 className="text-xl font-bold text-[#1E1B2E] dark:text-[#F3F4F6] tracking-tight">
                    Set New Password
                  </h2>
                  <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-1">
                    Enter your recovery code and choose a strong password for{' '}
                    <span className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">
                      {forgotEmail || 'your account'}
                    </span>
                    .
                  </p>
                </div>

                <form onSubmit={handleResetSubmit} className="space-y-4" noValidate>
                  <div>
                    <label
                      htmlFor="reset-token"
                      className="block text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1.5"
                    >
                      Recovery Token
                    </label>
                    <input
                      id="reset-token"
                      type="text"
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      placeholder="SP-849201"
                      className={`w-full h-10 px-3.5 text-xs font-mono bg-[#F8F9FC] dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border rounded-xl focus:outline-hidden ${
                        resetErrors.resetCode ? 'border-rose-400' : 'border-[#E5E7EB] dark:border-[#2D2A45]'
                      }`}
                    />
                    {resetErrors.resetCode && (
                      <p className="text-[11px] text-rose-600 mt-1">{resetErrors.resetCode}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="reset-new-password"
                      className="block text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1.5"
                    >
                      New Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="reset-new-password"
                        type={showNewPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        className={`w-full h-10 pl-10 pr-10 text-xs bg-[#F8F9FC] dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border rounded-xl focus:outline-hidden ${
                          resetErrors.newPassword ? 'border-rose-400' : 'border-[#E5E7EB] dark:border-[#2D2A45]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((v) => !v)}
                        aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6] cursor-pointer"
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {newPassword && (
                      <div className="mt-1.5 space-y-1">
                        <div className="flex gap-1 h-1">
                          {[1, 2, 3, 4].map((level) => (
                            <span
                              key={level}
                              className={`flex-1 rounded-full ${
                                resetStrength.score >= level ? resetStrength.barColor : 'bg-slate-200'
                              }`}
                            />
                          ))}
                        </div>
                        <p className={`text-[10px] font-semibold ${resetStrength.textColor}`}>
                          Strength: {resetStrength.label}
                        </p>
                      </div>
                    )}
                    {resetErrors.newPassword && (
                      <p className="text-[11px] text-rose-600 mt-1">{resetErrors.newPassword}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="reset-confirm-password"
                      className="block text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1.5"
                    >
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="reset-confirm-password"
                        type={showConfirmNewPassword ? 'text' : 'password'}
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        className={`w-full h-10 pl-10 pr-10 text-xs bg-[#F8F9FC] dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border rounded-xl focus:outline-hidden ${
                          resetErrors.confirmNewPassword ? 'border-rose-400' : 'border-[#E5E7EB] dark:border-[#2D2A45]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmNewPassword((v) => !v)}
                        aria-label={
                          showConfirmNewPassword ? 'Hide confirm password' : 'Show confirm password'
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6] cursor-pointer"
                      >
                        {showConfirmNewPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {resetErrors.confirmNewPassword && (
                      <p className="text-[11px] text-rose-600 mt-1">
                        {resetErrors.confirmNewPassword}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    style={{ backgroundColor: primary }}
                    className="w-full h-11 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md hover:opacity-95 disabled:opacity-70 transition cursor-pointer"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Updating Password...</span>
                      </>
                    ) : (
                      <span>Update Password & Return to Login</span>
                    )}
                  </button>
                </form>
              </div>
            )}

            {/* ================== 5. EMAIL VERIFICATION VIEW ================== */}
            {authView === 'verify-email' && (
              <div className="space-y-5">
                <button
                  type="button"
                  onClick={() => switchView('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </button>

                <div>
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
                    <Mail className="w-5 h-5" />
                  </div>
                  <h2 className="text-xl font-bold text-[#1E1B2E] dark:text-[#F3F4F6] tracking-tight">
                    Verify Your Email Address
                  </h2>
                  <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-1">
                    Enter the 6-digit verification code sent to{' '}
                    <span className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">
                      {pendingVerifyEmail || signupEmail}
                    </span>{' '}
                    to activate your institution workspace.
                  </p>
                </div>

                <form onSubmit={handleVerifyEmailSubmit} className="space-y-4" noValidate>
                  <div>
                    <label
                      htmlFor="verify-code"
                      className="block text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1.5"
                    >
                      6-Digit Verification Code
                    </label>
                    <input
                      id="verify-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={verificationCode}
                      onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="Enter 6-digit code (e.g. 482910)"
                      className="w-full h-11 px-4 text-center text-base font-mono font-bold tracking-[0.35em] bg-[#F8F9FC] dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl focus:outline-hidden focus:border-[#4F46E5]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    style={{ backgroundColor: primary }}
                    className="w-full h-11 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md hover:opacity-95 disabled:opacity-70 transition cursor-pointer"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Verifying Account...</span>
                      </>
                    ) : (
                      <>
                        <span>Verify & Launch Workspace</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                <div className="flex items-center justify-between text-xs text-[#6B7280] dark:text-[#9CA3AF] pt-2">
                  <span>Didn&apos;t receive the code?</span>
                  <button
                    type="button"
                    disabled={resendCooldown > 0}
                    onClick={() => {
                      setResendCooldown(30);
                      setAuthSuccess(
                        `Fresh verification code dispatched to ${pendingVerifyEmail || signupEmail}.`
                      );
                    }}
                    className="inline-flex items-center gap-1 font-semibold hover:underline disabled:opacity-50 cursor-pointer"
                    style={{ color: primary }}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>
                      {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
