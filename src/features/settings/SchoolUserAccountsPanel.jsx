'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  UserPlus,
  Search,
  KeyRound,
  UserX,
  UserCheck,
  Trash2,
  Edit,
  RefreshCw,
  X,
  Copy,
  Check,
  ShieldCheck,
  Sliders,
  Baby,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { apiRequest } from '../../services/apiClient';
import { useSchoolData } from '../../context/SchoolDataContext';

const ALLOWED_ROLES = [
  { value: 'principal', label: 'Principal' },
  { value: 'teacher', label: 'Teacher' },
  { value: 'parent', label: 'Parent' },
];

function generateTempPassword(len = 12) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#$%&*';
  const buf = new Uint32Array(len);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(buf);
  } else {
    for (let i = 0; i < len; i++) buf[i] = Math.floor(Math.random() * 1e9);
  }
  return Array.from(buf, (n) => chars[n % chars.length]).join('');
}

export function SchoolUserAccountsPanel({ school, showToast, onNavigate }) {
  const { students, setSelectedPermissionUserId, canAccessModule } = useSchoolData();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState(null);

  // Create / Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('teacher');
  const [designation, setDesignation] = useState('');
  const [password, setPassword] = useState('');
  const [linkedStudentIds, setLinkedStudentIds] = useState([]);
  const [sendEmail, setSendEmail] = useState(false);
  const [formErr, setFormErr] = useState('');
  const [saving, setSaving] = useState(false);

  const schoolStudents = useMemo(
    () => (students || []).filter((s) => !school?.id || s.schoolId === school.id),
    [students, school?.id]
  );

  // One-time credential notice
  const [lastCreds, setLastCreds] = useState(null);
  const [copied, setCopied] = useState(false);

  // Reset password modal
  const [resetTarget, setResetTarget] = useState(null);
  const [resetPwd, setResetPwd] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    const res = await apiRequest('/api/users', { method: 'GET' });
    setLoading(false);
    if (res.ok && Array.isArray(res.data?.users)) {
      setUsers(res.data.users);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (q) {
        const hay = [u.fullName, u.name, u.email, u.phone, u.role, u.designation]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, roleFilter, query]);

  const openCreate = () => {
    setEditing(null);
    setFullName('');
    setEmail('');
    setPhone('');
    setRole('teacher');
    setDesignation('');
    setPassword(generateTempPassword(12));
    setLinkedStudentIds([]);
    setSendEmail(false);
    setFormErr('');
    setModalOpen(true);
  };

  const openEdit = (u) => {
    setEditing(u);
    setFullName(u.fullName || u.name || '');
    setEmail(u.email || '');
    setPhone(u.phone || '');
    setRole(u.role || 'teacher');
    setDesignation(u.designation || '');
    setPassword('');
    setLinkedStudentIds(Array.isArray(u.linkedStudentIds) ? [...u.linkedStudentIds] : []);
    setFormErr('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormErr('');
    setSaving(true);
    if (editing) {
      const payload = { fullName, phone, role, designation };
      if (role === 'parent') payload.linkedStudentIds = linkedStudentIds;
      if (password.trim()) payload.newPassword = password.trim();
      const res = await apiRequest(`/api/users/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setSaving(false);
      if (!res.ok) return setFormErr(res.error || 'Failed to update account.');
      showToast?.({ type: 'success', message: 'Account updated', description: email });
      setModalOpen(false);
      loadUsers();
    } else {
      const res = await apiRequest('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          fullName,
          email: email.trim().toLowerCase(),
          phone,
          role,
          designation,
          password,
          linkedStudentIds: role === 'parent' ? linkedStudentIds : [],
          sendInvitationEmail: sendEmail,
        }),
      });
      setSaving(false);
      if (!res.ok) return setFormErr(res.error || 'Failed to create account.');
      setLastCreds({ email: email.trim().toLowerCase(), password, role });
      showToast?.({ type: 'success', message: 'Account created', description: `${fullName} (${role})` });
      setModalOpen(false);
      loadUsers();
    }
  };

  const handleToggle = async (u) => {
    setBusyId(u.id);
    const res = await apiRequest(`/api/users/${u.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: u.isActive === false }),
    });
    setBusyId(null);
    if (!res.ok) return showToast?.({ type: 'error', message: res.error || 'Update failed' });
    showToast?.({ type: 'info', message: u.isActive === false ? 'Account activated' : 'Account suspended' });
    loadUsers();
  };

  const handleDelete = async (u) => {
    setBusyId(u.id);
    const res = await apiRequest(`/api/users/${u.id}`, { method: 'DELETE' });
    setBusyId(null);
    if (!res.ok) return showToast?.({ type: 'error', message: res.error || 'Delete failed' });
    showToast?.({ type: 'warning', message: 'Account deleted', description: u.email });
    loadUsers();
  };

  const handleReset = async (e) => {
    e.preventDefault();
    if (!resetTarget || resetPwd.length < 8) return;
    setBusyId(resetTarget.id);
    const res = await apiRequest(`/api/users/${resetTarget.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ newPassword: resetPwd }),
    });
    setBusyId(null);
    if (!res.ok) return showToast?.({ type: 'error', message: res.error || 'Reset failed' });
    setLastCreds({ email: resetTarget.email, password: resetPwd, role: resetTarget.role });
    setResetTarget(null);
    setResetPwd('');
    showToast?.({ type: 'success', message: 'Password reset & sessions revoked' });
  };

  return (
    <div className="space-y-4">
      {lastCreds && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="font-mono space-y-0.5">
            <p className="font-sans font-bold text-emerald-900 dark:text-emerald-200">
              One-Time Temporary Credentials (copy now — hashed in database):
            </p>
            <p>Email: <strong>{lastCreds.email}</strong> · Password: <strong>{lastCreds.password}</strong></p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              icon={copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(`Email: ${lastCreds.email}\nPassword: ${lastCreds.password}`);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                } catch {}
              }}
            >
              {copied ? 'Copied' : 'Copy'}
            </Button>
            <button type="button" onClick={() => setLastCreds(null)} className="p-1 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="w-4.5 h-4.5 text-indigo-600" />
              School User Accounts — {school?.name}
            </CardTitle>
            <CardDescription>
              Create and manage Principal, Teacher, and Parent accounts strictly for your school workspace
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onNavigate && (
              <Button size="sm" variant="outline" icon={<Sliders className="w-3.5 h-3.5" />} onClick={() => onNavigate('user-permissions')}>
                Permissions Matrix
              </Button>
            )}
            <Button size="sm" variant="outline" icon={<RefreshCw className="w-3.5 h-3.5" />} onClick={loadUsers}>
              Refresh
            </Button>
            {canAccessModule('user_accounts', 'create') && (
              <Button size="sm" icon={<UserPlus className="w-3.5 h-3.5" />} onClick={openCreate}>
                Add Account
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, email, phone..."
                className="w-full h-9 pl-8 pr-3 rounded-xl text-xs bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="h-9 px-3 rounded-xl text-xs bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            >
              <option value="all">All Roles ({users.length})</option>
              <option value="principal">Principal</option>
              <option value="teacher">Teacher</option>
              <option value="parent">Parent</option>
              <option value="school-admin">School Admin</option>
            </select>
          </div>

          <div className="overflow-x-auto border border-[#E2E8F0] dark:border-[#262C47] rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F8FAFC] dark:bg-[#1B2036] text-[#64748B] border-b border-[#E2E8F0] dark:border-[#262C47] uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-4">Full Name</th>
                  <th className="py-2.5 px-3">Email &amp; Phone</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#64748B]">Loading accounts...</td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#64748B]">No accounts found.</td>
                  </tr>
                ) : (
                  filtered.map((u) => {
                    const manageable = ['principal', 'teacher', 'parent'].includes(u.role);
                    const active = u.isActive !== false;
                    return (
                      <tr key={u.id}>
                        <td className="py-2.5 px-4">
                          <p className="font-semibold">{u.fullName || u.name}</p>
                          {u.designation && <p className="text-[10px] text-[#64748B]">{u.designation}</p>}
                        </td>
                        <td className="py-2.5 px-3 font-mono">
                          <p>{u.email}</p>
                          {u.phone && <p className="text-[10px] text-[#64748B]">{u.phone}</p>}
                        </td>
                        <td className="py-2.5 px-3 capitalize font-semibold text-indigo-600 dark:text-indigo-400">
                          {String(u.role || '').replace('-', ' ')}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                            {active ? 'Active' : 'Suspended'}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          {manageable ? (
                            <div className="inline-flex gap-1">
                              {onNavigate && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  title="Configure Feature Permissions"
                                  onClick={() => {
                                    setSelectedPermissionUserId?.(u.id);
                                    onNavigate('user-permissions');
                                  }}
                                >
                                  <Sliders className="w-3 h-3 text-indigo-600" />
                                </Button>
                              )}
                              {canAccessModule('user_accounts', 'edit') && (
                                <>
                                  <Button size="sm" variant="outline" title="Edit" onClick={() => openEdit(u)}>
                                    <Edit className="w-3 h-3" />
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    title="Reset Password"
                                    onClick={() => {
                                      setResetTarget(u);
                                      setResetPwd(generateTempPassword(12));
                                    }}
                                  >
                                    <KeyRound className="w-3 h-3" />
                                  </Button>
                                  <Button size="sm" variant="outline" disabled={busyId === u.id} title={active ? 'Suspend' : 'Activate'} onClick={() => handleToggle(u)}>
                                    {active ? <UserX className="w-3 h-3 text-amber-600" /> : <UserCheck className="w-3 h-3 text-emerald-600" />}
                                  </Button>
                                </>
                              )}
                              {canAccessModule('user_accounts', 'delete') && (
                                <Button size="sm" variant="outline" disabled={busyId === u.id} title="Delete" onClick={() => handleDelete(u)}>
                                  <Trash2 className="w-3 h-3 text-rose-600" />
                                </Button>
                              )}
                            </div>
                          ) : (
                            <span className="text-[10px] text-[#64748B] italic">Managed by Main Admin</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="w-full max-w-md bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] rounded-2xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#262C47]">
              <h3 className="text-sm font-bold">{editing ? 'Edit User Account' : 'Create School User Account'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3 text-xs">
              {formErr && <p className="p-2.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200">{formErr}</p>}
              <div>
                <label className="block font-semibold mb-1">Full Name *</label>
                <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Email Address *</label>
                <input type="email" required disabled={Boolean(editing)} value={email} onChange={(e) => setEmail(e.target.value)} className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] disabled:opacity-60" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Role *</label>
                  <select value={role} onChange={(e) => setRole(e.target.value)} className="w-full h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
                    {ALLOWED_ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Phone</label>
                  <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="03xx-xxxxxxx" className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]" />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Designation</label>
                <input type="text" value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="e.g. Senior Physics Teacher" className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]" />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold">{editing ? 'New Password (optional)' : 'Initial Temporary Password *'}</label>
                  <button type="button" onClick={() => setPassword(generateTempPassword(12))} className="text-[10px] font-bold text-indigo-600 hover:underline cursor-pointer">
                    Generate
                  </button>
                </div>
                <input type="text" required={!editing} minLength={editing ? 0 : 8} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]" />
              </div>
              {role === 'parent' && (
                <div className="p-3 rounded-xl bg-cyan-50/70 dark:bg-cyan-950/20 border border-cyan-200 dark:border-cyan-500/30 space-y-2">
                  <div className="flex items-center gap-1.5 font-bold text-cyan-900 dark:text-cyan-200">
                    <Baby className="w-3.5 h-3.5 text-cyan-600" />
                    <span>Link Children to Parent Account ({linkedStudentIds.length} selected)</span>
                  </div>
                  {schoolStudents.length === 0 ? (
                    <p className="text-[11px] text-[#64748B]">No students enrolled yet. You can also link children later in Roles &amp; Permissions.</p>
                  ) : (
                    <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
                      {schoolStudents.map((st) => {
                        const checked = linkedStudentIds.includes(st.id);
                        return (
                          <label key={st.id} className="flex items-center gap-2 text-[11px] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setLinkedStudentIds((prev) =>
                                  prev.includes(st.id) ? prev.filter((x) => x !== st.id) : [...prev, st.id]
                                )
                              }
                            />
                            <span className="truncate">{st.name} · {st.class} {st.section} ({st.admissionNo || st.rollNo})</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
              {!editing && (
                <label className="inline-flex items-center gap-2 text-[11px] text-[#475569] cursor-pointer">
                  <input type="checkbox" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} />
                  <span>Send credentials email (if configured)</span>
                </label>
              )}
              <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#262C47]">
                <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>Cancel</Button>
                <Button type="submit" size="sm" disabled={saving}>{saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Account'}</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="w-full max-w-md bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] rounded-2xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#262C47]">
              <h3 className="text-sm font-bold">Reset Password</h3>
              <button type="button" onClick={() => setResetTarget(null)} className="p-1 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleReset} className="p-5 space-y-3 text-xs">
              <p className="text-[#64748B]">Set a new temporary password for <strong>{resetTarget.email}</strong>. Existing sessions will be revoked immediately.</p>
              <input type="text" required minLength={8} value={resetPwd} onChange={(e) => setResetPwd(e.target.value)} className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]" />
              <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#262C47]">
                <Button type="button" variant="outline" size="sm" onClick={() => setResetTarget(null)}>Cancel</Button>
                <Button type="submit" size="sm" disabled={busyId === resetTarget.id || resetPwd.length < 8}>Reset Password</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default SchoolUserAccountsPanel;
