'use client';

import { useState, useEffect } from 'react';
import {
  Building2,
  UserPlus,
  CreditCard,
  KeyRound,
  RefreshCw,
  Copy,
  Check,
  Eye,
  EyeOff,
  X,
  Mail,
  Clock,
  CheckCircle2,
  Upload,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { SchoolLogo } from '../../components/shared/SchoolLogo';
import { apiRequest } from '../../services/apiClient';
import { processAndCompressLogo } from '../../lib/imageCompressor';
import { computeExpiryForCycle, toIsoDate, PAYMENT_STATUSES } from '../../lib/subscriptionUtils';

function generateStrongPassword(length = 12) {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '@#$%&*!';
  const all = upper + lower + digits + symbols;
  const bytes = new Uint32Array(length);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 1e9);
  }
  const chars = [
    upper[bytes[0] % upper.length],
    lower[bytes[1] % lower.length],
    digits[bytes[2] % digits.length],
    symbols[bytes[3] % symbols.length],
  ];
  for (let i = 4; i < length; i++) {
    chars.push(all[bytes[i] % all.length]);
  }
  return chars.join('');
}

export function SchoolAndAccountWizardModal({ isOpen, onClose, plans = [], onCreated, showToast }) {
  const today = toIsoDate(new Date());
  const defaultPlan = plans[0];

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [campusName, setCampusName] = useState('Main Campus');
  const [board, setBoard] = useState('Federal Board (FBISE)');
  const [district, setDistrict] = useState('');
  const [address, setAddress] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoShape, setLogoShape] = useState('square');
  const [logoError, setLogoError] = useState('');
  const [accountStatus, setAccountStatus] = useState('active');
  const [approvalStatus, setApprovalStatus] = useState('pending');

  // School Admin Account
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPhone, setAdminPhone] = useState('');
  const [useDefaultInitialPassword, setUseDefaultInitialPassword] = useState(true);
  const [adminPassword, setAdminPassword] = useState('');
  const [showPwd, setShowPwd] = useState(true);
  const [sendInvitationEmail, setSendInvitationEmail] = useState(true);

  // Initial Subscription
  const [planId, setPlanId] = useState(defaultPlan?.id || 'plan-standard');
  const [billingCycle, setBillingCycle] = useState('annual');
  const [startDate, setStartDate] = useState(today);
  const [expiryDate, setExpiryDate] = useState(computeExpiryForCycle(today, 'annual', 14));
  const [subscriptionPrice, setSubscriptionPrice] = useState(defaultPlan?.annualPrice || 0);
  const [amountPaid, setAmountPaid] = useState(0);
  const [paymentStatus, setPaymentStatus] = useState('pending_payment');
  const [subscriptionStatus, setSubscriptionStatus] = useState('pending_payment');
  const [paymentMethod, setPaymentMethod] = useState('Bank Transfer');
  const [transactionRef, setTransactionRef] = useState('');
  const [gracePeriodDays, setGracePeriodDays] = useState(0);
  const [adminNotes, setAdminNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [createdSummary, setCreatedSummary] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setLogoError('');
    setLogoUrl('');
    setLogoShape('square');
    setAccountStatus('active');
    setApprovalStatus('pending');
    setUseDefaultInitialPassword(true);
    setAdminPassword('');
    setCreatedSummary(null);
    setCopied(false);
    if (plans[0]) {
      setPlanId(plans[0].id);
      setSubscriptionPrice(plans[0].annualPrice || plans[0].monthlyPrice * 12 || 0);
    }
  }, [isOpen, plans]);

  if (!isOpen) return null;

  const handlePlanOrCycleChange = (nextPlanId, nextCycle, nextStart = startDate) => {
    const p = plans.find((x) => x.id === nextPlanId) || plans[0];
    setPlanId(nextPlanId);
    setBillingCycle(nextCycle);
    setExpiryDate(computeExpiryForCycle(nextStart, nextCycle, p?.trialDays || 14));
    if (p) {
      if (nextCycle === 'monthly') setSubscriptionPrice(p.monthlyPrice || 0);
      else if (nextCycle === 'quarterly') setSubscriptionPrice((p.monthlyPrice || 0) * 3);
      else if (nextCycle === 'six_monthly') setSubscriptionPrice((p.monthlyPrice || 0) * 6);
      else if (nextCycle === 'annual') setSubscriptionPrice(p.annualPrice || (p.monthlyPrice || 0) * 12);
      else if (nextCycle === 'trial') setSubscriptionPrice(0);
    }
  };

  const handleLogoFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setLogoError('');
    if (!file) return;
    const compressed = await processAndCompressLogo(file);
    if (!compressed.success) {
      setLogoError(compressed.error || 'Logo must be PNG, JPG, JPEG, or WebP under 50 KB.');
      return;
    }
    setLogoUrl(compressed.dataUrl);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) return setError('School name is required.');
    if (!adminName.trim()) return setError('School Admin full name is required.');
    if (!adminEmail.trim()) return setError('School Admin email address is required.');
    if (!useDefaultInitialPassword && adminPassword.trim().length < 8) {
      return setError('Custom initial temporary password must be at least 8 characters.');
    }

    setSaving(true);
    const payload = {
      name: name.trim(),
      code: code.trim().toUpperCase(),
      campusName: campusName.trim() || 'Main Campus',
      board,
      district: district.trim(),
      address: address.trim(),
      contactPhone: (contactPhone || adminPhone).trim(),
      contactEmail: (contactEmail || adminEmail).trim().toLowerCase(),
      logoUrl: logoUrl.trim(),
      logoShape,
      status: accountStatus,
      approvalStatus,
      principalName: adminName.trim(),
      adminName: adminName.trim(),
      adminEmail: adminEmail.trim().toLowerCase(),
      adminPhone: (adminPhone || contactPhone).trim(),
      sendInvitationEmail,
      planId,
      billingCycle,
      startDate,
      expiryDate,
      renewalDate: expiryDate,
      subscriptionPrice: Number(subscriptionPrice || 0),
      amountPaid: Number(amountPaid || 0),
      paymentStatus,
      subscriptionStatus,
      paymentMethod,
      transactionRef: transactionRef.trim(),
      gracePeriodDays: Number(gracePeriodDays || 0),
      adminNotes: adminNotes.trim(),
    };
    if (!useDefaultInitialPassword && adminPassword.trim()) {
      payload.adminPassword = adminPassword.trim();
    }

    const res = await apiRequest('/api/super-admin/schools', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setSaving(false);

    if (!res.ok) {
      setError(res.error || 'Failed to create school and admin account.');
      return;
    }

    const finalApproval = res.data.school?.approvalStatus === 'approved' ? 'Approved' : 'Pending Approval';
    setCreatedSummary({
      schoolName: res.data.school?.name || name.trim(),
      schoolCode: res.data.school?.code || code.trim(),
      adminEmail: adminEmail.trim().toLowerCase(),
      usedDefaultInitialPassword: Boolean(res.data.usedDefaultInitialPassword),
      tempPassword: useDefaultInitialPassword ? null : adminPassword.trim(),
      approvalStatus: finalApproval,
      accountStatus: res.data.school?.status || accountStatus,
      subscriptionStatus: res.data.subscription?.status || subscriptionStatus,
      emailDelivery: res.data.emailDelivery,
    });
    showToast?.({
      type: 'success',
      message: 'School & School Admin Created',
      description: `${name.trim()} created (${finalApproval}).`,
    });
    await onCreated?.();
  };

  const handleCopyCredentials = async () => {
    if (!createdSummary) return;
    const text = [
      `School: ${createdSummary.schoolName} (${createdSummary.schoolCode})`,
      `Login URL: ${typeof window !== 'undefined' ? window.location.origin : ''}`,
      `Email: ${createdSummary.adminEmail}`,
      createdSummary.usedDefaultInitialPassword
        ? 'Initial Password: Standard server-assigned default initial password (must be changed on first login)'
        : `Temporary Password: ${createdSummary.tempPassword}`,
      `Approval Status: ${createdSummary.approvalStatus}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3">
      <div className="w-full max-w-3xl max-h-[92dvh] flex flex-col bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#262C47] shrink-0">
          <div className="flex items-center gap-2">
            <Building2 className="w-4.5 h-4.5 text-indigo-600" />
            <div>
              <h3 className="text-sm font-bold">
                {createdSummary ? 'School Account Provisioned' : 'Create School & School Admin Account'}
              </h3>
              <p className="text-[11px] text-[#64748B]">
                School &amp; Account Management · Manual customer onboarding after purchase
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 text-xs">
          {createdSummary ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-emerald-900 dark:text-emerald-200 text-sm">
                    {createdSummary.schoolName} ({createdSummary.schoolCode}) created successfully!
                  </p>
                  <p className="text-emerald-800 dark:text-emerald-300 mt-0.5">
                    Approval Status: <strong>{createdSummary.approvalStatus}</strong> · Account:{' '}
                    <strong className="capitalize">{createdSummary.accountStatus}</strong> · Subscription:{' '}
                    <strong className="capitalize">{String(createdSummary.subscriptionStatus).replace(/_/g, ' ')}</strong>.
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] space-y-2 font-mono">
                <p className="text-[11px] font-sans font-bold text-[#64748B] uppercase tracking-wider">
                  Initial Account Credentials (password is hashed with bcrypt &amp; user must change on first login)
                </p>
                <p><strong>Email:</strong> {createdSummary.adminEmail}</p>
                {createdSummary.usedDefaultInitialPassword ? (
                  <p className="font-sans text-xs text-indigo-700 dark:text-indigo-300">
                    <strong>Initial Password:</strong> Server-assigned default initial password. The School Admin will be forced to set a private password immediately after first sign-in.
                  </p>
                ) : (
                  <p><strong>Temporary Password:</strong> {createdSummary.tempPassword}</p>
                )}
                <p className="text-[11px] font-sans text-[#64748B] pt-1">
                  {createdSummary.emailDelivery?.delivered
                    ? `Invitation email delivered via ${createdSummary.emailDelivery.provider}.`
                    : 'No SMTP/Resend email service configured — copy and share login details securely with the school.'}
                </p>
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  icon={copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  onClick={handleCopyCredentials}
                >
                  {copied ? 'Copied Credentials' : 'Copy Credentials'}
                </Button>
                <Button type="button" size="sm" onClick={onClose}>
                  Done
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 font-medium">
                  {error}
                </div>
              )}

              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-900 dark:text-amber-200 text-[11px] font-semibold">
                <Clock className="w-3.5 h-3.5" />
                Schools default to <strong>Pending Approval</strong>. You can approve immediately below or later in School Approval Management.
              </div>

              {/* 1. School Information */}
              <div className="space-y-3 p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
                <p className="font-bold flex items-center gap-1.5 text-[#14182E] dark:text-[#F1F5F9]">
                  <Building2 className="w-3.5 h-3.5 text-indigo-600" /> 1. School Information
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block font-semibold mb-1">School Name *</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Crescent Grammar School"
                      className="w-full h-9 px-3 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">School Code (auto if empty)</label>
                    <input
                      type="text"
                      value={code}
                      onChange={(e) => setCode(e.target.value.toUpperCase())}
                      placeholder="e.g. CGS-LHR"
                      className="w-full h-9 px-3 rounded-xl font-mono bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Campus Name</label>
                    <input
                      type="text"
                      value={campusName}
                      onChange={(e) => setCampusName(e.target.value)}
                      className="w-full h-9 px-3 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Board / Curriculum</label>
                    <select
                      value={board}
                      onChange={(e) => setBoard(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    >
                      <option value="Federal Board (FBISE)">Federal Board (FBISE)</option>
                      <option value="Punjab Board (BISE)">Punjab Board (BISE)</option>
                      <option value="Cambridge (CAIE)">Cambridge (CAIE)</option>
                      <option value="Sindh Board">Sindh Board</option>
                      <option value="KPK Board">KPK Board</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">City / District</label>
                    <input
                      type="text"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      placeholder="e.g. Lahore"
                      className="w-full h-9 px-3 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">School Contact Email</label>
                    <input
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="Defaults to Admin email"
                      className="w-full h-9 px-3 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">School Phone</label>
                    <input
                      type="text"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="03xx-xxxxxxx"
                      className="w-full h-9 px-3 rounded-xl font-mono bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Address</label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Street, Sector"
                      className="w-full h-9 px-3 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <label className="block font-semibold mb-1">School Logo (Max 50 KB)</label>
                    <div className="flex flex-wrap items-center gap-2">
                      <SchoolLogo
                        logoUrl={logoUrl}
                        logoShape={logoShape}
                        schoolName={name || 'School'}
                        size="sm"
                        className="w-9 h-9 border border-[#E2E8F0] dark:border-[#262C47]"
                      />
                      <label className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] font-semibold text-[#334155] dark:text-[#E2E8F0] hover:border-indigo-400 cursor-pointer shrink-0">
                        <Upload className="w-3.5 h-3.5 text-indigo-600" />
                        <span>{logoUrl ? 'Replace' : 'Upload'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
                          onChange={handleLogoFileChange}
                          className="hidden"
                        />
                      </label>
                      <div className="inline-flex items-center rounded-lg border border-[#E2E8F0] dark:border-[#262C47] overflow-hidden text-[10px] font-semibold">
                        <button
                          type="button"
                          onClick={() => setLogoShape('square')}
                          className={`px-2 py-1.5 cursor-pointer ${logoShape === 'square' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-[#141729] text-[#64748B]'}`}
                        >
                          Square
                        </button>
                        <button
                          type="button"
                          onClick={() => setLogoShape('circle')}
                          className={`px-2 py-1.5 cursor-pointer ${logoShape === 'circle' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-[#141729] text-[#64748B]'}`}
                        >
                          Circle
                        </button>
                      </div>
                      {logoUrl && (
                        <button
                          type="button"
                          onClick={() => setLogoUrl('')}
                          className="text-[10px] font-semibold text-rose-600 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    {logoError && <p className="text-[10px] text-rose-600 mt-1">{logoError}</p>}
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Account Status</label>
                    <select
                      value={accountStatus}
                      onChange={(e) => setAccountStatus(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                      <option value="suspended">Suspended</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Approval Status</label>
                    <select
                      value={approvalStatus}
                      onChange={(e) => setApprovalStatus(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    >
                      <option value="pending">Pending Approval (Default)</option>
                      <option value="approved">Approved Immediately</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* 2. School Admin Account */}
              <div className="space-y-3 p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
                <p className="font-bold flex items-center gap-1.5 text-[#14182E] dark:text-[#F1F5F9]">
                  <UserPlus className="w-3.5 h-3.5 text-emerald-600" /> 2. School Admin Account Credentials
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">School Admin Full Name *</label>
                    <input
                      type="text"
                      required
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      placeholder="e.g. Mr. Usman Raza"
                      className="w-full h-9 px-3 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">School Admin Phone *</label>
                    <input
                      type="text"
                      required
                      value={adminPhone}
                      onChange={(e) => setAdminPhone(e.target.value)}
                      placeholder="03xx-xxxxxxx"
                      className="w-full h-9 px-3 rounded-xl font-mono bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">School Admin Email (Login ID) *</label>
                    <input
                      type="email"
                      required
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      placeholder="admin@school.edu.pk"
                      className="w-full h-9 px-3 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-semibold flex items-center gap-1">
                        <KeyRound className="w-3 h-3" /> Initial Password Mode
                      </label>
                      {!useDefaultInitialPassword && (
                        <button
                          type="button"
                          onClick={() => setAdminPassword(generateStrongPassword(12))}
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" /> Generate
                        </button>
                      )}
                    </div>
                    <label className="flex items-center gap-2 h-9 px-3 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] text-[11px] font-medium cursor-pointer mb-1.5">
                      <input
                        type="checkbox"
                        checked={useDefaultInitialPassword}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setUseDefaultInitialPassword(checked);
                          if (checked) setAdminPassword('');
                          else if (!adminPassword) setAdminPassword(generateStrongPassword(12));
                        }}
                        className="rounded border-[#CBD5E1] text-indigo-600"
                      />
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Use default initial password (assigned by server)</span>
                    </label>
                    {!useDefaultInitialPassword && (
                      <div className="relative">
                        <input
                          type={showPwd ? 'text' : 'password'}
                          required
                          minLength={8}
                          value={adminPassword}
                          onChange={(e) => setAdminPassword(e.target.value)}
                          placeholder="Min 8 characters"
                          className="w-full h-9 px-3 pr-9 rounded-xl font-mono bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPwd((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] cursor-pointer"
                        >
                          {showPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    )}
                    <p className="text-[10px] text-[#64748B] mt-1">
                      Hashed with bcrypt on the server. Mandatory password change enforced on first sign-in.
                    </p>
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 text-[11px] text-[#475569] dark:text-[#CBD5E1] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sendInvitationEmail}
                    onChange={(e) => setSendInvitationEmail(e.target.checked)}
                    className="rounded border-[#CBD5E1] text-indigo-600"
                  />
                  <Mail className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Send credentials email automatically (if Resend/webhook email service is configured)</span>
                </label>
              </div>

              {/* 3. Subscription & Payment Details */}
              <div className="space-y-3 p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
                <p className="font-bold flex items-center gap-1.5 text-[#14182E] dark:text-[#F1F5F9]">
                  <CreditCard className="w-3.5 h-3.5 text-violet-600" /> 3. Subscription &amp; Payment Assignment
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Subscription Plan</label>
                    <select
                      value={planId}
                      onChange={(e) => handlePlanOrCycleChange(e.target.value, billingCycle)}
                      className="w-full h-9 px-2.5 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    >
                      {plans.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Duration / Cycle</label>
                    <select
                      value={billingCycle}
                      onChange={(e) => handlePlanOrCycleChange(planId, e.target.value)}
                      className="w-full h-9 px-2.5 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    >
                      <option value="monthly">Monthly (1 Month)</option>
                      <option value="quarterly">Quarterly (3 Months)</option>
                      <option value="six_monthly">Six-Monthly (6 Months)</option>
                      <option value="annual">Yearly (12 Months)</option>
                      <option value="trial">Trial Period</option>
                      <option value="custom">Custom Dates</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Start Date *</label>
                    <input
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => {
                        setStartDate(e.target.value);
                        handlePlanOrCycleChange(planId, billingCycle, e.target.value);
                      }}
                      className="w-full h-9 px-2.5 rounded-xl font-mono bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Expiry Date *</label>
                    <input
                      type="date"
                      required
                      value={expiryDate}
                      onChange={(e) => setExpiryDate(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-xl font-mono bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Plan Price (PKR)</label>
                    <input
                      type="number"
                      min={0}
                      value={subscriptionPrice}
                      onChange={(e) => setSubscriptionPrice(Number(e.target.value))}
                      className="w-full h-9 px-2.5 rounded-xl font-mono bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Payment Amount (PKR)</label>
                    <input
                      type="number"
                      min={0}
                      value={amountPaid}
                      onChange={(e) => setAmountPaid(Number(e.target.value))}
                      className="w-full h-9 px-2.5 rounded-xl font-mono bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Payment Status</label>
                    <select
                      value={paymentStatus}
                      onChange={(e) => {
                        setPaymentStatus(e.target.value);
                        if (e.target.value === 'paid') setSubscriptionStatus('active');
                        else if (e.target.value === 'pending_payment' || e.target.value === 'unpaid') setSubscriptionStatus('pending_payment');
                      }}
                      className="w-full h-9 px-2.5 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    >
                      {PAYMENT_STATUSES.map((ps) => (
                        <option key={ps.value} value={ps.value}>{ps.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Subscription Status</label>
                    <select
                      value={subscriptionStatus}
                      onChange={(e) => setSubscriptionStatus(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    >
                      <option value="pending_payment">Pending Payment</option>
                      <option value="active">Active</option>
                      <option value="suspended">Suspended</option>
                      <option value="expired">Expired</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Payment Method</label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    >
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="JazzCash">JazzCash</option>
                      <option value="EasyPaisa">EasyPaisa</option>
                      <option value="Cash">Cash</option>
                      <option value="Card">Card</option>
                      <option value="Online">Online</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Transaction Reference</label>
                    <input
                      type="text"
                      value={transactionRef}
                      onChange={(e) => setTransactionRef(e.target.value)}
                      placeholder="TXN / Slip #"
                      className="w-full h-9 px-2.5 rounded-xl font-mono bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Grace Period (days)</label>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={gracePeriodDays}
                      onChange={(e) => setGracePeriodDays(Number(e.target.value))}
                      className="w-full h-9 px-2.5 rounded-xl font-mono bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Internal Admin Notes</label>
                    <input
                      type="text"
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="Optional note..."
                      className="w-full h-9 px-2.5 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0] dark:border-[#262C47]">
                <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={saving}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={saving}>
                  {saving ? 'Creating School & Account...' : 'Create School & Admin Account'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default SchoolAndAccountWizardModal;
