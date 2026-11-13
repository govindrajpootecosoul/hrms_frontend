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
import { formatLeaveTypeLabel } from '@/lib/utils/leaveRequestDateWindow';

const LEAVE_BALANCE_TYPES = [
  { label: 'Leave', key: 'Casual Leave' },
  { label: 'Work From Home', key: 'Work From Home' },
  { label: 'Maternity Leave', key: 'Maternity Leave', femaleOnly: true },
];

const STANDARD_ALLOCATIONS = {
  'Casual Leave': 12,
  'Work From Home': 15,
  'Maternity Leave': 180,
};

const defaultBalances = () => ({
  'Casual Leave': 0,
  'Work From Home': 0,
  'Maternity Leave': 0,
});

const resolveEmployeeId = (emp) => {
  const direct = String(emp?.employeeId || '').trim();
  if (direct && direct !== 'N/A') return direct;
  const fromEmail = String(emp?.email || '').trim();
  if (fromEmail && fromEmail.includes('@')) return fromEmail.split('@')[0].trim();
  const fallback = String(emp?.id || '').trim();
  return fallback && fallback !== 'N/A' ? fallback : '';
};

const normalizeEmployeeIdKey = (id) => String(id || '').trim().toUpperCase();

const isActiveEmployee = (emp) => {
  if (!emp) return false;
  if (emp.active === false || emp.isActive === false) return false;
  const st = String(emp.status || '').trim().toLowerCase();
  if (['inactive', 'terminated', 'resigned', 'ex'].includes(st)) return false;
  return true;
};

const isFemaleEmployee = (empOrGender) => {
  const gender =
    typeof empOrGender === 'string' || empOrGender == null
      ? empOrGender
      : empOrGender?.gender;
  return String(gender || '').trim().toLowerCase() === 'female';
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
    balances: {
      'Casual Leave': '0',
      'Work From Home': '0',
      'Maternity Leave': '0',
    },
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
      // Leave Balance should only list current employees (hide ex / inactive).
      params.append('status', 'active');
      const headers = { ...(token ? { Authorization: `Bearer ${token}` } : {}) };
      if (company) headers['x-company'] = company;
      const res = await fetch(`/api/portals/hrms/employees?${params.toString()}`, { headers });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        return (json.data?.employees || []).filter(isActiveEmployee);
      }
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
          const rawId = String(r.employeeId || '').trim();
          if (!rawId) return;
          const balances = { ...defaultBalances(), ...(r.balances || {}) };
          map.set(rawId, balances);
          map.set(normalizeEmployeeIdKey(rawId), balances);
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

  const getEmployeeBalances = (employeeId) => {
    const id = String(employeeId || '').trim();
    if (!id) return defaultBalances();
    return balancesByEmployeeId.get(id) || balancesByEmployeeId.get(normalizeEmployeeIdKey(id)) || defaultBalances();
  };

  const displayBalanceValue = (emp, leaveKey) => {
    const typeMeta = LEAVE_BALANCE_TYPES.find((t) => t.key === leaveKey);
    if (typeMeta?.femaleOnly && !isFemaleEmployee(emp)) return null;
    const employeeId = resolveEmployeeId(emp);
    const balances = getEmployeeBalances(employeeId);
    if (leaveKey === 'Maternity Leave' && isFemaleEmployee(emp)) {
      const raw = balances[leaveKey];
      return Number(raw ?? 180);
    }
    return Number(balances[leaveKey] ?? 0);
  };

  const adjustEmployeeBalances = useMemo(() => {
    const employeeId = String(adjustEmployee?.employeeId || '').trim();
    const base = getEmployeeBalances(employeeId);
    if (isFemaleEmployee(adjustEmployee) && (base['Maternity Leave'] == null || base['Maternity Leave'] === '')) {
      return { ...base, 'Maternity Leave': 180 };
    }
    return base;
  }, [adjustEmployee, balancesByEmployeeId]);

  const adjustLeaveTypes = useMemo(() => {
    return LEAVE_BALANCE_TYPES.filter((t) => !t.femaleOnly || isFemaleEmployee(adjustEmployee));
  }, [adjustEmployee]);

  const openAdjust = (emp) => {
    const employeeId = resolveEmployeeId(emp);
    if (!employeeId) return toast?.error?.('Employee ID not found');
    const balances = getEmployeeBalances(employeeId);
    const maternity =
      isFemaleEmployee(emp) && (balances['Maternity Leave'] == null || balances['Maternity Leave'] === '')
        ? 180
        : Number(balances['Maternity Leave'] ?? 0);
    setAdjustEmployee({ ...emp, employeeId });
    setAdjustForm({
      balances: {
        'Casual Leave': String(Number(balances['Casual Leave'] ?? 0)),
        'Work From Home': String(Number(balances['Work From Home'] ?? 0)),
        'Maternity Leave': String(maternity),
      },
      reason: '',
    });
    setAdjustOpen(true);
  };

  const handleAdjustBalanceChange = (leaveKey, value) => {
    setAdjustForm((p) => ({
      ...p,
      balances: {
        ...p.balances,
        [leaveKey]: value,
      },
    }));
  };

  const submitAdjust = async () => {
    const employeeId = String(adjustEmployee?.employeeId || '').trim();
    if (!employeeId) return;

    const changes = [];
    for (const { key, label } of adjustLeaveTypes) {
      const targetBalance = Number(adjustForm.balances?.[key]);
      const currentBalance = Number(adjustEmployeeBalances[key] ?? 0);
      if (!Number.isFinite(targetBalance)) {
        return toast?.error?.(`${label} must be a valid number`);
      }
      // Keep decimals (e.g. 0.5) and allow negatives; set absolute target so UI matches input.
      if (targetBalance !== currentBalance) {
        changes.push({
          leaveType: key,
          label,
          targetBalance,
          delta: targetBalance - currentBalance,
        });
      }
    }

    if (!changes.length) {
      return toast?.error?.('No change — balances are already at these values');
    }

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

      const results = [];
      for (const change of changes) {
        const res = await fetch(
          `/api/portals/hrms/leave-balances/${encodeURIComponent(employeeId)}/adjust${qs.toString() ? `?${qs.toString()}` : ''}`,
          {
            method: 'POST',
            headers,
            body: JSON.stringify({
              leaveType: change.leaveType,
              targetBalance: change.targetBalance,
              delta: change.delta,
              reason: adjustForm.reason,
              performedBy: 'HR Admin',
            }),
          }
        );
        const json = await res.json().catch(() => null);
        if (!(res.ok && json?.success)) {
          toast?.error?.(json?.error || `Failed to update ${change.label}`);
          await refresh();
          return;
        }
        results.push(change.label);
      }

      toast?.success?.(
        results.length === 1
          ? `${results[0]} updated`
          : `Updated ${results.join(', ')}`
      );
      setAdjustOpen(false);
      setAdjustEmployee(null);
      await refresh();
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
    for (const { key } of LEAVE_BALANCE_TYPES) {
      const val = Number(bulkAllocations[key] ?? 0);
      if (!Number.isFinite(val) || val < 0) {
        const label = LEAVE_BALANCE_TYPES.find((t) => t.key === key)?.label || key;
        return toast?.error?.(`${label} must be a valid non-negative number`);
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
    ...LEAVE_BALANCE_TYPES.map(({ label, key, femaleOnly }) => ({
      key: `balance_${key.toLowerCase().replace(/\s+/g, '_')}`,
      title: label,
      render: (value, row) => {
        const display = displayBalanceValue(row, key);
        if (display == null) {
          return <div className="text-slate-400 tabular-nums">—</div>;
        }
        return (
          <div className={`font-semibold tabular-nums ${Number(display) < 0 ? 'text-rose-600' : 'text-slate-900'}`}>
            {display}
          </div>
        );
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
            <p className="text-sm font-medium text-slate-900 mb-1">Current leave balances</p>
            <p className="text-xs text-slate-500 mb-3">
              Update any values below, then click Save once to apply all changes.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {adjustLeaveTypes.map(({ label, key }) => (
                <div key={key} className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 shadow-sm">
                  <label className="block text-[11px] font-medium text-slate-500 leading-tight mb-1.5">
                    {label}
                  </label>
                  <Input
                    type="number"
                    step="1"
                    value={adjustForm.balances?.[key] ?? '0'}
                    onChange={(e) => handleAdjustBalanceChange(key, e.target.value)}
                    className="text-base font-semibold text-slate-900 tabular-nums"
                    placeholder="Days"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Was: {Number(adjustEmployeeBalances[key] ?? 0)}
                  </p>
                </div>
              ))}
            </div>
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
              Edit leave days below, then apply to all employees. Maternity Leave (180) applies to female employees only.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {LEAVE_BALANCE_TYPES.map(({ label, key, femaleOnly }) => (
                <div key={key}>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    {label} *{femaleOnly ? ' (females only)' : ''}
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
                      <td className="text-slate-900 font-medium">{formatLeaveTypeLabel(r.leaveType)}</td>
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
