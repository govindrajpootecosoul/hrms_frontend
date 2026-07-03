'use client';

import { useState, useEffect, useMemo } from 'react';
import { useParams } from 'next/navigation';
import { Clock, Filter, Search, CheckCircle, XCircle, Check, X } from 'lucide-react';
import { useCompany } from '@/lib/context/CompanyContext';
import { useAuth } from '@/lib/context/AuthContext';
import { useToast } from '@/components/common/Toast';
import Table from '@/components/common/Table';
import Input from '@/components/common/Input';
import Select from '@/components/common/Select';
import Button from '@/components/common/Button';
import RejectionReasonDialog from '@/components/hrms/RejectionReasonDialog';

const AttendanceApprovalsPage = () => {
  const params = useParams();
  const companyId = params.companyId;
  const { currentCompany } = useCompany();
  const { user } = useAuth();
  const toast = useToast();

  const resolveCompany = () => {
    // Prefer explicit company name from context, then sessionStorage, then normalize the route param.
    const fromContext = currentCompany?.name && String(currentCompany.name).trim();
    if (fromContext) return fromContext;

    if (typeof window !== 'undefined') {
      const fromSession =
        (sessionStorage.getItem('adminSelectedCompany') || sessionStorage.getItem('selectedCompany') || '').trim();
      if (fromSession) return fromSession;
    }
    const raw = companyId != null ? String(companyId).trim() : '';
    if (!raw || raw === 'undefined' || raw === 'null') return null;
    const lc = raw.toLowerCase();
    if (lc === '1' || lc.includes('ecosoul')) return 'Ecosoul Home';
    if (lc === '2' || lc.includes('thrive')) return 'Thrive';
    return raw;
  };
  
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [activeStatCard, setActiveStatCard] = useState('total');
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    pending: 0,
    approved: 0,
    rejected: 0,
    approvedToday: 0,
    rejectedToday: 0,
    total: 0
  });

  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectingRequestId, setRejectingRequestId] = useState(null);
  const [rejectLoading, setRejectLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Fetch attendance requests
  const fetchRequests = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('auth_token');
      const company = resolveCompany();
      
      const params = new URLSearchParams();
      params.append('status', 'all');
      params.append('type', typeFilter);
      if (company) {
        params.append('company', company);
      }

      const headers = {
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      };
      if (company) {
        headers['x-company'] = company;
      }

      const res = await fetch(`/api/hrms-portal/attendance-requests?${params.toString()}`, {
        headers
      });

      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          setRequests(json.data.requests || []);
        }
      }
    } catch (err) {
      console.error('Fetch attendance requests error:', err);
      toast.error('Failed to load attendance requests');
    } finally {
      setLoading(false);
    }
  };

  // Fetch statistics
  const fetchStats = async () => {
    try {
      const token = localStorage.getItem('auth_token');
      const company = resolveCompany();
      
      const headers = {
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      };
      if (company) {
        headers['x-company'] = company;
      }

      const res = await fetch(`/api/hrms-portal/attendance-requests/stats?${company ? `company=${company}` : ''}`, {
        headers
      });

      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          setStats(json.data);
        }
      }
    } catch (err) {
      console.error('Fetch stats error:', err);
    }
  };

  useEffect(() => {
    fetchRequests();
    fetchStats();
  }, [typeFilter, companyId, currentCompany]);

  const isToday = (dateString) => {
    if (!dateString) return false;
    const d = new Date(dateString);
    const today = new Date();
    return (
      d.getDate() === today.getDate() &&
      d.getMonth() === today.getMonth() &&
      d.getFullYear() === today.getFullYear()
    );
  };

  const handleStatCardClick = (filterKey) => {
    setActiveStatCard(filterKey);
    setStatusFilter('all');
  };

  const handleStatusFilterChange = (value) => {
    setStatusFilter(value);
    if (value === 'all') {
      setActiveStatCard('total');
    } else {
      setActiveStatCard(null);
    }
  };

  const handleApprove = async (requestId) => {
    try {
      const token = localStorage.getItem('auth_token');
      const company = resolveCompany();
      
      const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      };
      if (company) {
        headers['x-company'] = company;
      }

      const res = await fetch(`/api/hrms-portal/attendance-requests/${requestId}/approve`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ approvedBy: user?.name || user?.email || 'HR' })
      });

      const json = await res.json();

      if (res.ok && json.success) {
        toast.success('Request approved successfully');
        fetchRequests();
        fetchStats();
      } else {
        toast.error(json.error || 'Failed to approve request');
      }
    } catch (err) {
      console.error('Approve request error:', err);
      toast.error('An error occurred. Please try again.');
    }
  };

  const openRejectDialog = (requestId) => {
    setRejectingRequestId(requestId);
    setRejectDialogOpen(true);
  };

  const handleRejectConfirm = async (rejectionReason) => {
    const requestId = rejectingRequestId;
    if (!requestId) return;

    try {
      setRejectLoading(true);
      const token = localStorage.getItem('auth_token');
      const company = resolveCompany();
      
      const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      };
      if (company) {
        headers['x-company'] = company;
      }

      const res = await fetch(`/api/hrms-portal/attendance-requests/${requestId}/reject`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ 
          rejectedBy: user?.name || user?.email || 'HR',
          rejectionReason 
        })
      });

      const json = await res.json();

      if (res.ok && json.success) {
        toast.success('Request rejected');
        setRejectDialogOpen(false);
        setRejectingRequestId(null);
        fetchRequests();
        fetchStats();
      } else {
        toast.error(json.error || 'Failed to reject request');
      }
    } catch (err) {
      console.error('Reject request error:', err);
      toast.error('An error occurred. Please try again.');
    } finally {
      setRejectLoading(false);
    }
  };

  const filteredRequests = useMemo(() => {
    return requests.filter((request) => {
      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        const matchesSearch =
          request.employeeId?.toLowerCase().includes(q) ||
          request.employeeName?.toLowerCase().includes(q) ||
          request.employeeDepartment?.toLowerCase().includes(q);
        if (!matchesSearch) return false;
      }

      if (activeStatCard === 'pending') {
        if (request.status !== 'pending') return false;
      } else if (activeStatCard === 'approved-today') {
        if (request.status !== 'approved' || !isToday(request.approvedAt)) return false;
      } else if (activeStatCard === 'rejected-today') {
        if (request.status !== 'rejected' || !isToday(request.rejectedAt)) return false;
      }

      if (statusFilter !== 'all' && request.status !== statusFilter) return false;

      return true;
    });
  }, [requests, searchTerm, activeStatCard, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRequests.length / pageSize));
  const activePage = Math.min(currentPage, totalPages);
  const paginatedRequests = filteredRequests.slice(
    (activePage - 1) * pageSize,
    activePage * pageSize
  );
  const showingFrom = filteredRequests.length === 0 ? 0 : (activePage - 1) * pageSize + 1;
  const showingTo = Math.min(activePage * pageSize, filteredRequests.length);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, typeFilter, statusFilter, activeStatCard, pageSize]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  const formatRequestType = (type) => {
    const types = {
      'regularization': 'Regularization',
      'on-duty': 'On Duty',
      'time-off': 'Time Off'
    };
    return types[type] || type;
  };

  const parseDateRange = (dateRange) => {
    if (!dateRange) return null;
    let parts = String(dateRange).split(' - ');
    if (parts.length !== 2) parts = String(dateRange).split(' to ');
    if (parts.length !== 2) return null;
    const start = new Date(parts[0].trim());
    const end = new Date(parts[1].trim());
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
    return { start, end };
  };

  const countWeekdaysInclusive = (start, end) => {
    let count = 0;
    const d = new Date(start);
    d.setHours(0, 0, 0, 0);
    const endD = new Date(end);
    endD.setHours(0, 0, 0, 0);
    while (d.getTime() <= endD.getTime()) {
      const day = d.getDay();
      if (day !== 0 && day !== 6) count += 1;
      d.setDate(d.getDate() + 1);
    }
    return count;
  };

  const getLeaveDurationInfo = (row) => {
    if (row.type !== 'time-off') return null;
    if (row.halfDay) {
      return { days: 0.5, label: 'Half day' };
    }
    const range = parseDateRange(row.dateRange);
    if (!range) return { days: 1, label: 'Full day' };
    const days = countWeekdaysInclusive(range.start, range.end);
    return { days: days || 1, label: 'Full day' };
  };

  const formatDurationDays = (days) => {
    if (days === 0.5) return '0.5 day';
    if (days === 1) return '1 day';
    return `${days} days`;
  };

  const statCards = [
    {
      key: 'total',
      filterKey: 'total',
      title: 'Total requests',
      value: stats.total,
      icon: Clock,
      iconBg: 'bg-indigo-50',
      iconColor: 'text-indigo-700',
      activeRing: 'ring-indigo-400/60 border-indigo-300',
    },
    {
      key: 'pending',
      filterKey: 'pending',
      title: 'Pending approvals',
      value: stats.pending,
      icon: Clock,
      iconBg: 'bg-amber-50',
      iconColor: 'text-amber-700',
      activeRing: 'ring-amber-400/60 border-amber-300',
    },
    {
      key: 'approved-today',
      filterKey: 'approved-today',
      title: 'Approved today',
      value: stats.approvedToday,
      icon: CheckCircle,
      iconBg: 'bg-emerald-50',
      iconColor: 'text-emerald-700',
      activeRing: 'ring-emerald-400/60 border-emerald-300',
      showToday: true,
    },
    {
      key: 'rejected-today',
      filterKey: 'rejected-today',
      title: 'Rejected today',
      value: stats.rejectedToday,
      icon: XCircle,
      iconBg: 'bg-rose-50',
      iconColor: 'text-rose-700',
      activeRing: 'ring-rose-400/60 border-rose-300',
      showToday: true,
    },
  ];

  const columns = [
    {
      key: 'employeeId',
      title: 'Emp ID',
      width: '8%',
      render: (value) => (
        <span className="text-xs font-medium text-neutral-900">{value || '-'}</span>
      )
    },
    {
      key: 'employeeName',
      title: 'Name',
      width: '11%',
      render: (value) => (
        <span className="text-xs text-neutral-900">{value || '-'}</span>
      )
    },
    {
      key: 'employeeDepartment',
      title: 'Department',
      width: '12%',
      render: (value) => (
        <span className="text-xs text-neutral-700">{value || '-'}</span>
      )
    },
    {
      key: 'type',
      title: 'Type',
      width: '8%',
      render: (value) => (
        <span className="text-xs text-neutral-700">{formatRequestType(value)}</span>
      )
    },
    {
      key: 'duration',
      title: 'Duration',
      width: '9%',
      render: (value, row) => {
        if (row.type !== 'time-off') {
          return <span className="text-xs text-neutral-400">-</span>;
        }
        const info = getLeaveDurationInfo(row);
        if (!info) return <span className="text-xs text-neutral-400">-</span>;
        return (
          <div className="text-xs leading-snug">
            <div className="font-medium text-neutral-900">{formatDurationDays(info.days)}</div>
            <span
              className={`inline-flex mt-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                row.halfDay
                  ? 'bg-indigo-50 text-indigo-700 border border-indigo-200/80'
                  : 'bg-slate-50 text-slate-600 border border-slate-200/80'
              }`}
            >
              {info.label}
            </span>
          </div>
        );
      }
    },
    {
      key: 'details',
      title: 'Details',
      width: '22%',
      render: (value, row) => {
        if (row.type === 'regularization') {
          return (
            <div className="text-xs leading-snug">
              <div className="font-medium text-neutral-900">{row.date ? formatDate(row.date) : '-'}</div>
              <div className="text-neutral-500">{row.timeWindow || '-'}</div>
              {row.notes && <div className="text-neutral-500 mt-0.5">{row.notes}</div>}
            </div>
          );
        } else if (row.type === 'on-duty') {
          return (
            <div className="text-xs leading-snug">
              <div className="font-medium text-neutral-900">{row.date ? formatDate(row.date) : '-'}</div>
              <div className="text-neutral-500">{row.location || '-'}</div>
              {row.details && <div className="text-neutral-500 mt-0.5">{row.details}</div>}
            </div>
          );
        } else if (row.type === 'time-off') {
          return (
            <div className="text-xs leading-snug">
              <div className="font-medium text-neutral-900">{row.dateRange || '-'}</div>
              {row.leaveType && (
                <div className="text-neutral-600 mt-0.5">{row.leaveType}</div>
              )}
              {row.reason && <div className="text-neutral-500 mt-0.5">{row.reason}</div>}
            </div>
          );
        }
        return '-';
      }
    },
    {
      key: 'submittedAt',
      title: 'Submitted',
      width: '9%',
      render: (value) => (
        <span className="text-xs text-neutral-700">{formatDate(value)}</span>
      )
    },
    {
      key: 'status',
      title: 'Status',
      width: '8%',
      render: (value) => {
        const statusConfig = {
          approved: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80',
          pending: 'bg-amber-50 text-amber-700 border border-amber-200/80',
          rejected: 'bg-rose-50 text-rose-700 border border-rose-200/80',
        };
        const labels = {
          approved: 'Approved',
          pending: 'Pending',
          rejected: 'Rejected',
        };
        return (
          <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${statusConfig[value] || 'bg-slate-50 text-slate-700 border border-slate-200'}`}>
            {labels[value] || value}
          </span>
        );
      }
    },
    {
      key: 'actions',
      title: 'Actions',
      width: '11%',
      wrap: false,
      render: (value, row) => (
        row.status === 'pending' ? (
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleApprove(row.id)}
              title="Approve request"
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200/80 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 shadow-sm transition-all hover:border-emerald-300 hover:bg-emerald-100 active:scale-[0.98]"
            >
              <Check className="h-3 w-3 shrink-0" strokeWidth={2.5} />
              Approve
            </button>
            <button
              type="button"
              onClick={() => openRejectDialog(row.id)}
              title="Reject request"
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200/80 bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-700 shadow-sm transition-all hover:border-rose-300 hover:bg-rose-100 active:scale-[0.98]"
            >
              <X className="h-3 w-3 shrink-0" strokeWidth={2.5} />
              Reject
            </button>
          </div>
        ) : (
          <div className={`inline-flex items-center gap-1 text-[11px] leading-snug ${
            row.status === 'approved' ? 'text-emerald-600' : 'text-rose-600'
          }`}>
            {row.status === 'approved' ? (
              <CheckCircle className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <XCircle className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>
              {row.status === 'approved' && row.approvedAt && formatDate(row.approvedAt)}
              {row.status === 'rejected' && row.rejectedAt && formatDate(row.rejectedAt)}
            </span>
          </div>
        )
      )
    }
  ];

  const typeOptions = [
    { value: 'all', label: 'All Types' },
    { value: 'regularization', label: 'Attendance Regularization' },
    { value: 'on-duty', label: 'On Duty Request' },
    { value: 'time-off', label: 'Time Off Request' }
  ];

  const statusOptions = [
    { value: 'all', label: 'All Status' },
    { value: 'pending', label: 'Pending' },
    { value: 'approved', label: 'Approved' },
    { value: 'rejected', label: 'Rejected' }
  ];

  return (
    <div className="min-h-screen space-y-6 w-full overflow-x-hidden">
      {/* Page Header */}
      <div className="space-y-2">
        <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight text-neutral-900">
          Attendance Request Approvals
        </h1>
        <p className="text-sm text-neutral-600">
          Review and approve attendance regularization, on-duty, and time-off requests
        </p>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {statCards.map((c) => {
          const Icon = c.icon;
          const isActive = activeStatCard === c.filterKey;
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => handleStatCardClick(c.filterKey)}
              className={`group w-full text-left bg-white rounded-2xl border shadow-[0_4px_12px_rgba(0,0,0,0.03)] px-4 py-3 transition-all hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                isActive
                  ? `${c.activeRing} ring-2 shadow-md -translate-y-0.5`
                  : 'border-slate-200/70'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 ${c.iconBg} rounded-xl border border-slate-200/60 flex items-center justify-center`}>
                  <Icon className={`w-5 h-5 ${c.iconColor}`} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-medium tracking-wide text-slate-500 uppercase truncate">{c.title}</div>
                  <div className="text-xl font-semibold tracking-tight text-slate-900">{c.value}</div>
                </div>
                {c.showToday && (
                  <div className="text-xs text-slate-500">Today</div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-[0_4px_12px_rgba(0,0,0,0.03)] p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Input
          placeholder="Search by ID, name, or department..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          icon={<Search className="w-4 h-4" />}
        />
        
        <Select
          options={typeOptions}
          value={typeFilter}
          onChange={setTypeFilter}
          icon={<Filter className="w-4 h-4" />}
        />

        <Select
          options={statusOptions}
          value={statusFilter}
          onChange={handleStatusFilterChange}
          icon={<Filter className="w-4 h-4" />}
        />
        </div>
      </div>

      {/* Requests Table — full viewport width, no horizontal scroll */}
      <div className="relative left-1/2 -translate-x-1/2 w-screen max-w-[100vw] px-3 sm:px-4 lg:px-6">
        <Table
          columns={columns}
          data={paginatedRequests}
          loading={loading}
          fitViewport={true}
          compact={true}
          emptyMessage="No attendance requests found."
        />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mt-4 text-sm text-slate-600">
          <span>
            Showing {showingFrom} - {showingTo} of {filteredRequests.length} records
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
                disabled={filteredRequests.length === 0}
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
              disabled={activePage === 1 || filteredRequests.length === 0}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              size="sm"
              className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl"
              disabled={activePage >= totalPages || filteredRequests.length === 0}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      </div>

      <RejectionReasonDialog
        open={rejectDialogOpen}
        title="Reject Attendance Request"
        description="Please provide a reason for rejection. This will be saved with the request."
        loading={rejectLoading}
        onCancel={() => {
          if (rejectLoading) return;
          setRejectDialogOpen(false);
          setRejectingRequestId(null);
        }}
        onConfirm={handleRejectConfirm}
      />
    </div>
  );
};

export default AttendanceApprovalsPage;

