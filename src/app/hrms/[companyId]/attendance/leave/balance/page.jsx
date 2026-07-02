'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { useCompany } from '@/lib/context/CompanyContext';
import { useToast } from '@/components/common/Toast';
import Card from '@/components/common/Card';
import Button from '@/components/common/Button';
import Table from '@/components/common/Table';
import Modal from '@/components/common/Modal';
import Input from '@/components/common/Input';

const LEAVE_TYPE_OPTIONS = [
  'Casual Leave',
  'Sick Leave',
  'Earned Leave',
  'Work From Home',
  'Compensatory Off',
  'Maternity Leave',
  'LOP',
];

const STANDARD_ALLOCATIONS = {
  'Casual Leave': 12,
  'Sick Leave': 0,
  'Earned Leave': 0,
  'Work From Home': 15,
  'Compensatory Off': 0,
  'Maternity Leave': 182,
  'LOP': 0,
};

const BULK_ALLOCATION_FIELDS = [
  { key: 'Casual Leave', appliesTo: 'all' },
  { key: 'Sick Leave', appliesTo: 'all' },
  { key: 'Earned Leave', appliesTo: 'all' },
  { key: 'Work From Home', appliesTo: 'all' },
  { key: 'Compensatory Off', appliesTo: 'all' },
  { key: 'Maternity Leave', appliesTo: 'female' },
  { key: 'LOP', appliesTo: 'all' },
];

const defaultBalances = () => ({
  'Casual Leave': 0,
  'Sick Leave': 0,
  'Earned Leave': 0,
  'Work From Home': 0,
  'Compensatory Off': 0,
  'Maternity Leave': 0,
  'LOP': 0,
});

const resolveEmployeeId = (emp) => {
  const direct = String(emp?.employeeId || '').trim();
  if (direct && direct !== 'N/A') return direct;
  const fromEmail = String(emp?.email || '').trim();
  if (fromEmail && fromEmail.includes('@')) return fromEmail.split('@')[0].trim();
  const fallback = String(emp?.id || '').trim();
  return fallback && fallback !== 'N/A' ? fallback : '';
};

const isFemaleEmployee = (gender) => String(gender || '').trim().toLowerCase() === 'female';

const getLeaveTypesForEmployee = (emp) => {
  if (isFemaleEmployee(emp?.gender)) return LEAVE_TYPE_OPTIONS;
  return LEAVE_TYPE_OPTIONS.filter((type) => type !== 'Maternity Leave');
};

export default function AttendanceLeaveBalancePage() {
  const params = useParams();
  const companyId = params?.companyId;
  const { currentCompany } = useCompany();
  const toast = useToast?.() || { error: () => {}, success: () => {}, info: () => {} };

  const [employees, setEmployees] = useState([]);
  const [balancesByEmployeeId, setBalancesByEmployeeId] = useState(new Map());
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustLoading, setAdjustLoading] = useState(false);
  const [adjustEmployee, setAdjustEmployee] = useState(null);
  const [adjustForm, setAdjustForm] = useState({
    leaveType: 'Casual Leave',
    newBalance: '0',
    reason: '',
  });

  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyEmployee, setHistoryEmployee] = useState(null);
  const [historyRows, setHistoryRows] = useState([]);

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkReason, setBulkReason] = useState('');
  const [bulkAllocations, setBulkAllocations] = useState({ ...STANDARD_ALLOCATIONS });

  const getCompanyName = () => {
    let company = currentCompany?.name;
    if (!company && typeof window !== 'undefined') {
      company = sessionStorage.getItem('selectedCompany') || sessionStorage.getItem('adminSelectedCompany');
    }
    if (!company && companyId && companyId !== 'undefined') {
      if (typeof window !== 'undefined') company = sessionStorage.getItem(`company_${companyId}`);
    }
    return company;
  };

  const fetchEmployees = async (company) => {
    try {
      const token = localStorage.getItem('auth_token');
      const params = new URLSearchParams();
      if (company) params.append('company', company);
      const headers = { ...(token ? { Authorization: `Bearer ${token}` } : {}) };
      if (company) headers['x-company'] = company;
      const res = await fetch(`/api/portals/hrms/employees?${params.toString()}`, { headers });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) return json.data?.employees || [];
      return [];
    } catch {
      return [];
    }
  };

  const fetchBalances = async (company) => {
    try {
      const token = localStorage.getItem('auth_token');
      const params = new URLSearchParams();
      if (company) params.append('company', company);
      const headers = { ...(token ? { Authorization: `Bearer ${token}` } : {}) };
      if (company) headers['x-company'] = company;
      const res = await fetch(`/api/portals/hrms/leave-balances?${params.toString()}`, { headers });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        const rows = json.data?.balances || [];
        const map = new Map();
        rows.forEach((r) => {
          map.set(String(r.employeeId || ''), { ...defaultBalances(), ...(r.balances || {}) });
        });
        return map;
      }
      return new Map();
    } catch {
      return new Map();
    }
  };

  const refresh = async () => {
    const company = getCompanyName();
    if (!company) return;
    setLoading(true);
    try {
      const [emps, balMap] = await Promise.all([fetchEmployees(company), fetchBalances(company)]);
      setEmployees(Array.isArray(emps) ? emps : []);
      setBalancesByEmployeeId(balMap);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId, currentCompany?.name]);

  const filteredEmployees = useMemo(() => {
    const q = String(search || '').toLowerCase().trim();
    if (!q) return employees;
    return employees.filter((e) => {
      const id = resolveEmployeeId(e).toLowerCase();
      const name = String(e.name || e.firstName || '').toLowerCase();
      return id.includes(q) || name.includes(q);
    });
  }, [employees, search]);

  const totalPages = Math.max(1, Math.ceil(filteredEmployees.length / pageSize));
  const activePage = Math.min(currentPage, totalPages);
  const paginatedEmployees = filteredEmployees.slice(
    (activePage - 1) * pageSize,
    activePage * pageSize
  );
  const showingFrom = filteredEmployees.length === 0 ? 0 : (activePage - 1) * pageSize + 1;
  const showingTo = Math.min(activePage * pageSize, filteredEmployees.length);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, pageSize]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const adjustEmployeeBalances = useMemo(() => {
    const employeeId = String(adjustEmployee?.employeeId || '').trim();
    if (!employeeId) return defaultBalances();
    return balancesByEmployeeId.get(employeeId) || defaultBalances();
  }, [adjustEmployee, balancesByEmployeeId]);

  const adjustLeaveTypes = useMemo(() => getLeaveTypesForEmployee(adjustEmployee), [adjustEmployee]);

  const openAdjust = (emp) => {
    const employeeId = resolveEmployeeId(emp);
    if (!employeeId) return toast?.error?.('Employee ID not found');
    const balances = balancesByEmployeeId.get(employeeId) || defaultBalances();
    setAdjustEmployee({ ...emp, employeeId });
    setAdjustForm({
      leaveType: 'Casual Leave',
      newBalance: String(balances['Casual Leave'] ?? 0),
      reason: '',
    });
    setAdjustOpen(true);
  };

  const handleAdjustLeaveTypeChange = (leaveType) => {
    const current = Number(adjustEmployeeBalances[leaveType] ?? 0);
    setAdjustForm((p) => ({
      ...p,
      leaveType,
      newBalance: String(current),
    }));
  };

  const submitAdjust = async () => {
    const employeeId = String(adjustEmployee?.employeeId || '').trim();
    if (!employeeId) return;
    const leaveType = String(adjustForm.leaveType || '').trim();
    const targetBalance = Number(adjustForm.newBalance);
    const currentBalance = Number(adjustEmployeeBalances[leaveType] ?? 0);
    if (!leaveType) return toast?.error?.('Leave Type is required');
    if (!Number.isFinite(targetBalance) || targetBalance < 0) {
      return toast?.error?.('Balance must be a valid non-negative number');
    }
    const delta = Math.trunc(targetBalance) - Math.trunc(currentBalance);
    if (delta === 0) return toast?.error?.('No change — balance is already at this value');

    const company = getCompanyName();
    try {
      setAdjustLoading(true);
      const token = localStorage.getItem('auth_token');
      const qs = new URLSearchParams();
      if (company) qs.append('company', company);
      const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };
      if (company) headers['x-company'] = company;

      const res = await fetch(
        `/api/portals/hrms/leave-balances/${encodeURIComponent(employeeId)}/adjust${qs.toString() ? `?${qs.toString()}` : ''}`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            leaveType,
            delta,
            reason: adjustForm.reason,
            performedBy: 'HR Admin',
          }),
        }
      );
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        toast?.success?.('Leave balance updated');
        setAdjustOpen(false);
        setAdjustEmployee(null);
        await refresh();
      } else {
        toast?.error?.(json?.error || 'Failed to update leave balance');
      }
    } catch {
      toast?.error?.('Failed to update leave balance');
    } finally {
      setAdjustLoading(false);
    }
  };

  const openBulk = () => {
    setBulkReason('');
    setBulkAllocations({ ...STANDARD_ALLOCATIONS });
    setBulkOpen(true);
  };

  const submitBulk = async () => {
    const company = getCompanyName();
    if (!company) return toast?.error?.('Company not found');

    const allocations = {};
    for (const { key } of BULK_ALLOCATION_FIELDS) {
      const val = Number(bulkAllocations[key] ?? 0);
      if (!Number.isFinite(val) || val < 0) {
        return toast?.error?.(`${key} must be a valid non-negative number`);
      }
      allocations[key] = Math.trunc(val);
    }

    try {
      setBulkLoading(true);
      const token = localStorage.getItem('auth_token');
      const qs = new URLSearchParams();
      if (company) qs.append('company', company);
      const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };
      if (company) headers['x-company'] = company;

      const res = await fetch(
        `/api/portals/hrms/leave-balances/bulk-adjust${qs.toString() ? `?${qs.toString()}` : ''}`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            mode: 'standard',
            allocations,
            reason: bulkReason,
            performedBy: 'HR Admin',
          }),
        }
      );
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        toast?.success?.(`Standard allocation applied for ${json.data?.employees ?? 'all'} employees`);
        setBulkOpen(false);
        await refresh();
      } else {
        toast?.error?.(json?.error || 'Failed to apply bulk update');
      }
    } catch {
      toast?.error?.('Failed to apply bulk update');
    } finally {
      setBulkLoading(false);
    }
  };

  const openHistory = async (emp) => {
    const employeeId = resolveEmployeeId(emp);
    if (!employeeId) return toast?.error?.('Employee ID not found');
    setHistoryEmployee({ ...emp, employeeId });
    setHistoryRows([]);
    setHistoryOpen(true);

    const company = getCompanyName();
    try {
      setHistoryLoading(true);
      const token = localStorage.getItem('auth_token');
      const qs = new URLSearchParams();
      if (company) qs.append('company', company);
      const headers = { ...(token ? { Authorization: `Bearer ${token}` } : {}) };
      if (company) headers['x-company'] = company;
      const res = await fetch(
        `/api/portals/hrms/leave-balances/${encodeURIComponent(employeeId)}/history${qs.toString() ? `?${qs.toString()}` : ''}`,
        { headers }
      );
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) setHistoryRows(json.data?.history || []);
      else setHistoryRows([]);
    } catch {
      setHistoryRows([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const tableColumns = [
    {
      key: 'employeeName',
      title: 'Employee',
      render: (value, row) => (
        <div className="min-w-0">
          <div className="font-medium text-slate-900 truncate">{row?.name || row?.firstName || value || row?.employeeId}</div>
          <div className="text-xs text-slate-500 truncate">{row?.employeeId || row?.email || ''}</div>
        </div>
      ),
    },
    ...LEAVE_TYPE_OPTIONS.map((t) => ({
      key: `balance_${t.toLowerCase().replace(/\s+/g, '_')}`,
      title: t,
      render: (value, row) => {
        if (t === 'Maternity Leave' && !isFemaleEmployee(row?.gender)) {
          return <div className="text-slate-400 tabular-nums">—</div>;
        }
        const employeeId = resolveEmployeeId(row);
        const balances = balancesByEmployeeId.get(employeeId) || defaultBalances();
        return <div className="text-slate-900 font-semibold tabular-nums">{Number(balances[t] ?? 0)}</div>;
      },
    })),
    {
      key: 'actions',
      title: 'Actions',
      render: (value, row) => (
        <div className="flex items-center justify-end gap-2">
          <Button size="sm" className="bg-indigo-600 text-white hover:bg-indigo-700 rounded-xl" onClick={() => openAdjust(row)}>
            Edit
          </Button>
          <Button
            size="sm"
            className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl"
            onClick={() => openHistory(row)}
          >
            History
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card className="border border-slate-200/70 rounded-2xl shadow-[0_4px_12px_rgba(0,0,0,0.03)] p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Leave Balance</h2>
            <p className="text-sm text-slate-600 mt-1">
              Manage employee leave allocations. Changes will reflect on the Employee Portal.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap justify-end">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee..."
              className="w-full sm:w-72"
            />
            <Button className="bg-indigo-600 text-white hover:bg-indigo-700 rounded-xl" onClick={openBulk}>
              Bulk Update All
            </Button>
            <Button className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl" onClick={refresh}>
              Refresh
            </Button>
          </div>
        </div>
      </Card>

      <Card className="border border-slate-200/70 rounded-2xl shadow-[0_4px_12px_rgba(0,0,0,0.03)] p-6">
        {loading ? (
          <div className="text-center py-10 text-slate-600">Loading employees…</div>
        ) : (
          <>
            <Table
              columns={tableColumns}
              data={paginatedEmployees}
              emptyMessage="No employees found"
            />

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mt-4 text-sm text-slate-600">
              <span>
                Showing {showingFrom} - {showingTo} of {filteredEmployees.length} records
              </span>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-slate-600">Items per page</span>
                  <select
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value) || 10)}
                    className="px-2 py-1 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-300"
                  >
                    {[10, 20, 50, 100].map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-slate-600">Page</span>
                  <select
                    value={activePage}
                    onChange={(e) => setCurrentPage(Math.min(totalPages, Math.max(1, Number(e.target.value) || 1)))}
                    className="px-2 py-1 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-300"
                    disabled={filteredEmployees.length === 0}
                  >
                    {Array.from({ length: totalPages }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        {i + 1} / {totalPages}
                      </option>
                    ))}
                  </select>
                </div>

                <Button
                  size="sm"
                  className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl"
                  disabled={activePage === 1 || filteredEmployees.length === 0}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl"
                  disabled={activePage >= totalPages || filteredEmployees.length === 0}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <Modal
        isOpen={adjustOpen}
        onClose={() => {
          if (adjustLoading) return;
          setAdjustOpen(false);
          setAdjustEmployee(null);
        }}
        title={`Adjust Leave Balance${adjustEmployee?.employeeId ? ` — ${adjustEmployee.employeeId}` : ''}`}
        size="md"
        footer={
          <div className="flex gap-3 w-full justify-end">
            <Button
              onClick={() => {
                if (adjustLoading) return;
                setAdjustOpen(false);
                setAdjustEmployee(null);
              }}
              disabled={adjustLoading}
              className="bg-white border border-neutral-300 text-neutral-700 hover:bg-neutral-50"
            >
              Cancel
            </Button>
            <Button onClick={submitAdjust} disabled={adjustLoading} className="bg-indigo-600 text-white hover:bg-indigo-700">
              {adjustLoading ? 'Saving…' : 'Save'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {adjustEmployee ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <div className="text-sm font-semibold text-slate-900">
                {adjustEmployee.name || adjustEmployee.firstName || adjustEmployee.employeeId}
              </div>
              <div className="text-xs text-slate-500">{adjustEmployee.employeeId}</div>
            </div>
          ) : null}

          <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-4">
            <p className="text-sm font-medium text-slate-900 mb-3">Current leave balances</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {adjustLeaveTypes.map((type) => (
                <div
                  key={type}
                  className={`rounded-lg border px-3 py-2 ${
                    adjustForm.leaveType === type
                      ? 'border-indigo-300 bg-white shadow-sm'
                      : 'border-slate-200 bg-white/70'
                  }`}
                >
                  <div className="text-[11px] text-slate-500 leading-tight">{type}</div>
                  <div className="text-base font-semibold text-slate-900 tabular-nums">
                    {Number(adjustEmployeeBalances[type] ?? 0)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Leave Type *</label>
            <select
              value={adjustForm.leaveType}
              onChange={(e) => handleAdjustLeaveTypeChange(e.target.value)}
              className="w-full px-4 py-2 border border-neutral-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all duration-200"
            >
              {adjustLeaveTypes.map((t) => (
                <option key={t} value={t}>
                  {t} (current: {Number(adjustEmployeeBalances[t] ?? 0)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">New balance (days) *</label>
            <Input
              type="number"
              min="0"
              value={adjustForm.newBalance}
              onChange={(e) => setAdjustForm((p) => ({ ...p, newBalance: e.target.value }))}
              placeholder="Enter updated balance"
            />
            <p className="text-xs text-slate-500 mt-1">
              Current: <strong>{Number(adjustEmployeeBalances[adjustForm.leaveType] ?? 0)}</strong> days
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Reason (optional)</label>
            <Input
              value={adjustForm.reason}
              onChange={(e) => setAdjustForm((p) => ({ ...p, reason: e.target.value }))}
              placeholder="Reason for adjustment"
            />
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={bulkOpen}
        onClose={() => {
          if (bulkLoading) return;
          setBulkOpen(false);
        }}
        title="Bulk Leave Update — All Employees"
        size="md"
        footer={
          <div className="flex gap-3 w-full justify-end">
            <Button
              onClick={() => {
                if (bulkLoading) return;
                setBulkOpen(false);
              }}
              disabled={bulkLoading}
              className="bg-white border border-neutral-300 text-neutral-700 hover:bg-neutral-50"
            >
              Cancel
            </Button>
            <Button onClick={submitBulk} disabled={bulkLoading} className="bg-indigo-600 text-white hover:bg-indigo-700">
              {bulkLoading ? 'Applying…' : 'Apply Standard Allocation'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 space-y-3">
            <p className="text-sm font-medium text-slate-900">Annual standard allocation (sets absolute values)</p>
            <p className="text-xs text-slate-500">
              Edit leave days below, then apply to all employees. Maternity Leave applies only to female employees.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {BULK_ALLOCATION_FIELDS.map(({ key, appliesTo }) => (
                <div key={key}>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    {key} *
                    {appliesTo === 'female' ? (
                      <span className="ml-1 text-xs font-normal text-slate-500">(female only)</span>
                    ) : null}
                  </label>
                  <Input
                    type="number"
                    min="0"
                    value={bulkAllocations[key] ?? 0}
                    onChange={(e) =>
                      setBulkAllocations((prev) => ({
                        ...prev,
                        [key]: e.target.value,
                      }))
                    }
                    placeholder="Days"
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Reason (optional)</label>
            <Input
              value={bulkReason}
              onChange={(e) => setBulkReason(e.target.value)}
              placeholder="Reason for bulk adjustment"
            />
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={historyOpen}
        onClose={() => {
          if (historyLoading) return;
          setHistoryOpen(false);
          setHistoryEmployee(null);
          setHistoryRows([]);
        }}
        title={`Leave History${historyEmployee?.employeeId ? ` — ${historyEmployee.employeeId}` : ''}`}
        size="lg"
      >
        <div className="p-6">
          {historyLoading ? (
            <div className="text-center py-10 text-slate-600">Loading history…</div>
          ) : historyRows.length === 0 ? (
            <div className="text-center py-10 text-slate-600">No history found</div>
          ) : (
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-700">
                  <tr className="[&>th]:px-4 [&>th]:py-3 [&>th]:text-xs [&>th]:font-semibold [&>th]:uppercase [&>th]:tracking-wider">
                    <th>Date</th>
                    <th>Leave Type</th>
                    <th className="text-right">Delta</th>
                    <th className="text-right">Previous</th>
                    <th className="text-right">Next</th>
                    <th>By</th>
                    <th>Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {historyRows.slice(0, 200).map((r) => (
                    <tr key={r.id} className="[&>td]:px-4 [&>td]:py-3">
                      <td className="text-slate-700">{r.createdAt ? new Date(r.createdAt).toLocaleString() : '—'}</td>
                      <td className="text-slate-900 font-medium">{r.leaveType}</td>
                      <td className="text-right font-semibold tabular-nums text-slate-900">{r.delta}</td>
                      <td className="text-right tabular-nums text-slate-700">{r.previous}</td>
                      <td className="text-right tabular-nums text-slate-700">{r.next}</td>
                      <td className="text-slate-700">{r.performedBy || '—'}</td>
                      <td className="text-slate-600 max-w-[260px] truncate" title={r.reason || ''}>
                        {r.reason || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
