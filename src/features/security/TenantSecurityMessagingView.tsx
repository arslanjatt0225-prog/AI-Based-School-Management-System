import React, { useState } from 'react';
import {
  ShieldCheck,
  MessageSquare,
  Users,
  RefreshCw,
  CheckCircle2,
  Clock,
  Send,
  History,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Tabs } from '../../components/ui/Tabs';
import { Button } from '../../components/ui/Button';
import { mockWhatsAppDeliveries } from '../../services/mockData';
import { useSchoolData } from '../../context/SchoolDataContext';
import { WhatsAppNotification } from '../../types';

export const TenantSecurityMessagingView: React.FC = () => {
  const { auditLogs, activeSchool } = useSchoolData();
  const [deliveries, setDeliveries] = useState<WhatsAppNotification[]>(mockWhatsAppDeliveries);
  const [activeTab, setActiveTab] = useState<'messaging' | 'roles' | 'audits'>('messaging');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [notification, setNotification] = useState<string | null>(null);

  const visibleAuditLogs = auditLogs.filter(
    (log) => !log.schoolId || log.schoolId === activeSchool.id || log.module === 'Platform Governance' || log.module === 'Subscriptions' || log.module === 'Tenant Security'
  );

  const filteredDeliveries =
    statusFilter === 'All'
      ? deliveries
      : deliveries.filter((d) => d.status === statusFilter);

  const deliveredCount = deliveries.filter((d) => d.status === 'Delivered').length;
  const queuedCount = deliveries.filter((d) => d.status === 'Queued').length;

  const handleRetryFailed = () => {
    setNotification('Retried queued WhatsApp dispatches. Status updated to Delivered.');
    setDeliveries((prev) =>
      prev.map((d) => (d.status === 'Queued' ? { ...d, status: 'Delivered' } : d))
    );
    setTimeout(() => setNotification(null), 4000);
  };

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <PageHeader
        accentTone="cyan"
        kicker="Tenant Boundary & Governance · Module C6"
        title="Tenant Security, Access & WhatsApp Messaging"
        description="Role-Based Access Control (RBAC), tenant isolation, and automated parent WhatsApp notifications queue."
        actions={
          activeTab === 'messaging' ? (
            <Button
              size="sm"
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={handleRetryFailed}
            >
              Retry Pending Messages
            </Button>
          ) : undefined
        }
      />

      {notification && (
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 rounded-xl flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300 sp-toast-enter">
          <span className="flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            {notification}
          </span>
        </div>
      )}

      {/* Unified Tabs */}
      <Tabs
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as 'messaging' | 'roles' | 'audits')}
        tabs={[
          {
            id: 'messaging',
            label: 'WhatsApp Messaging Queue',
            icon: <MessageSquare className="w-3.5 h-3.5" />,
            badge: deliveries.length,
          },
          {
            id: 'roles',
            label: 'School Roles & Permissions',
            icon: <Users className="w-3.5 h-3.5" />,
          },
          {
            id: 'audits',
            label: 'Tenant Audit Trails',
            icon: <History className="w-3.5 h-3.5" />,
            badge: visibleAuditLogs.length,
          },
        ]}
      />

      {/* TAB 1: WhatsApp Messaging Queue */}
      {activeTab === 'messaging' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard
              label="Messages Dispatched"
              value={deliveries.length}
              subtext="Attendance & fee alerts"
              icon={<Send className="w-5 h-5" />}
              tone="blue"
            />
            <StatCard
              label="Delivered Successfully"
              value={deliveredCount}
              subtext={`${deliveries.length > 0 ? Math.round((deliveredCount / deliveries.length) * 100) : 0}% delivery rate`}
              icon={<CheckCircle2 className="w-5 h-5" />}
              tone="green"
            />
            <StatCard
              label="In Queue / Retrying"
              value={queuedCount}
              subtext="Active worker queue"
              icon={<Clock className="w-5 h-5" />}
              tone="orange"
            />
            <StatCard
              label="WhatsApp Gateway"
              value="Cloud API"
              subtext="Verified institution channel"
              icon={<ShieldCheck className="w-5 h-5" />}
              tone="indigo"
            />
          </div>

          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3">
              <div>
                <CardTitle className="text-sm">WhatsApp Notification Deliveries</CardTitle>
                <CardDescription>Live dispatch records to parents and guardians</CardDescription>
              </div>

              <div className="flex items-center gap-1 p-0.5 bg-[#F3F4F6] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs w-fit">
                {['All', 'Delivered', 'Queued'].map((s) => (
                  <button
                    key={s}
                    onClick={() => setStatusFilter(s)}
                    className={`px-2.5 py-1 rounded font-medium transition cursor-pointer ${
                      statusFilter === s
                        ? 'bg-white dark:bg-[#181627] text-[#1E1B2E] dark:text-[#F3F4F6] shadow-xs'
                        : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="sp-data-table w-full text-xs text-left">
                  <thead>
                    <tr>
                      <th className="p-3">Parent Name & Number</th>
                      <th className="p-3">Notification Type</th>
                      <th className="p-3">Message Preview</th>
                      <th className="p-3">Time</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDeliveries.map((d) => (
                      <tr key={d.id}>
                        <td className="p-3">
                          <p className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">{d.recipientName}</p>
                          <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-mono">{d.recipientPhone}</p>
                        </td>
                        <td className="p-3">
                          <span className="font-medium text-[#1E1B2E] dark:text-[#F3F4F6]">{d.type}</span>
                        </td>
                        <td className="p-3 max-w-sm">
                          <p className="text-[11px] text-[#1E1B2E] dark:text-[#D1D5DB] truncate leading-relaxed">
                            "{d.preview}"
                          </p>
                        </td>
                        <td className="p-3 font-mono text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">{d.timestamp}</td>
                        <td className="p-3">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium ${
                              d.status === 'Delivered'
                                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                                : 'bg-[#EEF2FF] dark:bg-indigo-500/15 text-[#4338CA] dark:text-indigo-300'
                            }`}
                          >
                            {d.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 2: School Roles & RBAC Matrix */}
      {activeTab === 'roles' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Role-Based Access Control (RBAC) Hierarchy</CardTitle>
            <CardDescription>Strict tenant data separation rules enforced across SchoolPro</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="sp-data-table w-full text-xs text-left">
                <thead>
                  <tr>
                    <th className="p-3">Role</th>
                    <th className="p-3">Tenancy Boundary</th>
                    <th className="p-3">Allowed Modules</th>
                    <th className="p-3">Excluded Capabilities</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { role: 'Super Admin', boundary: 'Global Multi-Tenant', allowed: 'School provisioning, platform analytics, global audit logs', excluded: 'Individual student grading alteration' },
                    { role: 'School Admin', boundary: 'Single School Tenant', allowed: 'Full school management, curriculum mapping, blueprint approval, fee ledger', excluded: 'Cross-school data access' },
                    { role: 'Teacher', boundary: 'Class & Subject Scoped', allowed: 'Question generation, paper assembly, class attendance, marks entry', excluded: 'Fee records, school billing' },
                    { role: 'Accountant', boundary: 'Single School Tenant', allowed: 'Fee challan generation, payment reconciliation, defaulter management', excluded: 'Exam blueprints, question generation' },
                    { role: 'Receptionist', boundary: 'Single School Tenant', allowed: 'Student registration, admissions pipeline, Excel student roster import', excluded: 'Marks editing, question bank' },
                    { role: 'Student', boundary: 'Self Record Only', allowed: 'Personal academic marks, report card PDF download, personal attendance', excluded: 'All administrative and peer records' },
                  ].map((row) => (
                    <tr key={row.role}>
                      <td className="p-3 font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{row.role}</td>
                      <td className="p-3 text-[#4F46E5] dark:text-[#818CF8] font-mono text-[11px]">{row.boundary}</td>
                      <td className="p-3 text-[#1E1B2E] dark:text-[#F3F4F6]">{row.allowed}</td>
                      <td className="p-3 text-[#6B7280] dark:text-[#9CA3AF]">{row.excluded}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 3: Audit Trails */}
      {activeTab === 'audits' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Tenant Security & Activity Audit Log</CardTitle>
            <CardDescription>Immutable tamper-evident operational logs</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="sp-data-table w-full text-xs text-left">
                <thead>
                  <tr>
                    <th className="p-3">Timestamp</th>
                    <th className="p-3">Actor & Role</th>
                    <th className="p-3">Operation / Action</th>
                    <th className="p-3">Target Module</th>
                    <th className="p-3 font-mono">IP Address</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleAuditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="p-3 font-mono text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">{log.timestamp}</td>
                      <td className="p-3">
                        <p className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">{log.actorName}</p>
                        <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">{log.actorRole}</p>
                      </td>
                      <td className="p-3 font-medium text-[#1E1B2E] dark:text-[#F3F4F6]">
                        <span>{log.action}</span>
                        {log.details && (
                          <span className="block text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-normal mt-0.5">
                            {log.details}
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-[#4F46E5] dark:text-[#818CF8] font-medium">
                        {log.module}
                        {log.schoolName && (
                          <span className="block text-[10px] text-[#6B7280]">{log.schoolName}</span>
                        )}
                      </td>
                      <td className="p-3 font-mono text-[#6B7280] dark:text-[#9CA3AF]">{log.ipAddress}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
