'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/context/AuthContext';
import Card from '@/components/common/Card';
import Button from '@/components/common/Button';
import Badge from '@/components/common/Badge';
import {
  API_BASE_URL,
  DEPARTMENT_TEAM_POLL_MS,
  PENDING_REQUESTS_POLL_MS,
} from '@/lib/utils/constants';
import { dedupedFetch } from '@/lib/utils/apiFetchDedupe';
import { usePageVisible } from '@/lib/hooks/usePageVisible';
import { getCompanyFromEmail } from '@/lib/config/database.config';
import {
  Bell,
  Headset,
  Megaphone,
  Plane,
  Sparkles,
  Users,
} from 'lucide-react';
import AttendanceHomeCard from './components/AttendanceHomeCard';
import {
  leaveWfhMaxDateKey,
  leaveWfhMinDateKey,
  leaveWfhWindowErrorMessage,
  validateLeaveWfhDateRange,
} from '@/lib/utils/leaveRequestDateWindow';
// Removed mock data - using live data from backend

const getTodayKey = () => new Date().toISOString().split('T')[0];

const formatDuration = (minutes) => {
  const totalSeconds = Math.floor(minutes * 60);
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return `${hrs}h ${mins.toString().padStart(2, '0')}m ${secs.toString().padStart(2, '0')}s`;
};

const BIOMETRIC_TIME_DRIFT_MINUTES = 6;

const shiftClockLabel = (label, driftMinutes = BIOMETRIC_TIME_DRIFT_MINUTES) => {
  const raw = label == null ? '' : String(label).trim();
  if (!raw || raw === '—') return raw || '—';
  const m = raw.match(/^(\d{1,2}):(\d{2})\s*([ap]m)$/i);
  if (!m) return raw;
  let hh = Number(m[1]);
  const mm = Number(m[2]);
  const mer = String(m[3]).toLowerCase();
  if (!Number.isFinite(hh) || !Number.isFinite(mm) || hh < 1 || hh > 12 || mm < 0 || mm > 59) return raw;
  if (hh === 12) hh = 0;
  if (mer === 'pm') hh += 12;
  const total = hh * 60 + mm + Number(driftMinutes || 0);
  const norm = ((Math.round(total) % 1440) + 1440) % 1440;
  const h24 = Math.floor(norm / 60);
  const m2 = Math.floor(norm % 60);
  const mer2 = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m2).padStart(2, '0')} ${mer2}`;
};

function ProgressBar({ value = 0 }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
      <div className="h-full rounded-full bg-slate-900 transition-[width]" style={{ width: `${pct}%` }} />
    </div>
  );
}

function BentoCard({ className = '', children }) {
  return (
    <Card
      className={[
        'rounded-2xl border border-slate-200/70 bg-white/70 backdrop-blur-md shadow-xl shadow-slate-100/50 transition',
        'hover:-translate-y-1 hover:shadow-md',
        className,
      ].join(' ')}
    >
      {children}
    </Card>
  );
}

function QuickAction({ icon: Icon, label, onClick, disabled = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={[
        'group relative z-10 flex flex-1 cursor-pointer items-center gap-3 rounded-2xl border border-slate-200/70 bg-white/70 px-4 py-3 text-left backdrop-blur-md',
        'transition hover:bg-slate-50 hover:border-slate-300',
        disabled ? 'pointer-events-none opacity-50' : '',
      ].join(' ')}
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-900 text-white">
        <Icon className="h-5 w-5" />
      </span>
      <span className="text-sm font-semibold text-slate-900">{label}</span>
    </button>
  );
}

const EmployeePortalHome = () => {
  const { user } = useAuth();
  const router = useRouter();
  const pageVisible = usePageVisible();
  const [dashboardData, setDashboardData] = useState(null);
  const [loadingData, setLoadingData] = useState(false);
  const [checkInHistory, setCheckInHistory] = useState([]);
  const [departmentTeam, setDepartmentTeam] = useState(null);
  const [loadingDepartmentTeam, setLoadingDepartmentTeam] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState(() => {
    if (typeof window !== 'undefined') {
      return sessionStorage.getItem('selectedCompany');
    }
    return null;
  });
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [activeTab, setActiveTab] = useState('activities'); // activities | feeds | profile
  const [weeklyAttendance, setWeeklyAttendance] = useState([]);
  const [loadingWeekly, setLoadingWeekly] = useState(false);
  const [currentStatus, setCurrentStatus] = useState('Available'); // Available | In a Meeting | OOO
  const [mood, setMood] = useState(null); // 1-5
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaveSubmitting, setLeaveSubmitting] = useState(false);
  const [leaveMessage, setLeaveMessage] = useState(null); // { type: 'success'|'error', text: string }
  const [leaveForm, setLeaveForm] = useState({
    leaveType: 'Leave',
    from: getTodayKey(),
    to: getTodayKey(),
    reason: '',
    leaveDuration: 'full',
  });

  // Company for API calls: profile first (any tenant), then email domain (legacy)
  useEffect(() => {
    if (!user) return;
    const fromUser = user.company && String(user.company).trim();
    if (fromUser) {
      setSelectedCompany((prev) => (prev === fromUser ? prev : fromUser));
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('selectedCompany', fromUser);
      }
      return;
    }
    if (user.email) {
      const company = getCompanyFromEmail(user.email);
      if (company) {
        setSelectedCompany((prev) => (prev === company ? prev : company));
        if (typeof window !== 'undefined') {
          sessionStorage.setItem('selectedCompany', company);
        }
      }
    }
  }, [user?.id, user?.company, user?.email]);

  const employeeProfile = useMemo(() => {
    if (!user) return null;
    return {
      designation: user.department || 'Team Member',
      department: user.department || '',
      name: user.name || '',
      email: user.email || '',
      employeeId: user.employeeId || '',
    };
  }, [user]);

  // Weekly attendance strip (7 days, includes Weekend)
  useEffect(() => {
    const fetchWeekly = async () => {
      if (!user?.employeeId) return;
      try {
        setLoadingWeekly(true);
        const token = localStorage.getItem('auth_token');
        const company = selectedCompany || (typeof window !== 'undefined' ? sessionStorage.getItem('selectedCompany') : null);

        const params = new URLSearchParams();
        params.append('employeeId', user.employeeId);
        if (user.empCode) params.append('empCode', user.empCode);
        if (company) params.append('company', company);
        params.append('timeframe', '7d');

        const res = await fetch(`/api/portals/employee-portal/attendance?${params.toString()}`, {
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });
        if (!res.ok) return;
        const json = await res.json();
        const last7 = json?.data?.attendanceLast7Days || [];
        const ordered = [...last7].sort((a, b) => (a.date > b.date ? 1 : -1));
        setWeeklyAttendance(ordered.slice(-7));
      } catch (e) {
        // ignore
      } finally {
        setLoadingWeekly(false);
      }
    };
    fetchWeekly();
  }, [user?.employeeId, user?.empCode, selectedCompany]);

  // Fetch dashboard data from backend (fallback to static if unavailable)
  useEffect(() => {
    const fetchDashboard = async () => {
      if (!user) return;
      try {
        setLoadingData(true);
        const token = localStorage.getItem('auth_token');
        // Get company from state or sessionStorage
        const company = selectedCompany || (typeof window !== 'undefined' ? sessionStorage.getItem('selectedCompany') : null);
        
        // Build API URL with company parameter
        let apiUrl = `${API_BASE_URL}/employee-portal/dashboard?employeeId=${encodeURIComponent(user.employeeId || 'default')}`;
        if (company) {
          apiUrl += `&company=${encodeURIComponent(company)}`;
        }
        
        const res = await fetch(apiUrl, {
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });
        if (res.ok) {
          const json = await res.json();
          if (json?.success && json?.data) {
            setDashboardData(json.data);
          }
        } else {
          console.warn('Dashboard API returned non-200', res.status);
        }
      } catch (err) {
        console.error('Dashboard fetch failed', err);
      } finally {
        setLoadingData(false);
      }
    };
    fetchDashboard();
  }, [user, selectedCompany]);

  // Same-department team list (P/A; managers also see check-in time)
  useEffect(() => {
    if (!pageVisible) return undefined;

    const fetchDepartmentTeam = async () => {
      if (!user?.employeeId) return;
      try {
        setLoadingDepartmentTeam(true);
        const token = localStorage.getItem('auth_token');
        const company = selectedCompany || (typeof window !== 'undefined' ? sessionStorage.getItem('selectedCompany') : null);
        const params = new URLSearchParams();
        params.append('employeeId', user.employeeId);
        if (user?.id) params.append('userId', user.id);
        if (company) params.append('company', company);

        const headers = { ...(token ? { Authorization: `Bearer ${token}` } : {}) };
        if (company) headers['x-company'] = company;

        const res = await fetch(`/api/portals/employee-portal/department-team?${params.toString()}`, { headers });
        const json = await res.json().catch(() => null);
        if (res.ok && json?.success && json?.data) {
          setDepartmentTeam(json.data);
        } else {
          setDepartmentTeam(null);
        }
      } catch (err) {
        console.error('Department team fetch failed', err);
        setDepartmentTeam(null);
      } finally {
        setLoadingDepartmentTeam(false);
      }
    };

    fetchDepartmentTeam();
    const interval = setInterval(fetchDepartmentTeam, DEPARTMENT_TEAM_POLL_MS);
    return () => clearInterval(interval);
  }, [pageVisible, user?.employeeId, user?.id, selectedCompany]);

  // Fetch check-in history from backend
  useEffect(() => {
    const fetchCheckInHistory = async () => {
      if (!user?.employeeId) return;
      try {
        setLoadingHistory(true);
        const token = localStorage.getItem('auth_token');
        const company = selectedCompany || (typeof window !== 'undefined' ? sessionStorage.getItem('selectedCompany') : null);
        
        let apiUrl = `/api/portals/employee-portal/checkin/history?employeeId=${encodeURIComponent(user.employeeId)}&limit=10`;
        if (company) {
          apiUrl += `&company=${encodeURIComponent(company)}`;
        }
        
        const res = await fetch(apiUrl, {
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });
        
        if (res.ok) {
          const json = await res.json();
          if (json?.success && json?.data?.history) {
            setCheckInHistory(json.data.history);
          }
        }
      } catch (err) {
        console.error('Check-in history fetch failed', err);
      } finally {
        setLoadingHistory(false);
      }
    };
    
    fetchCheckInHistory();
  }, [user?.employeeId, selectedCompany]);

  // Fetch pending leave requests count
  const employeeId = user?.employeeId;

  useEffect(() => {
    if (!pageVisible || !employeeId) return undefined;

    const fetchPendingRequestsCount = async () => {
      const company = selectedCompany || (typeof window !== 'undefined' ? sessionStorage.getItem('selectedCompany') : null);
      const dedupeKey = `attendance-requests:${employeeId}:${company || 'none'}`;

      await dedupedFetch(dedupeKey, 5000, async () => {
        try {
          const token = localStorage.getItem('auth_token');

          const params = new URLSearchParams();
          params.append('employeeId', employeeId);
          if (company) {
            params.append('company', company);
          }

          const headers = {
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          };
          if (company) {
            headers['x-company'] = company;
          }

          const res = await fetch(
            `/api/portals/employee-portal/attendance-requests?${params.toString()}`,
            { headers }
          );
          if (res.ok) {
            const json = await res.json();
            if (json?.success && json?.data) {
              const pendingCount = (json.data.requests || [])
                .filter(req => req.type === 'time-off' && req.status?.toLowerCase() === 'pending')
                .length;
              setPendingRequestsCount(pendingCount);
            }
          }
        } catch (err) {
          console.error('[Employee Portal Dashboard] Failed to fetch pending requests count', err);
        }
      });
    };

    fetchPendingRequestsCount();

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchPendingRequestsCount();
      }
    }, PENDING_REQUESTS_POLL_MS);

    return () => clearInterval(interval);
  }, [pageVisible, employeeId, selectedCompany]);

  const greeting = useMemo(() => {
    const hours = new Date().getHours();
    if (hours < 12) return 'Good morning';
    if (hours < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (!leaveOpen) return;
    const prevOverflow = document.body.style.overflow;
    const prevPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) document.body.style.paddingRight = `${scrollbarWidth}px`;
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPaddingRight;
    };
  }, [leaveOpen]);

  // Use live data from backend, show empty arrays if data not loaded yet
  const announcements = dashboardData?.announcements || [];
  const quickStats = {
    ...(dashboardData?.quickStats || {
      leaveBalance: 0,
      upcomingShift: 'Not scheduled',
      lastPayout: 'N/A',
    }),
    pendingRequests: pendingRequestsCount, // Use real-time pending requests count
  };

  const performance = dashboardData?.performanceSnapshot || null;
  const performancePct = Number(performance?.percent ?? performance?.progress ?? 0);
  const events = dashboardData?.upcomingEvents || dashboardData?.holidays || [];

  const timeLogPendingCount = Number(dashboardData?.timeLogPendingCount ?? dashboardData?.pendingTimeLogs ?? 0);
  const showTimeLogStrip = Number.isFinite(timeLogPendingCount) && timeLogPendingCount > 0;

  const departmentTeamMembers = Array.isArray(departmentTeam?.members) ? departmentTeam.members : [];
  const isDeptManager = Boolean(departmentTeam?.isManager);
  const deptPresentCount = departmentTeam?.presentCount ?? 0;
  const deptAbsentCount = departmentTeam?.absentCount ?? 0;
  const deptWfhCount = departmentTeam?.wfhCount ?? 0;
  const deptLeaveCount = departmentTeam?.leaveCount ?? 0;

  const submitLeaveRequest = async () => {
    if (!user?.employeeId) return;
    if (!leaveForm.leaveType || !leaveForm.from || !leaveForm.to || !leaveForm.reason.trim()) {
      setLeaveMessage({ type: 'error', text: 'Please fill all fields.' });
      return;
    }
    const isHalfDay = leaveForm.leaveDuration === 'half';
    if (isHalfDay && leaveForm.from !== leaveForm.to) {
      setLeaveMessage({ type: 'error', text: 'Half-day leave must be for a single date.' });
      return;
    }

    const fromDate = leaveForm.from ? new Date(`${leaveForm.from}T00:00:00`) : null;
    const toDate = leaveForm.to ? new Date(`${leaveForm.to}T00:00:00`) : null;
    const windowCheck = validateLeaveWfhDateRange(fromDate, toDate);
    if (!windowCheck.ok) {
      setLeaveMessage({ type: 'error', text: windowCheck.error || leaveWfhWindowErrorMessage() });
      return;
    }

    const company =
      selectedCompany ||
      user?.company ||
      (typeof window !== 'undefined' ? sessionStorage.getItem('selectedCompany') : null);

    setLeaveSubmitting(true);
    setLeaveMessage({ type: '', text: '' });

    try {
      const token = localStorage.getItem('auth_token');
      const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };
      if (company) headers['x-company'] = company;

      const qs = new URLSearchParams();
      if (company) qs.append('company', company);

      const res = await fetch(
        `/api/portals/employee-portal/attendance-request${qs.toString() ? `?${qs.toString()}` : ''}`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            employeeId: user.employeeId,
            type: 'time-off',
            leaveType: leaveForm.leaveType,
            dateRange: `${leaveForm.from} to ${leaveForm.to}`,
            reason: leaveForm.reason.trim(),
            halfDay: isHalfDay,
          }),
        }
      );
      const json = await res.json().catch(() => ({}));

      if (res.ok && json?.success) {
        setLeaveMessage({ type: 'success', text: 'Leave request submitted. HR has been notified by email.' });
        setLeaveForm((prev) => ({ ...prev, reason: '' }));
        setTimeout(() => setLeaveOpen(false), 700);
      } else {
        setLeaveMessage({ type: 'error', text: json?.error || 'Failed to submit leave request.' });
      }
    } catch {
      setLeaveMessage({ type: 'error', text: 'Failed to submit leave request.' });
    } finally {
      setLeaveSubmitting(false);
    }
  };


  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/70 bg-white/70 p-6 backdrop-blur-md shadow-xl shadow-slate-100/50">
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-white">
              <span className="text-lg font-semibold">{String(employeeProfile?.name || 'U').slice(0, 1).toUpperCase()}</span>
            </div>
            <div className="min-w-0">
              <p className="text-sm text-slate-600">{greeting},</p>
              <p className="truncate text-2xl font-semibold tracking-tight text-slate-900">{employeeProfile?.name || user?.name}</p>
              <p className="mt-1 text-sm text-slate-500">Here is your pulse check for today.</p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  ID: {employeeProfile?.employeeId || '—'}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  {employeeProfile?.designation || 'Team Member'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200/70 bg-white/60 p-1 backdrop-blur-md">
              {['Available', 'In a Meeting', 'OOO'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setCurrentStatus(s)}
                  className={[
                    'rounded-xl px-3 py-2 text-xs font-semibold transition',
                    currentStatus === s ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900',
                  ].join(' ')}
                >
                  {s}
                </button>
              ))}
            </div>
            <div className="hidden items-center gap-2 text-xs text-slate-500 sm:flex">
              <Sparkles className="h-4 w-4" />
              <span>{currentStatus}</span>
            </div>
          </div>
        </div>

        {/* Quick actions */}
        <div className="relative mt-6 grid gap-3 sm:grid-cols-2">
          <QuickAction icon={Plane} label="Apply Leave" onClick={() => setLeaveOpen(true)} />
          <QuickAction icon={Headset} label="Company policy" onClick={() => {}} />
        </div>
      </div>

      {/* Bento */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* Attendance (tall) */}
        <BentoCard className="relative overflow-hidden lg:col-span-4 lg:row-span-2">
          <div className="relative p-5">
            <AttendanceHomeCard
              employeeId={user?.employeeId}
              selectedCompany={selectedCompany}
            />

            <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 shrink-0 text-slate-500" />
                    <p className="text-sm font-semibold text-slate-900">My team</p>
                  </div>
                  {departmentTeam?.department ? (
                    <p className="mt-0.5 truncate text-xs text-slate-500">{departmentTeam.department}</p>
                  ) : null}
                </div>
                <Badge className="shrink-0 bg-slate-50 text-slate-700">
                  {loadingDepartmentTeam
                    ? 'Loading…'
                    : departmentTeamMembers.length > 0
                      ? [
                          `${deptPresentCount} P`,
                          deptWfhCount > 0 ? `${deptWfhCount} WFH` : null,
                          deptLeaveCount > 0 ? `${deptLeaveCount} L` : null,
                          `${deptAbsentCount} A`,
                        ]
                          .filter(Boolean)
                          .join(' · ')
                      : '—'}
                </Badge>
              </div>

              <div className="mt-3 max-h-52 space-y-1.5 overflow-y-auto">
                {loadingDepartmentTeam ? (
                  <p className="text-xs text-slate-500">Loading team…</p>
                ) : departmentTeamMembers.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    {departmentTeam?.summary || 'No colleagues in your department yet.'}
                  </p>
                ) : (
                  departmentTeamMembers.map((member) => {
                    const statusCode = String(
                      member.statusCode ||
                        (member.attendanceStatus === 'wfh'
                          ? 'WFH'
                          : member.attendanceStatus === 'on-leave'
                            ? 'L'
                            : member.attendanceStatus === 'present'
                              ? 'P'
                              : 'A')
                    ).toUpperCase();
                    const statusMeta =
                      statusCode === 'WFH'
                        ? { label: 'Work From Home', className: 'bg-sky-100 text-sky-800 min-w-[2.25rem] px-1.5' }
                        : statusCode === 'L' || statusCode === 'HD' || statusCode === 'SL'
                          ? { label: 'On Leave', className: 'bg-amber-100 text-amber-800 w-7' }
                          : statusCode === 'P'
                            ? { label: 'Present', className: 'bg-emerald-100 text-emerald-800 w-7' }
                            : { label: 'Absent', className: 'bg-rose-100 text-rose-800 w-7' };
                    return (
                      <div
                        key={member.employeeId}
                        className={[
                          'flex items-center gap-2 rounded-xl border px-2.5 py-2',
                          member.isSelf ? 'border-purple-200 bg-purple-50/40' : 'border-slate-100 bg-slate-50/50',
                        ].join(' ')}
                      >
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700">
                          {String(member.name || '?').charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-slate-900">
                            {member.name}
                            {member.isSelf ? (
                              <span className="ml-1 font-normal text-slate-500">(You)</span>
                            ) : null}
                          </p>
                        </div>
                        <span
                          className={[
                            'inline-flex h-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold',
                            statusMeta.className,
                          ].join(' ')}
                          title={statusMeta.label}
                        >
                          {statusCode === 'HD' || statusCode === 'SL' ? 'L' : statusCode}
                        </span>
                        {isDeptManager ? (
                          <span className="w-16 shrink-0 text-right text-[11px] font-medium text-slate-600">
                            {shiftClockLabel(member.checkInTime || '—')}
                          </span>
                        ) : null}
                      </div>
                    );
                  })
                )}
              </div>

            </div>
          </div>
        </BentoCard>

        {/* Work schedule */}
        <BentoCard className="lg:col-span-8">
          <div className="p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">Work schedule</p>
                <p className="text-sm text-slate-500">This week at a glance</p>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Bell className="h-4 w-4" />
                <span>{loadingData ? 'Syncing…' : 'Up to date'}</span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-2">
              {loadingWeekly ? (
                <div className="col-span-7 text-sm text-slate-500">Loading week…</div>
              ) : (
                (weeklyAttendance.length ? weeklyAttendance : Array.from({ length: 7 }).map((_, idx) => ({ day: '', status: '—', date: `_${idx}` }))).map((d) => {
                  const status = String(d.status || '—');
                  const todayName = new Date().toLocaleDateString([], { weekday: 'short' });
                  const isToday = (d.day || '').toLowerCase() === todayName.toLowerCase();

                  const pill =
                    status === 'Present'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                      : status === 'Weekend'
                        ? 'bg-slate-50 text-slate-600 border-slate-200'
                        : status === 'Absent'
                          ? 'bg-rose-50 text-rose-700 border-rose-100'
                          : 'bg-white text-slate-500 border-slate-200';

                  return (
                    <div
                      key={d.date}
                      className={[
                        'rounded-2xl border bg-white p-3 transition',
                        isToday ? 'border-purple-300 shadow-[0_0_0_3px_rgba(168,85,247,0.16)]' : 'border-slate-200',
                      ].join(' ')}
                    >
                      <p className="text-xs font-semibold text-slate-700">{d.day || '—'}</p>
                      <p className={`mt-2 inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold ${pill}`}>
                        {status}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </BentoCard>

        {/* Announcements (wide) */}
        <BentoCard className="lg:col-span-8">
          <div className="p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">Company announcements</p>
                <p className="text-sm text-slate-500">What’s new today</p>
              </div>
              <Badge className="bg-purple-50 text-purple-700">New</Badge>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {(announcements || []).slice(0, 4).map((a) => (
                <div key={a.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Megaphone className="h-3.5 w-3.5" />
                    <span>{a.date}</span>
                    <span>•</span>
                    <span className="capitalize">{a.type}</span>
                    <span className="ml-auto inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      New
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-slate-900">{a.title}</p>
                  <p className="text-xs text-slate-500">{a.audience}</p>
                </div>
              ))}
              {(!announcements || announcements.length === 0) && (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                  No announcements yet.
                </div>
              )}
            </div>
          </div>
        </BentoCard>

        {/* Right column widgets */}
        <div className="grid gap-6 lg:col-span-4">
          <BentoCard>
            <div className="p-5">
              <p className="text-sm font-semibold text-slate-900">Task snapshot</p>
              <p className="text-sm text-slate-500">Pending items</p>
              <button
                type="button"
                onClick={() => router.push('/employee-portal/requests')}
                className="mt-4 w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left transition hover:bg-slate-100"
              >
                <p className="text-xs text-slate-500">Pending requests</p>
                <p className="mt-1 text-3xl font-semibold text-slate-900">{quickStats.pendingRequests}</p>
                <p className="text-xs text-slate-500">Awaiting approvals</p>
              </button>
            </div>
          </BentoCard>

          <BentoCard>
            <div className="p-5">
              <p className="text-sm font-semibold text-slate-900">Mood tracker</p>
              <p className="text-sm text-slate-500">How are you feeling today?</p>
              <div className="mt-4 grid grid-cols-5 gap-2">
                {[
                  { v: 1, label: '😞' },
                  { v: 2, label: '😐' },
                  { v: 3, label: '🙂' },
                  { v: 4, label: '😄' },
                  { v: 5, label: '🔥' },
                ].map((m) => (
                  <button
                    key={m.v}
                    type="button"
                    onClick={() => setMood(m.v)}
                    className={[
                      'flex h-12 items-center justify-center rounded-2xl border text-lg transition',
                      mood === m.v ? 'border-purple-300 bg-purple-50' : 'border-slate-200 bg-white hover:bg-slate-50',
                    ].join(' ')}
                    aria-label={`Mood ${m.v}`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              {mood ? <p className="mt-3 text-xs text-slate-500">Saved for today.</p> : null}
            </div>
          </BentoCard>

          <BentoCard>
            <div className="p-5">
              <p className="text-sm font-semibold text-slate-900">Upcoming holidays & events</p>
              <p className="text-sm text-slate-500">Next up</p>
              <div className="mt-4 space-y-2">
                {(events || []).slice(0, 4).map((e, idx) => (
                  <div key={e.id || idx} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{e.title || e.name || 'Event'}</p>
                      <p className="text-xs text-slate-500">{e.date || e.when || '—'}</p>
                    </div>
                    <Badge className="bg-slate-50 text-slate-700">{e.type || 'Info'}</Badge>
                  </div>
                ))}
                {(!events || events.length === 0) && (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                    No events configured yet.
                  </div>
                )}
              </div>
            </div>
          </BentoCard>

          <BentoCard>
            <div className="p-5">
              <p className="text-sm font-semibold text-slate-900">Performance snapshot</p>
              <p className="text-sm text-slate-500">{performance?.label || 'Monthly goals'}</p>
              <div className="mt-4">
                <ProgressBar value={Number.isFinite(performancePct) ? performancePct : 0} />
                <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                  <span>{Number.isFinite(performancePct) ? `${Math.round(performancePct)}%` : '—'}</span>
                  <span>{performance?.meta || 'Keep going'}</span>
                </div>
              </div>
            </div>
          </BentoCard>
        </div>
      </section>

      {showTimeLogStrip ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-slate-900">Time Log reminder</p>
            <Badge className="bg-amber-50 text-amber-700">{timeLogPendingCount} pending</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">Please complete your time logs for today.</p>
        </div>
      ) : null}

      {leaveOpen ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <button
            type="button"
            className="absolute inset-0 bg-slate-950/30 backdrop-blur-sm"
            aria-label="Close"
            onClick={() => setLeaveOpen(false)}
          />
          <div className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
              <div>
                <p className="text-lg font-semibold text-slate-900">Leave request</p>
                <p className="text-sm text-slate-500">Submit time-off for approval.</p>
              </div>
              <Button variant="outline" className="rounded-2xl" onClick={() => setLeaveOpen(false)}>
                Close
              </Button>
            </div>

            <div className="px-6 py-6">
              {leaveMessage ? (
                <div
                  className={[
                    'mb-4 rounded-2xl border px-4 py-3 text-sm',
                    leaveMessage.type === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-rose-200 bg-rose-50 text-rose-800',
                  ].join(' ')}
                >
                  {leaveMessage.text}
                </div>
              ) : null}

              <div className="grid gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Leave type</label>
                  <select
                    value={leaveForm.leaveType}
                    onChange={(e) => setLeaveForm((p) => ({ ...p, leaveType: e.target.value }))}
                    className="mt-2 h-11 w-full rounded-2xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-slate-400"
                  >
                    {['Leave', 'Work From Home'].map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600">Duration</label>
                  <select
                    value={leaveForm.leaveDuration}
                    onChange={(e) => {
                      const value = e.target.value;
                      setLeaveForm((p) => ({
                        ...p,
                        leaveDuration: value,
                        to: value === 'half' ? p.from : p.to,
                      }));
                    }}
                    className="mt-2 h-11 w-full rounded-2xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-slate-400"
                  >
                    <option value="full">Full day</option>
                    <option value="half">Half day (0.5)</option>
                  </select>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold text-slate-600">From</label>
                    <input
                      type="date"
                      value={leaveForm.from}
                      onChange={(e) => {
                        const from = e.target.value;
                        setLeaveForm((p) => ({
                          ...p,
                          from,
                          to: p.leaveDuration === 'half' ? from : p.to,
                        }));
                      }}
                      min={leaveWfhMinDateKey()}
                      max={leaveWfhMaxDateKey()}
                      className="mt-2 h-11 w-full rounded-2xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-slate-400"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">To</label>
                    <input
                      type="date"
                      value={leaveForm.to}
                      onChange={(e) => setLeaveForm((p) => ({ ...p, to: e.target.value }))}
                      min={leaveWfhMinDateKey()}
                      max={leaveWfhMaxDateKey()}
                      disabled={leaveForm.leaveDuration === 'half'}
                      className="mt-2 h-11 w-full rounded-2xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-slate-400 disabled:bg-slate-50 disabled:text-slate-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600">Reason</label>
                  <textarea
                    value={leaveForm.reason}
                    onChange={(e) => setLeaveForm((p) => ({ ...p, reason: e.target.value }))}
                    rows={4}
                    className="mt-2 w-full resize-none rounded-2xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-900 outline-none focus:border-slate-400"
                    placeholder="Add a short note for your manager"
                  />
                </div>

                <Button
                  onClick={submitLeaveRequest}
                  className="h-11 w-full rounded-2xl"
                  disabled={leaveSubmitting}
                >
                  {leaveSubmitting ? 'Submitting…' : 'Submit for approval'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default EmployeePortalHome;
