const ALL_SCHOOL_MODULES = [
  { key: "students", label: "Students Directory", description: "Student profiles, search & exports" },
  { key: "faculty", label: "Faculty & Staff", description: "Teacher rosters & assignments" },
  { key: "classes", label: "Classes & Sections", description: "Class structure & room allocation" },
  { key: "admissions", label: "Admissions Intake", description: "New enrollments & pipeline" },
  { key: "attendance", label: "Daily Attendance", description: "Class & section attendance tracking" },
  { key: "fees", label: "Fee Management", description: "Fee challans, ledger & defaulters" },
  { key: "examinations", label: "Examinations", description: "Exam schedules & marks entry" },
  { key: "ai_paper_generator", label: "AI Paper Generator", description: "Textbook-grounded exam generation" },
  { key: "online_exams", label: "Online Exams", description: "Live digital exam room" },
  { key: "report_cards", label: "Report Cards", description: "Term grade sheets & transcripts" },
  { key: "whatsapp_messaging", label: "WhatsApp Messaging", description: "Parent & staff alerts" },
  { key: "analytics", label: "Academic Analytics", description: "Item analysis & performance charts" }
];
const MAIN_ADMIN_CONTACT = {
  phone: "03255960101",
  whatsappNumber: "923255960101",
  whatsappUrl: "https://wa.me/923255960101"
};
const BILLING_CYCLES = [
  { value: "monthly", label: "Monthly (1 Month)", months: 1 },
  { value: "quarterly", label: "Quarterly (3 Months)", months: 3 },
  { value: "six_monthly", label: "Six-Monthly (6 Months)", months: 6 },
  { value: "annual", label: "Yearly (12 Months)", months: 12 },
  { value: "trial", label: "Trial Period", months: 0 },
  { value: "custom", label: "Custom Dates", months: 0 }
];
const APPROVAL_STATUSES = [
  { value: "pending", label: "Pending Approval" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" }
];
const PAYMENT_STATUSES = [
  { value: "pending_payment", label: "Pending Payment" },
  { value: "paid", label: "Paid" },
  { value: "partial", label: "Partial" },
  { value: "unpaid", label: "Unpaid" },
  { value: "overdue", label: "Overdue" },
  { value: "refunded", label: "Refunded" }
];
const DEFAULT_PLATFORM_SETTINGS = {
  defaultExpiredAccessPolicy: "blocked",
  defaultGracePeriodDays: 0,
  expiryWarningDays: 14,
  allowSelfRegistrationTrial: true,
  defaultTrialDays: 14,
  adminContactPhone: MAIN_ADMIN_CONTACT.phone,
  adminWhatsappUrl: MAIN_ADMIN_CONTACT.whatsappUrl
};
function toIsoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
function addDaysToDate(isoDate, days) {
  const base = parseIsoDate(isoDate) || /* @__PURE__ */ new Date();
  const next = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + days));
  return next.toISOString().split("T")[0];
}
function addMonthsToDate(isoDate, months) {
  const base = parseIsoDate(isoDate) || /* @__PURE__ */ new Date();
  const next = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + months, base.getUTCDate()));
  return next.toISOString().split("T")[0];
}
function addYearsToDate(isoDate, years) {
  const base = parseIsoDate(isoDate) || /* @__PURE__ */ new Date();
  const next = new Date(Date.UTC(base.getUTCFullYear() + years, base.getUTCMonth(), base.getUTCDate()));
  return next.toISOString().split("T")[0];
}
function computeExpiryForCycle(startDate, billingCycle, trialDays = 14, customDays = 0) {
  const cycle = String(billingCycle || "annual").toLowerCase();
  if (cycle === "monthly") return addMonthsToDate(startDate, 1);
  if (cycle === "quarterly") return addMonthsToDate(startDate, 3);
  if (cycle === "six_monthly" || cycle === "semi_annual" || cycle === "6_months") return addMonthsToDate(startDate, 6);
  if (cycle === "yearly" || cycle === "annual") return addYearsToDate(startDate, 1);
  if (cycle === "custom" && Number(customDays) > 0) return addDaysToDate(startDate, Number(customDays));
  return addDaysToDate(startDate, Number(trialDays) || 14);
}
function formatBillingCycleLabel(cycle) {
  switch (String(cycle || "").toLowerCase()) {
    case "monthly":
      return "Monthly";
    case "quarterly":
      return "Quarterly";
    case "six_monthly":
    case "semi_annual":
      return "Six-Monthly";
    case "annual":
    case "yearly":
      return "Yearly";
    case "trial":
      return "Trial";
    case "custom":
      return "Custom";
    default:
      return cycle || "Annual";
  }
}
function parseIsoDate(isoDate) {
  if (!isoDate) return null;
  const clean = isoDate.trim().slice(0, 10);
  const parts = clean.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const [year, month, day] = parts;
  return new Date(Date.UTC(year, month - 1, day));
}
function computeRemainingDays(expiryDate, now = /* @__PURE__ */ new Date()) {
  const exp = parseIsoDate(expiryDate);
  if (!exp) return 0;
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.floor((exp.getTime() - todayUtc) / (1e3 * 60 * 60 * 24));
}
function computeEffectiveSubscriptionStatus(sub, schoolStatus, warningDays = 14, now = /* @__PURE__ */ new Date()) {
  if (schoolStatus === "suspended" || sub?.status === "suspended") {
    return "suspended";
  }
  if (!sub) {
    return "pending_payment";
  }
  if (sub.status === "pending_payment" || sub.status === "pending") {
    return "pending_payment";
  }
  if (sub.status === "cancelled") {
    return "cancelled";
  }
  const remaining = computeRemainingDays(sub.expiryDate, now);
  if (remaining < 0 || sub.status === "expired") {
    if (remaining >= 0 && sub.status === "expired") {
      if (sub.isTrial || sub.billingCycle === "trial") return "trial";
      return remaining <= warningDays ? "expiring_soon" : "active";
    }
    return "expired";
  }
  if (sub.isTrial || sub.billingCycle === "trial") {
    return "trial";
  }
  if (remaining <= warningDays) {
    return "expiring_soon";
  }
  return "active";
}
function isSubscriptionExpiringSoon(sub, schoolStatus, windowDays = 30, now = /* @__PURE__ */ new Date()) {
  if (!sub) return false;
  const effective = computeEffectiveSubscriptionStatus(sub, schoolStatus, windowDays, now);
  if (effective === "suspended" || effective === "cancelled" || effective === "expired") {
    return false;
  }
  const remaining = computeRemainingDays(sub.expiryDate, now);
  return remaining >= 0 && remaining <= windowDays;
}
function evaluateSchoolPortalAccess(school, subscription, warningDays = 14, now = /* @__PURE__ */ new Date()) {
  const expiryIso = subscription?.expiryDate || subscription?.endDate;
  const normalizedSub = subscription ? { ...subscription, expiryDate: expiryIso } : null;
  const remainingDays = normalizedSub ? computeRemainingDays(normalizedSub.expiryDate, now) : 365;
  const effectiveStatus = computeEffectiveSubscriptionStatus(normalizedSub, school.status, warningDays, now);
  const policy = normalizedSub?.expiredAccessPolicy || "blocked";
  const graceWindow = Number(normalizedSub?.gracePeriodDays ?? 0);
  const approvalStatus = String(school?.approvalStatus || "approved").toLowerCase();
  if (school.status === "deleted") {
    return {
      accessMode: "blocked",
      blockReason: "SCHOOL_ARCHIVED",
      approvalStatus,
      effectiveStatus: "suspended",
      remainingDays,
      graceDaysRemaining: 0,
      alertTone: "danger",
      alertTitle: "School Workspace Archived",
      alertMessage: "This institution workspace has been archived by the Main Admin. Contact support to restore access."
    };
  }
  if (approvalStatus === "pending") {
    return {
      accessMode: "blocked",
      blockReason: "SCHOOL_PENDING_APPROVAL",
      approvalStatus: "pending",
      effectiveStatus,
      remainingDays,
      graceDaysRemaining: 0,
      alertTone: "warning",
      alertTitle: "Your School Account Is Pending Approval",
      alertMessage: "Your school portal is currently awaiting approval from the Main Admin."
    };
  }
  if (approvalStatus === "rejected") {
    return {
      accessMode: "blocked",
      blockReason: "SCHOOL_REJECTED",
      approvalStatus: "rejected",
      effectiveStatus,
      remainingDays,
      graceDaysRemaining: 0,
      alertTone: "danger",
      alertTitle: "School Account Approval Rejected",
      alertMessage: school.rejectionReason?.trim() || `Your school account approval request was declined by the Main Admin. Contact Admin: ${MAIN_ADMIN_CONTACT.phone}.`
    };
  }
  if (school.status === "suspended" || effectiveStatus === "suspended") {
    return {
      accessMode: "blocked",
      blockReason: school.status === "suspended" ? "SCHOOL_SUSPENDED" : "SUBSCRIPTION_SUSPENDED",
      approvalStatus,
      effectiveStatus: "suspended",
      remainingDays,
      graceDaysRemaining: 0,
      alertTone: "danger",
      alertTitle: "Institution Access Suspended",
      alertMessage: school.suspensionReason?.trim() || "Access to this school portal is currently suspended due to administrative or billing review. All school data remains safely preserved."
    };
  }
  if (school.status === "inactive") {
    return {
      accessMode: "blocked",
      blockReason: "SCHOOL_SUSPENDED",
      approvalStatus,
      effectiveStatus: "suspended",
      remainingDays,
      graceDaysRemaining: 0,
      alertTone: "danger",
      alertTitle: "School Portal Deactivated",
      alertMessage: "This school portal is temporarily deactivated by the Main Admin. Data remains intact."
    };
  }
  if (effectiveStatus === "pending_payment") {
    return {
      accessMode: "blocked",
      blockReason: "SUBSCRIPTION_PENDING_PAYMENT",
      approvalStatus,
      effectiveStatus: "pending_payment",
      remainingDays,
      graceDaysRemaining: 0,
      alertTone: "warning",
      alertTitle: "Subscription Payment Pending",
      alertMessage: `Your school is approved, but your subscription is currently awaiting payment confirmation from the Main Admin. Contact Admin: ${MAIN_ADMIN_CONTACT.phone}.`
    };
  }
  if (effectiveStatus === "cancelled") {
    return {
      accessMode: "blocked",
      blockReason: "SUBSCRIPTION_EXPIRED",
      approvalStatus,
      effectiveStatus: "cancelled",
      remainingDays,
      graceDaysRemaining: 0,
      alertTone: "danger",
      alertTitle: "Your School Subscription Has Expired!",
      alertMessage: "Your school portal access is currently restricted because your subscription has been cancelled or expired. Please complete your payment first to reopen your school portal."
    };
  }
  if (effectiveStatus === "expired") {
    const daysOverdue = Math.abs(remainingDays);
    if (policy === "grace_period" && graceWindow > 0 && daysOverdue <= graceWindow) {
      const graceLeft = Math.max(0, graceWindow - daysOverdue);
      return {
        accessMode: "grace",
        effectiveStatus: "expired",
        remainingDays,
        graceDaysRemaining: graceLeft,
        alertTone: "warning",
        alertTitle: `Subscription Expired \u2014 Grace Period Active (${graceLeft} day${graceLeft === 1 ? "" : "s"} left)`,
        alertMessage: `Your ${normalizedSub?.planName || school.subscriptionPlan} subscription expired on ${normalizedSub?.expiryDate}. Please renew before the grace period ends to avoid portal restriction. Contact Admin: ${MAIN_ADMIN_CONTACT.phone}.`
      };
    }
    return {
      accessMode: "blocked",
      effectiveStatus: "expired",
      remainingDays,
      graceDaysRemaining: 0,
      alertTone: "danger",
      alertTitle: "Your School Subscription Has Expired!",
      alertMessage: `Your school portal access is currently restricted because your subscription has expired. Please complete your payment first to reopen your school portal. Contact Admin: ${MAIN_ADMIN_CONTACT.phone}.`
    };
  }
  if (effectiveStatus === "trial") {
    if (remainingDays <= warningDays) {
      return {
        accessMode: "full",
        effectiveStatus: "trial",
        remainingDays,
        graceDaysRemaining: 0,
        alertTone: "warning",
        alertTitle: `Trial Ending Soon (${remainingDays} day${remainingDays === 1 ? "" : "s"} remaining)`,
        alertMessage: `Your trial for ${subscription?.planName || school.subscriptionPlan} ends on ${subscription?.expiryDate}. Upgrade or renew to continue uninterrupted access.`
      };
    }
    return {
      accessMode: "full",
      effectiveStatus: "trial",
      remainingDays,
      graceDaysRemaining: 0,
      alertTone: "none",
      alertTitle: "",
      alertMessage: ""
    };
  }
  if (effectiveStatus === "expiring_soon") {
    return {
      accessMode: "full",
      effectiveStatus: "expiring_soon",
      remainingDays,
      graceDaysRemaining: 0,
      alertTone: "warning",
      alertTitle: `Subscription Expiring in ${remainingDays} Day${remainingDays === 1 ? "" : "s"}`,
      alertMessage: `Your ${subscription?.planName || school.subscriptionPlan} plan expires on ${subscription?.expiryDate}. Contact the Platform Super Admin to extend or renew.`
    };
  }
  return {
    accessMode: "full",
    effectiveStatus: "active",
    remainingDays,
    graceDaysRemaining: 0,
    alertTone: "none",
    alertTitle: "",
    alertMessage: ""
  };
}
function formatSubscriptionStatusLabel(status) {
  switch (status) {
    case "active":
      return "Active";
    case "pending_payment":
    case "pending":
      return "Pending Payment";
    case "trial":
      return "Trial";
    case "expiring_soon":
      return "Expiring Soon";
    case "expired":
      return "Expired";
    case "suspended":
      return "Suspended";
    case "cancelled":
      return "Cancelled";
    default:
      return status;
  }
}
function formatApprovalStatusLabel(status) {
  switch (String(status || "pending").toLowerCase()) {
    case "approved":
      return "Approved";
    case "rejected":
      return "Rejected";
    case "pending":
    default:
      return "Pending Approval";
  }
}
function getPlanLimitsForSchool(school, subscription, plans) {
  if (subscription) {
    const byId = plans.find((p) => p.id === subscription.planId);
    if (byId) return byId;
  }
  return plans.find(
    (p) => p.name.toLowerCase() === (school.subscriptionPlan || "").toLowerCase()
  );
}
function sanitizeProfileFilename(studentName, admissionNo) {
  const cleanName = (studentName || "Student").trim().replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  const cleanId = (admissionNo || "ID").trim().replace(/[^a-zA-Z0-9-]+/g, "_").replace(/^_+|_+$/g, "");
  return `${cleanName}_${cleanId}_Profile.pdf`;
}
export {
  ALL_SCHOOL_MODULES,
  APPROVAL_STATUSES,
  BILLING_CYCLES,
  DEFAULT_PLATFORM_SETTINGS,
  MAIN_ADMIN_CONTACT,
  PAYMENT_STATUSES,
  addDaysToDate,
  addMonthsToDate,
  addYearsToDate,
  computeEffectiveSubscriptionStatus,
  computeExpiryForCycle,
  computeRemainingDays,
  evaluateSchoolPortalAccess,
  formatApprovalStatusLabel,
  formatBillingCycleLabel,
  formatSubscriptionStatusLabel,
  getPlanLimitsForSchool,
  isSubscriptionExpiringSoon,
  parseIsoDate,
  sanitizeProfileFilename,
  toIsoDate
};
