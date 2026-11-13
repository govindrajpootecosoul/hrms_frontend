'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import * as XLSX from 'xlsx';
import { useCompany } from '@/lib/context/CompanyContext';
import { useToast } from '@/components/common/Toast';
import Card from '@/components/common/Card';
import Button from '@/components/common/Button';
import { ChevronLeft, ChevronRight, Download, Pencil, RefreshCw, UserCheck, UserX } from 'lucide-react';

const MONTH_LABELS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const DAY_CODE_OPTIONS = [
  { value: '', label: '— Clear leave/WFH —' },
  { value: 'L', label: 'L (Leave)' },
  { value: 'WFH', label: 'WFH' },
  { value: 'HD', label: 'HD (Half Day)' },
  { value: 'SL', label: 'SL (Sick Leave)' },
  { value: 'HDWFH', label: 'HDWFH' },
];

const CODE_STYLES = {
  P: 'bg-white text-slate-800',
  A: 'bg-red-50 text-red-700',
  '-': 'bg-slate-50 text-slate-400',
  L: 'bg-orange-100 text-orange-900 border-orange-200',
  HD: 'bg-amber-50 text-amber-900 border-amber-200',
  SL: 'bg-rose-100 text-rose-900 border-rose-200',
  WFH: 'bg-sky-100 text-sky-900 border-sky-200',
  HDWFH: 'bg-cyan-50 text-cyan-900 border-cyan-200',
};

function formatJoiningDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function displayNum(n) {
  const x = Number(n);
  if (!Number.isFinite(x) || x === 0) return '0';
  return Number.isInteger(x) ? String(x) : String(x);
}

function balanceCellClass(n) {
  return Number(n) < 0 ? 'text-rose-600 font-semibold' : '';
}

export default function LeaveWfhDetailsPage() {
  const params = useParams();
  const companyId = params?.companyId;
  const { currentCompany } = useCompany();
  const toast = useToast?.() || { error: () => {}, success: () => {}, info: () => {} };

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [view, setView] = useState('yearly'); // 'yearly' | 1..12
  const [loading, setLoading] = useState(true);
  const [yearlyData, setYearlyData] = useState(null);
  const [monthlyData, setMonthlyData] = useState(null);
  const [search, setSearch] = useState('');
  /** 'current' = Active employees; 'ex' = Inactive (same as Employees screen) */
  const [rosterTab, setRosterTab] = useState('current');

  const [editOpen, setEditOpen] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editTarget, setEditTarget] = useState(null); // { employeeId, employeeName, date, code }
  const [editCode, setEditCode] = useState('');
  const [editReason, setEditReason] = useState('');

  const [downloadOpen, setDownloadOpen] = useState(false);
  const [downloadMode, setDownloadMode] = useState('month'); // 'month' | 'date'
  const [downloadMonth, setDownloadMonth] = useState(
    view !== 'yearly' ? view : now.getMonth() + 1
  );
  const [downloadDate, setDownloadDate] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  );
  const [downloading, setDownloading] = useState(false);

  const getCompanyName = () => {
    let company = currentCompany?.name;
    if (!company && typeof window !== 'undefined') {
      company =
        sessionStorage.getItem('selectedCompany') ||
        sessionStorage.getItem('adminSelectedCompany');
    }
    if (!company && companyId && companyId !== 'undefined' && typeof window !== 'undefined') {
      company = sessionStorage.getItem(`company_${companyId}`);
    }
    return company;
  };

  const authHeaders = useCallback((company) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (company) headers['x-company'] = company;
    return headers;
  }, []);

  const fetchYearly = useCallback(async () => {
    const company = getCompanyName();
    if (!company) return;
    const qs = new URLSearchParams({ company, year: String(year) });
    const res = await fetch(`/api/portals/hrms/leave-wfh-details?${qs}`, {
      headers: authHeaders(company),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      throw new Error(json?.error || 'Failed to load yearly summary');
    }
    setYearlyData(json.data);
  }, [year, authHeaders, currentCompany, companyId]);

  const fetchMonthly = useCallback(async (month) => {
    const company = getCompanyName();
    if (!company) return;
    const qs = new URLSearchParams({
      company,
      year: String(year),
      month: String(month),
    });
    const res = await fetch(`/api/portals/hrms/leave-wfh-details?${qs}`, {
      headers: authHeaders(company),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      throw new Error(json?.error || 'Failed to load monthly details');
    }
    setMonthlyData(json.data);
  }, [year, authHeaders, currentCompany, companyId]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (view === 'yearly') {
        setMonthlyData(null);
        await fetchYearly();
      } else {
        await fetchMonthly(view);
      }
    } catch (e) {
      toast.error(e.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- toast is stable enough; avoid reload loops
  }, [view, fetchYearly, fetchMonthly]);

  useEffect(() => {
    load();
  }, [load]);

  const sourceRows = useMemo(() => {
    if (view === 'yearly') return yearlyData?.rows || [];
    return monthlyData?.rows || [];
  }, [view, yearlyData, monthlyData]);

  const currentCount = useMemo(
    () => sourceRows.filter((r) => r.isActive !== false).length,
    [sourceRows]
  );
  const exCount = useMemo(
    () => sourceRows.filter((r) => r.isActive === false).length,
    [sourceRows]
  );

  const filterByRosterAndSearch = useCallback(
    (rows) => {
      const q = search.trim().toLowerCase();
      return rows
        .filter((r) => {
          // Same as Employees screen: isActive !== false → current; isActive === false → ex
          const isCurrent = r.isActive !== false;
          if (rosterTab === 'current') return isCurrent;
          if (rosterTab === 'ex') return !isCurrent;
          return true;
        })
        .filter((r) => {
          if (!q) return true;
          return (
            String(r.employeeName || '').toLowerCase().includes(q) ||
            String(r.employeeCode || '').toLowerCase().includes(q) ||
            String(r.employeeId || '').toLowerCase().includes(q)
          );
        })
        .map((r, idx) => ({ ...r, sno: idx + 1 }));
    },
    [rosterTab, search]
  );

  const filteredYearlyRows = useMemo(
    () => filterByRosterAndSearch(yearlyData?.rows || []),
    [yearlyData, filterByRosterAndSearch]
  );

  const filteredMonthlyRows = useMemo(
    () => filterByRosterAndSearch(monthlyData?.rows || []),
    [monthlyData, filterByRosterAndSearch]
  );

  const openEdit = (row, date, code) => {
    setEditTarget({
      employeeId: row.employeeId,
      employeeName: row.employeeName,
      date,
      code: code || '',
    });
    setEditCode(code || '');
    setEditReason('');
    setEditOpen(true);
  };

  const saveEdit = async () => {
    if (!editTarget) return;
    const company = getCompanyName();
    if (!company) {
      toast.error('Company is required');
      return;
    }
    setEditSaving(true);
    try {
      const res = await fetch('/api/portals/hrms/leave-wfh-details/day', {
        method: 'PUT',
        headers: {
          ...authHeaders(company),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          employeeId: editTarget.employeeId,
          date: editTarget.date,
          code: editCode || null,
          reason: editReason || undefined,
          performedBy: 'HR',
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Failed to update day');
      }
      toast.success(
        editCode
          ? `Set ${editCode} for ${editTarget.employeeName} on ${editTarget.date}`
          : `Cleared status for ${editTarget.employeeName} on ${editTarget.date}`
      );
      setEditOpen(false);
      await load();
    } catch (e) {
      toast.error(e.message || 'Update failed');
    } finally {
      setEditSaving(false);
    }
  };

  const fetchMonthlySnapshot = useCallback(
    async (month) => {
      const company = getCompanyName();
      if (!company) throw new Error('Company is required');
      const qs = new URLSearchParams({
        company,
        year: String(year),
        month: String(month),
      });
      const res = await fetch(`/api/portals/hrms/leave-wfh-details?${qs}`, {
        headers: authHeaders(company),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Failed to load monthly details');
      }
      return json.data;
    },
    [year, authHeaders, currentCompany, companyId]
  );

  const openDownloadModal = () => {
    const defaultMonth = view !== 'yearly' ? view : new Date().getMonth() + 1;
    const daysInMonth = new Date(year, defaultMonth, 0).getDate();
    const day = Math.min(new Date().getDate(), daysInMonth);
    setDownloadMode('month');
    setDownloadMonth(defaultMonth);
    setDownloadDate(
      `${year}-${String(defaultMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    );
    setDownloadOpen(true);
  };

  const handleDownloadExcel = async () => {
    setDownloading(true);
    try {
      let month = Number(downloadMonth);
      let targetDate = null;

      if (downloadMode === 'date') {
        if (!downloadDate) {
          throw new Error('Please select a date');
        }
        const parsed = new Date(`${downloadDate}T00:00:00`);
        if (Number.isNaN(parsed.getTime())) {
          throw new Error('Invalid date');
        }
        if (parsed.getFullYear() !== year) {
          throw new Error(`Selected date must be in year ${year}`);
        }
        month = parsed.getMonth() + 1;
        targetDate = downloadDate;
      }

      if (!month || month < 1 || month > 12) {
        throw new Error('Please select a valid month');
      }

      // Reuse already-loaded month data when possible
      let data =
        view === month && monthlyData?.year === year && monthlyData?.month === month
          ? monthlyData
          : null;
      if (!data) {
        data = await fetchMonthlySnapshot(month);
      }

      const days = data?.days || [];
      const rows = filterByRosterAndSearch(data?.rows || []);
      if (rows.length === 0) {
        throw new Error('No employees found for selected filter');
      }

      let excelData = [];
      let sheetName = '';
      let filename = '';

      if (downloadMode === 'date') {
        const dayInfo = days.find((d) => d.date === targetDate);
        if (!dayInfo) {
          throw new Error('Selected date is not in that month');
        }
        excelData = rows.map((row, idx) => {
          const cell = row.cells?.[targetDate];
          const status = cell?.display ?? (dayInfo.isWeekend ? '' : '-');
          return {
            'S.No': idx + 1,
            'Employee Code': row.employeeCode || 'NA',
            'Employee Name': row.employeeName || '',
            Date: targetDate,
            Status: status || (dayInfo.isWeekend ? 'Weekend' : '-'),
            L: displayNum(row.summary?.L),
            HD: displayNum(row.summary?.HD),
            SL: displayNum(row.summary?.SL),
            WFH: displayNum(row.summary?.WFH),
            HDWFH: displayNum(row.summary?.HDWFH),
            'Total Leaves': displayNum(row.summary?.totalLeaves),
            'Total WFH': displayNum(row.summary?.totalWfh),
            'Bal Leave': displayNum(row.balanceLeaves),
            'Bal WFH': displayNum(row.balanceWfh),
          };
        });
        sheetName = `Date_${targetDate}`;
        filename = `Leave_WFH_${targetDate}_${rosterTab}.xlsx`;
      } else {
        excelData = rows.map((row, idx) => {
          const item = {
            'S.No': idx + 1,
            'Employee Code': row.employeeCode || 'NA',
            'Employee Name': row.employeeName || '',
          };
          days.forEach((d) => {
            const cell = row.cells?.[d.date];
            const status = cell?.display ?? (d.isWeekend ? '' : '-');
            item[`${d.day} (${d.weekdayLabel})`] = d.isWeekend ? '' : status;
          });
          item.L = displayNum(row.summary?.L);
          item.HD = displayNum(row.summary?.HD);
          item.SL = displayNum(row.summary?.SL);
          item.WFH = displayNum(row.summary?.WFH);
          item.HDWFH = displayNum(row.summary?.HDWFH);
          item['Total Leaves'] = displayNum(row.summary?.totalLeaves);
          item['Total WFH'] = displayNum(row.summary?.totalWfh);
          item['Bal Leave'] = displayNum(row.balanceLeaves);
          item['Bal WFH'] = displayNum(row.balanceWfh);
          return item;
        });
        const monthLabel = MONTH_LABELS[month - 1];
        sheetName = `${monthLabel}_${year}`;
        filename = `Leave_WFH_${monthLabel}_${year}_${rosterTab}.xlsx`;
      }

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(excelData);
      const keys = Object.keys(excelData[0] || {});
      ws['!cols'] = keys.map((k) => ({
        wch: Math.min(28, Math.max(8, String(k).length + 2)),
      }));
      XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
      XLSX.writeFile(wb, filename);

      toast.success('Excel downloaded successfully');
      setDownloadOpen(false);
    } catch (e) {
      console.error('Leave/WFH excel export error:', e);
      toast.error(e.message || 'Failed to download Excel');
    } finally {
      setDownloading(false);
    }
  };

  const tabItems = useMemo(
    () => [
      { id: 'yearly', label: 'Yearly Summary' },
      ...MONTH_LABELS.map((label, i) => ({
        id: i + 1,
        label: `${label}-${String(year).slice(-2)}`,
      })),
    ],
    [year]
  );

  const monthTitle =
    view === 'yearly'
      ? `YEARLY LEAVE & WFH SUMMARY — ${year}`
      : `LEAVE & WFH TRACKER — ${MONTH_LABELS[view - 1].toUpperCase()} ${year}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Leaves & WFH Details</h2>
          <p className="text-sm text-slate-600">
            Approved <span className="font-medium">Leave → L</span>,{' '}
            <span className="font-medium">WFH → WFH</span> (from attendance_requests).
            Else check-in → <span className="font-medium">P</span>, no data →{' '}
            <span className="font-medium">A</span>, future →{' '}
            <span className="font-medium">-</span>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white overflow-hidden">
            <button
              type="button"
              className="px-2.5 py-2 text-slate-600 hover:bg-slate-50"
              onClick={() => setYear((y) => y - 1)}
              aria-label="Previous year"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-sm font-semibold text-slate-800 tabular-nums">{year}</span>
            <button
              type="button"
              className="px-2.5 py-2 text-slate-600 hover:bg-slate-50"
              onClick={() => setYear((y) => y + 1)}
              aria-label="Next year"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee…"
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-slate-300 w-44"
          />
          <Button
            type="button"
            onClick={openDownloadModal}
            className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl inline-flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Download Excel
          </Button>
          <Button
            type="button"
            onClick={load}
            className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl inline-flex items-center gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Current / Ex-employees (same as Employees screen) */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setRosterTab('current')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border transition-colors ${
            rosterTab === 'current'
              ? 'bg-white text-slate-900 border-slate-200 shadow-sm'
              : 'bg-transparent text-slate-700 border-slate-200 hover:bg-white/60'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          Current employees
          <span className="text-xs opacity-80">({currentCount})</span>
        </button>
        <button
          type="button"
          onClick={() => setRosterTab('ex')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border transition-colors ${
            rosterTab === 'ex'
              ? 'bg-white text-slate-900 border-slate-200 shadow-sm'
              : 'bg-transparent text-slate-700 border-slate-200 hover:bg-white/60'
          }`}
        >
          <UserX className="w-4 h-4" />
          Ex-employees
          <span className="text-xs opacity-80">({exCount})</span>
        </button>
      </div>

      {/* Sub-tabs: Yearly + months */}
      <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100/80 p-1 border border-slate-200/70">
        {tabItems.map((tab) => {
          const active = view === tab.id;
          return (
            <button
              key={String(tab.id)}
              type="button"
              onClick={() => setView(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors ${
                active
                  ? 'bg-white text-slate-900 shadow-sm border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-2 text-xs text-slate-600">
        <span className={`inline-flex items-center rounded-md border border-slate-200 px-2 py-0.5 font-medium ${CODE_STYLES.P}`}>
          P (Present — check-in)
        </span>
        <span className={`inline-flex items-center rounded-md border border-red-100 px-2 py-0.5 font-medium ${CODE_STYLES.A}`}>
          A (Absent)
        </span>
        <span className={`inline-flex items-center rounded-md border border-slate-200 px-2 py-0.5 font-medium ${CODE_STYLES['-']}`}>
          - (Future)
        </span>
        {DAY_CODE_OPTIONS.filter((o) => o.value).map((o) => (
          <span
            key={o.value}
            className={`inline-flex items-center rounded-md border px-2 py-0.5 font-medium ${CODE_STYLES[o.value]}`}
          >
            {o.label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1 text-slate-500">
          <Pencil className="w-3 h-3" /> Click past/today cells to edit leave/WFH
        </span>
      </div>

      <Card className="overflow-hidden p-0 border-slate-200/80">
        <div className="bg-[#1e3a5f] text-white px-4 py-3 text-center text-sm sm:text-base font-semibold tracking-wide">
          {monthTitle}
        </div>

        {loading ? (
          <div className="p-10 text-center text-slate-500 text-sm">Loading…</div>
        ) : view === 'yearly' ? (
          <div className="overflow-auto max-h-[70vh]">
            <table className="min-w-max w-full text-xs sm:text-sm border-collapse">
              <thead className="sticky top-0 z-20">
                <tr className="bg-slate-100 text-slate-700">
                  <th className="sticky left-0 z-30 bg-slate-100 border border-slate-200 px-2 py-2 font-semibold">S.No</th>
                  <th className="sticky left-10 z-30 bg-slate-100 border border-slate-200 px-2 py-2 font-semibold whitespace-nowrap">Employee Code</th>
                  <th className="sticky left-[9.5rem] z-30 bg-slate-100 border border-slate-200 px-2 py-2 font-semibold whitespace-nowrap min-w-[10rem]">Employee Name</th>
                  <th className="border border-slate-200 px-2 py-2 font-semibold whitespace-nowrap min-w-[11rem]">DOJ</th>
                  {MONTH_LABELS.map((m, i) => (
                    <th key={m} colSpan={2} className="border border-slate-200 px-1 py-2 font-semibold text-center bg-slate-50">
                      {m}-{String(year).slice(-2)}
                    </th>
                  ))}
                  <th className="border border-slate-200 px-2 py-2 font-semibold bg-emerald-50 text-emerald-900 whitespace-nowrap" title="Leave days taken this year (approved + manual)">Taken Leaves</th>
                  <th className="border border-slate-200 px-2 py-2 font-semibold bg-emerald-50 text-emerald-900 whitespace-nowrap" title="WFH days taken this year (approved + manual)">Taken WFH</th>
                  <th className="border border-slate-200 px-2 py-2 font-semibold bg-slate-200 whitespace-nowrap" title="Same remaining as Leave Balance tab (Casual Leave)">Balance Leaves</th>
                  <th className="border border-slate-200 px-2 py-2 font-semibold bg-slate-200 whitespace-nowrap" title="Same remaining as Leave Balance tab (Work From Home)">Balance WFH</th>
                </tr>
                <tr className="bg-slate-50 text-[11px] text-slate-600">
                  <th className="sticky left-0 z-30 bg-slate-50 border border-slate-200" />
                  <th className="sticky left-10 z-30 bg-slate-50 border border-slate-200" />
                  <th className="sticky left-[9.5rem] z-30 bg-slate-50 border border-slate-200" />
                  <th className="border border-slate-200" />
                  {MONTH_LABELS.flatMap((m) => [
                    <th key={`${m}-l`} className="border border-slate-200 px-1 py-1 bg-orange-50 text-orange-900 font-medium">Leave</th>,
                    <th key={`${m}-w`} className="border border-slate-200 px-1 py-1 bg-sky-50 text-sky-900 font-medium">WFH</th>,
                  ])}
                  <th className="border border-slate-200 bg-emerald-50" />
                  <th className="border border-slate-200 bg-emerald-50" />
                  <th className="border border-slate-200 bg-slate-200" />
                  <th className="border border-slate-200 bg-slate-200" />
                </tr>
              </thead>
              <tbody>
                {filteredYearlyRows.length === 0 ? (
                  <tr>
                    <td colSpan={4 + 24 + 4} className="text-center py-8 text-slate-500">
                      {rosterTab === 'ex' ? 'No ex-employees found' : 'No current employees found'}
                    </td>
                  </tr>
                ) : (
                  filteredYearlyRows.map((row) => (
                    <tr key={row.employeeId} className="hover:bg-slate-50/80">
                      <td className="sticky left-0 z-10 bg-white border border-slate-200 px-2 py-1.5 text-center tabular-nums">
                        {row.sno}
                      </td>
                      <td className="sticky left-10 z-10 bg-white border border-slate-200 px-2 py-1.5 whitespace-nowrap font-mono text-[11px]">
                        {row.employeeCode}
                      </td>
                      <td className="sticky left-[9.5rem] z-10 bg-white border border-slate-200 px-2 py-1.5 font-medium text-slate-800 whitespace-nowrap">
                        {row.employeeName}
                      </td>
                      <td className="border border-slate-200 px-2 py-1.5 text-slate-600 whitespace-nowrap text-[11px]">
                        {formatJoiningDate(row.joiningDate)}
                      </td>
                      {MONTH_LABELS.flatMap((_, i) => {
                        const m = i + 1;
                        const cell = row.monthly?.[m] || { leave: 0, wfh: 0 };
                        return [
                          <td
                            key={`${row.employeeId}-${m}-l`}
                            className="border border-slate-200 px-1 py-1.5 text-center tabular-nums bg-orange-50/40"
                          >
                            {displayNum(cell.leave)}
                          </td>,
                          <td
                            key={`${row.employeeId}-${m}-w`}
                            className="border border-slate-200 px-1 py-1.5 text-center tabular-nums bg-sky-50/40"
                          >
                            {displayNum(cell.wfh)}
                          </td>,
                        ];
                      })}
                      <td className="border border-slate-200 px-2 py-1.5 text-center font-semibold tabular-nums bg-emerald-50/60">
                        {displayNum(row.grandTotalLeaves)}
                      </td>
                      <td className="border border-slate-200 px-2 py-1.5 text-center font-semibold tabular-nums bg-emerald-50/60">
                        {displayNum(row.grandTotalWfh)}
                      </td>
                      <td className={`border border-slate-200 px-2 py-1.5 text-center tabular-nums bg-slate-100 font-medium ${balanceCellClass(row.balanceLeaves)}`}>
                        {displayNum(row.balanceLeaves)}
                      </td>
                      <td className={`border border-slate-200 px-2 py-1.5 text-center tabular-nums bg-slate-100 font-medium ${balanceCellClass(row.balanceWfh)}`}>
                        {displayNum(row.balanceWfh)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-auto max-h-[70vh]">
            <table className="min-w-max w-full text-xs border-collapse">
              <thead className="sticky top-0 z-20">
                <tr className="bg-[#1e3a5f] text-white">
                  <th rowSpan={2} className="sticky left-0 z-30 bg-[#1e3a5f] border border-[#2a4a6f] px-2 py-2">S.No</th>
                  <th rowSpan={2} className="sticky left-10 z-30 bg-[#1e3a5f] border border-[#2a4a6f] px-2 py-2 whitespace-nowrap">Employee Code</th>
                  <th rowSpan={2} className="sticky left-[9.5rem] z-30 bg-[#1e3a5f] border border-[#2a4a6f] px-2 py-2 whitespace-nowrap min-w-[10rem]">Employee Name</th>
                  {(monthlyData?.days || []).map((d) => (
                    <th
                      key={d.date}
                      className={`border border-[#2a4a6f] px-1 py-1 min-w-[2.25rem] text-center ${
                        d.isWeekend ? 'bg-[#2a4a6f]/60' : ''
                      }`}
                    >
                      {d.day}
                    </th>
                  ))}
                  {['L', 'HD', 'SL', 'WFH', 'HDWFH', 'Total Leaves', 'Total WFH', 'Bal Leave', 'Bal WFH'].map((h) => (
                    <th key={h} rowSpan={2} className="border border-[#2a4a6f] px-1.5 py-1 whitespace-nowrap bg-[#243f63]">
                      {h}
                    </th>
                  ))}
                </tr>
                <tr className="bg-slate-100 text-slate-600">
                  {(monthlyData?.days || []).map((d) => (
                    <th
                      key={`${d.date}-wd`}
                      className={`border border-slate-200 px-0.5 py-1 text-[10px] font-medium ${
                        d.isWeekend ? 'bg-slate-200 text-slate-500' : 'bg-slate-50'
                      }`}
                    >
                      {d.weekdayLabel}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredMonthlyRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3 + (monthlyData?.days?.length || 0) + 9}
                      className="text-center py-8 text-slate-500"
                    >
                      No {rosterTab === 'ex' ? 'ex-employees' : 'current employees'} found
                    </td>
                  </tr>
                ) : (
                  filteredMonthlyRows.map((row) => (
                    <tr key={row.employeeId} className="hover:bg-slate-50/60">
                      <td className="sticky left-0 z-10 bg-white border border-slate-200 px-2 py-1 text-center tabular-nums">
                        {row.sno}
                      </td>
                      <td className="sticky left-10 z-10 bg-white border border-slate-200 px-2 py-1 whitespace-nowrap font-mono text-[10px]">
                        {row.employeeCode}
                      </td>
                      <td className="sticky left-[9.5rem] z-10 bg-white border border-slate-200 px-2 py-1 font-medium whitespace-nowrap">
                        {row.employeeName}
                      </td>
                      {(monthlyData?.days || []).map((d) => {
                        const cell = row.cells?.[d.date];
                        const displayCode = cell?.display ?? (d.isWeekend ? '' : '-');
                        const isFuture = cell?.status === 'future' || displayCode === '-';
                        const isWeekend = d.isWeekend || cell?.status === 'weekend';
                        const leaveCodeForEdit =
                          cell?.leaveCode ||
                          (['L', 'WFH', 'HD', 'SL', 'HDWFH'].includes(cell?.code) ? cell.code : '');
                        const canEdit = Boolean(cell?.editable) && !isWeekend && !isFuture;
                        return (
                          <td
                            key={`${row.employeeId}-${d.date}`}
                            className={`border border-slate-200 p-0 text-center ${
                              isWeekend ? 'bg-slate-200/80' : isFuture ? 'bg-slate-50' : 'bg-white'
                            }`}
                          >
                            {isWeekend ? (
                              <span className="block min-h-[1.75rem]" />
                            ) : canEdit ? (
                              <button
                                type="button"
                                title={`${row.employeeName} — ${d.date} (${displayCode}). Click to edit leave/WFH`}
                                onClick={() => openEdit(row, d.date, leaveCodeForEdit)}
                                className={`w-full min-h-[1.75rem] px-0.5 text-[10px] font-semibold transition hover:ring-2 hover:ring-slate-300 focus:outline-none ${
                                  CODE_STYLES[displayCode] || 'bg-white text-slate-800'
                                }`}
                              >
                                {displayCode}
                              </button>
                            ) : (
                              <span
                                className={`block min-h-[1.75rem] leading-[1.75rem] text-[10px] font-semibold ${
                                  CODE_STYLES[displayCode] || 'text-slate-400'
                                }`}
                              >
                                {displayCode}
                              </span>
                            )}
                          </td>
                        );
                      })}
                      <td className="border border-slate-200 px-1 py-1 text-center tabular-nums bg-orange-50/50">
                        {displayNum(row.summary?.L)}
                      </td>
                      <td className="border border-slate-200 px-1 py-1 text-center tabular-nums">
                        {displayNum(row.summary?.HD)}
                      </td>
                      <td className="border border-slate-200 px-1 py-1 text-center tabular-nums bg-rose-50/40">
                        {displayNum(row.summary?.SL)}
                      </td>
                      <td className="border border-slate-200 px-1 py-1 text-center tabular-nums bg-sky-50/50">
                        {displayNum(row.summary?.WFH)}
                      </td>
                      <td className="border border-slate-200 px-1 py-1 text-center tabular-nums">
                        {displayNum(row.summary?.HDWFH)}
                      </td>
                      <td className="border border-slate-200 px-1 py-1 text-center font-semibold tabular-nums bg-orange-50">
                        {displayNum(row.summary?.totalLeaves)}
                      </td>
                      <td className="border border-slate-200 px-1 py-1 text-center font-semibold tabular-nums bg-sky-50">
                        {displayNum(row.summary?.totalWfh)}
                      </td>
                      <td className={`border border-slate-200 px-1 py-1 text-center tabular-nums bg-slate-100 font-medium ${balanceCellClass(row.balanceLeaves)}`}>
                        {displayNum(row.balanceLeaves)}
                      </td>
                      <td className={`border border-slate-200 px-1 py-1 text-center tabular-nums bg-slate-100 font-medium ${balanceCellClass(row.balanceWfh)}`}>
                        {displayNum(row.balanceWfh)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Manual edit modal */}
      {editOpen && editTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="text-base font-semibold text-slate-900">Edit day status</h3>
              <p className="text-sm text-slate-600 mt-1">
                {editTarget.employeeName} · {editTarget.date}
              </p>
            </div>
            <div className="px-5 py-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">Status</label>
                <select
                  value={editCode}
                  onChange={(e) => setEditCode(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-slate-300"
                >
                  {DAY_CODE_OPTIONS.map((o) => (
                    <option key={o.value || 'clear'} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  P / A come from check-in data (not edited here). Use this to set or clear leave/WFH for the day.
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  Reason (optional)
                </label>
                <input
                  type="text"
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  placeholder="e.g. Manual correction by HR"
                  className="w-full h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-300"
                />
              </div>
            </div>
            <div className="px-5 py-4 border-t border-slate-100 flex justify-end gap-2 bg-slate-50">
              <Button
                type="button"
                onClick={() => setEditOpen(false)}
                disabled={editSaving}
                className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={saveEdit}
                disabled={editSaving}
                className="bg-indigo-600 text-white hover:bg-indigo-700"
              >
                {editSaving ? 'Saving…' : 'Save'}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Excel download modal */}
      {downloadOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="text-base font-semibold text-slate-900">Download Excel</h3>
              <p className="text-sm text-slate-600 mt-1">
                Export Leave & WFH data for {year} ({rosterTab === 'ex' ? 'Ex-employees' : 'Current employees'})
              </p>
            </div>
            <div className="px-5 py-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">Download type</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDownloadMode('month')}
                    className={`h-10 rounded-xl border text-sm font-medium transition-colors ${
                      downloadMode === 'month'
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Complete month
                  </button>
                  <button
                    type="button"
                    onClick={() => setDownloadMode('date')}
                    className={`h-10 rounded-xl border text-sm font-medium transition-colors ${
                      downloadMode === 'date'
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Particular date
                  </button>
                </div>
              </div>

              {downloadMode === 'month' ? (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">Month</label>
                  <select
                    value={downloadMonth}
                    onChange={(e) => setDownloadMonth(Number(e.target.value))}
                    className="w-full h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-slate-300"
                  >
                    {MONTH_LABELS.map((label, i) => (
                      <option key={label} value={i + 1}>
                        {label} {year}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">Date</label>
                  <input
                    type="date"
                    value={downloadDate}
                    min={`${year}-01-01`}
                    max={`${year}-12-31`}
                    onChange={(e) => setDownloadDate(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-slate-300"
                  />
                </div>
              )}
            </div>
            <div className="px-5 py-4 border-t border-slate-100 flex justify-end gap-2 bg-slate-50">
              <Button
                type="button"
                onClick={() => setDownloadOpen(false)}
                disabled={downloading}
                className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleDownloadExcel}
                disabled={downloading}
                className="bg-indigo-600 text-white hover:bg-indigo-700 inline-flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                {downloading ? 'Downloading…' : 'Download'}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
