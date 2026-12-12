'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Lock,
  Unlock,
  Save,
  RefreshCw,
  Users,
  Layers,
  History,
  CheckSquare,
  Square,
  Info,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Tabs } from '../../components/ui/Tabs';
import { apiRequest } from '../../services/apiClient';
import { SYSTEM_MODULES, ALL_MODULE_KEYS, ACTION_LABELS } from '../../lib/permissions';

const CATEGORY_ORDER = ['Academics', 'Operations', 'Finance', 'HR & Payroll', 'Examinations', 'Administration'];

export function SuperAdminFeatureManagement({
  school,
  onEntitlementSaved,
  showToast,
}) {
  const [subTab, setSubTab] = useState('modules');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [enabledModules, setEnabledModules] = useState([...ALL_MODULE_KEYS]);
  const [savedModules, setSavedModules] = useState([...ALL_MODULE_KEYS]);
  const [entitlementMeta, setEntitlementMeta] = useState({ updatedAt: null, updatedByName: '' });
  const [schoolUsers, setSchoolUsers] = useState([]);
  const [schoolTemplates, setSchoolTemplates] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  const loadData = useCallback(async () => {
    if (!school?.id) return;
    setLoading(true);
    const [featRes, permRes] = await Promise.all([
      apiRequest(`/api/super-admin/schools/${encodeURIComponent(school.id)}/features`, { method: 'GET' }),
      apiRequest(`/api/super-admin/permissions?schoolId=${encodeURIComponent(school.id)}`, { method: 'GET' }),
    ]);
    setLoading(false);

    if (featRes.ok && featRes.data?.entitlement) {
      const enabled = Array.isArray(featRes.data.entitlement.enabledModules)
        ? featRes.data.entitlement.enabledModules
        : [...ALL_MODULE_KEYS];
      setEnabledModules(enabled);
      setSavedModules(enabled);
      setEntitlementMeta({
        updatedAt: featRes.data.entitlement.updatedAt || null,
        updatedByName: featRes.data.entitlement.updatedByName || '',
      });
    }
    if (permRes.ok && permRes.data) {
      if (permRes.data.selectedSchoolDetails) {
        setSchoolUsers(permRes.data.selectedSchoolDetails.users || []);
        setSchoolTemplates(permRes.data.selectedSchoolDetails.templates || []);
      }
      setAuditLogs(permRes.data.auditLogs || []);
    }
  }, [school?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const hasChanges = useMemo(() => {
    const a = new Set(enabledModules);
    const b = new Set(savedModules);
    if (a.size !== b.size) return true;
    for (const k of a) if (!b.has(k)) return true;
    return false;
  }, [enabledModules, savedModules]);

  const groupedModules = useMemo(() => {
    const map = new Map();
    for (const cat of CATEGORY_ORDER) map.set(cat, []);
    for (const mod of SYSTEM_MODULES) {
      if (!map.has(mod.category)) map.set(mod.category, []);
      map.get(mod.category).push(mod);
    }
    return Array.from(map.entries()).filter(([, list]) => list.length > 0);
  }, []);

  const toggleModule = (modKey) => {
    setEnabledModules((prev) => {
      const exists = prev.includes(modKey);
      if (exists) return prev.filter((k) => k !== modKey);
      return ALL_MODULE_KEYS.filter((k) => k === modKey || prev.includes(k));
    });
  };

  const handleSelectAll = () => setEnabledModules([...ALL_MODULE_KEYS]);
  const handleDeselectAll = () => setEnabledModules([]);
  const handleResetUnsaved = () => setEnabledModules([...savedModules]);

  const handleSave = async () => {
    if (!school?.id) return;
    setSaving(true);
    const res = await apiRequest(`/api/super-admin/schools/${encodeURIComponent(school.id)}/features`, {
      method: 'PATCH',
      body: JSON.stringify({ enabledModules }),
    });
    setSaving(false);

    if (!res.ok) {
      showToast?.({
        type: 'error',
        message: 'Failed to update school modules',
        description: res.error || 'Server rejected update.',
      });
      return;
    }

    const updated = res.data?.entitlement?.enabledModules || enabledModules;
    setEnabledModules(updated);
    setSavedModules(updated);
    setEntitlementMeta({
      updatedAt: res.data?.entitlement?.updatedAt || new Date().toISOString(),
      updatedByName: res.data?.entitlement?.updatedByName || 'Main Admin',
    });
    showToast?.({
      type: 'success',
      message: 'School feature entitlements saved',
      description: `${updated.length}/${ALL_MODULE_KEYS.length} modules enabled for ${school.name}.`,
    });
    await loadData();
    onEntitlementSaved?.(updated);
  };

  const enabledSet = useMemo(() => new Set(enabledModules), [enabledModules]);

  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="w-4.5 h-4.5 text-[#4F46E5]" />
              <span>School Feature &amp; Module Management — {school?.name}</span>
            </CardTitle>
            <CardDescription>
              Control which system modules this school is permitted to access. Disabling a module blocks all users (including School Admin) while preserving their individual permission settings.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />} onClick={loadData}>
              Refresh
            </Button>
            {subTab === 'modules' && (
              <Button
                size="sm"
                icon={<Save className="w-3.5 h-3.5" />}
                disabled={saving || loading || !hasChanges}
                onClick={handleSave}
              >
                {saving ? 'Saving...' : hasChanges ? 'Save Feature Access' : 'Saved'}
              </Button>
            )}
          </div>
        </div>

        <Tabs
          activeTab={subTab}
          onChange={setSubTab}
          tabs={[
            {
              id: 'modules',
              label: 'Module Entitlements',
              icon: <Layers className="w-3.5 h-3.5" />,
              badge: `${enabledModules.length}/${ALL_MODULE_KEYS.length}`,
            },
            {
              id: 'users',
              label: 'Users & Templates (Read-Only)',
              icon: <Users className="w-3.5 h-3.5" />,
              badge: schoolUsers.length,
            },
            {
              id: 'audit',
              label: 'Permission Audit Trail',
              icon: <History className="w-3.5 h-3.5" />,
              badge: auditLogs.length,
            },
          ]}
        />
      </CardHeader>

      <CardContent className="space-y-4 text-xs">
        {subTab === 'modules' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                  <Unlock className="w-3.5 h-3.5" />
                  Enabled: <strong>{enabledModules.length}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700 dark:text-rose-300">
                  <Lock className="w-3.5 h-3.5" />
                  Disabled: <strong>{ALL_MODULE_KEYS.length - enabledModules.length}</strong>
                </span>
                {entitlementMeta.updatedAt && (
                  <span className="text-[11px] text-[#64748B]">
                    Last updated {String(entitlementMeta.updatedAt).slice(0, 16).replace('T', ' ')}
                    {entitlementMeta.updatedByName ? ` by ${entitlementMeta.updatedByName}` : ''}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button size="sm" variant="outline" icon={<CheckSquare className="w-3.5 h-3.5" />} onClick={handleSelectAll}>
                  Select All
                </Button>
                <Button size="sm" variant="outline" icon={<Square className="w-3.5 h-3.5" />} onClick={handleDeselectAll}>
                  Deselect All
                </Button>
                {hasChanges && (
                  <Button size="sm" variant="ghost" onClick={handleResetUnsaved}>
                    Discard
                  </Button>
                )}
              </div>
            </div>

            <div className="flex items-start gap-2 p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-500/10 border border-indigo-200/80 dark:border-indigo-500/30 text-[11px] text-indigo-900 dark:text-indigo-200">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-indigo-600 dark:text-indigo-400" />
              <span>
                Two-level protection: School Admins can assign granular permissions ONLY for modules checked below. If you disable a module temporarily, user permission matrices stay preserved in MongoDB and automatically resume when re-enabled.
              </span>
            </div>

            {loading ? (
              <div className="py-10 text-center text-[#64748B]">Loading school module entitlements...</div>
            ) : (
              <div className="space-y-4">
                {groupedModules.map(([category, mods]) => (
                  <div key={category} className="border border-[#E2E8F0] dark:border-[#262C47] rounded-xl overflow-hidden">
                    <div className="px-4 py-2 bg-[#F8FAFC] dark:bg-[#1B2036] border-b border-[#E2E8F0] dark:border-[#262C47] flex items-center justify-between">
                      <span className="font-bold uppercase tracking-wider text-[11px] text-[#475569] dark:text-[#CBD5E1]">
                        {category}
                      </span>
                      <span className="text-[11px] font-mono text-[#64748B]">
                        {mods.filter((m) => enabledSet.has(m.key)).length}/{mods.length} enabled
                      </span>
                    </div>
                    <div className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                      {mods.map((mod) => {
                        const isEnabled = enabledSet.has(mod.key);
                        return (
                          <label
                            key={mod.key}
                            className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 cursor-pointer transition-colors ${
                              isEnabled
                                ? 'bg-white dark:bg-[#141729] hover:bg-[#F8FAFC] dark:hover:bg-[#1B2036]'
                                : 'bg-rose-50/30 dark:bg-rose-950/10 hover:bg-rose-50/50 dark:hover:bg-rose-950/20'
                            }`}
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <input
                                type="checkbox"
                                checked={isEnabled}
                                onChange={() => toggleModule(mod.key)}
                                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                              />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-semibold text-[#14182E] dark:text-[#F1F5F9]">
                                    {mod.label}
                                  </span>
                                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#1B2036] text-[#64748B]">
                                    {mod.key}
                                  </span>
                                </div>
                                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                                  {mod.description}
                                </p>
                                <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[10px] text-[#64748B]">
                                  <span>Actions:</span>
                                  {mod.actions.map((a) => (
                                    <span key={a} className="px-1.5 py-0.5 rounded bg-[#F1F5F9] dark:bg-[#1B2036] font-medium">
                                      {ACTION_LABELS[a] || a}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </div>

                            <div className="shrink-0 flex items-center gap-2 self-end sm:self-center">
                              {isEnabled ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Enabled
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30">
                                  <XCircle className="w-3.5 h-3.5" />
                                  Disabled
                                </span>
                              )}
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {subTab === 'users' && (
          <div className="space-y-4">
            <div>
              <h4 className="font-bold text-[#14182E] dark:text-[#F1F5F9] mb-2">
                School Role Templates ({schoolTemplates.length})
              </h4>
              {schoolTemplates.length === 0 ? (
                <p className="text-[#64748B] p-4 rounded-xl border border-[#E2E8F0] dark:border-[#262C47]">
                  Default role templates will initialize when School Admin opens Roles &amp; Permissions.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {schoolTemplates.map((tpl) => (
                    <div key={tpl.id} className="p-3 rounded-xl border border-[#E2E8F0] dark:border-[#262C47] bg-[#F8FAFC] dark:bg-[#1B2036]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold truncate">{tpl.name}</span>
                        {tpl.isDefault && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#64748B] capitalize mt-0.5">
                        Role: {String(tpl.role || '').replace('-', ' ')}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="font-bold text-[#14182E] dark:text-[#F1F5F9] mb-2">
                School Accounts Effective Access Summary ({schoolUsers.length})
              </h4>
              <div className="overflow-x-auto border border-[#E2E8F0] dark:border-[#262C47] rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#F8FAFC] dark:bg-[#1B2036] text-[#64748B] border-b border-[#E2E8F0] dark:border-[#262C47] uppercase text-[10px]">
                    <tr>
                      <th className="py-2.5 px-4">User</th>
                      <th className="py-2.5 px-3">Role</th>
                      <th className="py-2.5 px-3">Active Modules</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                    {schoolUsers.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-[#64748B]">No school user accounts found.</td>
                      </tr>
                    ) : (
                      schoolUsers.map((u) => {
                        const activeMods = Object.entries(u.effectivePermissions || {})
                          .filter(([, acts]) => acts && Object.values(acts).some(Boolean))
                          .map(([k]) => k);
                        return (
                          <tr key={u.id}>
                            <td className="py-2.5 px-4">
                              <p className="font-semibold">{u.fullName || u.name}</p>
                              <p className="text-[10px] font-mono text-[#64748B]">{u.email}</p>
                            </td>
                            <td className="py-2.5 px-3 capitalize font-medium">
                              {String(u.role || '').replace('-', ' ')}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="font-mono font-bold">{activeMods.length}</span> module(s)
                            </td>
                            <td className="py-2.5 px-3">
                              {u.restricted ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700">Restricted</span>
                              ) : u.hasExplicitUserOverride ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700">Custom</span>
                              ) : (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700">Role Default</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {subTab === 'audit' && (
          <div className="overflow-x-auto border border-[#E2E8F0] dark:border-[#262C47] rounded-xl max-h-96">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F8FAFC] dark:bg-[#1B2036] text-[#64748B] border-b border-[#E2E8F0] dark:border-[#262C47] uppercase text-[10px] sticky top-0">
                <tr>
                  <th className="py-2.5 px-4">Timestamp</th>
                  <th className="py-2.5 px-3">Changed By</th>
                  <th className="py-2.5 px-3">Action</th>
                  <th className="py-2.5 px-3">Module</th>
                  <th className="py-2.5 px-4">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#64748B]">No permission audit records yet for this school.</td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 px-4 font-mono text-[11px] text-[#64748B]">
                        {String(log.createdAt || '').slice(0, 19).replace('T', ' ')}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-semibold">{log.actorName}</p>
                        <p className="text-[10px] text-[#64748B] uppercase">{log.actorRole}</p>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-indigo-600 dark:text-indigo-400">
                        {log.actionType}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px]">{log.changedModule}</td>
                      <td className="py-2.5 px-4 text-[#475569] dark:text-[#CBD5E1]">{log.summary}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default SuperAdminFeatureManagement;
