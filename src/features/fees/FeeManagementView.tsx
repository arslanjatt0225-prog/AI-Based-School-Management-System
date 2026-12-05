import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  AlertCircle,
  Printer,
  Send,
  Building2,
  ListChecks,
  AlertTriangle,
  Layers,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { StatCard } from '../../components/ui/StatCard';
import { Tabs } from '../../components/ui/Tabs';
import { Button } from '../../components/ui/Button';
import { SearchInput } from '../../components/ui/SearchInput';
import { SchoolBrandingHeader } from '../../components/layout/SchoolBrandingHeader';
import { FeeChallan } from '../../types';
import { useSchoolData } from '../../context/SchoolDataContext';
import { downloadCsv } from '../../lib/exportUtils';

interface FeeManagementViewProps {
  schoolId?: string;
  defaultTab?: 'challans' | 'defaulters' | 'structure';
}

export const FeeManagementView: React.FC<FeeManagementViewProps> = ({
  defaultTab = 'challans',
}) => {
  const {
    activeSchool,
    feeChallans,
    markFeeChallanPaid,
    generateBatchFeeChallans,
    showToast,
  } = useSchoolData();

  const [activeTab, setActiveTab] = useState<'challans' | 'defaulters' | 'structure'>(defaultTab);
  const [selectedChallan, setSelectedChallan] = useState<FeeChallan | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'unpaid' | 'overdue'>('all');

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  const challans = feeChallans;
  const totalBilled = challans.reduce((acc, c) => acc + c.amount, 0);
  const totalPaid = challans.filter((c) => c.status === 'paid').reduce((acc, c) => acc + c.amount, 0);
  const totalOverdue = challans.filter((c) => c.status === 'overdue').reduce((acc, c) => acc + c.amount, 0);
  const realizedPct = totalBilled > 0 ? ((totalPaid / totalBilled) * 100).toFixed(1) : '0.0';

  const defaulters = challans.filter((c) => c.status === 'overdue');

  const filteredChallans = challans.filter((c) => {
    if (statusFilter !== 'all' && c.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        c.studentName.toLowerCase().includes(q) ||
        c.challanNumber.toLowerCase().includes(q) ||
        c.class.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleMarkAsPaid = (id: string) => {
    markFeeChallanPaid(id);
  };

  const handleSendReminder = (phone: string) => {
    showToast({
      type: 'info',
      message: 'WhatsApp fee reminder dispatched.',
      description: `Notice sent to guardian number ${phone}.`,
    });
  };

  const handleExportLedger = () => {
    downloadCsv(
      `${activeSchool.code}_Fee_Ledger_${new Date().toISOString().split('T')[0]}.csv`,
      ['Challan No', 'Student Name', 'Class', 'Section', 'Month', 'Amount (PKR)', 'Due Date', 'Status', 'Guardian Phone'],
      filteredChallans.map((c) => [
        c.challanNumber,
        c.studentName,
        c.class,
        c.section,
        c.month,
        c.amount,
        c.dueDate,
        c.status,
        c.fatherPhone,
      ])
    );
    showToast({
      type: 'success',
      message: 'Bank ledger CSV downloaded.',
      description: `Exported ${filteredChallans.length} challan record(s) for ${activeSchool.name}.`,
    });
  };

  return (
    <div className="space-y-4">
      {/* Dynamic School Branding Header */}
      <SchoolBrandingHeader
        school={activeSchool}
        accentTone="orange"
        title="Fee Billing & Challan Management"
        subtitle="Accounts & Revenue Operations"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={handleExportLedger}
            >
              Export Ledger
            </Button>
            <Button
              size="sm"
              icon={<FileSpreadsheet className="w-3.5 h-3.5" />}
              onClick={generateBatchFeeChallans}
            >
              Batch Generate Challans
            </Button>
          </div>
        }
      />

      {/* Financial Health KPIs */}
      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Total Billed Cycle"
          value={`Rs. ${totalBilled.toLocaleString()}`}
          subtext={`${challans.length} active challans in batch`}
          icon={<CreditCard className="w-4 h-4" />}
          tone="blue"
        />
        <StatCard
          label="Realized Collections"
          value={`Rs. ${totalPaid.toLocaleString()}`}
          subtext={`${realizedPct}% realized`}
          icon={<CheckCircle2 className="w-4 h-4" />}
          tone="green"
        />
        <StatCard
          label="Overdue Arrears"
          value={`Rs. ${totalOverdue.toLocaleString()}`}
          subtext={`${defaulters.length} overdue accounts`}
          icon={<AlertCircle className="w-4 h-4" />}
          tone="red"
          onClick={() => setActiveTab('defaulters')}
        />
        <StatCard
          label="Settlement Channel"
          value="1-Link / Bank"
          subtext="Automated bank reconciliation"
          icon={<Building2 className="w-4 h-4" />}
          tone="indigo"
        />
      </div>

      {/* Unified Tabs */}
      <Tabs
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as any)}
        tabs={[
          {
            id: 'challans',
            label: 'All Fee Challans',
            icon: <ListChecks className="w-3.5 h-3.5" />,
            badge: challans.length,
          },
          {
            id: 'defaulters',
            label: 'Defaulters Watchlist',
            icon: <AlertTriangle className="w-3.5 h-3.5" />,
            badge: defaulters.length,
          },
          {
            id: 'structure',
            label: 'School Fee Structure',
            icon: <Layers className="w-3.5 h-3.5" />,
          },
        ]}
      />

      {/* TAB 1: Challans Table */}
      {activeTab === 'challans' && (
        <Card accentTone="orange">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4">
            <div>
              <CardTitle>Monthly Fee Challans</CardTitle>
              <CardDescription>Click the print action on any challan to open the 3-copy bank voucher</CardDescription>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
              <div className="w-full sm:w-56">
                <SearchInput
                  size="sm"
                  placeholder="Search student or challan #..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onClear={() => setSearchQuery('')}
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="h-9 px-2.5 text-xs font-medium bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
              >
                <option value="all">All Statuses</option>
                <option value="paid">Paid</option>
                <option value="unpaid">Unpaid</option>
                <option value="overdue">Overdue</option>
              </select>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="sp-data-table w-full text-xs text-left">
                <thead>
                  <tr>
                    <th className="py-3.5 px-4">Challan #</th>
                    <th className="py-3.5 px-4">Student Name</th>
                    <th className="py-3.5 px-4">Class & Section</th>
                    <th className="py-3.5 px-4 text-right">Fee Amount</th>
                    <th className="py-3.5 px-4">Due Date</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredChallans.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3.5 px-4 font-mono font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{c.challanNumber}</td>
                      <td className="py-3.5 px-4 font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">{c.studentName}</td>
                      <td className="py-3.5 px-4 text-[#6B7280] dark:text-[#9CA3AF]">{c.class} ({c.section})</td>
                      <td className="py-3.5 px-4 text-right font-bold text-[#1E1B2E] dark:text-[#F3F4F6] tabular-nums font-mono">
                        Rs. {c.amount.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-[#6B7280] dark:text-[#9CA3AF] font-mono">{c.dueDate}</td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold capitalize ${
                            c.status === 'paid'
                              ? 'bg-emerald-50 dark:bg-emerald-500/15 text-[#059669] dark:text-emerald-300'
                              : c.status === 'overdue'
                              ? 'bg-rose-50 dark:bg-rose-500/15 text-[#E11D48] dark:text-rose-300'
                              : 'bg-amber-50 dark:bg-amber-500/15 text-[#D97706] dark:text-amber-300'
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedChallan(c)}
                            className="p-1.5 rounded-lg text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#4F46E5] dark:hover:text-[#818CF8] hover:bg-[#EEF2FF] dark:hover:bg-indigo-500/15 transition cursor-pointer"
                            title="Print 3-Copy Bank Challan"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          {c.status !== 'paid' && (
                            <button
                              type="button"
                              onClick={() => handleMarkAsPaid(c.id)}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#059669] text-white hover:bg-emerald-700 transition cursor-pointer"
                            >
                              Receive
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredChallans.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-[#6B7280] dark:text-[#9CA3AF]">
                        No fee challans match your search or status filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 2: Defaulters Watchlist */}
      {activeTab === 'defaulters' && (
        <Card>
          <CardHeader>
            <CardTitle>Overdue Defaulters & Reminders</CardTitle>
            <CardDescription>Unpaid challans past the due date with WhatsApp outreach</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="sp-data-table w-full text-xs text-left">
                <thead>
                  <tr>
                    <th className="py-3.5 px-4">Student Name</th>
                    <th className="py-3.5 px-4">Class</th>
                    <th className="py-3.5 px-4 text-right">Arrears</th>
                    <th className="py-3.5 px-4">Due Date</th>
                    <th className="py-3.5 px-4">Guardian Contact</th>
                    <th className="py-3.5 px-4 text-center">Dispatch Notice</th>
                  </tr>
                </thead>
                <tbody>
                  {defaulters.map((d) => (
                    <tr key={d.id}>
                      <td className="py-3.5 px-4 font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">{d.studentName}</td>
                      <td className="py-3.5 px-4 text-[#6B7280] dark:text-[#9CA3AF]">{d.class} ({d.section})</td>
                      <td className="py-3.5 px-4 text-right font-bold text-[#E11D48] dark:text-rose-400 tabular-nums font-mono">
                        Rs. {d.amount.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[#E11D48] dark:text-rose-400">{d.dueDate}</td>
                      <td className="py-3.5 px-4 font-mono text-[#6B7280] dark:text-[#9CA3AF]">{d.fatherPhone}</td>
                      <td className="py-3.5 px-4 text-center">
                        <Button
                          size="sm"
                          variant="outline"
                          icon={<Send className="w-3 h-3 text-[#4F46E5] dark:text-[#818CF8]" />}
                          onClick={() => handleSendReminder(d.fatherPhone)}
                        >
                          Send WhatsApp
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {defaulters.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-[#6B7280] dark:text-[#9CA3AF]">
                        All fee challans have been settled. Zero overdue defaulters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 3: Fee Structure */}
      {activeTab === 'structure' && (
        <Card>
          <CardHeader>
            <CardTitle>Standard School Tuition & Fee Schedule</CardTitle>
            <CardDescription>Approved fee heads for Academic Session {activeSchool.academicSession || '2026–2027'}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { grade: 'Primary (Grades 1–5)', tuition: 'Rs. 12,500 / month', lab: 'Rs. 1,000', comp: 'Rs. 800' },
                { grade: 'Middle & SSC (Grades 6–10)', tuition: 'Rs. 16,500 / month', lab: 'Rs. 2,000', comp: 'Rs. 1,500' },
                { grade: 'Higher Secondary (HSSC 11–12)', tuition: 'Rs. 19,500 / month', lab: 'Rs. 3,500', comp: 'Rs. 2,000' },
              ].map((item) => (
                <div key={item.grade} className="p-4 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-2xl space-y-2">
                  <p className="font-bold text-sm text-[#1E1B2E] dark:text-[#F3F4F6]">{item.grade}</p>
                  <p className="text-base font-bold font-mono tabular-nums text-[#4F46E5] dark:text-[#818CF8]">{item.tuition}</p>
                  <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#2D2A45] text-[11px] text-[#6B7280] dark:text-[#9CA3AF] space-y-0.5">
                    <p>Science Lab Fee: {item.lab}</p>
                    <p>IT / Computer Lab Fee: {item.comp}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 3-Copy Bank Challan Modal */}
      {selectedChallan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/60 backdrop-blur-xs sp-modal-backdrop">
          <div className="w-full max-w-4xl bg-white dark:bg-[#181627] rounded-2xl shadow-2xl border border-[#E5E7EB] dark:border-[#2D2A45] max-h-[92dvh] flex flex-col overflow-hidden sp-modal-panel">
            <div className="px-4 sm:px-6 py-3 sm:py-3.5 border-b border-[#E5E7EB] dark:border-[#2D2A45] flex flex-wrap items-center justify-between gap-2 bg-[#F8F9FC] dark:bg-[#221F35] no-print">
              <span className="font-bold text-xs sm:text-sm text-[#1E1B2E] dark:text-[#F3F4F6] truncate">
                Print 3-Copy Bank Challan: {selectedChallan.challanNumber}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  icon={<Printer className="w-3.5 h-3.5" />}
                  onClick={() => window.print()}
                >
                  Print Challan
                </Button>
                <Button size="sm" onClick={() => setSelectedChallan(null)}>
                  Close
                </Button>
              </div>
            </div>

            {/* 3 Columns for 3-Copy: Bank Copy, School Copy, Student Copy (intentional crisp white bank slip sheet) */}
            <div className="p-4 sm:p-6 overflow-y-auto printable-card bg-white text-[#1E1B2E]">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-[10px] font-sans">
                {['BANK COPY', 'SCHOOL ACCOUNTS COPY', 'STUDENT / PARENT COPY'].map((copyTitle) => (
                  <div key={copyTitle} className="border border-black p-3 space-y-2 bg-white text-[#1E1B2E]">
                    <div className="text-center border-b border-black pb-1.5">
                      <p className="font-bold uppercase text-[11px]">{activeSchool.name}</p>
                      <p className="text-[9px] text-gray-600">{activeSchool.campusName} · Bank Collection Voucher</p>
                      <p className="font-mono font-bold mt-1 text-[#4F46E5]">{copyTitle}</p>
                    </div>

                    <div className="space-y-1 font-mono text-[9px]">
                      <p>Challan No: <strong>{selectedChallan.challanNumber}</strong></p>
                      <p>Due Date: <strong>{selectedChallan.dueDate}</strong></p>
                      <p>Candidate: {selectedChallan.studentName}</p>
                      <p>Class: {selectedChallan.class} ({selectedChallan.section})</p>
                    </div>

                    <div className="border-t border-b border-black py-1.5 space-y-0.5">
                      <div className="flex justify-between">
                        <span>Monthly Tuition</span>
                        <span className="tabular-nums">Rs. {selectedChallan.amount.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Exam Fee</span>
                        <span className="tabular-nums">Rs. 1,500</span>
                      </div>
                      <div className="flex justify-between font-bold border-t border-dashed border-gray-400 pt-0.5">
                        <span>TOTAL PAYABLE</span>
                        <span className="tabular-nums">Rs. {(selectedChallan.amount + 1500).toLocaleString()}</span>
                      </div>
                    </div>

                    <div className="pt-6 flex justify-between text-[8px] text-gray-600">
                      <span>Cashier Stamp</span>
                      <span>Authorized Officer</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
