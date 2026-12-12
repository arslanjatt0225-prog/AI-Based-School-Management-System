'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Filter,
  Loader2,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  Settings2,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
  AlertCircle,
  Edit3,
} from 'lucide-react';
import { apiRequest } from '../../services/apiClient';
import { useSchoolData } from '../../context/SchoolDataContext';
import {
  MONTH_OPTIONS,
  DESIGNATION_OPTIONS,
  formatMoney,
  getMonthName,
  downloadExcelCsv,
  exportTablePdf,
} from '../../services/hrFinanceExports';

const STATUS_META = [
  { key: 'present', code: 'P', label: 'Present', activeCls: 'bg-emerald-600 text-white border-emerald-600', badgeCls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' },
  { key: 'absent', code: 'A', label: 'Absent', activeCls: 'bg-rose-600 text-white border-rose-600', badgeCls: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300' },
  { key: 'late', code: 'L', label: 'Late', activeCls: 'bg-amber-500 text-white border-amber-500', badgeCls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
  { key: 'half_day', code: 'HD', label: 'Half Day', activeCls: 'bg-sky-600 text-white border-sky-600', badgeCls: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300' },
  { key: 'leave', code: 'LV', label: 'Leave', activeCls: 'bg-indigo-600 text-white border-indigo-600', badgeCls: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300' },
  { key: 'holiday', code: 'HOL', label: 'Holiday', activeCls: 'bg-slate-600 text-white border-slate-600', badgeCls: 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-300' },
];

const WEEKDAYS = [
  { day: 0, label: 'Sun' },
  { day: 1, label: 'Mon' },
  { day: 2, label: 'Tue' },
  { day: 3, label: 'Wed' },
  { day: 4, label: 'Thu' },
  { day: 5, label: 'Fri' },
  { day: 6, label: 'Sat' },
];

const EMPTY_STAFF_FORM = {
  id: '',
  employeeId: '',
  name: '',
  fatherOrHusbandName: '',
  cnic: '',
  phone: '',
  email: '',
  designation: 'Teacher',
  department: 'Academics',
  staffCategory: 'teaching',
  subjects: '',
  assignedClasses: '',
  joiningDate: new Date().toISOString().slice(0, 10),
  salary: '',
  status: 'Active',
  address: '',
  notes: '',
  photoUrl: '',
};

export function FacultyAttendanceView({ currentRole }) {
  const { activeSchool, schools, showToast, canAccessModule } = useSchoolData();
  const isSuperAdmin = currentRole === 'super-admin';
  const isSchoolAdmin = currentRole === 'school-admin';
  const isPrincipal = currentRole === 'principal';
  const isTeacher = currentRole === 'teacher';

  const canManageStaff =
    (isSuperAdmin || canAccessModule('faculty', 'create') || canAccessModule('faculty', 'edit')) &&
    canAccessModule('faculty_attendance', 'manage');
  const canEditPolicy = canAccessModule('faculty_attendance', 'manage');
  const canExportReports = canAccessModule('faculty_attendance', 'export');
  const hasAttendanceWritePerm =
    canAccessModule('faculty_attendance', 'create') ||
    canAccessModule('faculty_attendance', 'edit');
  const isSelfServiceTeacher =
    isTeacher && !hasAttendanceWritePerm && !canEditPolicy && !canManageStaff;

  const activeSchoolsList = useMemo(
    () => (schools || []).filter((s) => s.status !== 'deleted'),
    [schools]
  );

  const [selectedSchoolId, setSelectedSchoolId] = useState(
    activeSchool?.id || activeSchoolsList[0]?.id || ''
  );

  useEffect(() => {
    if (!isSuperAdmin && activeSchool?.id) {
      setSelectedSchoolId(activeSchool.id);
    } else if (isSuperAdmin && !selectedSchoolId && activeSchoolsList.length > 0) {
      setSelectedSchoolId(activeSchoolsList[0].id);
    }
  }, [isSuperAdmin, activeSchool?.id, selectedSchoolId, activeSchoolsList]);

  const targetSchool = useMemo(
    () => activeSchoolsList.find((s) => s.id === selectedSchoolId) || activeSchool,
    [activeSchoolsList, selectedSchoolId, activeSchool]
  );

  const schoolQuery = isSuperAdmin && selectedSchoolId ? `schoolId=${encodeURIComponent(selectedSchoolId)}` : '';

  const now = new Date();
  const [activeTab, setActiveTab] = useState(isSelfServiceTeacher ? 'my-attendance' : 'daily');
  const [selectedDate, setSelectedDate] = useState(now.toISOString().slice(0, 10));
  const [reportMonth, setReportMonth] = useState(now.getMonth() + 1);
  const [reportYear, setReportYear] = useState(now.getFullYear());
  const [reportType, setReportType] = useState('monthly'); // daily | monthly | individual | department | absent | late | percentage

  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Data state
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [staffList, setStaffList] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [dateInfo, setDateInfo] = useState(null);
  const [draftEntries, setDraftEntries] = useState({}); // employeeId -> { status, isApprovedLeave, remarks }

  const [reportData, setReportData] = useState(null);
  const [settings, setSettings] = useState(null);
  const [newHolidayDate, setNewHolidayDate] = useState('');
  const [newHolidayTitle, setNewHolidayTitle] = useState('');

  // Self-only teacher state
  const [selfRecords, setSelfRecords] = useState([]);
  const [selfSummary, setSelfSummary] = useState(null);

  // Staff modal state
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [staffForm, setStaffForm] = useState(EMPTY_STAFF_FORM);
  const [savingStaff, setSavingStaff] = useState(false);

  const canMarkAttendance =
    hasAttendanceWritePerm &&
    (!isPrincipal || settings?.permissions?.principalCanMarkAttendance !== false);

  const loadSettings = useCallback(async () => {
    if (!selectedSchoolId || isSelfServiceTeacher) return;
    const res = await apiRequest(`/api/hr/settings${schoolQuery ? `?${schoolQuery}` : ''}`);
    if (res.ok && res.data?.settings) {
      setSettings(res.data.settings);
    }
  }, [selectedSchoolId, schoolQuery, isSelfServiceTeacher]);

  const loadStaff = useCallback(async () => {
    if (!selectedSchoolId || isSelfServiceTeacher) return;
    const qs = new URLSearchParams();
    if (isSuperAdmin && selectedSchoolId) qs.set('schoolId', selectedSchoolId);
    const res = await apiRequest(`/api/hr/staff?${qs.toString()}`);
    if (res.ok && res.data) {
      setStaffList(res.data.staff || []);
      setDepartments(res.data.departments || []);
    }
  }, [selectedSchoolId, isSuperAdmin, isSelfServiceTeacher]);

  const loadDailyAttendance = useCallback(async () => {
    if (!selectedSchoolId || isSelfServiceTeacher) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const qs = new URLSearchParams({ date: selectedDate });
      if (isSuperAdmin) qs.set('schoolId', selectedSchoolId);
      const res = await apiRequest(`/api/hr/attendance?${qs.toString()}`);
      if (!res.ok) {
        setErrorMsg(res.error || 'Failed to load daily attendance.');
        return;
      }
      setDateInfo(res.data.dateInfo || null);
      const staff = res.data.staff || [];
      const records = res.data.records || [];
      const recMap = new Map(records.map((r) => [r.employeeId, r]));
      const nextDraft = {};
      for (const emp of staff) {
        const existing = recMap.get(emp.id);
        nextDraft[emp.id] = existing
          ? {
              status: existing.status,
              isApprovedLeave: existing.isApprovedLeave !== false,
              remarks: existing.remarks || '',
              saved: true,
            }
          : {
              status: res.data.dateInfo?.isHoliday ? 'holiday' : '',
              isApprovedLeave: true,
              remarks: '',
              saved: false,
            };
      }
      setDraftEntries(nextDraft);
    } finally {
      setLoading(false);
    }
  }, [selectedSchoolId, selectedDate, isSuperAdmin, isSelfServiceTeacher]);

  const loadReports = useCallback(async () => {
    if (!selectedSchoolId || isSelfServiceTeacher) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const qs = new URLSearchParams({
        month: String(reportMonth),
        year: String(reportYear),
        date: selectedDate,
      });
      if (isSuperAdmin) qs.set('schoolId', selectedSchoolId);
      if (departmentFilter !== 'all') qs.set('department', departmentFilter);
      if (categoryFilter !== 'all') qs.set('staffCategory', categoryFilter);
      if (reportType === 'individual' && selectedEmployeeId) {
        qs.set('employeeId', selectedEmployeeId);
      }
      const res = await apiRequest(`/api/hr/attendance/reports?${qs.toString()}`);
      if (!res.ok) {
        setErrorMsg(res.error || 'Failed to load attendance report.');
        return;
      }
      setReportData(res.data);
    } finally {
      setLoading(false);
    }
  }, [selectedSchoolId, reportMonth, reportYear, selectedDate, departmentFilter, categoryFilter, reportType, selectedEmployeeId, isSuperAdmin, isSelfServiceTeacher]);

  const loadTeacherSelfAttendance = useCallback(async () => {
    if (!isSelfServiceTeacher) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const qs = new URLSearchParams({ month: String(reportMonth), year: String(reportYear) });
      const res = await apiRequest(`/api/hr/attendance?${qs.toString()}`);
      if (!res.ok) {
        setErrorMsg(res.error || 'Unable to load your attendance history.');
        return;
      }
      setSelfRecords(res.data.records || []);
      setSelfSummary(res.data.summary || null);
      if (res.data.message) setErrorMsg(res.data.message);
    } finally {
      setLoading(false);
    }
  }, [isSelfServiceTeacher, reportMonth, reportYear]);

  useEffect(() => {
    if (isSelfServiceTeacher) {
      void loadTeacherSelfAttendance();
    } else if (selectedSchoolId) {
      void loadSettings();
      void loadStaff();
    }
  }, [isSelfServiceTeacher, selectedSchoolId, loadSettings, loadStaff, loadTeacherSelfAttendance]);

  useEffect(() => {
    if (!selectedSchoolId || isSelfServiceTeacher) return;
    if (activeTab === 'daily') void loadDailyAttendance();
    if (activeTab === 'reports') void loadReports();
  }, [activeTab, selectedSchoolId, isSelfServiceTeacher, loadDailyAttendance, loadReports]);

  const filteredDailyStaff = useMemo(() => {
    return staffList
      .filter((s) => String(s.status || 'Active').toLowerCase() !== 'inactive')
      .filter((s) => (departmentFilter === 'all' ? true : String(s.department || '').toLowerCase() === departmentFilter.toLowerCase()))
      .filter((s) => (categoryFilter === 'all' ? true : String(s.staffCategory || '').toLowerCase() === categoryFilter.toLowerCase()))
      .filter((s) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return [s.name, s.employeeId, s.designation, s.department, s.phone]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q));
      });
  }, [staffList, departmentFilter, categoryFilter, searchQuery]);

  const dailyCounts = useMemo(() => {
    const c = { present: 0, absent: 0, late: 0, half_day: 0, leave: 0, holiday: 0, unmarked: 0 };
    for (const emp of filteredDailyStaff) {
      const st = draftEntries[emp.id]?.status || '';
      if (st && c[st] !== undefined) c[st] += 1;
      else c.unmarked += 1;
    }
    return c;
  }, [filteredDailyStaff, draftEntries]);

  const handleSetStatus = (empId, status) => {
    setDraftEntries((prev) => ({
      ...prev,
      [empId]: {
        ...(prev[empId] || { isApprovedLeave: true, remarks: '' }),
        status,
      },
    }));
  };

  const handleMarkAll = (status) => {
    setDraftEntries((prev) => {
      const next = { ...prev };
      for (const emp of filteredDailyStaff) {
        next[emp.id] = {
          ...(next[emp.id] || { isApprovedLeave: true, remarks: '' }),
          status,
        };
      }
      return next;
    });
  };

  const handleSaveDaily = async () => {
    const entries = filteredDailyStaff
      .map((emp) => {
        const d = draftEntries[emp.id];
        if (!d || !d.status) return null;
        return {
          employeeId: emp.id,
          status: d.status,
          isApprovedLeave: d.isApprovedLeave !== false,
          remarks: d.remarks || '',
        };
      })
      .filter(Boolean);

    if (entries.length === 0) {
      showToast({ type: 'warning', message: 'Select attendance status for at least one employee before saving.' });
      return;
    }

    setSaving(true);
    try {
      const res = await apiRequest('/api/hr/attendance', {
        method: 'POST',
        body: JSON.stringify({
          ...(isSuperAdmin ? { schoolId: selectedSchoolId } : {}),
          date: selectedDate,
          entries,
        }),
      });
      if (!res.ok) {
        showToast({ type: 'error', message: 'Failed to save attendance', description: res.error });
        return;
      }
      showToast({
        type: 'success',
        message: `Attendance saved for ${selectedDate}`,
        description: `${res.data.savedCount} staff record(s) saved in MongoDB.`,
      });
      await loadDailyAttendance();
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      showToast({ type: 'error', message: 'Only PNG, JPG, or WebP photos are allowed.' });
      return;
    }
    if (file.size > 200 * 1024) {
      showToast({ type: 'error', message: 'Photo must be under 200 KB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setStaffForm((prev) => ({ ...prev, photoUrl: String(reader.result || '') }));
    };
    reader.readAsDataURL(file);
  };

  const handleSaveStaff = async (e) => {
    e.preventDefault();
    if (!staffForm.name.trim()) {
      showToast({ type: 'error', message: 'Employee full name is required.' });
      return;
    }
    setSavingStaff(true);
    try {
      const isEdit = Boolean(staffForm.id);
      const url = isEdit ? `/api/hr/staff/${staffForm.id}` : '/api/hr/staff';
      const method = isEdit ? 'PATCH' : 'POST';
      const res = await apiRequest(url, {
        method,
        body: JSON.stringify({
          ...(isSuperAdmin ? { schoolId: selectedSchoolId } : {}),
          ...staffForm,
          salary: Number(staffForm.salary) || 0,
        }),
      });
      if (!res.ok) {
        showToast({ type: 'error', message: 'Could not save staff member', description: res.error });
        return;
      }
      showToast({
        type: 'success',
        message: isEdit ? 'Staff profile updated' : `Added ${res.data.staff.name} (${res.data.staff.employeeId})`,
      });
      setStaffModalOpen(false);
      setStaffForm(EMPTY_STAFF_FORM);
      await loadStaff();
      if (activeTab === 'daily') await loadDailyAttendance();
    } finally {
      setSavingStaff(false);
    }
  };

  const handleDeleteStaff = async (emp) => {
    const res = await apiRequest(
      `/api/hr/staff/${emp.id}${schoolQuery ? `?${schoolQuery}` : ''}`,
      { method: 'DELETE' }
    );
    if (!res.ok) {
      showToast({ type: 'error', message: 'Failed to remove staff', description: res.error });
      return;
    }
    showToast({
      type: 'info',
      message: res.data?.deactivated ? `${emp.name} marked Inactive` : `${emp.name} removed`,
      description: res.data?.message || undefined,
    });
    await loadStaff();
  };

  const handleSaveSettings = async (nextSettings) => {
    setSaving(true);
    try {
      const res = await apiRequest('/api/hr/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          ...(isSuperAdmin ? { schoolId: selectedSchoolId } : {}),
          workingDaysOfWeek: nextSettings.workingDaysOfWeek,
          holidays: nextSettings.holidays,
          permissions: nextSettings.permissions,
        }),
      });
      if (!res.ok) {
        showToast({ type: 'error', message: 'Failed to save attendance policy', description: res.error });
        return;
      }
      setSettings(res.data.settings);
      showToast({ type: 'success', message: 'Attendance & working-day policy saved.' });
    } finally {
      setSaving(false);
    }
  };

  const handleExportReportPdf = () => {
    if (!reportData) return;
    const periodLabel = `${getMonthName(reportMonth)} ${reportYear}`;
    if (reportType === 'department') {
      exportTablePdf({
        filename: `Faculty_Attendance_Dept_${reportYear}_${reportMonth}`,
        school: targetSchool,
        title: 'Department-wise Attendance Report',
        subtitle: periodLabel,
        headers: ['Department', 'Staff', 'Present', 'Absent', 'Late', 'Half Day', 'Leave', 'Avg %'],
        rows: (reportData.departmentSummaries || []).map((d) => [
          d.department,
          d.staffCount,
          d.presentDays,
          d.absentDays,
          d.lateDays,
          d.halfDays,
          d.approvedLeaveDays,
          `${d.averagePercentage}%`,
        ]),
      });
    } else if (reportType === 'absent' || reportType === 'late') {
      const list = reportType === 'absent' ? reportData.absentRecords : reportData.lateRecords;
      exportTablePdf({
        filename: `Faculty_${reportType}_Report_${reportYear}_${reportMonth}`,
        school: targetSchool,
        title: reportType === 'absent' ? 'Absent Staff Report' : 'Late Staff Report',
        subtitle: periodLabel,
        headers: ['Date', 'Emp ID', 'Employee Name', 'Department', 'Status', 'Remarks'],
        rows: (list || []).map((r) => [
          r.date,
          r.employeeCode || '—',
          r.employeeName,
          r.department || 'General',
          r.status.toUpperCase(),
          r.remarks || '—',
        ]),
      });
    } else if (reportType === 'daily') {
      exportTablePdf({
        filename: `Faculty_Daily_Attendance_${selectedDate}`,
        school: targetSchool,
        title: 'Daily Faculty Attendance Report',
        subtitle: selectedDate,
        headers: ['Emp ID', 'Employee Name', 'Designation', 'Department', 'Status', 'Remarks'],
        rows: (reportData.dailySnapshot || []).map((r) => [
          r.employeeCode || '—',
          r.employeeName,
          r.designation || 'Teacher',
          r.department || 'General',
          r.status.replace('_', ' ').toUpperCase(),
          r.remarks || '—',
        ]),
      });
    } else {
      exportTablePdf({
        filename: `Faculty_Monthly_Attendance_${reportYear}_${reportMonth}`,
        school: targetSchool,
        title: 'Monthly Faculty Attendance Report',
        subtitle: `${periodLabel} • Working Days: ${reportData.workingDaysInfo?.workingDays ?? 0}`,
        landscape: true,
        summaryCards: [
          { label: 'Total Staff', value: String(reportData.totals?.staffCount ?? 0) },
          { label: 'Working Days', value: String(reportData.workingDaysInfo?.workingDays ?? 0) },
          { label: 'Total Present', value: String(reportData.totals?.presentDays ?? 0) },
          { label: 'Total Absent', value: String(reportData.totals?.absentDays ?? 0) },
          { label: 'Average Rate', value: `${reportData.totals?.averagePercentage ?? 0}%` },
        ],
        headers: ['Emp ID', 'Name', 'Designation', 'Department', 'Working', 'Present', 'Absent', 'Late', 'Half Day', 'Leave', 'Att %'],
        rows: (reportData.employeeSummaries || []).map((e) => [
          e.employeeCode || '—',
          e.employeeName,
          e.designation,
          e.department,
          e.totalWorkingDays,
          e.presentDays,
          e.absentDays,
          e.lateDays,
          e.halfDays,
          e.approvedLeaveDays,
          `${e.attendancePercentage}%`,
        ]),
        footerNote: `Excludes non-working days and ${reportData.workingDaysInfo?.holidayDays ?? 0} configured school holiday(s).`,
      });
    }
  };

  const handleExportReportExcel = () => {
    if (!reportData) return;
    if (reportType === 'department') {
      downloadExcelCsv(
        `Faculty_Attendance_Department_${reportYear}_${reportMonth}.csv`,
        ['Department', 'Staff Count', 'Present', 'Absent', 'Late', 'Half Day', 'Approved Leave', 'Unapproved Absences', 'Avg %'],
        (reportData.departmentSummaries || []).map((d) => [
          d.department, d.staffCount, d.presentDays, d.absentDays, d.lateDays, d.halfDays, d.approvedLeaveDays, d.unapprovedAbsences, d.averagePercentage,
        ])
      );
    } else if (reportType === 'absent' || reportType === 'late') {
      const list = reportType === 'absent' ? reportData.absentRecords : reportData.lateRecords;
      downloadExcelCsv(
        `Faculty_${reportType}_Staff_${reportYear}_${reportMonth}.csv`,
        ['Date', 'Employee ID', 'Name', 'Designation', 'Department', 'Status', 'Approved Leave', 'Remarks'],
        (list || []).map((r) => [
          r.date, r.employeeCode, r.employeeName, r.designation, r.department, r.status, r.isApprovedLeave ? 'Yes' : 'No', r.remarks,
        ])
      );
    } else {
      downloadExcelCsv(
        `Faculty_Attendance_${reportYear}_${reportMonth}.csv`,
        ['Employee ID', 'Name', 'Designation', 'Department', 'Category', 'Working Days', 'Present', 'Absent', 'Late', 'Half Day', 'Approved Leave', 'Unapproved Absences', 'Attendance %'],
        (reportData.employeeSummaries || []).map((e) => [
          e.employeeCode, e.employeeName, e.designation, e.department, e.staffCategory, e.totalWorkingDays, e.presentDays, e.absentDays, e.lateDays, e.halfDays, e.approvedLeaveDays, e.unapprovedAbsences, e.attendancePercentage,
        ])
      );
    }
  };

  // Teacher Self-Service View
  if (isSelfServiceTeacher) {
    return (
      <div className="p-4 sm:p-6 space-y-5 max-w-6xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-indigo-600" />
              My Attendance Record
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Personal monthly attendance summary and day-by-day status log.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={reportMonth}
              onChange={(e) => setReportMonth(Number(e.target.value))}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {MONTH_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
            <input
              type="number"
              value={reportYear}
              onChange={(e) => setReportYear(Number(e.target.value))}
              className="w-20 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {selfSummary && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              ['Working Days', selfSummary.totalWorkingDays, 'text-slate-900 dark:text-white'],
              ['Present', selfSummary.presentDays, 'text-emerald-600'],
              ['Absent', selfSummary.absentDays, 'text-rose-600'],
              ['Late', selfSummary.lateDays, 'text-amber-600'],
              ['Half Days', selfSummary.halfDays, 'text-sky-600'],
              ['Attendance %', `${selfSummary.attendancePercentage}%`, 'text-indigo-600'],
            ].map(([label, val, cls]) => (
              <div key={label} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
                <p className="text-[11px] font-medium text-slate-500">{label}</p>
                <p className={`text-xl font-bold mt-1 ${cls}`}>{val}</p>
              </div>
            ))}
          </div>
        )}

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Date</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold">Remarks</th>
                  <th className="px-4 py-2.5 font-semibold">Marked By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr><td colSpan={4} className="py-10 text-center text-slate-400"><Loader2 className="w-5 h-5 animate-spin mx-auto" /></td></tr>
                ) : selfRecords.length === 0 ? (
                  <tr><td colSpan={4} className="py-10 text-center text-slate-400">No attendance records marked for {getMonthName(reportMonth)} {reportYear}.</td></tr>
                ) : (
                  selfRecords.map((r) => {
                    const meta = STATUS_META.find((m) => m.key === r.status);
                    return (
                      <tr key={r.id}>
                        <td className="px-4 py-2.5 font-medium">{r.date}</td>
                        <td className="px-4 py-2.5">
                          <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${meta?.badgeCls || ''}`}>
                            {meta?.label || r.status}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">{r.remarks || '—'}</td>
                        <td className="px-4 py-2.5 text-slate-500">{r.markedBy || '—'}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1400px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-indigo-600" />
            Faculty & Staff Attendance
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Daily attendance marking, teaching & non-teaching directory, working-day policies, and printable reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && (
            <select
              value={selectedSchoolId}
              onChange={(e) => setSelectedSchoolId(e.target.value)}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {activeSchoolsList.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          )}
          {canManageStaff && (
            <button
              type="button"
              onClick={() => {
                setStaffForm(EMPTY_STAFF_FORM);
                setStaffModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Add Staff Member
            </button>
          )}
        </div>
      </div>

      {/* No school prompt for Super Admin if empty */}
      {!selectedSchoolId && (
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500">
          Please create or select a school to manage faculty attendance.
        </div>
      )}

      {selectedSchoolId && (
        <>
          {/* Module Sub-Tabs */}
          <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 dark:border-slate-800 print:hidden">
            {[
              { id: 'daily', label: 'Daily Attendance', icon: CalendarDays },
              { id: 'reports', label: 'Attendance Reports', icon: FileText },
              { id: 'directory', label: `Staff Directory (${staffList.length})`, icon: Users },
              ...(canEditPolicy ? [{ id: 'policy', label: 'Working Days & Holidays', icon: Settings2 }] : []),
            ].map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* TAB 1: DAILY ATTENDANCE */}
          {activeTab === 'daily' && (
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-end justify-between gap-3">
                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">Attendance Date</label>
                    <input
                      type="date"
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">Department</label>
                    <select
                      value={departmentFilter}
                      onChange={(e) => setDepartmentFilter(e.target.value)}
                      className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="all">All Departments</option>
                      {departments.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">Staff Category</label>
                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="all">All Staff</option>
                      <option value="teaching">Teaching Staff</option>
                      <option value="non-teaching">Non-Teaching Staff</option>
                    </select>
                  </div>
                  <div className="relative">
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">Search</label>
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 bottom-2.5" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Name or Emp ID..."
                      className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 w-44"
                    />
                  </div>
                </div>

                {canMarkAttendance && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleMarkAll('present')}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 cursor-pointer"
                    >
                      Mark All Present
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMarkAll('holiday')}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
                    >
                      Mark Holiday
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveDaily}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-60 cursor-pointer"
                    >
                      {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      Save Attendance
                    </button>
                  </div>
                )}
              </div>

              {(dateInfo?.isWeekend || dateInfo?.isHoliday) && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs flex items-center gap-2">
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>
                    {dateInfo.isHoliday
                      ? `Configured School Holiday: ${dateInfo.holidayTitle} (${selectedDate}). Excluded from working-day calculations.`
                      : `${selectedDate} is a non-working day (e.g. Sunday) under this school's schedule and is excluded from working days.`}
                  </span>
                </div>
              )}

              {/* Summary Strip */}
              <div className="grid grid-cols-3 sm:grid-cols-7 gap-2.5">
                {[
                  ['Present', dailyCounts.present, 'text-emerald-600'],
                  ['Absent', dailyCounts.absent, 'text-rose-600'],
                  ['Late', dailyCounts.late, 'text-amber-600'],
                  ['Half Day', dailyCounts.half_day, 'text-sky-600'],
                  ['Leave', dailyCounts.leave, 'text-indigo-600'],
                  ['Holiday', dailyCounts.holiday, 'text-slate-600'],
                  ['Unmarked', dailyCounts.unmarked, 'text-slate-400'],
                ].map(([label, val, cls]) => (
                  <div key={label} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                    <p className="text-[11px] text-slate-500">{label}</p>
                    <p className={`text-lg font-bold ${cls}`}>{val}</p>
                  </div>
                ))}
              </div>

              {/* Attendance Marking Table */}
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">Employee</th>
                        <th className="px-3 py-2.5 font-semibold">Dept / Role</th>
                        <th className="px-3 py-2.5 font-semibold">Status</th>
                        <th className="px-3 py-2.5 font-semibold">Leave Type</th>
                        <th className="px-4 py-2.5 font-semibold">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {loading ? (
                        <tr><td colSpan={5} className="py-12 text-center"><Loader2 className="w-5 h-5 animate-spin mx-auto text-indigo-600" /></td></tr>
                      ) : filteredDailyStaff.length === 0 ? (
                        <tr><td colSpan={5} className="py-12 text-center text-slate-400">No active faculty or staff match your filters.</td></tr>
                      ) : (
                        filteredDailyStaff.map((emp) => {
                          const entry = draftEntries[emp.id] || { status: '', isApprovedLeave: true, remarks: '' };
                          return (
                            <tr key={emp.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                              <td className="px-4 py-2.5">
                                <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                                  <span>{emp.name}</span>
                                  {entry.saved && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" title="Saved in MongoDB" />}
                                </div>
                                <div className="text-[11px] text-slate-500 font-mono">{emp.employeeId || '—'}</div>
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="text-slate-800 dark:text-slate-200">{emp.designation || 'Teacher'}</div>
                                <div className="text-[11px] text-slate-500">{emp.department || 'General'} • {emp.staffCategory === 'non-teaching' ? 'Non-Teaching' : 'Teaching'}</div>
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="flex flex-wrap gap-1">
                                  {STATUS_META.map((sm) => {
                                    const isSel = entry.status === sm.key;
                                    return (
                                      <button
                                        key={sm.key}
                                        type="button"
                                        disabled={!canMarkAttendance}
                                        onClick={() => handleSetStatus(emp.id, sm.key)}
                                        title={sm.label}
                                        className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors cursor-pointer disabled:opacity-60 ${
                                          isSel
                                            ? sm.activeCls
                                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                        }`}
                                      >
                                        {sm.code}
                                      </button>
                                    );
                                  })}
                                </div>
                              </td>
                              <td className="px-3 py-2.5">
                                {entry.status === 'leave' ? (
                                  <select
                                    disabled={!canMarkAttendance}
                                    value={entry.isApprovedLeave ? 'approved' : 'unapproved'}
                                    onChange={(e) =>
                                      setDraftEntries((prev) => ({
                                        ...prev,
                                        [emp.id]: { ...entry, isApprovedLeave: e.target.value === 'approved' },
                                      }))
                                    }
                                    className="px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                                  >
                                    <option value="approved">Approved</option>
                                    <option value="unapproved">Unapproved</option>
                                  </select>
                                ) : (
                                  <span className="text-slate-400 text-[11px]">—</span>
                                )}
                              </td>
                              <td className="px-4 py-2.5">
                                <input
                                  type="text"
                                  disabled={!canMarkAttendance}
                                  value={entry.remarks}
                                  onChange={(e) =>
                                    setDraftEntries((prev) => ({
                                      ...prev,
                                      [emp.id]: { ...entry, remarks: e.target.value },
                                    }))
                                  }
                                  placeholder="Optional remark..."
                                  className="w-full min-w-[140px] px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                                />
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

          {/* TAB 2: ATTENDANCE REPORTS */}
          {activeTab === 'reports' && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-end justify-between gap-3 print:hidden">
                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">Report Type</label>
                    <select
                      value={reportType}
                      onChange={(e) => setReportType(e.target.value)}
                      className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="monthly">Monthly Attendance Report</option>
                      <option value="daily">Daily Attendance Report</option>
                      <option value="individual">Individual Employee Report</option>
                      <option value="department">Department-wise Report</option>
                      <option value="absent">Absent Staff Report</option>
                      <option value="late">Late Staff Report</option>
                      <option value="percentage">Attendance Percentage Report</option>
                    </select>
                  </div>
                  {reportType === 'daily' ? (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">Date</label>
                      <input
                        type="date"
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-1">Month</label>
                        <select
                          value={reportMonth}
                          onChange={(e) => setReportMonth(Number(e.target.value))}
                          className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                        >
                          {MONTH_OPTIONS.map((m) => (
                            <option key={m.value} value={m.value}>{m.label}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-1">Year</label>
                        <input
                          type="number"
                          value={reportYear}
                          onChange={(e) => setReportYear(Number(e.target.value))}
                          className="w-20 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </div>
                    </>
                  )}
                  {reportType === 'individual' && (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">Employee</label>
                      <select
                        value={selectedEmployeeId}
                        onChange={(e) => setSelectedEmployeeId(e.target.value)}
                        className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        <option value="">All Employees</option>
                        {staffList.map((s) => (
                          <option key={s.id} value={s.id}>{s.name} ({s.employeeId})</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => void loadReports()} className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer" title="Refresh">
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  {canExportReports && (
                    <>
                      <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                        <Printer className="w-3.5 h-3.5" /> Print
                      </button>
                      <button type="button" onClick={handleExportReportPdf} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer">
                        <Download className="w-3.5 h-3.5" /> PDF
                      </button>
                      <button type="button" onClick={handleExportReportExcel} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer">
                        <Download className="w-3.5 h-3.5" /> Excel
                      </button>
                    </>
                  )}
                </div>
              </div>

              {reportData && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    {[
                      ['Working Days', reportData.workingDaysInfo?.workingDays ?? 0, 'text-slate-900 dark:text-white'],
                      ['Holidays Excl.', reportData.workingDaysInfo?.holidayDays ?? 0, 'text-slate-600'],
                      ['Present Days', reportData.totals?.presentDays ?? 0, 'text-emerald-600'],
                      ['Absent Days', reportData.totals?.absentDays ?? 0, 'text-rose-600'],
                      ['Late Marks', reportData.totals?.lateDays ?? 0, 'text-amber-600'],
                      ['Avg Attendance', `${reportData.totals?.averagePercentage ?? 0}%`, 'text-indigo-600'],
                    ].map(([l, v, c]) => (
                      <div key={l} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
                        <p className="text-[11px] text-slate-500">{l}</p>
                        <p className={`text-lg font-bold mt-0.5 ${c}`}>{v}</p>
                      </div>
                    ))}
                  </div>

                  <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <div className="overflow-x-auto">
                      {reportType === 'department' ? (
                        <table className="w-full text-xs text-left">
                          <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700">
                            <tr>
                              <th className="px-4 py-2.5 font-semibold">Department</th>
                              <th className="px-3 py-2.5 font-semibold">Staff</th>
                              <th className="px-3 py-2.5 font-semibold">Present</th>
                              <th className="px-3 py-2.5 font-semibold">Absent</th>
                              <th className="px-3 py-2.5 font-semibold">Late</th>
                              <th className="px-3 py-2.5 font-semibold">Half Day</th>
                              <th className="px-3 py-2.5 font-semibold">Leave</th>
                              <th className="px-4 py-2.5 font-semibold">Avg %</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {(reportData.departmentSummaries || []).map((d) => (
                              <tr key={d.department}>
                                <td className="px-4 py-2.5 font-semibold">{d.department}</td>
                                <td className="px-3 py-2.5">{d.staffCount}</td>
                                <td className="px-3 py-2.5 text-emerald-600 font-medium">{d.presentDays}</td>
                                <td className="px-3 py-2.5 text-rose-600 font-medium">{d.absentDays}</td>
                                <td className="px-3 py-2.5 text-amber-600 font-medium">{d.lateDays}</td>
                                <td className="px-3 py-2.5 text-sky-600">{d.halfDays}</td>
                                <td className="px-3 py-2.5 text-indigo-600">{d.approvedLeaveDays}</td>
                                <td className="px-4 py-2.5 font-bold">{d.averagePercentage}%</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      ) : reportType === 'absent' || reportType === 'late' || reportType === 'daily' ? (
                        <table className="w-full text-xs text-left">
                          <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700">
                            <tr>
                              <th className="px-4 py-2.5 font-semibold">Date</th>
                              <th className="px-3 py-2.5 font-semibold">Emp ID</th>
                              <th className="px-3 py-2.5 font-semibold">Employee</th>
                              <th className="px-3 py-2.5 font-semibold">Department</th>
                              <th className="px-3 py-2.5 font-semibold">Status</th>
                              <th className="px-4 py-2.5 font-semibold">Remarks</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {(reportType === 'absent'
                              ? reportData.absentRecords
                              : reportType === 'late'
                                ? reportData.lateRecords
                                : reportData.dailySnapshot || []
                            ).map((r) => {
                              const meta = STATUS_META.find((m) => m.key === r.status);
                              return (
                                <tr key={r.id}>
                                  <td className="px-4 py-2.5 font-mono">{r.date}</td>
                                  <td className="px-3 py-2.5 font-mono text-slate-500">{r.employeeCode || '—'}</td>
                                  <td className="px-3 py-2.5 font-semibold">{r.employeeName}</td>
                                  <td className="px-3 py-2.5">{r.department || 'General'}</td>
                                  <td className="px-3 py-2.5">
                                    <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${meta?.badgeCls || ''}`}>
                                      {meta?.label || r.status}
                                    </span>
                                  </td>
                                  <td className="px-4 py-2.5 text-slate-500">{r.remarks || '—'}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      ) : (
                        <table className="w-full text-xs text-left">
                          <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700">
                            <tr>
                              <th className="px-4 py-2.5 font-semibold">Emp ID</th>
                              <th className="px-3 py-2.5 font-semibold">Employee</th>
                              <th className="px-3 py-2.5 font-semibold">Department</th>
                              <th className="px-2.5 py-2.5 font-semibold">Working</th>
                              <th className="px-2.5 py-2.5 font-semibold">P</th>
                              <th className="px-2.5 py-2.5 font-semibold">A</th>
                              <th className="px-2.5 py-2.5 font-semibold">L</th>
                              <th className="px-2.5 py-2.5 font-semibold">HD</th>
                              <th className="px-2.5 py-2.5 font-semibold">Appr. LV</th>
                              <th className="px-2.5 py-2.5 font-semibold">Unappr.</th>
                              <th className="px-4 py-2.5 font-semibold">Att %</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {(reportData.employeeSummaries || []).map((e) => (
                              <tr key={e.employeeId}>
                                <td className="px-4 py-2.5 font-mono text-slate-500">{e.employeeCode || '—'}</td>
                                <td className="px-3 py-2.5">
                                  <div className="font-semibold">{e.employeeName}</div>
                                  <div className="text-[11px] text-slate-500">{e.designation}</div>
                                </td>
                                <td className="px-3 py-2.5">{e.department}</td>
                                <td className="px-2.5 py-2.5 font-medium">{e.totalWorkingDays}</td>
                                <td className="px-2.5 py-2.5 text-emerald-600 font-semibold">{e.presentDays}</td>
                                <td className="px-2.5 py-2.5 text-rose-600 font-semibold">{e.absentDays}</td>
                                <td className="px-2.5 py-2.5 text-amber-600 font-semibold">{e.lateDays}</td>
                                <td className="px-2.5 py-2.5 text-sky-600">{e.halfDays}</td>
                                <td className="px-2.5 py-2.5 text-indigo-600">{e.approvedLeaveDays}</td>
                                <td className="px-2.5 py-2.5 text-rose-500">{e.unapprovedAbsences}</td>
                                <td className="px-4 py-2.5">
                                  <div className="flex items-center gap-2">
                                    <div className="w-16 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                                      <div
                                        className={`h-full rounded-full ${
                                          e.attendancePercentage >= 85
                                            ? 'bg-emerald-500'
                                            : e.attendancePercentage >= 70
                                              ? 'bg-amber-500'
                                              : 'bg-rose-500'
                                        }`}
                                        style={{ width: `${Math.min(100, e.attendancePercentage)}%` }}
                                      />
                                    </div>
                                    <span className="font-bold">{e.attendancePercentage}%</span>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 3: STAFF DIRECTORY */}
          {activeTab === 'directory' && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Emp ID</th>
                      <th className="px-3 py-2.5 font-semibold">Full Name</th>
                      <th className="px-3 py-2.5 font-semibold">Designation / Dept</th>
                      <th className="px-3 py-2.5 font-semibold">Category</th>
                      <th className="px-3 py-2.5 font-semibold">Contact</th>
                      <th className="px-3 py-2.5 font-semibold">Monthly Salary</th>
                      <th className="px-3 py-2.5 font-semibold">Status</th>
                      {canManageStaff && <th className="px-4 py-2.5 font-semibold text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {staffList.length === 0 ? (
                      <tr><td colSpan={8} className="py-12 text-center text-slate-400">No staff members added yet.</td></tr>
                    ) : (
                      staffList.map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                          <td className="px-4 py-2.5 font-mono text-slate-600 dark:text-slate-300">{s.employeeId || '—'}</td>
                          <td className="px-3 py-2.5">
                            <div className="font-semibold text-slate-900 dark:text-white">{s.name}</div>
                            {s.fatherOrHusbandName && <div className="text-[11px] text-slate-500">S/D/W of {s.fatherOrHusbandName}</div>}
                          </td>
                          <td className="px-3 py-2.5">
                            <div>{s.designation || 'Teacher'}</div>
                            <div className="text-[11px] text-slate-500">{s.department || 'General'}</div>
                          </td>
                          <td className="px-3 py-2.5 capitalize">{s.staffCategory || 'teaching'}</td>
                          <td className="px-3 py-2.5">
                            <div>{s.phone || '—'}</div>
                            <div className="text-[11px] text-slate-500">{s.email || ''}</div>
                          </td>
                          <td className="px-3 py-2.5 font-semibold">{formatMoney(s.salary, settings?.currencySymbol || 'Rs.')}</td>
                          <td className="px-3 py-2.5">
                            <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                              String(s.status || 'Active').toLowerCase() === 'active'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400'
                            }`}>
                              {s.status || 'Active'}
                            </span>
                          </td>
                          {canManageStaff && (
                            <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setStaffForm({
                                    ...EMPTY_STAFF_FORM,
                                    ...s,
                                    subjects: Array.isArray(s.subjects) ? s.subjects.join(', ') : '',
                                    assignedClasses: Array.isArray(s.assignedClasses) ? s.assignedClasses.join(', ') : '',
                                    salary: String(s.salary ?? ''),
                                  });
                                  setStaffModalOpen(true);
                                }}
                                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                title="Edit staff"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteStaff(s)}
                                className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                title="Remove or deactivate"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: WORKING DAYS, HOLIDAYS & PERMISSIONS */}
          {activeTab === 'policy' && settings && canEditPolicy && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">School Working Days</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Unchecked days (e.g. Sunday) are automatically excluded from monthly working-day counts.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {WEEKDAYS.map((w) => {
                    const active = (settings.workingDaysOfWeek || []).includes(w.day);
                    return (
                      <button
                        key={w.day}
                        type="button"
                        onClick={() => {
                          const curr = new Set(settings.workingDaysOfWeek || []);
                          if (curr.has(w.day)) curr.delete(w.day);
                          else curr.add(w.day);
                          if (curr.size === 0) return;
                          setSettings({ ...settings, workingDaysOfWeek: Array.from(curr).sort() });
                        }}
                        className={`px-3.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                          active
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'border-slate-200 dark:border-slate-700 text-slate-500'
                        }`}
                      >
                        {w.label}
                      </button>
                    );
                  })}
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">Role Access Permissions</h3>
                  {[
                    ['principalCanMarkAttendance', 'Principal can mark & edit faculty attendance'],
                    ['principalCanViewAttendanceReports', 'Principal can view attendance reports'],
                    ['principalCanViewFinance', 'Principal can view payroll & financial reports'],
                    ['principalCanRecordPayments', 'Principal can record salary payments & expenses'],
                    ['teacherCanViewOwnAttendance', 'Teachers can view their own attendance history'],
                    ['teacherCanViewOwnSalary', 'Teachers can view their own salary & payslips'],
                  ].map(([key, label]) => (
                    <label key={key} className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(settings.permissions?.[key])}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            permissions: { ...settings.permissions, [key]: e.target.checked },
                          })
                        }
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveSettings(settings)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Save Policy Settings
                </button>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">Configured School Holidays</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Public & gazetted holidays are excluded from working days automatically.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="date"
                    value={newHolidayDate}
                    onChange={(e) => setNewHolidayDate(e.target.value)}
                    className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    value={newHolidayTitle}
                    onChange={(e) => setNewHolidayTitle(e.target.value)}
                    placeholder="Holiday name (e.g. Eid Holiday)"
                    className="flex-1 min-w-[160px] px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newHolidayDate) return;
                      const nextH = [
                        ...(settings.holidays || []).filter((h) => h.date !== newHolidayDate),
                        { date: newHolidayDate, title: newHolidayTitle.trim() || 'School Holiday' },
                      ].sort((a, b) => a.date.localeCompare(b.date));
                      const updated = { ...settings, holidays: nextH };
                      setSettings(updated);
                      setNewHolidayDate('');
                      setNewHolidayTitle('');
                      void handleSaveSettings(updated);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-indigo-600 text-white cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
                  {(settings.holidays || []).length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center">No holidays configured yet.</p>
                  ) : (
                    (settings.holidays || []).map((h) => (
                      <div key={h.date} className="py-2 flex items-center justify-between text-xs">
                        <div>
                          <span className="font-mono font-semibold mr-2">{h.date}</span>
                          <span className="text-slate-600 dark:text-slate-300">{h.title}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = {
                              ...settings,
                              holidays: (settings.holidays || []).filter((x) => x.date !== h.date),
                            };
                            setSettings(updated);
                            void handleSaveSettings(updated);
                          }}
                          className="text-rose-600 hover:underline text-[11px] cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ADD / EDIT STAFF MODAL */}
      {staffModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {staffForm.id ? 'Edit Staff Profile' : 'Add Faculty / Staff Member'}
              </h3>
              <button type="button" onClick={() => setStaffModalOpen(false)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveStaff} className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Full Name *</label>
                <input required value={staffForm.name} onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Employee ID (auto if blank)</label>
                <input value={staffForm.employeeId} onChange={(e) => setStaffForm({ ...staffForm, employeeId: e.target.value })} placeholder="Auto: EMP-0001" className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Father / Husband Name</label>
                <input value={staffForm.fatherOrHusbandName} onChange={(e) => setStaffForm({ ...staffForm, fatherOrHusbandName: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">CNIC (optional)</label>
                <input value={staffForm.cnic} onChange={(e) => setStaffForm({ ...staffForm, cnic: e.target.value })} placeholder="35202-1234567-1" className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Phone Number</label>
                <input value={staffForm.phone} onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Email</label>
                <input type="email" value={staffForm.email} onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Designation</label>
                <select value={staffForm.designation} onChange={(e) => setStaffForm({ ...staffForm, designation: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                  {DESIGNATION_OPTIONS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Staff Category</label>
                <select value={staffForm.staffCategory} onChange={(e) => setStaffForm({ ...staffForm, staffCategory: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                  <option value="teaching">Teaching Staff</option>
                  <option value="non-teaching">Non-Teaching Staff</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Department</label>
                <input value={staffForm.department} onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })} placeholder="Science, Admin, Accounts..." className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Monthly Basic Salary</label>
                <input type="number" min="0" step="0.01" value={staffForm.salary} onChange={(e) => setStaffForm({ ...staffForm, salary: e.target.value })} placeholder="40000" className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Joining Date</label>
                <input type="date" value={staffForm.joiningDate} onChange={(e) => setStaffForm({ ...staffForm, joiningDate: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Employment Status</label>
                <select value={staffForm.status} onChange={(e) => setStaffForm({ ...staffForm, status: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Assigned Subjects (comma-separated)</label>
                <input value={staffForm.subjects} onChange={(e) => setStaffForm({ ...staffForm, subjects: e.target.value })} placeholder="Mathematics, Physics" className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Assigned Classes (comma-separated)</label>
                <input value={staffForm.assignedClasses} onChange={(e) => setStaffForm({ ...staffForm, assignedClasses: e.target.value })} placeholder="Grade 9, Grade 10" className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Address</label>
                <input value={staffForm.address} onChange={(e) => setStaffForm({ ...staffForm, address: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Profile Photo (optional, max 200 KB)</label>
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handlePhotoUpload} className="text-[11px]" />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Additional Notes</label>
                <input value={staffForm.notes} onChange={(e) => setStaffForm({ ...staffForm, notes: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setStaffModalOpen(false)} className="px-4 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">Cancel</button>
                <button type="submit" disabled={savingStaff} className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700 cursor-pointer">
                  {savingStaff && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {staffForm.id ? 'Save Changes' : 'Create Staff Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
