'use client';

import { useState, useEffect } from "react";
import {
  AlertTriangle,
  Calendar,
  CreditCard,
  ShieldAlert,
  Trash2,
  Upload
} from "lucide-react";
import { Modal } from "../../components/ui/Modal";
import { Button } from "../../components/ui/Button";
import { SchoolLogo } from "../../components/shared/SchoolLogo";
import { processAndCompressLogo } from "../../lib/imageCompressor";
import { generateSchoolAbbreviation } from "../../lib/schoolBranding";
import {
  ALL_SCHOOL_MODULES,
  addDaysToDate,
  addMonthsToDate,
  addYearsToDate,
  toIsoDate
} from "../../lib/subscriptionUtils";
const SchoolFormModal = ({
  isOpen,
  onClose,
  editingSchool,
  plans,
  onSubmitSchool
}) => {
  const today = toIsoDate(/* @__PURE__ */ new Date());
  const defaultPlan = plans.find((p) => p.code === "STANDARD") || plans[0];
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [appShortName, setAppShortName] = useState("");
  const [board, setBoard] = useState("Federal Board (FBISE)");
  const [campusName, setCampusName] = useState("");
  const [district, setDistrict] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [address, setAddress] = useState("");
  const [principalName, setPrincipalName] = useState("");
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [academicSession, setAcademicSession] = useState("2026\u20132027");
  const [website, setWebsite] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [logoShape, setLogoShape] = useState("square");
  const [planId, setPlanId] = useState(defaultPlan?.id || "plan-standard");
  const [billingCycle, setBillingCycle] = useState("annual");
  const [startDate, setStartDate] = useState(today);
  const [expiryDate, setExpiryDate] = useState(addYearsToDate(today, 1));
  const [amountPaid, setAmountPaid] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingSchool) {
      setName(editingSchool.name);
      setCode(editingSchool.code);
      setAppShortName(editingSchool.appShortName || generateSchoolAbbreviation(editingSchool.name));
      setBoard(editingSchool.board);
      setCampusName(editingSchool.campusName);
      setDistrict(editingSchool.district);
      setContactEmail(editingSchool.contactEmail);
      setContactPhone(editingSchool.contactPhone);
      setAddress(editingSchool.address);
      setPrincipalName(editingSchool.principalName);
      setAdminName(editingSchool.adminName || editingSchool.principalName);
      setAdminEmail(editingSchool.adminEmail || editingSchool.contactEmail);
      setAcademicSession(editingSchool.academicSession || "2026\u20132027");
      setWebsite(editingSchool.website || "");
      setLogoUrl(editingSchool.logoUrl && editingSchool.logoUrl !== "/logo/schoolpro-logo.svg" ? editingSchool.logoUrl : "");
      setLogoShape(editingSchool.logoShape === "circle" ? "circle" : "square");
    } else {
      setName("");
      setCode("");
      setAppShortName("");
      setBoard("Federal Board (FBISE)");
      setCampusName("Main Campus");
      setDistrict("");
      setContactEmail("");
      setContactPhone("");
      setAddress("");
      setPrincipalName("");
      setAdminName("");
      setAdminEmail("");
      setAcademicSession("2026\u20132027");
      setWebsite("");
      setLogoUrl("");
      setLogoShape("square");
      setPlanId(defaultPlan?.id || "plan-standard");
      setBillingCycle("annual");
      setStartDate(today);
      setExpiryDate(addYearsToDate(today, 1));
      setAmountPaid(0);
    }
  }, [isOpen, editingSchool, defaultPlan?.id, today]);
  const handleCycleChange = (nextCycle) => {
    setBillingCycle(nextCycle);
    const chosenPlan = plans.find((p) => p.id === planId);
    if (nextCycle === "trial") {
      setExpiryDate(addDaysToDate(startDate, chosenPlan?.trialDays || 14));
      setAmountPaid(0);
    } else if (nextCycle === "monthly") {
      setExpiryDate(addMonthsToDate(startDate, 1));
    } else if (nextCycle === "quarterly") {
      setExpiryDate(addMonthsToDate(startDate, 3));
    } else if (nextCycle === "six_monthly") {
      setExpiryDate(addMonthsToDate(startDate, 6));
    } else if (nextCycle === "annual") {
      setExpiryDate(addYearsToDate(startDate, 1));
    }
  };
  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const compressed = await processAndCompressLogo(file);
    if (!compressed.success) {
      setError(compressed.error || "Logo must be a PNG, JPG, JPEG, or WebP file under 50 KB.");
      return;
    }
    setLogoUrl(compressed.dataUrl);
    setError(null);
  };
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !contactEmail.trim() || !principalName.trim()) {
      setError("School name, contact email, and principal name are required.");
      return;
    }
    setSubmitting(true);
    const payload = editingSchool ? {
      name: name.trim(),
      code: code.trim(),
      appShortName: appShortName.trim() || generateSchoolAbbreviation(name),
      board,
      campusName: campusName.trim() || "Main Campus",
      district: district.trim() || "Islamabad",
      contactEmail: contactEmail.trim(),
      contactPhone: contactPhone.trim(),
      address: address.trim(),
      principalName: principalName.trim(),
      adminName: adminName.trim() || principalName.trim(),
      adminEmail: adminEmail.trim() || contactEmail.trim(),
      academicSession: academicSession.trim(),
      website: website.trim(),
      logoUrl,
      logoShape
    } : {
      name: name.trim(),
      code: code.trim() || void 0,
      appShortName: appShortName.trim() || generateSchoolAbbreviation(name),
      board,
      campusName: campusName.trim() || "Main Campus",
      district: district.trim() || "Islamabad",
      contactEmail: contactEmail.trim(),
      contactPhone: contactPhone.trim() || "+92-300-0000000",
      address: address.trim() || `${district.trim() || "Main Road"}, Pakistan`,
      principalName: principalName.trim(),
      adminName: adminName.trim() || principalName.trim(),
      adminEmail: adminEmail.trim() || contactEmail.trim(),
      academicSession: academicSession.trim(),
      website: website.trim(),
      logoUrl,
      logoShape,
      planId,
      billingCycle,
      isTrial: billingCycle === "trial",
      startDate,
      expiryDate,
      amountPaid: Number(amountPaid) || 0
    };
    const res = await onSubmitSchool(payload, Boolean(editingSchool));
    setSubmitting(false);
    if (!res.success) {
      setError(res.error || "Failed to save school record.");
      return;
    }
    onClose();
  };
  return <Modal
    isOpen={isOpen}
    onClose={onClose}
    title={editingSchool ? `Edit School \u2014 ${editingSchool.name}` : "Register New School Tenant"}
    description={editingSchool ? "Update institution branding, contact details, principal & administrator metadata." : "Provision an isolated school workspace with an initial subscription plan and limits."}
    maxWidth="2xl"
  >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {error && <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>}

        {
    /* Logo + Basic Identity */
  }
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
          <SchoolLogo
            logoUrl={logoUrl}
            logoShape={logoShape}
            schoolName={name || "School"}
            size="xl"
            className="border border-[#E2E8F0] dark:border-[#262C47]"
          />
          <div className="flex-1 min-w-0 space-y-2">
            <p className="font-bold text-[#14182E] dark:text-[#F1F5F9]">Institution Logo (Max 50 KB)</p>
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              PNG, JPG, JPEG, or WebP. Larger images are auto-compressed under 50 KB. Used in portal, PDFs &amp; mobile PWA icon.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#262C47] bg-white dark:bg-[#141729] hover:border-indigo-400 cursor-pointer font-semibold text-[11px]">
                <Upload className="w-3.5 h-3.5 text-[#4F46E5]" />
                <span>{logoUrl ? "Replace Logo" : "Upload Logo"}</span>
                <input type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" className="sr-only" onChange={handleLogoUpload} />
              </label>
              {logoUrl && (
                <button
                  type="button"
                  onClick={() => setLogoUrl("")}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 font-semibold text-[11px] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              )}
              <div className="inline-flex items-center rounded-lg border border-[#E2E8F0] dark:border-[#262C47] overflow-hidden text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setLogoShape("square")}
                  className={`px-2.5 py-1.5 cursor-pointer ${logoShape === "square" ? "bg-indigo-600 text-white" : "bg-white dark:bg-[#141729] text-[#64748B]"}`}
                >
                  Square
                </button>
                <button
                  type="button"
                  onClick={() => setLogoShape("circle")}
                  className={`px-2.5 py-1.5 cursor-pointer ${logoShape === "circle" ? "bg-indigo-600 text-white" : "bg-white dark:bg-[#141729] text-[#64748B]"}`}
                >
                  Circle
                </button>
              </div>
            </div>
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
            <label className="block font-semibold mb-1">
              Mobile App Abbreviation (PWA){" "}
              {name.trim() && (
                <span className="text-[10px] font-normal text-indigo-600 dark:text-indigo-400">
                  · Suggested: {generateSchoolAbbreviation(name)}
                </span>
              )}
            </label>
            <input
    type="text"
    maxLength={12}
    value={appShortName}
    onChange={(e) => setAppShortName(e.target.value.toUpperCase())}
    placeholder={name.trim() ? generateSchoolAbbreviation(name) : "Auto-suggested (e.g. RUS)"}
    className="w-full h-9 px-3 rounded-xl font-mono uppercase bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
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
    onChange={(e) => setBoard(e.target.value)}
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

        {
    /* Initial Subscription Section on Create */
  }
        {!editingSchool && <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] space-y-3">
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
                  {plans.map((p) => <option key={p.id} value={p.id}>
                      {p.name}
                    </option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Billing Mode</label>
                <select
    value={billingCycle}
    onChange={(e) => handleCycleChange(e.target.value)}
    className="w-full h-9 px-2.5 rounded-xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
  >
                  <option value="trial">Free Trial</option>
                  <option value="monthly">Monthly (1 Month)</option>
                  <option value="quarterly">Quarterly (3 Months)</option>
                  <option value="six_monthly">Six-Monthly (6 Months)</option>
                  <option value="annual">Yearly (12 Months)</option>
                  <option value="custom">Custom Duration</option>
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
            {billingCycle !== "trial" && <div className="max-w-xs">
                <label className="block font-semibold mb-1">Recorded Initial Payment (PKR)</label>
                <input
    type="number"
    min={0}
    value={amountPaid}
    onChange={(e) => setAmountPaid(Number(e.target.value))}
    className="w-full h-9 px-2.5 rounded-xl font-mono bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
  />
              </div>}
          </div>}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E2E8F0] dark:border-[#262C47]">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={submitting}>
            {submitting ? "Saving..." : editingSchool ? "Save School Changes" : "Create School Tenant"}
          </Button>
        </div>
      </form>
    </Modal>;
};
const SubscriptionManageModal = ({
  isOpen,
  onClose,
  school,
  subscription,
  plans,
  onSaveSubscription
}) => {
  const today = toIsoDate(/* @__PURE__ */ new Date());
  const [schoolName, setSchoolName] = useState("");
  const [planId, setPlanId] = useState(plans[0]?.id || "plan-standard");
  const [billingCycle, setBillingCycle] = useState("annual");
  const [status, setStatus] = useState("active");
  const [accountStatus, setAccountStatus] = useState("active");
  const [startDate, setStartDate] = useState(today);
  const [expiryDate, setExpiryDate] = useState(addYearsToDate(today, 1));
  const [renewalDate, setRenewalDate] = useState(addYearsToDate(today, 1));
  const [subscriptionPrice, setSubscriptionPrice] = useState(0);
  const [paymentStatus, setPaymentStatus] = useState("pending_payment");
  const [paymentMethod, setPaymentMethod] = useState("Bank Transfer");
  const [transactionRef, setTransactionRef] = useState("");
  const [isTrial, setIsTrial] = useState(false);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [complimentaryDays, setComplimentaryDays] = useState(0);
  const [amountPaid, setAmountPaid] = useState(0);
  const [expiredAccessPolicy, setExpiredAccessPolicy] = useState("blocked");
  const [gracePeriodDays, setGracePeriodDays] = useState(0);
  const [autoRenew, setAutoRenew] = useState(true);
  const [recordPayment, setRecordPayment] = useState(false);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (!isOpen || !school) return;
    setError(null);
    setRecordPayment(false);
    setSchoolName(school.name || "");
    setAccountStatus(school.status || "active");
    if (subscription) {
      const matched = plans.find((p) => p.id === subscription.planId) || plans[0];
      setPlanId(subscription.planId);
      setBillingCycle(subscription.billingCycle || "annual");
      setStatus(subscription.status || "active");
      setStartDate(subscription.startDate || today);
      setExpiryDate(subscription.expiryDate || subscription.endDate || addYearsToDate(today, 1));
      setRenewalDate(subscription.renewalDate || subscription.expiryDate || addYearsToDate(today, 1));
      setSubscriptionPrice(subscription.subscriptionPrice ?? matched?.annualPrice ?? 0);
      setPaymentStatus(subscription.paymentStatus || school.paymentStatus || "paid");
      setPaymentMethod(subscription.paymentMethod || "Bank Transfer");
      setTransactionRef(subscription.transactionRef || subscription.lastTransactionRef || "");
      setIsTrial(Boolean(subscription.isTrial));
      setDiscountPercent(subscription.discountPercent || 0);
      setComplimentaryDays(subscription.complimentaryDays || 0);
      setAmountPaid(subscription.amountPaid || 0);
      setExpiredAccessPolicy(subscription.expiredAccessPolicy || "blocked");
      setGracePeriodDays(subscription.gracePeriodDays ?? 0);
      setAutoRenew(subscription.autoRenew !== false);
      setNotes(subscription.adminNotes || subscription.notes || "");
    } else {
      const matchedPlan = plans.find((p) => p.name === school.subscriptionPlan) || plans[0];
      setPlanId(matchedPlan?.id || "plan-standard");
      setBillingCycle("annual");
      setStatus("pending_payment");
      setStartDate(today);
      const nextExp = addYearsToDate(today, 1);
      setExpiryDate(nextExp);
      setRenewalDate(nextExp);
      setSubscriptionPrice(matchedPlan?.annualPrice || 0);
      setPaymentStatus("pending_payment");
      setPaymentMethod("Bank Transfer");
      setTransactionRef("");
      setIsTrial(false);
      setDiscountPercent(0);
      setComplimentaryDays(0);
      setAmountPaid(0);
      setExpiredAccessPolicy("blocked");
      setGracePeriodDays(0);
      setAutoRenew(true);
      setNotes("");
    }
  }, [isOpen, school, subscription, plans, today]);
  if (!school) return null;
  const selectedPlan = plans.find((p) => p.id === planId);
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!startDate || !expiryDate || expiryDate < startDate) {
      setError("Expiry date must be on or after the start date.");
      return;
    }
    setSaving(true);
    const res = await onSaveSubscription(school.id, {
      schoolName: schoolName.trim(),
      accountStatus,
      planId,
      billingCycle: isTrial ? "trial" : billingCycle,
      status,
      startDate,
      expiryDate,
      renewalDate,
      subscriptionPrice: Number(subscriptionPrice) || 0,
      paymentStatus,
      paymentMethod,
      transactionRef: transactionRef.trim(),
      isTrial,
      discountPercent: Number(discountPercent) || 0,
      complimentaryDays: Number(complimentaryDays) || 0,
      amountPaid: Number(amountPaid) || 0,
      amountRecorded: Number(amountPaid) || 0,
      recordPayment,
      expiredAccessPolicy,
      gracePeriodDays: Number(gracePeriodDays) || 0,
      autoRenew,
      adminNotes: notes.trim(),
      notes: notes.trim()
    });
    setSaving(false);
    if (!res.success) {
      setError(res.error || "Failed to save subscription.");
      return;
    }
    onClose();
  };
  return <Modal
    isOpen={isOpen}
    onClose={onClose}
    title={`Edit Subscription — ${school.name}`}
    description="Edit all subscription, pricing, payment, renewal, grace period, account status, transaction reference, and admin notes. Approval status is managed separately."
    maxWidth="xl"
  >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {error && <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300">
            {error}
          </div>}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block font-semibold mb-1">School Name *</label>
            <input
    type="text"
    required
    value={schoolName}
    onChange={(e) => setSchoolName(e.target.value)}
    className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
  />
          </div>

          <div>
            <label className="block font-semibold mb-1">Account Activation Status</label>
            <select
    value={accountStatus}
    onChange={(e) => setAccountStatus(e.target.value)}
    className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
  >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1">Subscription Plan *</label>
            <select
    value={planId}
    onChange={(e) => setPlanId(e.target.value)}
    className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
  >
              {plans.map((p) => <option key={p.id} value={p.id}>
                  {p.name} ({p.maxStudents} stu)
                </option>)}
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1">Duration / Billing Cycle</label>
            <select
    value={isTrial ? "trial" : billingCycle}
    onChange={(e) => {
      const v = e.target.value;
      setBillingCycle(v);
      setIsTrial(v === "trial");
      let nextExp = expiryDate;
      if (v === "trial") nextExp = addDaysToDate(startDate, selectedPlan?.trialDays || 14);
      else if (v === "monthly") nextExp = addMonthsToDate(startDate, 1);
      else if (v === "quarterly") nextExp = addMonthsToDate(startDate, 3);
      else if (v === "six_monthly") nextExp = addMonthsToDate(startDate, 6);
      else if (v === "annual") nextExp = addYearsToDate(startDate, 1);
      setExpiryDate(nextExp);
      setRenewalDate(nextExp);
    }}
    className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
  >
              <option value="monthly">Monthly (1 Month)</option>
              <option value="quarterly">Quarterly (3 Months)</option>
              <option value="six_monthly">Six-Monthly (6 Months)</option>
              <option value="annual">Yearly (12 Months)</option>
              <option value="custom">Custom Duration</option>
              <option value="trial">Free Trial</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1">Subscription Status</label>
            <select
    value={status}
    onChange={(e) => setStatus(e.target.value)}
    className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
  >
              <option value="pending_payment">Pending Payment</option>
              <option value="active">Active</option>
              <option value="trial">Trial</option>
              <option value="expired">Expired</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1">Subscription Price (PKR)</label>
            <input
    type="number"
    min={0}
    value={subscriptionPrice}
    onChange={(e) => setSubscriptionPrice(Number(e.target.value))}
    className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
  />
          </div>

          <div>
            <label className="block font-semibold mb-1">Payment Amount (PKR)</label>
            <input
    type="number"
    min={0}
    value={amountPaid}
    onChange={(e) => setAmountPaid(Number(e.target.value))}
    className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
  />
          </div>

          <div>
            <label className="block font-semibold mb-1">Payment Status</label>
            <select
    value={paymentStatus}
    onChange={(e) => setPaymentStatus(e.target.value)}
    className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
  >
              <option value="pending_payment">Pending Payment</option>
              <option value="paid">Paid</option>
              <option value="partial">Partial</option>
              <option value="unpaid">Unpaid</option>
              <option value="overdue">Overdue</option>
              <option value="refunded">Refunded</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1">Payment Method</label>
            <select
    value={paymentMethod}
    onChange={(e) => setPaymentMethod(e.target.value)}
    className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
  >
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="JazzCash">JazzCash</option>
              <option value="EasyPaisa">EasyPaisa</option>
              <option value="Cash">Cash</option>
              <option value="Card">Card</option>
              <option value="Online">Online</option>
              <option value="Cheque">Cheque</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block font-semibold mb-1">Payment Transaction Reference</label>
            <input
    type="text"
    value={transactionRef}
    onChange={(e) => setTransactionRef(e.target.value)}
    placeholder="e.g. TXN-2026-8842 / Bank Slip #"
    className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
  />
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
            <label className="block font-semibold mb-1">Renewal Date</label>
            <input
    type="date"
    value={renewalDate}
    onChange={(e) => setRenewalDate(e.target.value)}
    className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
  />
          </div>

          <div>
            <label className="block font-semibold mb-1">Discount (%)</label>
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
            <label className="block font-semibold mb-1">Grace Period (Days)</label>
            <input
    type="number"
    min={0}
    max={60}
    value={gracePeriodDays}
    onChange={(e) => setGracePeriodDays(Number(e.target.value))}
    className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
  />
          </div>

          <div>
            <label className="block font-semibold mb-1">Expired Access Policy</label>
            <select
    value={expiredAccessPolicy}
    onChange={(e) => setExpiredAccessPolicy(e.target.value)}
    className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
  >
              <option value="blocked">Block Portal Access (Data Preserved)</option>
              <option value="grace_period">Grace Period (Temporary Full Access)</option>
              <option value="read_only">Read-Only Mode</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-1">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
    type="checkbox"
    checked={autoRenew}
    onChange={(e) => setAutoRenew(e.target.checked)}
    className="w-4 h-4 rounded"
  />
            <span className="font-semibold">Auto-Renew Enabled</span>
          </label>

          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
    type="checkbox"
    checked={recordPayment}
    onChange={(e) => setRecordPayment(e.target.checked)}
    className="w-4 h-4 rounded"
  />
            <span className="font-semibold">Log payment entry in Payments History</span>
          </label>
        </div>

        <div>
          <label className="block font-semibold mb-1">Internal Admin Notes</label>
          <textarea
    rows={2}
    value={notes}
    onChange={(e) => setNotes(e.target.value)}
    placeholder="Reason for plan change, invoice reference, payment confirmation notes..."
    className="w-full p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
  />
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E2E8F0] dark:border-[#262C47]">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? "Saving..." : "Apply Subscription Changes"}
          </Button>
        </div>
      </form>
    </Modal>;
};
const QuickExtendModal = ({
  isOpen,
  onClose,
  school,
  subscription,
  onExtend
}) => {
  const [unit, setUnit] = useState("months");
  const [amount, setAmount] = useState(1);
  const [isComplimentary, setIsComplimentary] = useState(false);
  const [amountPaid, setAmountPaid] = useState(0);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (isOpen) {
      setUnit("months");
      setAmount(1);
      setIsComplimentary(false);
      setAmountPaid(0);
      setNotes("");
      setError(null);
    }
  }, [isOpen]);
  if (!school) return null;
  const currentExpiry = subscription?.expiryDate || toIsoDate(/* @__PURE__ */ new Date());
  const today = toIsoDate(/* @__PURE__ */ new Date());
  const baseDate = currentExpiry > today ? currentExpiry : today;
  const previewNextExpiry = unit === "days" ? addDaysToDate(baseDate, Math.max(1, amount)) : unit === "months" ? addMonthsToDate(baseDate, Math.max(1, amount)) : addYearsToDate(baseDate, Math.max(1, amount));
  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const res = await onExtend(school.id, {
      unit,
      amount: Math.max(1, amount),
      isComplimentary,
      amountPaid: isComplimentary ? 0 : Number(amountPaid) || 0,
      notes: notes.trim()
    });
    setSaving(false);
    if (!res.success) {
      setError(res.error || "Failed to extend subscription.");
      return;
    }
    onClose();
  };
  return <Modal
    isOpen={isOpen}
    onClose={onClose}
    title={`Extend Subscription \u2014 ${school.name}`}
    description="Extend expiry date by days, months, or years with optional complimentary days."
    maxWidth="md"
  >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {error && <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300">
            {error}
          </div>}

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
    onChange={(e) => setUnit(e.target.value)}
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

        {!isComplimentary && <div>
            <label className="block font-semibold mb-1">Recorded Payment Amount (PKR)</label>
            <input
    type="number"
    min={0}
    value={amountPaid}
    onChange={(e) => setAmountPaid(Number(e.target.value))}
    className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
  />
          </div>}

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
            {saving ? "Extending..." : "Confirm Extension"}
          </Button>
        </div>
      </form>
    </Modal>;
};
const SuspendSchoolModal = ({
  isOpen,
  onClose,
  school,
  onConfirmSuspend
}) => {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (isOpen) setReason("");
  }, [isOpen]);
  if (!school) return null;
  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    await onConfirmSuspend(
      school.id,
      reason.trim() || "Suspended by Super Admin due to administrative or billing review."
    );
    setSaving(false);
    onClose();
  };
  return <Modal
    isOpen={isOpen}
    onClose={onClose}
    title={`Suspend School \u2014 ${school.name}`}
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
            {saving ? "Suspending..." : "Confirm Suspension"}
          </Button>
        </div>
      </form>
    </Modal>;
};
const DeleteSchoolModal = ({
  isOpen,
  onClose,
  school,
  onDeleteSchool
}) => {
  const [mode, setMode] = useState("soft");
  const [confirmCode, setConfirmCode] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (isOpen) {
      setMode(school?.status === "deleted" ? "permanent" : "soft");
      setConfirmCode("");
      setError(null);
    }
  }, [isOpen, school?.status]);
  if (!school) return null;
  const canPermanent = confirmCode.trim() === school.code;
  const handleConfirm = async (e) => {
    e.preventDefault();
    setError(null);
    if (mode === "permanent" && !canPermanent) {
      setError(`Type exact school code "${school.code}" to authorize permanent deletion.`);
      return;
    }
    setDeleting(true);
    const res = await onDeleteSchool(school.id, mode, confirmCode.trim());
    setDeleting(false);
    if (!res.success) {
      setError(res.error || "Deletion failed.");
      return;
    }
    onClose();
  };
  return <Modal
    isOpen={isOpen}
    onClose={onClose}
    title={`Delete School \u2014 ${school.name}`}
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
            Affected records: <strong>{school.studentsCount.toLocaleString()} Students</strong>,{" "}
            <strong>{school.teachersCount} Teachers</strong>, <strong>{school.classesCount} Classes</strong>,
            and <strong>{school.papersGenerated} Examination Papers</strong>.
          </p>
        </div>

        {error && <div className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-200">
            {error}
          </div>}

        <div className="space-y-2">
          {school.status !== "deleted" && <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[#E2E8F0] dark:border-[#262C47] cursor-pointer hover:bg-[#F8FAFC] dark:hover:bg-[#1B2036]">
              <input
    type="radio"
    name="delete-mode"
    checked={mode === "soft"}
    onChange={() => setMode("soft")}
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
            </label>}

          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-rose-200 dark:border-rose-500/30 cursor-pointer hover:bg-rose-50/40 dark:hover:bg-rose-500/10">
            <input
    type="radio"
    name="delete-mode"
    checked={mode === "permanent"}
    onChange={() => setMode("permanent")}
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

        {mode === "permanent" && <div>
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
          </div>}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E2E8F0] dark:border-[#262C47]">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={deleting}>
            Cancel
          </Button>
          <Button
    type="submit"
    variant="danger"
    size="sm"
    icon={<Trash2 className="w-3.5 h-3.5" />}
    disabled={deleting || mode === "permanent" && !canPermanent}
  >
            {deleting ? "Processing..." : mode === "soft" ? "Archive School (Soft Delete)" : "Permanently Delete School"}
          </Button>
        </div>
      </form>
    </Modal>;
};
const PlanFormModal = ({
  isOpen,
  onClose,
  editingPlan,
  onSavePlan
}) => {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [monthlyPrice, setMonthlyPrice] = useState(15e3);
  const [annualPrice, setAnnualPrice] = useState(15e4);
  const [maxStudents, setMaxStudents] = useState(1e3);
  const [maxTeachers, setMaxTeachers] = useState(80);
  const [maxBranches, setMaxBranches] = useState(3);
  const [storageLimitMb, setStorageLimitMb] = useState(10240);
  const [trialDays, setTrialDays] = useState(14);
  const [enabledModules, setEnabledModules] = useState(
    ALL_SCHOOL_MODULES.map((m) => m.key)
  );
  const [customRestrictions, setCustomRestrictions] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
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
      setCustomRestrictions(editingPlan.customRestrictions || "");
      setIsActive(editingPlan.isActive);
    } else {
      setName("");
      setCode("");
      setDescription("");
      setMonthlyPrice(15e3);
      setAnnualPrice(15e4);
      setMaxStudents(1e3);
      setMaxTeachers(80);
      setMaxBranches(3);
      setStorageLimitMb(10240);
      setTrialDays(14);
      setEnabledModules(["students", "faculty", "classes", "admissions", "attendance", "fees", "examinations", "report_cards"]);
      setCustomRestrictions("");
      setIsActive(true);
    }
  }, [isOpen, editingPlan]);
  const toggleModule = (key) => {
    setEnabledModules(
      (prev) => prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Plan name is required.");
      return;
    }
    setSaving(true);
    const res = await onSavePlan(
      {
        name: name.trim(),
        code: (code.trim() || name.trim().replace(/\s+/g, "_")).toUpperCase(),
        description: description.trim(),
        monthlyPrice: Number(monthlyPrice) || 0,
        annualPrice: Number(annualPrice) || 0,
        currency: "PKR",
        maxStudents: Math.max(1, Number(maxStudents) || 100),
        maxTeachers: Math.max(1, Number(maxTeachers) || 10),
        maxBranches: Math.max(1, Number(maxBranches) || 1),
        storageLimitMb: Math.max(256, Number(storageLimitMb) || 1024),
        trialDays: Math.max(0, Number(trialDays) || 0),
        enabledModules,
        customRestrictions: customRestrictions.trim(),
        isActive
      },
      editingPlan?.id
    );
    setSaving(false);
    if (!res.success) {
      setError(res.error || "Failed to save plan.");
      return;
    }
    onClose();
  };
  return <Modal
    isOpen={isOpen}
    onClose={onClose}
    title={editingPlan ? `Edit Plan \u2014 ${editingPlan.name}` : "Create Subscription Plan"}
    description="Configure student/staff quotas, storage limits, and module access enforced across school portals."
    maxWidth="2xl"
  >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {error && <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300">
            {error}
          </div>}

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

        {
    /* Enabled Modules Checkboxes */
  }
        <div className="space-y-2">
          <label className="block font-bold text-[#14182E] dark:text-[#F1F5F9]">
            Enabled Modules ({enabledModules.length} of {ALL_SCHOOL_MODULES.length})
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {ALL_SCHOOL_MODULES.map((mod) => {
    const checked = enabledModules.includes(mod.key);
    return <label
      key={mod.key}
      className={`flex items-start gap-2 p-2.5 rounded-xl border cursor-pointer transition ${checked ? "border-indigo-300 dark:border-indigo-500/40 bg-indigo-50/50 dark:bg-indigo-500/10" : "border-[#E2E8F0] dark:border-[#262C47] bg-[#F8FAFC] dark:bg-[#1B2036]"}`}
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
                </label>;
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
            {saving ? "Saving..." : editingPlan ? "Save Plan Updates" : "Create Subscription Plan"}
          </Button>
        </div>
      </form>
    </Modal>;
};
export {
  DeleteSchoolModal,
  PlanFormModal,
  QuickExtendModal,
  SchoolFormModal,
  SubscriptionManageModal,
  SuspendSchoolModal
};
