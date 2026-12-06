'use client';

import { useState } from 'react';
import {
  ShieldAlert,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  LogOut,
  Check,
  X,
} from 'lucide-react';
import { apiRequest } from '../../services/apiClient';
import { DEFAULT_SCHOOL_THEME } from '../../lib/theme';

function evaluateStrength(password) {
  if (!password) {
    return { score: 0, label: '', barColor: 'bg-slate-200', textColor: 'text-slate-500' };
  }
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

export function MandatoryChangePasswordScreen({ user, onSuccess, onLogout }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const primary = DEFAULT_SCHOOL_THEME.primaryColor;
  const accent = DEFAULT_SCHOOL_THEME.accentColor;

  const hasMinLength = newPassword.length >= 8;
  const hasLetter = /[A-Za-z]/.test(newPassword);
  const hasNumber = /\d/.test(newPassword);
  const isDifferent = Boolean(newPassword && currentPassword && newPassword !== currentPassword);
  const matchesConfirm = Boolean(newPassword && confirmPassword && newPassword === confirmPassword);
  const strength = evaluateStrength(newPassword);

  const canSubmit =
    Boolean(currentPassword) &&
    hasMinLength &&
    hasLetter &&
    hasNumber &&
    newPassword !== currentPassword &&
    newPassword === confirmPassword &&
    !saving;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!currentPassword) {
      setError('Please enter your current temporary password.');
      return;
    }
    if (!hasMinLength || !hasLetter || !hasNumber) {
      setError('New password must be at least 8 characters and include both letters and numbers.');
      return;
    }
    if (currentPassword === newPassword) {
      setError('Your new password must be different from your current temporary password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSaving(true);
    const res = await apiRequest('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    setSaving(false);

    if (!res.ok) {
      setError(res.error || 'Failed to update password. Please verify your current password.');
      return;
    }

    onSuccess?.(res.data?.user || { ...user, mustChangePassword: false });
  };

  return (
    <div className="min-h-dvh flex flex-col justify-between bg-[#F3F6FC] dark:bg-[#0B0D19] text-[#14182E] dark:text-[#F1F5F9] relative overflow-hidden">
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

      <header className="relative z-10 w-full max-w-4xl mx-auto px-4 sm:px-6 pt-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] flex items-center justify-center shadow-sm p-1.5">
            <img
              src="/logo/schoolpro-logo.svg"
              alt="Al Miftah Academy"
              className="w-full h-full object-contain"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </div>
          <div>
            <p className="font-extrabold text-sm leading-tight">Al Miftah Academy</p>
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Security Verification Required</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#262C47] bg-white/90 dark:bg-[#141729]/90 text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] rounded-2xl shadow-xl overflow-hidden">
          <div
            className="h-1.5 w-full"
            style={{ background: `linear-gradient(90deg, ${primary} 0%, ${accent} 100%)` }}
          />
          <div className="p-6 sm:p-8 space-y-5">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 shadow-xs">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h1 className="text-xl font-extrabold tracking-tight">Change Password Required</h1>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                Welcome, <strong>{user?.name || user?.email}</strong>. You signed in with a temporary initial password.
                For your school&apos;s security, you must set a private password before accessing the portal.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="mandatory-current-pwd" className="block text-xs font-semibold mb-1.5">
                  Current Temporary Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="mandatory-current-pwd"
                    type={showCurrent ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter your current password"
                    className="w-full h-11 pl-10 pr-10 rounded-xl text-sm bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent((v) => !v)}
                    aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] cursor-pointer"
                  >
                    {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="mandatory-new-pwd" className="block text-xs font-semibold mb-1.5">
                  New Password *
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="mandatory-new-pwd"
                    type={showNew ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Create a strong private password"
                    className="w-full h-11 pl-10 pr-10 rounded-xl text-sm bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    aria-label={showNew ? 'Hide new password' : 'Show new password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] cursor-pointer"
                  >
                    {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {newPassword && (
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className={`h-full transition-all ${strength.barColor}`}
                        style={{ width: `${(strength.score / 4) * 100}%` }}
                      />
                    </div>
                    <span className={`text-[10px] font-bold ${strength.textColor}`}>{strength.label}</span>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="mandatory-confirm-pwd" className="block text-xs font-semibold mb-1.5">
                  Confirm New Password *
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="mandatory-confirm-pwd"
                    type={showConfirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    className="w-full h-11 pl-10 pr-10 rounded-xl text-sm bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] cursor-pointer"
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Password policy checklist */}
              <ul className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] space-y-1 text-[11px]">
                <li className={`flex items-center gap-1.5 ${hasMinLength ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-[#64748B]'}`}>
                  {hasMinLength ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5 opacity-60" />}
                  At least 8 characters
                </li>
                <li className={`flex items-center gap-1.5 ${hasLetter && hasNumber ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-[#64748B]'}`}>
                  {hasLetter && hasNumber ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5 opacity-60" />}
                  Includes letters and numbers
                </li>
                <li className={`flex items-center gap-1.5 ${isDifferent ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-[#64748B]'}`}>
                  {isDifferent ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5 opacity-60" />}
                  Different from current temporary password
                </li>
                <li className={`flex items-center gap-1.5 ${matchesConfirm ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-[#64748B]'}`}>
                  {matchesConfirm ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5 opacity-60" />}
                  Confirmation password matches
                </li>
              </ul>

              <button
                type="submit"
                disabled={!canSubmit}
                style={{ background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }}
                className="w-full h-11 rounded-xl text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/25 hover:brightness-105 disabled:opacity-50 transition cursor-pointer"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Updating Password...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Update Password &amp; Continue</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </main>

      <footer className="relative z-10 py-4 px-4 text-center text-[11px] text-[#64748B] dark:text-[#94A3B8]">
        Your previous temporary password will be invalidated immediately upon update.
      </footer>
    </div>
  );
}

export default MandatoryChangePasswordScreen;
