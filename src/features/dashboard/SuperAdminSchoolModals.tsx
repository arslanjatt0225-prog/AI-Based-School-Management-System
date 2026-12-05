import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import {
  ExpiredAccessPolicy,
  School,
  SchoolModuleKey,
  SchoolSubscription,
  SubscriptionPlan,
} from '../../types';
import {
  ALL_SCHOOL_MODULES,
  addDaysToDate,
  addMonthsToDate,
  addYearsToDate,
  toIsoDate,
} from '../../lib/subscriptionUtils';

// ---------------------------------------------------------------------------
// 1. Add / Edit School Modal
// ---------------------------------------------------------------------------
interface SchoolFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingSchool?: School | null;
  plans: SubscriptionPlan[];
  onSubmitSchool: (payload: Record<string, any>, isEdit: boolean) => Promise<{ success: boolean; error?: string }>;
}

export const SchoolFormModal: React.FC<SchoolFormModalProps> = ({
  isOpen,
  onClose,
  editingSchool,
  plans,
  onSubmitSchool,
}) => {
  const today = toIsoDate(new Date());
  const defaultPlan = plans.find((p) => p.code === 'STANDARD') || plans[0];

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [board, setBoard] = useState<School['board']>('Federal Board (FBISE)');
  const [campusName, setCampusName] = useState('');
  const [district, setDistrict] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [address, setAddress] = useState('');
  const [principalName, setPrincipalName] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [academicSession, setAcademicSession] = useState('2026–2027');
  const [website, setWebsite] = useState('');
  const [logoUrl, setLogoUrl] = useState('/logo/schoolpro-logo.svg');
  const [planId, setPlanId] = useState(defaultPlan?.id || 'plan-standard');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual' | 'trial'>('annual');
  const [startDate, setStartDate] = useState(today);
  const [expiryDate, setExpiryDate] = useState(addYearsToDate(today, 1));
  const [amountPaid, setAmountPaid] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingSchool) {
      setName(editingSchool.name);
      setCode(editingSchool.code);
      setBoard(editingSchool.board);
      setCampusName(editingSchool.campusName);
      setDistrict(editingSchool.district);
      setContactEmail(editingSchool.contactEmail);
      setContactPhone(editingSchool.contactPhone);
      setAddress(editingSchool.address);
      setPrincipalName(editingSchool.principalName);
      setAdminName(editingSchool.adminName || editingSchool.principalName);
      setAdminEmail(editingSchool.adminEmail || editingSchool.contactEmail);
      setAcademicSession(editingSchool.academicSession || '2026–2027');
      setWebsite(editingSchool.website || '');
      setLogoUrl(editingSchool.logoUrl || '/logo/schoolpro-logo.svg');
    } else {
      setName('');
      setCode('');
      setBoard('Federal Board (FBISE)');
      setCampusName('Main Campus');
      setDistrict('');
      setContactEmail('');
      setContactPhone('');
      setAddress('');
      setPrincipalName('');
      setAdminName('');
      setAdminEmail('');
      setAcademicSession('2026–2027');
      setWebsite('');
      setLogoUrl('/logo/schoolpro-logo.svg');
      setPlanId(defaultPlan?.id || 'plan-standard');
      setBillingCycle('annual');
      setStartDate(today);
      setExpiryDate(addYearsToDate(today, 1));
      setAmountPaid(0);
    }
  }, [isOpen, editingSchool, defaultPlan?.id, today]);

  const handleCycleChange = (nextCycle: 'monthly' | 'annual' | 'trial') => {
    setBillingCycle(nextCycle);
    const chosenPlan = plans.find((p) => p.id === planId);
    if (nextCycle === 'trial') {
      setExpiryDate(addDaysToDate(startDate, chosenPlan?.trialDays || 14));
      setAmountPaid(0);
    } else if (nextCycle === 'monthly') {
      setExpiryDate(addMonthsToDate(startDate, 1));
    } else {
      setExpiryDate(addYearsToDate(startDate, 1));
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 250 * 1024) {
      setError('School logo must be smaller than 250 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoUrl(reader.result);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !contactEmail.trim() || !principalName.trim()) {
      setError('School name, contact email, and principal name are required.');
      return;
    }

    setSubmitting(true);
    const payload = editingSchool
      ? {
          name: name.trim(),
          code: code.trim(),
          board,
          campusName: campusName.trim() || 'Main Campus',
          district: district.trim() || 'Islamabad',
          contactEmail: contactEmail.trim(),
          contactPhone: contactPhone.trim(),
          address: address.trim(),
          principalName: principalName.trim(),
          adminName: adminName.trim() || principalName.trim(),
          adminEmail: adminEmail.trim() || contactEmail.trim(),
          academicSession: academicSession.trim(),
          website: website.trim(),
          logoUrl,
        }
      : {
          name: name.trim(),
          code: code.trim() || undefined,
          board,
          campusName: campusName.trim() || 'Main Campus',
          district: district.trim() || 'Islamabad',
          contactEmail: contactEmail.trim(),
          contactPhone: contactPhone.trim() || '+92-300-0000000',
          address: address.trim() || `${district.trim() || 'Main Road'}, Pakistan`,
          principalName: principalName.trim(),
          adminName: adminName.trim() || principalName.trim(),
          adminEmail: adminEmail.trim() || contactEmail.trim(),
          academicSession: academicSession.trim(),
          website: website.trim(),
          logoUrl,
          planId,
          billingCycle,
          isTrial: billingCycle === 'trial',
          startDate,
          expiryDate,
          amountPaid: Number(amountPaid) || 0,
        };

    const res = await onSubmitSchool(payload, Boolean(editingSchool));
    setSubmitting(false);
    if (!res.success) {
      setError(res.error || 'Failed to save school record.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingSchool ? `Edit School — ${editingSchool.name}` : 'Register New School Tenant'}
      description={
        editingSchool
          ? 'Update institution branding, contact details, principal & administrator metadata.'
          : 'Provision an isolated school workspace with an initial subscription plan and limits.'
      }
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Logo + Basic Identity */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
          <div className="w-16 h-16 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] p-2 flex items-center justify-center shrink-0 overflow-hidden">
            <img src={logoUrl || '/logo/schoolpro-logo.svg'} alt="School Logo" className="w-full h-full object-contain" />
          </div>
          <div className="flex-1 min-w-0 space-y-1.5">
            <p className="font-bold text-[#14182E] dark:text-[#F1F5F9]">Institution Logo</p>
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              PNG, JPG, or SVG under 250 KB. Appears in School Portal & Student Profile PDFs.
            </p>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#262C47] bg-white dark:bg-[#141729] hover:border-indigo-400 cursor-pointer font-semibold text-[11px]">
              <Upload className="w-3.5 h-3.5 text-[#4F46E5]" />
              <span>Upload School Logo</span>
              <input type="file" accept="image/*" className="sr-only" onChange={handleLogoUpload} />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold mb-1">School Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Crescent International Academy"
              className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Tenant Code</label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Auto-generated if empty (e.g. CIA-ISB-07)"
              className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Campus Name</label>
            <input
              type="text"
              value={campusName}
              onChange={(e) => setCampusName(e.target.value)}
              placeholder="e.g. Main Boys & Girls Campus"
              className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Examination Board</label>
            <select
              value={board}
              onChange={(e) => setBoard(e.target.value as School['board'])}
              className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            >
              <option value="Federal Board (FBISE)">Federal Board (FBISE)</option>
              <option value="Punjab Board">Punjab Board</option>
              <option value="Cambridge (CAIE)">Cambridge (CAIE)</option>
              <option value="Sindh Board">Sindh Board</option>
              <option value="KPK Board">KPK Board</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">District / City</label>
            <input
              type="text"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              placeholder="e.g. Islamabad"
              className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Academic Session</label>
            <input
              type="text"
              value={academicSession}
              onChange={(e) => setAcademicSession(e.target.value)}
              placeholder="2026–2027"
              className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Official Contact Email *</label>
            <input
              type="email"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="info@school.edu.pk"
              className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Official Contact Phone</label>
            <input
              type="text"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="+92-51-0000000"
              className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Principal Name *</label>
            <input
              type="text"
              required
              value={principalName}
              onChange={(e) => setPrincipalName(e.target.value)}
              placeholder="Dr. Muhammad Tariq"
              className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">School Portal Admin Name</label>
            <input
              type="text"
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              placeholder="Defaults to Principal Name"
              className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">School Portal Admin Email</label>
            <input
              type="email"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              placeholder="admin@school.edu.pk"
              className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Website</label>
            <input
              type="text"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://school.edu.pk"
              className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold mb-1">Full Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street, Sector, City"
              className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
        </div>

        {/* Initial Subscription Section on Create */}
        {!editingSchool && (
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] space-y-3">
            <p className="font-bold text-[#14182E] dark:text-[#F1F5F9] flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-[#4F46E5]" />
              <span>Initial Subscription Allocation</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block font-semibold mb-1">Subscription Plan</label>
                <select
                  value={planId}
                  onChange={(e) => setPlanId(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Billing Mode</label>
                <select
                  value={billingCycle}
                  onChange={(e) => handleCycleChange(e.target.value as 'monthly' | 'annual' | 'trial')}
                  className="w-full h-9 px-2.5 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                >
                  <option value="trial">Free Trial</option>
                  <option value="monthly">Monthly</option>
                  <option value="annual">Annual</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-xl font-mono bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Expiry Date</label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-xl font-mono bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                />
              </div>
            </div>
            {billingCycle !== 'trial' && (
              <div className="max-w-xs">
                <label className="block font-semibold mb-1">Recorded Initial Payment (PKR)</label>
                <input
                  type="number"
                  min={0}
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(Number(e.target.value))}
                  className="w-full h-9 px-2.5 rounded-xl font-mono bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                />
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E2E8F0] dark:border-[#262C47]">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={submitting}>
            {submitting ? 'Saving...' : editingSchool ? 'Save School Changes' : 'Create School Tenant'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// 2. Manage Subscription Modal (Assign Plan / Dates / Trial / Discount / Policy)
// ---------------------------------------------------------------------------
interface SubscriptionManageModalProps {
  isOpen: boolean;
  onClose: () => void;
  school: School | null;
  subscription?: SchoolSubscription;
  plans: SubscriptionPlan[];
  onSaveSubscription: (schoolId: string, payload: Record<string, any>) => Promise<{ success: boolean; error?: string }>;
}

export const SubscriptionManageModal: React.FC<SubscriptionManageModalProps> = ({
  isOpen,
  onClose,
  school,
  subscription,
  plans,
  onSaveSubscription,
}) => {
  const today = toIsoDate(new Date());
  const [planId, setPlanId] = useState(plans[0]?.id || 'plan-standard');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual' | 'custom' | 'trial'>('annual');
  const [startDate, setStartDate] = useState(today);
  const [expiryDate, setExpiryDate] = useState(addYearsToDate(today, 1));
  const [isTrial, setIsTrial] = useState(false);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [complimentaryDays, setComplimentaryDays] = useState(0);
  const [amountPaid, setAmountPaid] = useState(0);
  const [expiredAccessPolicy, setExpiredAccessPolicy] = useState<ExpiredAccessPolicy>('read_only');
  const [gracePeriodDays, setGracePeriodDays] = useState(7);
  const [autoRenew, setAutoRenew] = useState(true);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !school) return;
    setError(null);
    if (subscription) {
      setPlanId(subscription.planId);
      setBillingCycle(subscription.billingCycle);
      setStartDate(subscription.startDate);
      setExpiryDate(subscription.expiryDate);
      setIsTrial(subscription.isTrial);
      setDiscountPercent(subscription.discountPercent || 0);
      setComplimentaryDays(subscription.complimentaryDays || 0);
      setAmountPaid(subscription.amountPaid || 0);
      setExpiredAccessPolicy(subscription.expiredAccessPolicy || 'read_only');
      setGracePeriodDays(subscription.gracePeriodDays ?? 7);
      setAutoRenew(subscription.autoRenew);
      setNotes(subscription.notes || '');
    } else {
      const matchedPlan = plans.find((p) => p.name === school.subscriptionPlan) || plans[0];
      setPlanId(matchedPlan?.id || 'plan-standard');
      setBillingCycle('annual');
      setStartDate(today);
      setExpiryDate(addYearsToDate(today, 1));
      setIsTrial(false);
      setDiscountPercent(0);
      setComplimentaryDays(0);
      setAmountPaid(0);
      setExpiredAccessPolicy('read_only');
      setGracePeriodDays(7);
      setAutoRenew(true);
      setNotes('');
    }
  }, [isOpen, school, subscription, plans, today]);

  if (!school) return null;

  const selectedPlan = plans.find((p) => p.id === planId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!startDate || !expiryDate || expiryDate < startDate) {
      setError('Expiry date must be on or after the start date.');
      return;
    }
    setSaving(true);
    const res = await onSaveSubscription(school.id, {
      planId,
      billingCycle: isTrial ? 'trial' : billingCycle,
      startDate,
      expiryDate,
      isTrial,
      discountPercent: Number(discountPercent) || 0,
      complimentaryDays: Number(complimentaryDays) || 0,
      amountPaid: Number(amountPaid) || 0,
      expiredAccessPolicy,
      gracePeriodDays: Number(gracePeriodDays) || 0,
      autoRenew,
      notes: notes.trim(),
    });
    setSaving(false);
    if (!res.success) {
      setError(res.error || 'Failed to save subscription.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Subscription Control — ${school.name}`}
      description="Assign or upgrade plan, configure custom dates, free trial, discounts, and expiry access policy."
      maxWidth="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold mb-1">Subscription Plan *</label>
            <select
              value={planId}
              onChange={(e) => setPlanId(e.target.value)}
              className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            >
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Max {p.maxStudents} students · {p.maxTeachers} teachers)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1">Billing Cycle</label>
            <select
              value={isTrial ? 'trial' : billingCycle}
              onChange={(e) => {
                const v = e.target.value as 'monthly' | 'annual' | 'custom' | 'trial';
                setBillingCycle(v);
                setIsTrial(v === 'trial');
                if (v === 'trial') {
                  setExpiryDate(addDaysToDate(startDate, selectedPlan?.trialDays || 14));
                } else if (v === 'monthly') {
                  setExpiryDate(addMonthsToDate(startDate, 1));
                } else if (v === 'annual') {
                  setExpiryDate(addYearsToDate(startDate, 1));
                }
              }}
              className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            >
              <option value="monthly">Monthly Billing</option>
              <option value="annual">Annual Billing</option>
              <option value="custom">Custom Duration</option>
              <option value="trial">Free Trial</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Expiry Date</label>
            <input
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Discount Applied (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={discountPercent}
              onChange={(e) => setDiscountPercent(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Complimentary Bonus Days</label>
            <input
              type="number"
              min={0}
              value={complimentaryDays}
              onChange={(e) => setComplimentaryDays(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Recorded Payment Amount (PKR)</label>
            <input
              type="number"
              min={0}
              value={amountPaid}
              onChange={(e) => setAmountPaid(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Expired Access Policy</label>
            <select
              value={expiredAccessPolicy}
              onChange={(e) => setExpiredAccessPolicy(e.target.value as ExpiredAccessPolicy)}
              className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            >
              <option value="read_only">Read-Only Mode (View & Export Only)</option>
              <option value="grace_period">Grace Period (Temporary Full Access)</option>
              <option value="blocked">Block Portal Login (Data Preserved)</option>
            </select>
          </div>

          {expiredAccessPolicy === 'grace_period' && (
            <div>
              <label className="block font-semibold mb-1">Grace Period Days</label>
              <input
                type="number"
                min={1}
                max={60}
                value={gracePeriodDays}
                onChange={(e) => setGracePeriodDays(Number(e.target.value))}
                className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-1">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isTrial}
              onChange={(e) => setIsTrial(e.target.checked)}
              className="w-4 h-4 rounded"
            />
            <span className="font-semibold">Mark as Free Trial Subscription</span>
          </label>

          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={autoRenew}
              onChange={(e) => setAutoRenew(e.target.checked)}
              className="w-4 h-4 rounded"
            />
            <span className="font-semibold">Auto-Renew Enabled</span>
          </label>
        </div>

        <div>
          <label className="block font-semibold mb-1">Audit / Billing Notes</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Reason for plan change, invoice reference, or custom concession notes..."
            className="w-full p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E2E8F0] dark:border-[#262C47]">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? 'Saving...' : 'Apply Subscription Changes'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// 3. Quick Extend Subscription Modal (Days / Months / Years)
// ---------------------------------------------------------------------------
interface QuickExtendModalProps {
  isOpen: boolean;
  onClose: () => void;
  school: School | null;
  subscription?: SchoolSubscription;
  onExtend: (
    schoolId: string,
    payload: {
      unit: 'days' | 'months' | 'years';
      amount: number;
      isComplimentary?: boolean;
      discountPercent?: number;
      amountPaid?: number;
      notes?: string;
    }
  ) => Promise<{ success: boolean; error?: string }>;
}

export const QuickExtendModal: React.FC<QuickExtendModalProps> = ({
  isOpen,
  onClose,
  school,
  subscription,
  onExtend,
}) => {
  const [unit, setUnit] = useState<'days' | 'months' | 'years'>('months');
  const [amount, setAmount] = useState(1);
  const [isComplimentary, setIsComplimentary] = useState(false);
  const [amountPaid, setAmountPaid] = useState(0);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setUnit('months');
      setAmount(1);
      setIsComplimentary(false);
      setAmountPaid(0);
      setNotes('');
      setError(null);
    }
  }, [isOpen]);

  if (!school) return null;

  const currentExpiry = subscription?.expiryDate || toIsoDate(new Date());
  const today = toIsoDate(new Date());
  const baseDate = currentExpiry > today ? currentExpiry : today;
  const previewNextExpiry =
    unit === 'days'
      ? addDaysToDate(baseDate, Math.max(1, amount))
      : unit === 'months'
      ? addMonthsToDate(baseDate, Math.max(1, amount))
      : addYearsToDate(baseDate, Math.max(1, amount));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await onExtend(school.id, {
      unit,
      amount: Math.max(1, amount),
      isComplimentary,
      amountPaid: isComplimentary ? 0 : Number(amountPaid) || 0,
      notes: notes.trim(),
    });
    setSaving(false);
    if (!res.success) {
      setError(res.error || 'Failed to extend subscription.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Extend Subscription — ${school.name}`}
      description="Extend expiry date by days, months, or years with optional complimentary days."
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
          <div>
            <span className="text-[11px] text-[#64748B] block">Current Expiry</span>
            <span className="font-mono font-bold text-[#14182E] dark:text-[#F1F5F9]">
              {currentExpiry}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[#64748B] block">New Expiry Date</span>
            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
              {previewNextExpiry}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold mb-1">Extension Duration</label>
            <input
              type="number"
              min={1}
              max={365}
              value={amount}
              onChange={(e) => setAmount(Math.max(1, Number(e.target.value)))}
              className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Unit</label>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value as 'days' | 'months' | 'years')}
              className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            >
              <option value="days">Days</option>
              <option value="months">Months</option>
              <option value="years">Years</option>
            </select>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={isComplimentary}
            onChange={(e) => setIsComplimentary(e.target.checked)}
            className="w-4 h-4 rounded"
          />
          <span className="font-semibold">Complimentary Extension (No Charge)</span>
        </label>

        {!isComplimentary && (
          <div>
            <label className="block font-semibold mb-1">Recorded Payment Amount (PKR)</label>
            <input
              type="number"
              min={0}
              value={amountPaid}
              onChange={(e) => setAmountPaid(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
        )}

        <div>
          <label className="block font-semibold mb-1">Extension Notes</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Annual renewal receipt #INV-2026-44"
            className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E2E8F0] dark:border-[#262C47]">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" size="sm" icon={<Calendar className="w-3.5 h-3.5" />} disabled={saving}>
            {saving ? 'Extending...' : 'Confirm Extension'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// 4. Suspend School Modal
// ---------------------------------------------------------------------------
interface SuspendSchoolModalProps {
  isOpen: boolean;
  onClose: () => void;
  school: School | null;
  onConfirmSuspend: (schoolId: string, reason: string) => Promise<{ success: boolean; error?: string }>;
}

export const SuspendSchoolModal: React.FC<SuspendSchoolModalProps> = ({
  isOpen,
  onClose,
  school,
  onConfirmSuspend,
}) => {
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) setReason('');
  }, [isOpen]);

  if (!school) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await onConfirmSuspend(
      school.id,
      reason.trim() || 'Suspended by Super Admin due to administrative or billing review.'
    );
    setSaving(false);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Suspend School — ${school.name}`}
      description="All school users will be restricted from portal operations. All student & academic data remains intact."
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Immediate Access Suspension</p>
            <p className="mt-0.5">
              {school.studentsCount.toLocaleString()} student records and {school.teachersCount} faculty
              records will remain safely preserved while portal access is blocked.
            </p>
          </div>
        </div>

        <div>
          <label className="block font-semibold mb-1">Suspension Reason (Shown to School Portal)</label>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Overdue annual renewal invoice or policy compliance review..."
            className="w-full p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E2E8F0] dark:border-[#262C47]">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" size="sm" disabled={saving}>
            {saving ? 'Suspending...' : 'Confirm Suspension'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// 5. Safe Delete School Modal (Soft Delete vs Permanent Delete)
// ---------------------------------------------------------------------------
interface DeleteSchoolModalProps {
  isOpen: boolean;
  onClose: () => void;
  school: School | null;
  onDeleteSchool: (
    schoolId: string,
    mode: 'soft' | 'permanent',
    confirmCode?: string
  ) => Promise<{ success: boolean; error?: string }>;
}

export const DeleteSchoolModal: React.FC<DeleteSchoolModalProps> = ({
  isOpen,
  onClose,
  school,
  onDeleteSchool,
}) => {
  const [mode, setMode] = useState<'soft' | 'permanent'>('soft');
  const [confirmCode, setConfirmCode] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMode(school?.status === 'deleted' ? 'permanent' : 'soft');
      setConfirmCode('');
      setError(null);
    }
  }, [isOpen, school?.status]);

  if (!school) return null;

  const canPermanent = confirmCode.trim() === school.code;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === 'permanent' && !canPermanent) {
      setError(`Type exact school code "${school.code}" to authorize permanent deletion.`);
      return;
    }
    setDeleting(true);
    const res = await onDeleteSchool(school.id, mode, confirmCode.trim());
    setDeleting(false);
    if (!res.success) {
      setError(res.error || 'Deletion failed.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Delete School — ${school.name}`}
      description="Review data impact carefully before archiving or permanently removing this school tenant."
      maxWidth="md"
    >
      <form onSubmit={handleConfirm} className="space-y-4 text-xs">
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-200 space-y-1.5">
          <p className="font-bold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Impact Assessment</span>
          </p>
          <p>
            Affected records: <strong>{school.studentsCount.toLocaleString()} Students</strong>,{' '}
            <strong>{school.teachersCount} Teachers</strong>, <strong>{school.classesCount} Classes</strong>,
            and <strong>{school.papersGenerated} Examination Papers</strong>.
          </p>
        </div>

        {error && (
          <div className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-200">
            {error}
          </div>
        )}

        <div className="space-y-2">
          {school.status !== 'deleted' && (
            <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[#E2E8F0] dark:border-[#262C47] cursor-pointer hover:bg-[#F8FAFC] dark:hover:bg-[#1B2036]">
              <input
                type="radio"
                name="delete-mode"
                checked={mode === 'soft'}
                onChange={() => setMode('soft')}
                className="mt-0.5"
              />
              <div>
                <p className="font-bold text-[#14182E] dark:text-[#F1F5F9]">
                  Soft Delete / Archive (Recommended)
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                  Revokes school access and moves the tenant to Archived / Trash. Can be restored anytime with all records intact.
                </p>
              </div>
            </label>
          )}

          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-rose-200 dark:border-rose-500/30 cursor-pointer hover:bg-rose-50/40 dark:hover:bg-rose-500/10">
            <input
              type="radio"
              name="delete-mode"
              checked={mode === 'permanent'}
              onChange={() => setMode('permanent')}
              className="mt-0.5"
            />
            <div>
              <p className="font-bold text-rose-700 dark:text-rose-300">
                Permanent Irreversible Deletion
              </p>
              <p className="text-[11px] text-rose-600 dark:text-rose-400">
                Removes school tenant and subscription metadata permanently. Requires confirmation code.
              </p>
            </div>
          </label>
        </div>

        {mode === 'permanent' && (
          <div>
            <label className="block font-semibold mb-1">
              Type <span className="font-mono text-rose-600">{school.code}</span> to confirm permanent delete:
            </label>
            <input
              type="text"
              value={confirmCode}
              onChange={(e) => setConfirmCode(e.target.value)}
              placeholder={school.code}
              className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-rose-300 dark:border-rose-500/40"
            />
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E2E8F0] dark:border-[#262C47]">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={deleting}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="danger"
            size="sm"
            icon={<Trash2 className="w-3.5 h-3.5" />}
            disabled={deleting || (mode === 'permanent' && !canPermanent)}
          >
            {deleting
              ? 'Processing...'
              : mode === 'soft'
              ? 'Archive School (Soft Delete)'
              : 'Permanently Delete School'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// 6. Create / Edit Subscription Plan Modal
// ---------------------------------------------------------------------------
interface PlanFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingPlan?: SubscriptionPlan | null;
  onSavePlan: (
    payload: Omit<SubscriptionPlan, 'id' | 'createdAt' | 'updatedAt'>,
    planId?: string
  ) => Promise<{ success: boolean; error?: string }>;
}

export const PlanFormModal: React.FC<PlanFormModalProps> = ({
  isOpen,
  onClose,
  editingPlan,
  onSavePlan,
}) => {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [monthlyPrice, setMonthlyPrice] = useState(15000);
  const [annualPrice, setAnnualPrice] = useState(150000);
  const [maxStudents, setMaxStudents] = useState(1000);
  const [maxTeachers, setMaxTeachers] = useState(80);
  const [maxBranches, setMaxBranches] = useState(3);
  const [storageLimitMb, setStorageLimitMb] = useState(10240);
  const [trialDays, setTrialDays] = useState(14);
  const [enabledModules, setEnabledModules] = useState<SchoolModuleKey[]>(
    ALL_SCHOOL_MODULES.map((m) => m.key)
  );
  const [customRestrictions, setCustomRestrictions] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingPlan) {
      setName(editingPlan.name);
      setCode(editingPlan.code);
      setDescription(editingPlan.description);
      setMonthlyPrice(editingPlan.monthlyPrice);
      setAnnualPrice(editingPlan.annualPrice);
      setMaxStudents(editingPlan.maxStudents);
      setMaxTeachers(editingPlan.maxTeachers);
      setMaxBranches(editingPlan.maxBranches);
      setStorageLimitMb(editingPlan.storageLimitMb);
      setTrialDays(editingPlan.trialDays);
      setEnabledModules(editingPlan.enabledModules);
      setCustomRestrictions(editingPlan.customRestrictions || '');
      setIsActive(editingPlan.isActive);
    } else {
      setName('');
      setCode('');
      setDescription('');
      setMonthlyPrice(15000);
      setAnnualPrice(150000);
      setMaxStudents(1000);
      setMaxTeachers(80);
      setMaxBranches(3);
      setStorageLimitMb(10240);
      setTrialDays(14);
      setEnabledModules(['students', 'faculty', 'classes', 'admissions', 'attendance', 'fees', 'examinations', 'report_cards']);
      setCustomRestrictions('');
      setIsActive(true);
    }
  }, [isOpen, editingPlan]);

  const toggleModule = (key: SchoolModuleKey) => {
    setEnabledModules((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Plan name is required.');
      return;
    }
    setSaving(true);
    const res = await onSavePlan(
      {
        name: name.trim(),
        code: (code.trim() || name.trim().replace(/\s+/g, '_')).toUpperCase(),
        description: description.trim(),
        monthlyPrice: Number(monthlyPrice) || 0,
        annualPrice: Number(annualPrice) || 0,
        currency: 'PKR',
        maxStudents: Math.max(1, Number(maxStudents) || 100),
        maxTeachers: Math.max(1, Number(maxTeachers) || 10),
        maxBranches: Math.max(1, Number(maxBranches) || 1),
        storageLimitMb: Math.max(256, Number(storageLimitMb) || 1024),
        trialDays: Math.max(0, Number(trialDays) || 0),
        enabledModules,
        customRestrictions: customRestrictions.trim(),
        isActive,
      },
      editingPlan?.id
    );
    setSaving(false);
    if (!res.success) {
      setError(res.error || 'Failed to save plan.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingPlan ? `Edit Plan — ${editingPlan.name}` : 'Create Subscription Plan'}
      description="Configure student/staff quotas, storage limits, and module access enforced across school portals."
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold mb-1">Plan Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Growth Campus"
              className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Plan Code</label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="GROWTH"
              className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold mb-1">Plan Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summary of features and target campus size"
              className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Monthly Price (PKR)</label>
            <input
              type="number"
              min={0}
              value={monthlyPrice}
              onChange={(e) => setMonthlyPrice(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Annual Price (PKR)</label>
            <input
              type="number"
              min={0}
              value={annualPrice}
              onChange={(e) => setAnnualPrice(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Max Students Limit</label>
            <input
              type="number"
              min={1}
              value={maxStudents}
              onChange={(e) => setMaxStudents(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Max Teachers / Staff Limit</label>
            <input
              type="number"
              min={1}
              value={maxTeachers}
              onChange={(e) => setMaxTeachers(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Max Campuses / Branches</label>
            <input
              type="number"
              min={1}
              value={maxBranches}
              onChange={(e) => setMaxBranches(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Storage Limit (MB)</label>
            <input
              type="number"
              min={256}
              value={storageLimitMb}
              onChange={(e) => setStorageLimitMb(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Default Free Trial (Days)</label>
            <input
              type="number"
              min={0}
              value={trialDays}
              onChange={(e) => setTrialDays(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 rounded"
              />
              <span className="font-semibold">Plan Available for Assignment</span>
            </label>
          </div>
        </div>

        {/* Enabled Modules Checkboxes */}
        <div className="space-y-2">
          <label className="block font-bold text-[#14182E] dark:text-[#F1F5F9]">
            Enabled Modules ({enabledModules.length} of {ALL_SCHOOL_MODULES.length})
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {ALL_SCHOOL_MODULES.map((mod) => {
              const checked = enabledModules.includes(mod.key);
              return (
                <label
                  key={mod.key}
                  className={`flex items-start gap-2 p-2.5 rounded-xl border cursor-pointer transition ${
                    checked
                      ? 'border-indigo-300 dark:border-indigo-500/40 bg-indigo-50/50 dark:bg-indigo-500/10'
                      : 'border-[#E2E8F0] dark:border-[#262C47] bg-[#F8FAFC] dark:bg-[#1B2036]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleModule(mod.key)}
                    className="mt-0.5 rounded"
                  />
                  <div className="min-w-0">
                    <p className="font-semibold text-[#14182E] dark:text-[#F1F5F9] truncate">{mod.label}</p>
                    <p className="text-[10px] text-[#64748B] dark:text-[#94A3B8] line-clamp-1">{mod.description}</p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block font-semibold mb-1">Custom Restrictions / SLA Notes</label>
          <input
            type="text"
            value={customRestrictions}
            onChange={(e) => setCustomRestrictions(e.target.value)}
            placeholder="e.g. Dedicated onboarding support; custom domain SSL included"
            className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E2E8F0] dark:border-[#262C47]">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? 'Saving...' : editingPlan ? 'Save Plan Updates' : 'Create Subscription Plan'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
