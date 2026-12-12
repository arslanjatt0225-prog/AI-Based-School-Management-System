'use client';

import { Lock, ShieldAlert, ArrowLeft } from 'lucide-react';
import { Card, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { getModuleMeta } from '../../lib/permissions';

export function AccessDeniedView({ reason, moduleKey, onGoHome }) {
  const modMeta = moduleKey ? getModuleMeta(moduleKey) : null;
  const isDisabledByMainAdmin = reason === 'MODULE_DISABLED_FOR_SCHOOL';

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-4">
      <Card className="max-w-lg w-full border-slate-200 dark:border-[#262C47] shadow-xl">
        <CardContent className="p-6 sm:p-8 text-center space-y-4">
          <div
            className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center ${
              isDisabledByMainAdmin
                ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300 ring-1 ring-amber-200 dark:ring-amber-500/30'
                : 'bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 ring-1 ring-rose-200 dark:ring-rose-500/30'
            }`}
          >
            {isDisabledByMainAdmin ? <ShieldAlert className="w-7 h-7" /> : <Lock className="w-7 h-7" />}
          </div>

          <div className="space-y-1.5">
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                isDisabledByMainAdmin
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200'
                  : 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200'
              }`}
            >
              {isDisabledByMainAdmin ? 'Module Disabled at Platform Level' : 'Permission Required'}
            </span>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#14182E] dark:text-[#F1F5F9]">
              {isDisabledByMainAdmin
                ? 'Feature Disabled by Main Admin'
                : 'Access Restricted'}
            </h2>
            {modMeta && (
              <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-300">
                {modMeta.label}
              </p>
            )}
          </div>

          <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
            {isDisabledByMainAdmin
              ? 'This module is currently disabled for your institution by the SaaS Main Admin. School-level users cannot view or modify records in this section until it is enabled.'
              : 'Your account does not currently have permission to access this module. Contact your School Admin if you need access granted.'}
          </p>

          <div className="pt-2 flex items-center justify-center">
            <Button
              variant="primary"
              size="sm"
              icon={<ArrowLeft className="w-3.5 h-3.5" />}
              onClick={onGoHome}
            >
              Return to Dashboard
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
