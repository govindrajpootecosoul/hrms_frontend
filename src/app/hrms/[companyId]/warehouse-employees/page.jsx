'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  Download,
  RefreshCw,
  Users,
  UserCheck,
  UserX,
  Clock,
} from 'lucide-react';
import Card from '@/components/common/Card';
import Button from '@/components/common/Button';
import { API_BASE_URL } from '@/lib/utils/constants';

const ATTENDANCE_API_BASE = `${API_BASE_URL}/admin-warehouse-users/attendance`;

const TABLE_COLUMNS = [
  { id: 'attendance_date', label: 'ATTENDANCE DATE' },
  { id: 'employee_code', label: 'EMPLOYEE CODE' },
  { id: 'employee_name', label: 'EMPLOYEE NAME' },
  { id: 'shift', label: 'SHIFT' },
  { id: 'in_time', label: 'IN TIME' },
  { id: 'out_time', label: 'OUT TIME' },
  { id: 'work_duration', label: 'WORK DURATION' },
  { id: 'overtime', label: 'OVERTIME' },
  { id: 'total_duration', label: 'TOTAL DURATION' },
  { id: 'status', label: 'STATUS' },
  { id: 'remarks', label: 'REMARKS' },
];

function statusBadgeClass(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'present') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (s === 'absent') return 'bg-rose-50 text-rose-700 border-rose-200';
  if (s.includes('half')) return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-slate-50 text-slate-700 border-slate-200';
}

export default function WarehouseEmployeesPage() {
  const [records, setRecords] = useState([]);
  const [stats, setStats] = useState({ total: 0, present: 0, absent: 0, halfDay: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All Status');
  const [shiftFilter, setShiftFilter] = useState('All Shifts');
  const [dateFilter, setDateFilter] = useState('All Dates');
  const [message, setMessage] = useState('');

  const fetchAttendance = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const res = await fetch(ATTENDANCE_API_BASE);
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `Failed to load attendance (${res.status})`);
      }

      setRecords(Array.isArray(data.records) ? data.records : []);
      setStats(
        data.stats || {
          total: data.count || 0,
          present: 0,
          absent: 0,
          halfDay: 0,
        }
      );
    } catch (err) {
      setError(err.message || 'Failed to load warehouse attendance');
      setRecords([]);
      setStats({ total: 0, present: 0, absent: 0, halfDay: 0 });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAttendance();
  }, [fetchAttendance]);

  const handleRefreshData = async () => {
    try {
      setRefreshing(true);
      setError(null);
      setMessage('');

      const res = await fetch(`${ATTENDANCE_API_BASE}/refresh`, { method: 'POST' });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `Refresh failed (${res.status})`);
      }

      setMessage(`Synced ${data.count ?? 0} rows from Azure into MongoDB.`);
      await fetchAttendance();
    } catch (err) {
      setError(err.message || 'Failed to refresh attendance from CSV');
    } finally {
      setRefreshing(false);
    }
  };

  const statusOptions = useMemo(() => {
    const set = new Set(records.map((r) => r.status).filter(Boolean));
    return ['All Status', ...Array.from(set).sort()];
  }, [records]);

  const shiftOptions = useMemo(() => {
    const set = new Set(records.map((r) => r.shift).filter(Boolean));
    return ['All Shifts', ...Array.from(set).sort()];
  }, [records]);

  const dateOptions = useMemo(() => {
    const set = new Set(records.map((r) => r.attendance_date).filter(Boolean));
    return ['All Dates', ...Array.from(set).sort()];
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((row) => {
      if (statusFilter !== 'All Status' && row.status !== statusFilter) return false;
      if (shiftFilter !== 'All Shifts' && row.shift !== shiftFilter) return false;
      if (dateFilter !== 'All Dates' && row.attendance_date !== dateFilter) return false;
      if (!q) return true;
      return (
        String(row.employee_name || '')
          .toLowerCase()
          .includes(q) ||
        String(row.employee_code || '')
          .toLowerCase()
          .includes(q) ||
        String(row.remarks || '')
          .toLowerCase()
          .includes(q) ||
        String(row.attendance_date || '')
          .toLowerCase()
          .includes(q)
      );
    });
  }, [records, searchQuery, statusFilter, shiftFilter, dateFilter]);

  const exportCsv = () => {
    const headers = TABLE_COLUMNS.map((c) => c.id);
    const escape = (v) => {
      const s = v === null || v === undefined ? '' : String(v);
      if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
      return s;
    };
    const lines = [
      headers.join(','),
      ...filteredRecords.map((row) => headers.map((h) => escape(row[h])).join(',')),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `warehouse_attendance_${stamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const summaryCards = [
    {
      title: 'TOTAL RECORDS',
      value: stats.total,
      icon: Users,
      tone: 'from-indigo-600 via-violet-600 to-indigo-700',
    },
    {
      title: 'PRESENT',
      value: stats.present,
      icon: UserCheck,
      tone: 'from-emerald-600 via-green-600 to-emerald-700',
    },
    {
      title: 'ABSENT',
      value: stats.absent,
      icon: UserX,
      tone: 'from-rose-600 via-red-600 to-rose-700',
    },
    {
      title: 'HALF DAY',
      value: stats.halfDay,
      icon: Clock,
      tone: 'from-amber-600 via-orange-600 to-amber-700',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${card.tone} text-white shadow-lg`}
            >
              <div className="p-5 flex items-start justify-between">
                <div>
                  <div className="text-[11px] font-medium tracking-wide uppercase opacity-90">
                    {card.title}
                  </div>
                  <div className="mt-2 text-3xl font-semibold tracking-tight">{card.value}</div>
                </div>
                <div className="rounded-xl bg-white/15 p-2">
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight text-slate-900">
            Warehouse Employees
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Daily warehouse attendance from Azure parquet, stored in MongoDB warehouse_employee_details.
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button
            onClick={exportCsv}
            className="bg-slate-900 text-white hover:bg-slate-800 rounded-xl"
            icon={<Download className="w-4 h-4" />}
            disabled={!filteredRecords.length}
          >
            Export CSV
          </Button>
          <Button
            onClick={handleRefreshData}
            loading={refreshing}
            disabled={refreshing}
            className="bg-indigo-600 text-white hover:bg-indigo-700 rounded-xl"
            icon={<RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />}
          >
            Refresh Data
          </Button>
        </div>
      </div>

      {(error || message) && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            error
              ? 'border-rose-200 bg-rose-50 text-rose-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}
        >
          {error || message}
        </div>
      )}

      <Card className="border border-slate-200/70 rounded-2xl shadow-[0_4px_12px_rgba(0,0,0,0.03)]">
        <div className="p-6 space-y-4">
          <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
            <div className="flex-1 w-full">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by name, employee code, date, or remarks..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-10 pl-10 pr-4 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-300"
                />
              </div>
            </div>
            <div className="flex gap-3 flex-wrap">
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="h-10 px-3 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              >
                {dateOptions.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <select
                value={shiftFilter}
                onChange={(e) => setShiftFilter(e.target.value)}
                className="h-10 px-3 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              >
                {shiftOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-10 px-3 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              >
                {statusOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  {TABLE_COLUMNS.map((col) => (
                    <th
                      key={col.id}
                      className="px-4 py-3 text-left text-[11px] font-semibold tracking-wide uppercase whitespace-nowrap"
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {loading ? (
                  <tr>
                    <td colSpan={TABLE_COLUMNS.length} className="px-4 py-10 text-center text-slate-500">
                      Loading warehouse attendance...
                    </td>
                  </tr>
                ) : filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={TABLE_COLUMNS.length} className="px-4 py-10 text-center text-slate-500">
                      No attendance records found. Click <span className="font-medium">Refresh Data</span> to
                      sync from the Azure parquet file.
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((row) => (
                    <tr key={row.id || `${row.attendance_date}-${row.employee_code}`} className="hover:bg-slate-50/70">
                      {TABLE_COLUMNS.map((col) => (
                        <td key={col.id} className="px-4 py-3 whitespace-nowrap text-slate-700">
                          {col.id === 'status' ? (
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusBadgeClass(
                                row.status
                              )}`}
                            >
                              {row.status || '-'}
                            </span>
                          ) : (
                            row[col.id] || '-'
                          )}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {!loading && (
            <div className="text-xs text-slate-500">
              Showing {filteredRecords.length} of {records.length} records
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
