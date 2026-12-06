'use client';

import React from 'react';
import {
  Lock,
  ShieldAlert,
  Clock,
  XCircle,
  CreditCard,
  Phone,
  MessageCircle,
  LogOut,
  ShieldCheck,
  CalendarX2,
  RefreshCw,
  KeyRound,
} from 'lucide-react';
import { MAIN_ADMIN_CONTACT } from '../../lib/subscriptionUtils';

export function ExpiredSubscriptionScreen({
  school,
  subscription,
  portalAccess,
  onLogout,
  onRefresh,
  onOpenChangePassword,
}) {
  const approvalStatus = String(
    portalAccess?.approvalStatus || school?.approvalStatus || 'approved'
  ).toLowerCase();
  const blockReason = portalAccess?.blockReason || portalAccess?.code || '';

  const isPendingApproval =
    blockReason === 'SCHOOL_PENDING_APPROVAL' || approvalStatus === 'pending';
  const isRejected =
    !isPendingApproval && (blockReason === 'SCHOOL_REJECTED' || approvalStatus === 'rejected');
  const isSuspendedOrInactive =
    !isPendingApproval &&
    !isRejected &&
    (blockReason === 'SCHOOL_SUSPENDED' ||
      blockReason === 'SUBSCRIPTION_SUSPENDED' ||
      school?.status === 'suspended' ||
      school?.status === 'inactive' ||
      school?.status === 'deleted' ||
      portalAccess?.effectiveStatus === 'suspended');
  const isPendingPayment =
    !isPendingApproval &&
    !isRejected &&
    !isSuspendedOrInactive &&
    (blockReason === 'SUBSCRIPTION_PENDING_PAYMENT' ||
      portalAccess?.effectiveStatus === 'pending_payment' ||
      subscription?.status === 'pending_payment');

  const expiryDate = subscription?.expiryDate || subscription?.endDate || null;
  const planName = subscription?.planName || school?.subscriptionPlan || null;
  const contactPhone = MAIN_ADMIN_CONTACT.phone;
  const whatsappUrl = MAIN_ADMIN_CONTACT.whatsappUrl;

  const isAmberTone = isPendingApproval || isPendingPayment;
  const borderClass = isAmberTone
    ? 'border-amber-200 dark:border-amber-500/30'
    : 'border-rose-200 dark:border-rose-500/30';
  const stripClass = isAmberTone
    ? 'from-amber-400 via-amber-500 to-indigo-500'
    : 'from-rose-500 via-rose-600 to-amber-500';
  const iconBoxClass = isAmberTone
    ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-200/80 dark:border-amber-500/30 text-amber-600 dark:text-amber-400'
    : 'bg-rose-50 dark:bg-rose-500/15 border-rose-200/80 dark:border-rose-500/30 text-rose-600 dark:text-rose-400';
  const badgeBoxClass = isAmberTone
    ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-200/70 dark:border-amber-500/25 text-amber-800 dark:text-amber-300'
    : 'bg-rose-50 dark:bg-rose-500/10 border-rose-200/70 dark:border-rose-500/25 text-rose-700 dark:text-rose-300';

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-3 py-6 sm:px-6 sm:py-10">
      <div
        className={`w-full max-w-xl bg-white dark:bg-[#141729] border ${borderClass} rounded-2xl overflow-hidden saas-card-shadow`}
      >
        <div className={`h-1.5 w-full bg-gradient-to-r ${stripClass}`} />

        <div className="p-5 sm:p-8 text-center space-y-5">
          <div className="space-y-3">
            <div
              className={`w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto ${iconBoxClass}`}
            >
              {isPendingApproval ? (
                <Clock className="w-7 h-7" />
              ) : isRejected ? (
                <XCircle className="w-7 h-7" />
              ) : isPendingPayment ? (
                <CreditCard className="w-7 h-7" />
              ) : isSuspendedOrInactive ? (
                <ShieldAlert className="w-7 h-7" />
              ) : (
                <Lock className="w-7 h-7" />
              )}
            </div>

            {school?.name && (
              <div
                className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border ${badgeBoxClass}`}
              >
                <span className="text-[11px] font-bold uppercase tracking-wider">
                  {school.name}
                  {school.code ? ` (${school.code})` : ''}
                </span>
              </div>
            )}
          </div>

          {isPendingApproval ? (
            <div className="space-y-3">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#14182E] dark:text-[#F1F5F9] tracking-tight">
                Your School Account Is Pending Approval
              </h1>
              <p className="text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
                Your account has been successfully created.
              </p>
              <p className="text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
                Your school portal is currently awaiting approval from the Main Admin.
              </p>
              <div className="rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 px-4 py-3">
                <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                  You will be able to access your school dashboard once your account has been approved.
                </p>
              </div>
              <div className="space-y-1 pt-1">
                <p className="text-sm sm:text-base font-extrabold text-[#14182E] dark:text-white tracking-wide">
                  For assistance, contact the Main Admin: {contactPhone}
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  WhatsApp:{' '}
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-emerald-700 dark:text-emerald-400 underline"
                  >
                    {whatsappUrl}
                  </a>
                </p>
              </div>
            </div>
          ) : isRejected ? (
            <div className="space-y-3">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#14182E] dark:text-[#F1F5F9] tracking-tight">
                School Account Approval Declined
              </h1>
              <p className="text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
                {school?.rejectionReason ||
                  portalAccess?.alertMessage ||
                  'Your school account was not approved by the Main Admin.'}
              </p>
              <p className="text-sm font-bold text-rose-700 dark:text-rose-300 pt-1">
                For assistance, contact the Main Admin: {contactPhone}
              </p>
            </div>
          ) : isPendingPayment ? (
            <div className="space-y-3">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#14182E] dark:text-[#F1F5F9] tracking-tight">
                Subscription Payment Pending
              </h1>
              <p className="text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
                Your school account has been approved, however your subscription is currently
                marked as <strong>Pending Payment</strong>.
              </p>
              <div className="rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 px-4 py-3">
                <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
                  Please complete your subscription payment so the Main Admin can activate your portal.
                </p>
              </div>
              <p className="text-base font-extrabold text-[#14182E] dark:text-white tracking-wide pt-1">
                Contact Admin: {contactPhone}
              </p>
            </div>
          ) : isSuspendedOrInactive ? (
            <div className="space-y-2.5">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#14182E] dark:text-[#F1F5F9] tracking-tight">
                {portalAccess?.alertTitle || 'Institution Access Suspended'}
              </h1>
              <p className="text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
                {portalAccess?.alertMessage ||
                  'Access to this school portal is currently restricted by the Main Admin.'}
              </p>
              <p className="text-sm font-bold text-rose-700 dark:text-rose-300 pt-1">
                Contact Admin: {contactPhone}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#14182E] dark:text-[#F1F5F9] tracking-tight">
                Your School Subscription Has Expired!
              </h1>

              <p className="text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
                Your school portal access is currently restricted because your subscription has expired.
              </p>

              <p className="text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
                Please renew your subscription to continue using the School Management System.
              </p>

              <div className="rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 px-4 py-3">
                <p className="text-sm font-bold text-rose-800 dark:text-rose-200">
                  Please complete your payment first to reopen your school portal.
                </p>
              </div>

              <div className="space-y-1 pt-1">
                <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8]">
                  For subscription renewal or assistance, please contact the Main Admin.
                </p>
                <p className="text-base sm:text-lg font-extrabold text-[#14182E] dark:text-white tracking-wide">
                  Contact Admin: {contactPhone}
                </p>
              </div>
            </div>
          )}

          {(planName || expiryDate) && (
            <div className="flex flex-wrap items-center justify-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] text-[#475569] dark:text-[#CBD5E1] font-medium">
                Approval:{' '}
                <strong className="capitalize text-[#14182E] dark:text-white">
                  {approvalStatus === 'pending' ? 'Pending Approval' : approvalStatus}
                </strong>
              </span>
              {planName && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] text-[#475569] dark:text-[#CBD5E1] font-medium">
                  Plan: <strong className="text-[#14182E] dark:text-white">{planName}</strong>
                </span>
              )}
              {expiryDate && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] text-[#475569] dark:text-[#CBD5E1] font-medium">
                  <CalendarX2 className="w-3.5 h-3.5" />
                  {isPendingApproval || isPendingPayment ? 'Expiry:' : 'Expired on:'}{' '}
                  <strong>{expiryDate}</strong>
                </span>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-bold shadow-sm transition cursor-pointer"
            >
              <MessageCircle className="w-4.5 h-4.5 shrink-0" />
              <span>WhatsApp Main Admin</span>
            </a>

            <a
              href={`tel:${contactPhone}`}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#14182E] hover:bg-[#1E2442] dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white text-sm font-bold shadow-sm transition cursor-pointer"
            >
              <Phone className="w-4 h-4 shrink-0" />
              <span>Call Admin ({contactPhone})</span>
            </a>
          </div>

          <div className="flex items-start gap-2.5 text-left p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25">
            <ShieldCheck className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <p className="text-[11px] sm:text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed">
              <strong>Your school data is 100% safe.</strong> All school records are securely
              preserved in MongoDB Atlas and will automatically become accessible once both Main
              Admin approval and an active subscription are confirmed.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#262C47]">
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#CBD5E1] dark:border-[#334155] text-[#334155] dark:text-[#E2E8F0] text-xs font-semibold hover:bg-[#F8FAFC] dark:hover:bg-[#1B2036] transition cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Check Status</span>
              </button>
            )}
            {onOpenChangePassword && (
              <button
                type="button"
                onClick={onOpenChangePassword}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#CBD5E1] dark:border-[#334155] text-[#334155] dark:text-[#E2E8F0] text-xs font-semibold hover:bg-[#F8FAFC] dark:hover:bg-[#1B2036] transition cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Change Password</span>
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F1F5F9] dark:bg-[#1E243B] text-[#14182E] dark:text-[#F1F5F9] text-xs font-semibold hover:bg-[#E2E8F0] dark:hover:bg-[#2A324F] transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ExpiredSubscriptionScreen;
