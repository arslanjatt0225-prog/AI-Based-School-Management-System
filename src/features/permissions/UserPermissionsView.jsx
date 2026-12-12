'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ShieldCheck,
  Users,
  Lock,
  Search,
  RefreshCw,
  Save,
  Copy,
  RotateCcw,
  Layers,
  History,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Trash2,
  Edit,
  X,
  UserCheck,
  Sparkles,
  CheckSquare,
  Baby,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Tabs } from '../../components/ui/Tabs';
import { apiRequest } from '../../services/apiClient';
import { useSchoolData } from '../../context/SchoolDataContext';
import {
  SYSTEM_MODULES,
  ALL_GRANULAR_ACTIONS,
  SCHOOL_CONFIGURABLE_ROLES,
  isRoleEligibleForModule,
  sanitizePermissionsMatrix,
  buildDefaultRolePermissions,
} from '../../lib/permissions';

const ROLE_LABELS = {
  'school-admin': 'School Admin',
  principal: 'Principal',
  teacher: 'Teacher',
  parent: 'Parent',
};

export function UserPermissionsView({ onNavigate }) {
  const {
    activeSchoolId,
    activeSchool,
    authUser,
    selectedPermissionUserId,
    setSelectedPermissionUserId,
    refreshPlatformBootstrap,
    showToast,
  } = useSchoolData();

  const [tab, setTab] = useState('users');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [schoolInfo, setSchoolInfo] = useState(null);
  const [entitlement, setEntitlement] = useState({ enabledModules: [], disabledModules: [] });
  const [summary, setSummary] = useState({
    totalUsers: 0,
    teachersWithPermissions: 0,
    parentsWithPermissions: 0,
    restrictedUsers: 0,
    availableSchoolModulesCount: 0,
    disabledByMainAdminCount: 0,
    recentlyUpdatedCount: 0,
  });
  const [users, setUsers] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  // Filters
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [classFilter, setClassFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Selected user editor
  const [selectedUserId, setSelectedUserId] = useState('');
  const [draftPerms, setDraftPerms] = useState({});
  const [draftLinkedStudents, setDraftLinkedStudents] = useState([]);
  const [draftRestricted, setDraftRestricted] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [copySourceId, setCopySourceId] = useState('');
  const [selectedTplToApply, setSelectedTplToApply] = useState('');

  // Bulk selection & modal
  const [bulkUserIds, setBulkUserIds] = useState([]);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkMode, setBulkMode] = useState('merge'); // merge | replace
  const [bulkMatrix, setBulkMatrix] = useState({});
  const [bulkTplId, setBulkTplId] = useState('');

  // Confirmation modal (for template apply / reset / bulk apply)
  const [confirmState, setConfirmState] = useState(null);

  // Template create/edit modal
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [editingTpl, setEditingTpl] = useState(null);
  const [tplName, setTplName] = useState('');
  const [tplRole, setTplRole] = useState('teacher');
  const [tplDesc, setTplDesc] = useState('');
  const [tplIsDefault, setTplIsDefault] = useState(false);
  const [tplPerms, setTplPerms] = useState({});

  // Audit filters
  const [auditUserFilter, setAuditUserFilter] = useState('all');
  const [auditModuleFilter, setAuditModuleFilter] = useState('all');

  const targetSchoolId = activeSchoolId || authUser?.schoolId || '';

  const loadPermissionsData = useCallback(async () => {
    if (!targetSchoolId || targetSchoolId === 'platform') {
      setLoading(false);
      return;
    }
    setLoading(true);
    const res = await apiRequest(`/api/permissions?schoolId=${encodeURIComponent(targetSchoolId)}`, {
      method: 'GET',
    });
    setLoading(false);
    if (!res.ok || !res.data) {
      showToast?.({ type: 'error', message: 'Failed to load permissions', description: res.error });
      return;
    }
    setSchoolInfo(res.data.school || null);
    setEntitlement(res.data.entitlement || { enabledModules: [], disabledModules: [] });
    setSummary(res.data.summary || {});
    setUsers(res.data.users || []);
    setTemplates(res.data.templates || []);
    setStudents(res.data.students || []);
    setClasses(res.data.classes || []);
    setAuditLogs(res.data.auditLogs || []);
  }, [targetSchoolId, showToast]);

  useEffect(() => {
    loadPermissionsData();
  }, [loadPermissionsData]);

  // Select user automatically when loaded or jumped from User Accounts
  useEffect(() => {
    if (selectedPermissionUserId && users.some((u) => u.id === selectedPermissionUserId)) {
      setSelectedUserId(selectedPermissionUserId);
      setSelectedPermissionUserId?.('');
      return;
    }
    if (!selectedUserId && users.length > 0) {
      const firstEditable = users.find((u) => u.role !== 'school-admin' || u.id === authUser?.id) || users[0];
      setSelectedUserId(firstEditable.id);
    } else if (selectedUserId && !users.some((u) => u.id === selectedUserId) && users.length > 0) {
      setSelectedUserId(users[0].id);
    }
  }, [users, selectedUserId, selectedPermissionUserId, setSelectedPermissionUserId, authUser?.id]);

  const selectedUser = useMemo(
    () => users.find((u) => u.id === selectedUserId) || null,
    [users, selectedUserId]
  );

  useEffect(() => {
    if (!selectedUser) {
      setDraftPerms({});
      setDraftLinkedStudents([]);
      setDraftRestricted(false);
      return;
    }
    setDraftPerms(JSON.parse(JSON.stringify(selectedUser.effectivePermissions || {})));
    setDraftLinkedStudents(Array.isArray(selectedUser.linkedStudentIds) ? [...selectedUser.linkedStudentIds] : []);
    setDraftRestricted(Boolean(selectedUser.restricted));
    setCopySourceId('');
    const matchingTpl = templates.find((t) => t.role === selectedUser.role && t.isDefault) || templates.find((t) => t.role === selectedUser.role);
    setSelectedTplToApply(matchingTpl?.id || '');
  }, [selectedUser, templates]);

  const availableClassTags = useMemo(() => {
    const tags = new Set();
    for (const c of classes) {
      if (c.name) tags.add(c.section ? `${c.name} (${c.section})` : c.name);
    }
    for (const u of users) {
      for (const t of u.classTags || []) tags.add(t);
    }
    return Array.from(tags).sort();
  }, [classes, users]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (classFilter !== 'all' && !(u.classTags || []).includes(classFilter)) return false;
      if (statusFilter === 'restricted' && !u.restricted) return false;
      if (statusFilter === 'custom' && !u.hasExplicitUserOverride) return false;
      if (q) {
        const hay = [u.fullName, u.name, u.email, u.phone, u.role, ...(u.classTags || [])]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, query, roleFilter, classFilter, statusFilter]);

  const enabledModuleSet = useMemo(
    () => new Set(entitlement.enabledModules || []),
    [entitlement.enabledModules]
  );

  const disabledModuleSet = useMemo(
    () => new Set(entitlement.disabledModules || []),
    [entitlement.disabledModules]
  );

  const isTargetReadOnly = useMemo(() => {
    if (!selectedUser) return true;
    if (authUser?.role === 'super-admin') return false;
    return selectedUser.role === 'school-admin' && selectedUser.id !== authUser?.id;
  }, [selectedUser, authUser?.role, authUser?.id]);

  const handleToggleDraftAction = (modKey, action) => {
    if (!selectedUser || isTargetReadOnly) return;
    if (disabledModuleSet.has(modKey)) return;
    if (!isRoleEligibleForModule(selectedUser.role, modKey)) return;

    setDraftPerms((prev) => {
      const next = { ...prev };
      const modObj = { ...(next[modKey] || {}) };
      const nextVal = !Boolean(modObj[action]);
      modObj[action] = nextVal;

      if (action === 'view' && !nextVal) {
        for (const k of Object.keys(modObj)) modObj[k] = false;
      } else if (action !== 'view' && nextVal) {
        modObj.view = true;
      }
      if (action === 'manage' && nextVal) {
        const meta = SYSTEM_MODULES.find((m) => m.key === modKey);
        for (const a of meta?.actions || []) {
          if (a !== 'delete') modObj[a] = true;
        }
      }
      next[modKey] = modObj;
      return next;
    });
  };

  const handleQuickRow = (modKey, mode) => {
    if (!selectedUser || isTargetReadOnly || disabledModuleSet.has(modKey) || !isRoleEligibleForModule(selectedUser.role, modKey)) return;
    const modMeta = SYSTEM_MODULES.find((m) => m.key === modKey);
    if (!modMeta) return;
    const nextMod = {};
    for (const act of modMeta.actions) {
      if (mode === 'all') nextMod[act] = true;
      else if (mode === 'view') nextMod[act] = act === 'view';
      else nextMod[act] = false;
    }
    setDraftPerms((prev) => ({ ...prev, [modKey]: nextMod }));
  };

  const handleSaveUserPermissions = async () => {
    if (!selectedUser || isTargetReadOnly) return;
    setSaving(true);
    const payload = {
      schoolId: targetSchoolId,
      permissions: sanitizePermissionsMatrix(draftPerms, selectedUser.role, entitlement.enabledModules),
      restricted: draftRestricted,
    };
    if (selectedUser.role === 'parent') {
      payload.linkedStudentIds = draftLinkedStudents;
    }

    const res = await apiRequest(`/api/permissions/users/${encodeURIComponent(selectedUser.id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    setSaving(false);

    if (!res.ok) {
      showToast?.({ type: 'error', message: 'Failed to save permissions', description: res.error });
      return;
    }
    showToast?.({
      type: 'success',
      message: 'User permissions saved',
      description: `Updated live access for ${selectedUser.fullName || selectedUser.name}.`,
    });
    await loadPermissionsData();
    if (selectedUser.id === authUser?.id) {
      await refreshPlatformBootstrap?.();
    }
  };

  const handleCopyFromUser = async () => {
    if (!selectedUser || !copySourceId || isTargetReadOnly) return;
    setSaving(true);
    const res = await apiRequest(`/api/permissions/users/${encodeURIComponent(selectedUser.id)}`, {
      method: 'PUT',
      body: JSON.stringify({
        schoolId: targetSchoolId,
        action: 'copy',
        sourceUserId: copySourceId,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      showToast?.({ type: 'error', message: 'Copy failed', description: res.error });
      return;
    }
    showToast?.({ type: 'success', message: 'Permissions copied & saved' });
    await loadPermissionsData();
  };

  const executeConfirmedAction = async () => {
    if (!confirmState) return;
    setSaving(true);
    let res;

    if (confirmState.type === 'apply_user_template') {
      res = await apiRequest(`/api/permissions/users/${encodeURIComponent(confirmState.userId)}`, {
        method: 'PUT',
        body: JSON.stringify({
          schoolId: targetSchoolId,
          action: 'apply_template',
          templateId: confirmState.templateId,
          confirmed: true,
        }),
      });
    } else if (confirmState.type === 'reset_user_default') {
      res = await apiRequest(`/api/permissions/users/${encodeURIComponent(confirmState.userId)}`, {
        method: 'PUT',
        body: JSON.stringify({
          schoolId: targetSchoolId,
          action: 'reset',
        }),
      });
    } else if (confirmState.type === 'apply_template_to_role') {
      res = await apiRequest('/api/permissions/templates', {
        method: 'POST',
        body: JSON.stringify({
          schoolId: targetSchoolId,
          action: 'apply_to_role',
          templateId: confirmState.templateId,
          confirmed: true,
        }),
      });
    } else if (confirmState.type === 'bulk_template') {
      res = await apiRequest('/api/permissions/bulk', {
        method: 'POST',
        body: JSON.stringify({
          schoolId: targetSchoolId,
          userIds: confirmState.userIds,
          mode: 'template',
          templateId: confirmState.templateId,
          confirmed: true,
        }),
      });
    } else if (confirmState.type === 'bulk_reset') {
      res = await apiRequest('/api/permissions/bulk', {
        method: 'POST',
        body: JSON.stringify({
          schoolId: targetSchoolId,
          userIds: confirmState.userIds,
          mode: 'reset',
        }),
      });
    }

    setSaving(false);
    setConfirmState(null);

    if (!res?.ok) {
      showToast?.({ type: 'error', message: 'Action failed', description: res?.error || 'Request rejected' });
      return;
    }
    showToast?.({ type: 'success', message: confirmState.successMessage || 'Permissions updated' });
    setBulkUserIds([]);
    await loadPermissionsData();
    await refreshPlatformBootstrap?.();
  };

  const handleBulkMatrixSubmit = async (e) => {
    e.preventDefault();
    if (bulkUserIds.length === 0) return;
    setSaving(true);
    const res = await apiRequest('/api/permissions/bulk', {
      method: 'POST',
      body: JSON.stringify({
        schoolId: targetSchoolId,
        userIds: bulkUserIds,
        mode: bulkMode,
        permissions: bulkMatrix,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      showToast?.({ type: 'error', message: 'Bulk update failed', description: res.error });
      return;
    }
    setBulkModalOpen(false);
    setBulkUserIds([]);
    showToast?.({
      type: 'success',
      message: `Updated ${res.data?.updatedCount || bulkUserIds.length} user(s)`,
    });
    await loadPermissionsData();
  };

  const openCreateTemplate = () => {
    setEditingTpl(null);
    setTplName('');
    setTplRole('teacher');
    setTplDesc('');
    setTplIsDefault(false);
    setTplPerms(sanitizePermissionsMatrix(buildDefaultRolePermissions('teacher'), 'teacher', entitlement.enabledModules));
    setTplModalOpen(true);
  };

  const openEditTemplate = (tpl) => {
    setEditingTpl(tpl);
    setTplName(tpl.name || '');
    setTplRole(tpl.role || 'teacher');
    setTplDesc(tpl.description || '');
    setTplIsDefault(Boolean(tpl.isDefault));
    setTplPerms(sanitizePermissionsMatrix(tpl.permissions || {}, tpl.role, entitlement.enabledModules));
    setTplModalOpen(true);
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    setSaving(true);
    const cleanPerms = sanitizePermissionsMatrix(tplPerms, tplRole, entitlement.enabledModules);
    let res;
    if (editingTpl?.id) {
      res = await apiRequest(`/api/permissions/templates/${encodeURIComponent(editingTpl.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          schoolId: targetSchoolId,
          name: tplName,
          description: tplDesc,
          isDefault: tplIsDefault,
          permissions: cleanPerms,
        }),
      });
    } else {
      res = await apiRequest('/api/permissions/templates', {
        method: 'POST',
        body: JSON.stringify({
          schoolId: targetSchoolId,
          name: tplName,
          role: tplRole,
          description: tplDesc,
          isDefault: tplIsDefault,
          permissions: cleanPerms,
        }),
      });
    }
    setSaving(false);
    if (!res.ok) {
      showToast?.({ type: 'error', message: 'Failed to save template', description: res.error });
      return;
    }
    setTplModalOpen(false);
    showToast?.({ type: 'success', message: 'Role permission template saved' });
    await loadPermissionsData();
  };

  const handleDeleteTemplate = async (tpl) => {
    const res = await apiRequest(`/api/permissions/templates/${encodeURIComponent(tpl.id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      showToast?.({ type: 'error', message: 'Delete failed', description: res.error });
      return;
    }
    showToast?.({ type: 'info', message: `Deleted template "${tpl.name}"` });
    await loadPermissionsData();
  };

  const filteredStudentsForParent = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return students.filter((s) => {
      if (!q) return true;
      return [s.name, s.admissionNo, s.rollNo, s.class, s.section]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [students, studentSearch]);

  const filteredAuditLogs = useMemo(() => {
    return auditLogs.filter((log) => {
      if (auditUserFilter !== 'all' && log.targetUserId !== auditUserFilter) return false;
      if (auditModuleFilter !== 'all' && log.changedModule !== auditModuleFilter) return false;
      return true;
    });
  }, [auditLogs, auditUserFilter, auditModuleFilter]);

  const toggleBulkSelect = (uid) => {
    setBulkUserIds((prev) => (prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]));
  };

  const toggleSelectAllFiltered = () => {
    const selectable = filteredUsers
      .filter((u) => !(authUser?.role === 'school-admin' && u.role === 'school-admin' && u.id !== authUser?.id))
      .map((u) => u.id);
    if (selectable.every((id) => bulkUserIds.includes(id)) && selectable.length > 0) {
      setBulkUserIds((prev) => prev.filter((id) => !selectable.includes(id)));
    } else {
      setBulkUserIds(Array.from(new Set([...bulkUserIds, ...selectable])));
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="relative overflow-hidden sp-glossy-card border border-[#E2E8F0] dark:border-[#262C47] rounded-2xl px-5 py-4 saas-card-shadow flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500"
        />
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Role-Based Access Control</span>
          </div>
          <h1 className="text-lg font-extrabold tracking-tight text-[#14182E] dark:text-[#F1F5F9] mt-0.5">
            User Roles &amp; Feature Permissions — {schoolInfo?.name || activeSchool?.name}
          </h1>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            Assign granular module actions per user or role template across features enabled for your school by the Main Admin.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onNavigate && (
            <Button size="sm" variant="outline" onClick={() => onNavigate('user-accounts')}>
              Manage User Accounts
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={loadPermissionsData}
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* 7 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2.5 text-xs">
        {[
          { label: 'Total Users', value: summary.totalUsers || 0, tone: 'text-[#14182E] dark:text-white' },
          { label: 'Teachers Active', value: summary.teachersWithPermissions || 0, tone: 'text-indigo-600 dark:text-indigo-400' },
          { label: 'Parents Active', value: summary.parentsWithPermissions || 0, tone: 'text-cyan-600 dark:text-cyan-400' },
          { label: 'Restricted Users', value: summary.restrictedUsers || 0, tone: 'text-amber-600 dark:text-amber-400' },
          { label: 'Available Modules', value: summary.availableSchoolModulesCount || 0, tone: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'Locked by Main Admin', value: summary.disabledByMainAdminCount || 0, tone: 'text-rose-600 dark:text-rose-400' },
          { label: 'Recent Updates', value: summary.recentlyUpdatedCount || 0, tone: 'text-violet-600 dark:text-violet-400' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="p-3 rounded-2xl bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] saas-card-shadow"
          >
            <span className="text-[10px] font-bold uppercase text-[#64748B] block truncate">{kpi.label}</span>
            <span className={`text-xl font-extrabold font-mono tabular-nums mt-1 block ${kpi.tone}`}>{kpi.value}</span>
          </div>
        ))}
      </div>

      {entitlement.disabledModules?.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-rose-50/80 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-900 dark:text-rose-200 flex items-start gap-2.5">
          <Lock className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
          <div>
            <p className="font-bold">
              {entitlement.disabledModules.length} module(s) disabled by Main Admin for your school:
            </p>
            <p className="text-[11px] mt-0.5 opacity-90">
              {entitlement.disabledModules
                .map((k) => SYSTEM_MODULES.find((m) => m.key === k)?.label || k)
                .join(' · ')}
              . These modules are locked and cannot be granted to school users.
            </p>
          </div>
        </div>
      )}

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'users', label: 'User Permission Matrix', icon: <Users className="w-3.5 h-3.5" />, badge: users.length },
          { id: 'templates', label: 'Role Permission Templates', icon: <Layers className="w-3.5 h-3.5" />, badge: templates.length },
          { id: 'audit', label: 'Permission Audit History', icon: <History className="w-3.5 h-3.5" />, badge: auditLogs.length },
        ]}
      />

      {/* TAB 1: USER MATRIX */}
      {tab === 'users' && (
        <div className="space-y-3">
          {/* Bulk toolbar */}
          {bulkUserIds.length > 0 && (
            <div className="p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 font-semibold text-indigo-900 dark:text-indigo-200">
                <CheckSquare className="w-4 h-4 text-indigo-600" />
                <span>{bulkUserIds.length} user(s) selected for bulk operation</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setBulkMode('merge');
                    setBulkMatrix({});
                    setBulkModalOpen(true);
                  }}
                >
                  Bulk Assign Permissions
                </Button>
                <select
                  value={bulkTplId}
                  onChange={(e) => setBulkTplId(e.target.value)}
                  className="h-8 px-2.5 rounded-xl bg-white dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                >
                  <option value="">Choose template...</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({ROLE_LABELS[t.role] || t.role})
                    </option>
                  ))}
                </select>
                <Button
                  size="sm"
                  disabled={!bulkTplId}
                  onClick={() =>
                    setConfirmState({
                      type: 'bulk_template',
                      userIds: bulkUserIds,
                      templateId: bulkTplId,
                      title: 'Confirm Bulk Template Application',
                      message: `Apply the selected role template to matching users among the ${bulkUserIds.length} selected account(s)? Existing custom overrides for matching roles will be replaced.`,
                      successMessage: 'Bulk template applied',
                    })
                  }
                >
                  Apply Template
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setConfirmState({
                      type: 'bulk_reset',
                      userIds: bulkUserIds,
                      title: 'Confirm Bulk Reset to School Default',
                      message: `Reset ${bulkUserIds.length} selected user(s) back to their school default role permissions?`,
                      successMessage: 'Selected users reset to school defaults',
                    })
                  }
                >
                  Reset Defaults
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setBulkUserIds([])}>
                  Clear
                </Button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            {/* Left: User Directory List */}
            <Card className="xl:col-span-4">
              <CardHeader className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-sm">School Users ({filteredUsers.length})</CardTitle>
                  <button
                    type="button"
                    onClick={toggleSelectAllFiltered}
                    className="text-[11px] font-semibold text-indigo-600 hover:underline cursor-pointer"
                  >
                    Toggle Select All
                  </button>
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search user name, email, class..."
                    className="w-full h-9 pl-8 pr-3 rounded-xl text-xs bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                    className="h-8 px-2 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                  >
                    <option value="all">All Roles</option>
                    <option value="principal">Principal</option>
                    <option value="teacher">Teacher</option>
                    <option value="parent">Parent</option>
                    <option value="school-admin">School Admin</option>
                  </select>
                  <select
                    value={classFilter}
                    onChange={(e) => setClassFilter(e.target.value)}
                    className="h-8 px-2 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                  >
                    <option value="all">All Classes</option>
                    {availableClassTags.map((tag) => (
                      <option key={tag} value={tag}>
                        {tag}
                      </option>
                    ))}
                  </select>
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full h-8 px-2 rounded-xl text-xs bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                >
                  <option value="all">All Permission States</option>
                  <option value="custom">Custom User Overrides Only</option>
                  <option value="restricted">Restricted Users Only</option>
                </select>
              </CardHeader>

              <CardContent className="p-0 max-h-[640px] overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                {loading ? (
                  <div className="p-6 text-center text-xs text-[#64748B]">Loading school users...</div>
                ) : filteredUsers.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#64748B]">
                    No users match the selected filters. Create Teacher, Principal, or Parent accounts first.
                  </div>
                ) : (
                  filteredUsers.map((u) => {
                    const isSelected = u.id === selectedUserId;
                    const isChecked = bulkUserIds.includes(u.id);
                    const disabledBulk = authUser?.role === 'school-admin' && u.role === 'school-admin' && u.id !== authUser?.id;
                    return (
                      <div
                        key={u.id}
                        className={`flex items-start gap-2.5 p-3 text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-indigo-50/80 dark:bg-indigo-500/15 border-l-4 border-l-indigo-600'
                            : 'hover:bg-[#F8FAFC] dark:hover:bg-[#1B2036]'
                        }`}
                        onClick={() => setSelectedUserId(u.id)}
                      >
                        <input
                          type="checkbox"
                          disabled={disabledBulk}
                          checked={isChecked}
                          onChange={(e) => {
                            e.stopPropagation();
                            toggleBulkSelect(u.id);
                          }}
                          onClick={(e) => e.stopPropagation()}
                          className="mt-1 h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 cursor-pointer"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <p className="font-bold truncate text-[#14182E] dark:text-[#F1F5F9]">
                              {u.fullName || u.name}
                            </p>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 shrink-0">
                              {ROLE_LABELS[u.role] || u.role}
                            </span>
                          </div>
                          <p className="text-[11px] font-mono text-[#64748B] truncate">{u.email}</p>
                          <div className="flex flex-wrap items-center gap-1 mt-1">
                            {u.restricted && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                Restricted
                              </span>
                            )}
                            {u.hasExplicitUserOverride && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-violet-50 text-violet-700 border border-violet-200">
                                Custom
                              </span>
                            )}
                            {u.role === 'parent' && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-cyan-50 text-cyan-700 border border-cyan-200">
                                {(u.linkedStudentIds || []).length} Child(ren)
                              </span>
                            )}
                            {(u.classTags || []).slice(0, 2).map((tag) => (
                              <span key={tag} className="px-1.5 py-0.5 rounded text-[9px] bg-slate-100 dark:bg-[#1B2036] text-[#475569]">
                                {tag}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>

            {/* Right: Granular Permission Matrix Editor */}
            <Card className="xl:col-span-8">
              {!selectedUser ? (
                <CardContent className="p-10 text-center text-xs text-[#64748B]">
                  Select a user from the left panel to configure granular feature permissions.
                </CardContent>
              ) : (
                <>
                  <CardHeader className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <CardTitle className="text-base flex flex-wrap items-center gap-2">
                          <UserCheck className="w-4.5 h-4.5 text-indigo-600" />
                          <span>{selectedUser.fullName || selectedUser.name}</span>
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300">
                            {ROLE_LABELS[selectedUser.role] || selectedUser.role}
                          </span>
                        </CardTitle>
                        <CardDescription className="font-mono text-[11px]">
                          {selectedUser.email}
                          {selectedUser.permissionUpdatedAt
                            ? ` · Last updated ${String(selectedUser.permissionUpdatedAt).slice(0, 16).replace('T', ' ')}`
                            : ' · Using role default template'}
                        </CardDescription>
                      </div>

                      {!isTargetReadOnly && (
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            icon={<RotateCcw className="w-3.5 h-3.5" />}
                            onClick={() =>
                              setConfirmState({
                                type: 'reset_user_default',
                                userId: selectedUser.id,
                                title: 'Reset User Permissions to Default',
                                message: `Reset ${selectedUser.fullName || selectedUser.name} back to the default school permissions for ${ROLE_LABELS[selectedUser.role] || selectedUser.role}?`,
                                successMessage: 'Reset to school default',
                              })
                            }
                          >
                            Reset to Default
                          </Button>
                          <Button
                            size="sm"
                            icon={<Save className="w-3.5 h-3.5" />}
                            disabled={saving}
                            onClick={handleSaveUserPermissions}
                          >
                            {saving ? 'Saving...' : 'Save Permissions'}
                          </Button>
                        </div>
                      )}
                    </div>

                    {isTargetReadOnly ? (
                      <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 text-xs text-amber-800 dark:text-amber-200">
                        Peer School Admin accounts are read-only here. Only Main Admin can modify another School Admin&apos;s permissions.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] text-xs">
                        {/* Copy From User */}
                        <div className="flex items-center gap-2">
                          <select
                            value={copySourceId}
                            onChange={(e) => setCopySourceId(e.target.value)}
                            className="flex-1 h-8 px-2.5 rounded-lg bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                          >
                            <option value="">Copy permissions from another user...</option>
                            {users
                              .filter((u) => u.id !== selectedUser.id)
                              .map((u) => (
                                <option key={u.id} value={u.id}>
                                  {u.fullName || u.name} ({ROLE_LABELS[u.role] || u.role})
                                </option>
                              ))}
                          </select>
                          <Button
                            size="sm"
                            variant="outline"
                            icon={<Copy className="w-3 h-3" />}
                            disabled={!copySourceId || saving}
                            onClick={handleCopyFromUser}
                          >
                            Copy
                          </Button>
                        </div>

                        {/* Apply Role Template */}
                        <div className="flex items-center gap-2">
                          <select
                            value={selectedTplToApply}
                            onChange={(e) => setSelectedTplToApply(e.target.value)}
                            className="flex-1 h-8 px-2.5 rounded-lg bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47]"
                          >
                            <option value="">Select template to apply...</option>
                            {templates
                              .filter((t) => t.role === selectedUser.role)
                              .map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.name} {t.isDefault ? '(Default)' : ''}
                                </option>
                              ))}
                          </select>
                          <Button
                            size="sm"
                            variant="outline"
                            icon={<Sparkles className="w-3 h-3" />}
                            disabled={!selectedTplToApply || saving}
                            onClick={() =>
                              setConfirmState({
                                type: 'apply_user_template',
                                userId: selectedUser.id,
                                templateId: selectedTplToApply,
                                title: 'Confirm Apply Role Template',
                                message: `Overwrite ${selectedUser.fullName || selectedUser.name}'s current permissions with the selected template?`,
                                successMessage: 'Role template applied to user',
                              })
                            }
                          >
                            Apply
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Parent Linked Children Selector */}
                    {selectedUser.role === 'parent' && (
                      <div className="p-3.5 rounded-xl bg-cyan-50/60 dark:bg-cyan-950/20 border border-cyan-200 dark:border-cyan-500/30 space-y-2.5 text-xs">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2 font-bold text-cyan-900 dark:text-cyan-200">
                            <Baby className="w-4 h-4 text-cyan-600" />
                            <span>Linked Children ({draftLinkedStudents.length} selected)</span>
                          </div>
                          <input
                            type="text"
                            value={studentSearch}
                            onChange={(e) => setStudentSearch(e.target.value)}
                            placeholder="Filter students by name, roll, class..."
                            className="h-8 px-2.5 rounded-lg bg-white dark:bg-[#141729] border border-cyan-200 dark:border-cyan-500/30 text-xs sm:w-64"
                          />
                        </div>
                        <p className="text-[11px] text-cyan-800 dark:text-cyan-300">
                          Parent accounts are strictly isolated to their linked children&apos;s profiles, attendance, fee challans, and exam results.
                        </p>
                        {students.length === 0 ? (
                          <p className="text-[11px] text-[#64748B]">No students admitted yet in this school.</p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-40 overflow-y-auto pr-1">
                            {filteredStudentsForParent.map((st) => {
                              const checked = draftLinkedStudents.includes(st.id);
                              return (
                                <label
                                  key={st.id}
                                  className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer text-[11px] ${
                                    checked
                                      ? 'bg-white dark:bg-[#141729] border-cyan-500 font-semibold'
                                      : 'bg-white/60 dark:bg-[#141729]/60 border-[#E2E8F0] dark:border-[#262C47]'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    disabled={isTargetReadOnly}
                                    checked={checked}
                                    onChange={() => {
                                      setDraftLinkedStudents((prev) =>
                                        prev.includes(st.id) ? prev.filter((x) => x !== st.id) : [...prev, st.id]
                                      );
                                    }}
                                    className="rounded border-slate-300 text-cyan-600"
                                  />
                                  <span className="truncate">
                                    {st.name} · {st.class} {st.section}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </CardHeader>

                  <CardContent className="p-0">
                    <div className="overflow-x-auto border-t border-[#E2E8F0] dark:border-[#262C47]">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-[#F8FAFC] dark:bg-[#1B2036] text-[#64748B] border-b border-[#E2E8F0] dark:border-[#262C47] uppercase text-[10px]">
                          <tr>
                            <th className="py-2.5 px-4">Module</th>
                            {ALL_GRANULAR_ACTIONS.map((a) => (
                              <th key={a.key} className="py-2.5 px-2 text-center">
                                {a.label}
                              </th>
                            ))}
                            <th className="py-2.5 px-3 text-right">Quick</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                          {SYSTEM_MODULES.map((mod) => {
                            const disabledByMain = !enabledModuleSet.has(mod.key);
                            const roleEligible = isRoleEligibleForModule(selectedUser.role, mod.key);
                            const rowLocked = disabledByMain || !roleEligible || isTargetReadOnly;
                            const modState = draftPerms[mod.key] || {};

                            return (
                              <tr
                                key={mod.key}
                                className={
                                  disabledByMain
                                    ? 'bg-rose-50/40 dark:bg-rose-950/10 opacity-75'
                                    : !roleEligible
                                    ? 'bg-slate-50/70 dark:bg-[#1B2036]/50 opacity-65'
                                    : ''
                                }
                              >
                                <td className="py-2.5 px-4 min-w-[210px]">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-semibold text-[#14182E] dark:text-[#F1F5F9]">
                                      {mod.label}
                                    </span>
                                    {disabledByMain && (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                                        <Lock className="w-2.5 h-2.5" />
                                        Disabled by Main Admin
                                      </span>
                                    )}
                                    {!disabledByMain && !roleEligible && (
                                      <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                                        N/A for {ROLE_LABELS[selectedUser.role] || selectedUser.role}
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[10px] text-[#64748B] block">{mod.category}</span>
                                </td>

                                {ALL_GRANULAR_ACTIONS.map((act) => {
                                  const supported = mod.actions.includes(act.key);
                                  if (!supported) {
                                    return (
                                      <td key={act.key} className="py-2.5 px-2 text-center text-[#CBD5E1] dark:text-[#475569]">
                                        —
                                      </td>
                                    );
                                  }
                                  const checked = Boolean(!disabledByMain && roleEligible && modState[act.key]);
                                  return (
                                    <td key={act.key} className="py-2.5 px-2 text-center">
                                      <input
                                        type="checkbox"
                                        disabled={rowLocked}
                                        checked={checked}
                                        onChange={() => handleToggleDraftAction(mod.key, act.key)}
                                        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-40 cursor-pointer"
                                      />
                                    </td>
                                  );
                                })}

                                <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                  {!rowLocked ? (
                                    <div className="inline-flex items-center gap-1 text-[10px]">
                                      <button
                                        type="button"
                                        onClick={() => handleQuickRow(mod.key, 'all')}
                                        className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-semibold cursor-pointer"
                                      >
                                        All
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleQuickRow(mod.key, 'view')}
                                        className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold cursor-pointer"
                                      >
                                        View
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleQuickRow(mod.key, 'none')}
                                        className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 hover:bg-rose-100 font-semibold cursor-pointer"
                                      >
                                        None
                                      </button>
                                    </div>
                                  ) : (
                                    <span className="text-[10px] text-[#94A3B8]">Locked</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: ROLE PERMISSION TEMPLATES */}
      {tab === 'templates' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#14182E] dark:text-[#F1F5F9]">
                School Role Permission Templates
              </h2>
              <p className="text-xs text-[#64748B]">
                Define default permission templates for Principal, Teacher, and Parent roles. Applying a template to all users requires explicit confirmation.
              </p>
            </div>
            <Button size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={openCreateTemplate}>
              Create Role Template
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {templates.map((tpl) => {
              const roleUserCount = users.filter((u) => u.role === tpl.role).length;
              const enabledModCount = Object.entries(tpl.permissions || {}).filter(
                ([modKey, acts]) => enabledModuleSet.has(modKey) && acts && Object.values(acts).some(Boolean)
              ).length;
              const cannotApplyBulk = authUser?.role === 'school-admin' && tpl.role === 'school-admin';
              return (
                <Card key={tpl.id}>
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-sm flex items-center gap-2">
                          <span>{tpl.name}</span>
                          {tpl.isDefault && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              School Default
                            </span>
                          )}
                        </CardTitle>
                        <CardDescription>
                          Role: <strong>{ROLE_LABELS[tpl.role] || tpl.role}</strong> · {enabledModCount} enabled module(s) · {roleUserCount} user(s)
                        </CardDescription>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button size="sm" variant="outline" title="Edit Template" onClick={() => openEditTemplate(tpl)}>
                          <Edit className="w-3.5 h-3.5" />
                        </Button>
                        {!tpl.isDefault && (
                          <Button size="sm" variant="outline" title="Delete Template" onClick={() => handleDeleteTemplate(tpl)}>
                            <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    {tpl.description && <p className="text-[#64748B]">{tpl.description}</p>}
                    <div className="flex flex-wrap gap-1.5">
                      {SYSTEM_MODULES.map((m) => {
                        const modPerms = tpl.permissions?.[m.key];
                        const hasAny = enabledModuleSet.has(m.key) && modPerms && Object.values(modPerms).some(Boolean);
                        if (!hasAny) return null;
                        return (
                          <span
                            key={m.key}
                            className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-[10px] font-semibold"
                          >
                            {m.label}
                          </span>
                        );
                      })}
                    </div>
                    <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#262C47] flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#64748B]">
                        Affects {roleUserCount} {ROLE_LABELS[tpl.role] || tpl.role} account(s)
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={cannotApplyBulk || roleUserCount === 0}
                        onClick={() =>
                          setConfirmState({
                            type: 'apply_template_to_role',
                            templateId: tpl.id,
                            title: 'Confirm Apply Template to Entire Role',
                            message: `Apply "${tpl.name}" to all ${roleUserCount} ${ROLE_LABELS[tpl.role] || tpl.role} user(s) in this school? Individual custom overrides for those users will be replaced.`,
                            successMessage: `Applied template "${tpl.name}" to ${roleUserCount} user(s)`,
                          })
                        }
                      >
                        Apply to All {ROLE_LABELS[tpl.role] || tpl.role}s
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: IMMUTABLE PERMISSION AUDIT HISTORY */}
      {tab === 'audit' && (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-sm flex items-center gap-2">
                <History className="w-4 h-4 text-indigo-600" />
                <span>Immutable Permission Audit History</span>
              </CardTitle>
              <CardDescription>
                Every permission grant, revocation, template application, copy, reset, and module entitlement change is permanently recorded.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={auditUserFilter}
                onChange={(e) => setAuditUserFilter(e.target.value)}
                className="h-8 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
              >
                <option value="all">All Target Users</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName || u.name}
                  </option>
                ))}
              </select>
              <select
                value={auditModuleFilter}
                onChange={(e) => setAuditModuleFilter(e.target.value)}
                className="h-8 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
              >
                <option value="all">All Modules</option>
                {SYSTEM_MODULES.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto max-h-[520px]">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#F8FAFC] dark:bg-[#1B2036] text-[#64748B] border-y border-[#E2E8F0] dark:border-[#262C47] uppercase text-[10px] sticky top-0">
                  <tr>
                    <th className="py-2.5 px-4">Date &amp; Time</th>
                    <th className="py-2.5 px-3">Changed By</th>
                    <th className="py-2.5 px-3">Target User</th>
                    <th className="py-2.5 px-3">Module</th>
                    <th className="py-2.5 px-3">Action Type</th>
                    <th className="py-2.5 px-4">Change Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                  {filteredAuditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-[#64748B]">
                        No permission audit history recorded yet.
                      </td>
                    </tr>
                  ) : (
                    filteredAuditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="py-2.5 px-4 font-mono text-[11px] text-[#64748B] whitespace-nowrap">
                          {String(log.createdAt || '').slice(0, 19).replace('T', ' ')}
                        </td>
                        <td className="py-2.5 px-3">
                          <p className="font-semibold">{log.actorName}</p>
                          <p className="text-[10px] text-[#64748B] uppercase">{log.actorRole}</p>
                        </td>
                        <td className="py-2.5 px-3">
                          {log.targetUserName ? (
                            <>
                              <p className="font-semibold">{log.targetUserName}</p>
                              <p className="text-[10px] text-[#64748B] capitalize">{log.targetRole}</p>
                            </>
                          ) : (
                            <span className="text-[#64748B]">School-wide</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px]">{log.changedModule}</td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-indigo-600 dark:text-indigo-400">
                          {log.actionType}
                        </td>
                        <td className="py-2.5 px-4 text-[#475569] dark:text-[#CBD5E1]">{log.summary}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* CONFIRMATION MODAL */}
      {confirmState && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="w-full max-w-md bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] rounded-2xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#262C47]">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                <span>{confirmState.title}</span>
              </h3>
              <button type="button" onClick={() => setConfirmState(null)} className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <p className="text-[#475569] dark:text-[#CBD5E1] leading-relaxed">{confirmState.message}</p>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#262C47]">
                <Button type="button" variant="outline" size="sm" onClick={() => setConfirmState(null)}>
                  Cancel
                </Button>
                <Button type="button" size="sm" disabled={saving} onClick={executeConfirmedAction}>
                  {saving ? 'Applying...' : 'Confirm & Apply'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BULK ASSIGN PERMISSIONS MODAL */}
      {bulkModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] rounded-2xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#262C47]">
              <h3 className="text-sm font-bold">Bulk Assign Permissions ({bulkUserIds.length} Users Selected)</h3>
              <button type="button" onClick={() => setBulkModalOpen(false)} className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleBulkMatrixSubmit} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center gap-4 p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
                <span className="font-bold">Update Mode:</span>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="radio" name="bulkMode" checked={bulkMode === 'merge'} onChange={() => setBulkMode('merge')} />
                  <span>Merge checked modules onto existing permissions</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="radio" name="bulkMode" checked={bulkMode === 'replace'} onChange={() => setBulkMode('replace')} />
                  <span>Replace full permission matrix</span>
                </label>
              </div>

              <div className="overflow-x-auto border border-[#E2E8F0] dark:border-[#262C47] rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#F8FAFC] dark:bg-[#1B2036] text-[#64748B] border-b border-[#E2E8F0] dark:border-[#262C47] uppercase text-[10px]">
                    <tr>
                      <th className="py-2 px-3">Module</th>
                      {ALL_GRANULAR_ACTIONS.map((a) => (
                        <th key={a.key} className="py-2 px-2 text-center">{a.label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                    {SYSTEM_MODULES.map((mod) => {
                      const locked = disabledModuleSet.has(mod.key);
                      const modObj = bulkMatrix[mod.key] || {};
                      return (
                        <tr key={mod.key} className={locked ? 'opacity-50 bg-rose-50/30' : ''}>
                          <td className="py-2 px-3 font-semibold">
                            {mod.label} {locked && <span className="text-[10px] text-rose-600">(Disabled by Main Admin)</span>}
                          </td>
                          {ALL_GRANULAR_ACTIONS.map((a) => {
                            if (!mod.actions.includes(a.key)) {
                              return <td key={a.key} className="py-2 px-2 text-center text-[#CBD5E1]">—</td>;
                            }
                            return (
                              <td key={a.key} className="py-2 px-2 text-center">
                                <input
                                  type="checkbox"
                                  disabled={locked}
                                  checked={Boolean(!locked && modObj[a.key])}
                                  onChange={() => {
                                    setBulkMatrix((prev) => {
                                      const cur = { ...(prev[mod.key] || {}) };
                                      const nv = !Boolean(cur[a.key]);
                                      cur[a.key] = nv;
                                      if (a.key !== 'view' && nv) cur.view = true;
                                      return { ...prev, [mod.key]: cur };
                                    });
                                  }}
                                />
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#262C47]">
                <Button type="button" variant="outline" size="sm" onClick={() => setBulkModalOpen(false)}>Cancel</Button>
                <Button type="submit" size="sm" disabled={saving}>{saving ? 'Applying...' : 'Apply to Selected Users'}</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE / EDIT ROLE TEMPLATE MODAL */}
      {tplModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] rounded-2xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#262C47]">
              <h3 className="text-sm font-bold">{editingTpl ? 'Edit Role Permission Template' : 'Create Role Permission Template'}</h3>
              <button type="button" onClick={() => setTplModalOpen(false)} className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveTemplate} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Template Name *</label>
                  <input
                    type="text"
                    required
                    value={tplName}
                    onChange={(e) => setTplName(e.target.value)}
                    placeholder="e.g. Senior Teacher Exam Lead"
                    className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Target Role *</label>
                  <select
                    disabled={Boolean(editingTpl)}
                    value={tplRole}
                    onChange={(e) => {
                      const nextRole = e.target.value;
                      setTplRole(nextRole);
                      setTplPerms(sanitizePermissionsMatrix(buildDefaultRolePermissions(nextRole), nextRole, entitlement.enabledModules));
                    }}
                    className="w-full h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] disabled:opacity-60"
                  >
                    {SCHOOL_CONFIGURABLE_ROLES.map((r) => (
                      <option key={r} value={r}>{ROLE_LABELS[r] || r}</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end pb-1">
                  <label className="inline-flex items-center gap-2 cursor-pointer font-semibold">
                    <input
                      type="checkbox"
                      checked={tplIsDefault}
                      onChange={(e) => setTplIsDefault(e.target.checked)}
                    />
                    <span>Set as School Default for Role</span>
                  </label>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Description</label>
                <input
                  type="text"
                  value={tplDesc}
                  onChange={(e) => setTplDesc(e.target.value)}
                  placeholder="Describe intended scope for this template..."
                  className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                />
              </div>

              <div className="overflow-x-auto border border-[#E2E8F0] dark:border-[#262C47] rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#F8FAFC] dark:bg-[#1B2036] text-[#64748B] border-b border-[#E2E8F0] dark:border-[#262C47] uppercase text-[10px]">
                    <tr>
                      <th className="py-2 px-3">Module</th>
                      {ALL_GRANULAR_ACTIONS.map((a) => (
                        <th key={a.key} className="py-2 px-2 text-center">{a.label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                    {SYSTEM_MODULES.map((mod) => {
                      const disabledByMain = disabledModuleSet.has(mod.key);
                      const eligible = isRoleEligibleForModule(tplRole, mod.key);
                      const locked = disabledByMain || !eligible;
                      const modObj = tplPerms[mod.key] || {};
                      return (
                        <tr key={mod.key} className={locked ? 'opacity-50' : ''}>
                          <td className="py-2 px-3 font-semibold">
                            {mod.label}
                            {disabledByMain && <span className="ml-1.5 text-[10px] text-rose-600">(Disabled by Main Admin)</span>}
                            {!disabledByMain && !eligible && <span className="ml-1.5 text-[10px] text-[#64748B]">(N/A for role)</span>}
                          </td>
                          {ALL_GRANULAR_ACTIONS.map((a) => {
                            if (!mod.actions.includes(a.key)) {
                              return <td key={a.key} className="py-2 px-2 text-center text-[#CBD5E1]">—</td>;
                            }
                            return (
                              <td key={a.key} className="py-2 px-2 text-center">
                                <input
                                  type="checkbox"
                                  disabled={locked}
                                  checked={Boolean(!locked && modObj[a.key])}
                                  onChange={() => {
                                    setTplPerms((prev) => {
                                      const cur = { ...(prev[mod.key] || {}) };
                                      const nv = !Boolean(cur[a.key]);
                                      cur[a.key] = nv;
                                      if (a.key === 'view' && !nv) {
                                        for (const k of Object.keys(cur)) cur[k] = false;
                                      } else if (a.key !== 'view' && nv) {
                                        cur.view = true;
                                      }
                                      return { ...prev, [mod.key]: cur };
                                    });
                                  }}
                                />
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#262C47]">
                <Button type="button" variant="outline" size="sm" onClick={() => setTplModalOpen(false)}>Cancel</Button>
                <Button type="submit" size="sm" disabled={saving}>{saving ? 'Saving...' : 'Save Template'}</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default UserPermissionsView;
