/**
 * Server-side HRMS dashboard aggregators (used by Next.js API routes only).
 * One employees fetch + parallel backend calls — same shapes as individual dashboard routes.
 */
import { API_BASE_URL } from '@/lib/utils/constants';

function yyyyMmDd(d) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function normalizeDept(v) {
  return String(v || '').trim().toLowerCase();
}

async function fetchJson(url, init = {}) {
  const res = await fetch(url, { cache: 'no-store', ...init }).catch(() => null);
  if (!res?.ok) return { res, json: null };
  const json = await res.json().catch(() => null);
  return { res, json };
}

function buildCommonParams({ companyId, company, department, date, payrollCompany }) {
  const p = new URLSearchParams();
  if (companyId) p.append('companyId', companyId);
  if (company) p.append('company', company);
  if (department && department !== 'all') p.append('department', department);
  if (date) p.append('date', date);
  if (payrollCompany && payrollCompany !== 'all') p.append('payrollCompany', payrollCompany);
  return p;
}

function computeMonthlyHeadcounts(employees, department, anchorDate) {
  const requestedDept = department && department !== 'all' ? normalizeDept(department) : null;
  const scoped = requestedDept
    ? employees.filter((e) => normalizeDept(e.department || 'General') === requestedDept)
    : employees;

  const parseDate = (v) => {
    if (!v) return null;
    const d = v instanceof Date ? v : new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  };
  const endOfMonth = (d) => new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
  const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);

  const today = anchorDate ? new Date(`${anchorDate}T00:00:00`) : new Date();
  const out = [];
  for (let i = 11; i >= 0; i--) {
    const monthDate = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const monthStart = startOfMonth(monthDate);
    const monthEnd = endOfMonth(monthDate);
    const joined = scoped.filter((emp) => {
      const joinDate = parseDate(emp.joiningDate || emp.createdAt);
      return joinDate && joinDate >= monthStart && joinDate <= monthEnd;
    }).length;
    const resigned = scoped.filter((emp) => {
      const exit = parseDate(emp.exitDate);
      return exit && exit >= monthStart && exit <= monthEnd;
    }).length;
    const total = scoped.filter((emp) => {
      const joinDate = parseDate(emp.joiningDate || emp.createdAt);
      if (!joinDate || joinDate > monthEnd) return false;
      const exit = parseDate(emp.exitDate);
      if (exit && exit <= monthEnd) return false;
      return true;
    }).length;
    out.push({
      month: monthDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
      total,
      joined,
      resigned,
    });
  }
  return out;
}

function complianceReminders() {
  const today = new Date();
  return [
    { id: 'tax-filing', title: 'Tax Filing Due', daysRemaining: 5, dueDate: yyyyMmDd(new Date(today.getTime() + 5 * 86400000)), color: 'red' },
    { id: 'payroll-processing', title: 'Payroll Processing', daysRemaining: 3, dueDate: yyyyMmDd(new Date(today.getTime() + 3 * 86400000)), color: 'amber' },
    { id: 'quarterly-review', title: 'Quarterly Review', daysRemaining: 10, dueDate: yyyyMmDd(new Date(today.getTime() + 10 * 86400000)), color: 'blue' },
  ];
}

function buildRecentActivities(records, department, today) {
  const deptKey = department && department !== 'all' ? normalizeDept(department) : null;
  const isHm = (v) => typeof v === 'string' && /^\d{1,2}:\d{2}$/.test(v.trim());
  const hmToIso = (day, hm) => {
    if (!day || !hm || !isHm(hm)) return null;
    const [h, m] = hm.trim().split(':').map(Number);
    return `${day}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
  };
  if (!Array.isArray(records)) return [];
  return records
    .filter((r) => r && (r.status === 'present' || r.status === 'Present'))
    .filter((r) => !deptKey || normalizeDept(r.department || 'General') === deptKey)
    .slice(0, 12)
    .map((r) => ({
      id: `checkin-${r.id || r.biometricId}-${today}`,
      type: 'Check-in',
      title: `${r.employeeName || 'Employee'} checked in`,
      time: r.timeIn || r.checkInTime || '',
      timestamp: hmToIso(r.date || today, r.timeIn) || r.checkInTime || new Date().toISOString(),
      department: r.department || 'General',
    }));
}

function buildCommandCenter({ employees, byDepartment, trends, department, totalEmployees }) {
  const normalizeDeptLabel = (v) => String(v || '').trim();
  const deptCounts = new Map();
  for (const e of employees) {
    const dept = normalizeDeptLabel(e?.department) || 'General';
    deptCounts.set(dept, (deptCounts.get(dept) || 0) + 1);
  }
  const allDepartments = Array.from(deptCounts.entries())
    .map(([departmentName, count]) => ({ department: departmentName, count }))
    .sort((a, b) => b.count - a.count || a.department.localeCompare(b.department));

  const requestedDept = normalizeDeptLabel(department);
  const effectiveDepartments =
    requestedDept && requestedDept.toLowerCase() !== 'all'
      ? allDepartments.filter((d) => d.department.toLowerCase() === requestedDept.toLowerCase())
      : allDepartments;

  const distributionTotal = effectiveDepartments.reduce((s, d) => s + d.count, 0) || 0;
  const departmentDistribution = effectiveDepartments.map((d) => ({
    ...d,
    percentage: distributionTotal ? Math.round((d.count / distributionTotal) * 1000) / 10 : 0,
  }));

  const perDeptStats = effectiveDepartments.slice(0, 30).map(({ department: deptName, count }) => {
    const k = normalizeDeptLabel(deptName);
    const s = byDepartment && byDepartment[k] ? byDepartment[k] : null;
    return {
      department: deptName,
      total: s?.totalEmployees ?? count ?? 0,
      onSite: s?.presentToday ?? 0,
      wfh: s?.onWFHToday ?? 0,
      onLeave: s?.onLeaveToday ?? 0,
      absent: s?.absentToday ?? 0,
    };
  });

  const attendanceTrends = (Array.isArray(trends) ? trends : []).map((t) => ({
    date: t.date,
    present: t.presentToday ?? 0,
    absent: t.absentToday ?? 0,
    wfh: t.onWFHToday ?? 0,
    onLeave: t.onLeaveToday ?? 0,
    totalEmployees: t.totalEmployees ?? 0,
  }));

  return {
    meta: { department: requestedDept || 'all', totalEmployees },
    departmentDistribution,
    statusRatiosByDepartment: perDeptStats.sort((a, b) => b.total - a.total || a.department.localeCompare(b.department)),
    attendanceTrends,
  };
}

function buildCalendarFromEmployees(employees, department, calendarAnchor) {
  const today = calendarAnchor ? parseFlexibleDate(calendarAnchor) || new Date() : new Date();
  const currentMonth = today.getMonth();
  const currentYear = today.getFullYear();
  const requestedDept = department && department !== 'all' ? normalizeDept(department) : null;

  const birthdayCalendar = employees
    .filter((emp) => {
      const dob = parseFlexibleDate(emp.dateOfBirth);
      return dob && dob.getMonth() === currentMonth;
    })
    .filter((emp) => !requestedDept || normalizeDept(emp.department || 'General') === requestedDept)
    .map((emp) => {
      const dob = parseFlexibleDate(emp.dateOfBirth);
      if (!dob) return null;
      const birthdayThisYear = new Date(currentYear, dob.getMonth(), dob.getDate());
      return {
        id: emp._id || emp.id,
        name: emp.name || 'Unknown',
        department: emp.department || 'N/A',
        date: toYmdLocal(birthdayThisYear),
        dateOfBirth: emp.dateOfBirth,
      };
    })
    .filter(Boolean)
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  const workAnniversaryCalendar = employees
    .filter((emp) => {
      const join = parseFlexibleDate(emp.joiningDate);
      return join && join.getMonth() === currentMonth;
    })
    .filter((emp) => !requestedDept || normalizeDept(emp.department || 'General') === requestedDept)
    .map((emp) => {
      const joinDate = parseFlexibleDate(emp.joiningDate);
      if (!joinDate) return null;
      const anniversaryThisYear = new Date(currentYear, joinDate.getMonth(), joinDate.getDate());
      return {
        id: emp._id || emp.id,
        name: emp.name || 'Unknown',
        department: emp.department || 'N/A',
        date: toYmdLocal(anniversaryThisYear),
        years: currentYear - joinDate.getFullYear(),
        joiningDate: emp.joiningDate,
      };
    })
    .filter(Boolean)
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  return { birthdayCalendar, workAnniversaryCalendar };
}

export async function loadDashboardBundle({
  companyId,
  company,
  department,
  date,
  payrollCompany,
  statsEtag,
  calendarAnchor,
}) {
  const today = date || yyyyMmDd(new Date());
  const common = buildCommonParams({ companyId, company, department, date: today, payrollCompany });
  const qs = common.toString();

  const statsParams = new URLSearchParams(common);
  statsParams.set('date', today);
  const statsHeaders = {};
  if (statsEtag) statsHeaders['If-None-Match'] = statsEtag;

  const trendParams = new URLSearchParams(common);
  trendParams.set('endDate', today);
  trendParams.set('days', '7');

  const byDeptParams = new URLSearchParams(common);
  byDeptParams.set('date', today);

  const [
    statsResult,
    employeesResult,
    attendanceResult,
    byDeptResult,
    trendsResult,
    leavesUpcomingResult,
    interviewsResult,
  ] = await Promise.all([
    fetchJson(`${API_BASE_URL}/hrms/attendance/stats?${statsParams.toString()}`, { headers: statsHeaders }),
    fetchJson(`${API_BASE_URL}/admin-users${qs ? `?${qs}` : ''}`),
    fetchJson(`${API_BASE_URL}/hrms/attendance?date=${encodeURIComponent(today)}${qs ? `&${qs}` : ''}`),
    fetchJson(`${API_BASE_URL}/hrms/attendance/stats/by-department?${byDeptParams.toString()}`),
    fetchJson(`${API_BASE_URL}/hrms/attendance/stats/trends?${trendParams.toString()}`),
    fetchJson(
      `${API_BASE_URL}/hrms/attendance-requests?status=approved&type=time-off${qs ? `&${qs}` : ''}`
    ),
    fetchJson(`${API_BASE_URL}/hrms/recruitment/interviews?status=upcoming${qs ? `&${qs}` : ''}`),
  ]);

  const statsEtagOut = statsResult.res?.headers?.get('etag') || null;
  const statsUnchanged = statsResult.res?.status === 304;

  let stats = null;
  if (!statsUnchanged && statsResult.json?.success && statsResult.json?.data) {
    const d = statsResult.json.data;
    stats = {
      totalEmployees: d.totalEmployees || 0,
      activeEmployees: d.activeEmployees ?? d.totalEmployees ?? 0,
      presentToday: d.presentToday || 0,
      absentToday: d.absentToday || 0,
      onLeaveToday: d.onLeaveToday || 0,
      wfhToday: d.onWFHToday || 0,
      lateCheckIns: d.lateCheckIns || 0,
      leaveApprovals: d.leaveApprovals || 0,
      todayAttendance: d.presentToday || 0,
      pendingLeaves: d.leaveApprovals || 0,
      upcomingBirthdays: 0,
    };
  }

  const employees = employeesResult.json?.success && Array.isArray(employeesResult.json?.users)
    ? employeesResult.json.users
    : Array.isArray(employeesResult.json) ? employeesResult.json : [];

  const attendanceRecords =
    attendanceResult.json?.success && attendanceResult.json?.data?.records
      ? attendanceResult.json.data.records
      : attendanceResult.json?.data?.records || [];

  const monthlyHeadcounts = computeMonthlyHeadcounts(employees, department, today);
  const recentActivities = buildRecentActivities(attendanceRecords, department, today);

  const upcomingEvents = [];
  const interviews = interviewsResult.json?.success
    ? interviewsResult.json.interviews || interviewsResult.json.data || []
    : [];
  if (Array.isArray(interviews)) {
    for (const interview of interviews.slice(0, 10)) {
      upcomingEvents.push({
        id: `interview-${interview._id || interview.id}`,
        type: 'Interview',
        title: `Interview - ${interview.position || interview.jobTitle || 'Position'}`,
        date: interview.date || interview.scheduledDate || today,
        time: interview.time || interview.scheduledTime || '10:00 AM',
      });
    }
  }

  const upcomingLeavesAndFestivals = [];
  const leaveRequests =
    leavesUpcomingResult.json?.success && leavesUpcomingResult.json?.data?.requests
      ? leavesUpcomingResult.json.data.requests
      : [];
  if (Array.isArray(leaveRequests)) {
    const deptKey = department && department !== 'all' ? normalizeDept(department) : null;
    for (const leave of leaveRequests.slice(0, 15)) {
      if (deptKey && normalizeDept(leave.department || 'General') !== deptKey) continue;
      upcomingLeavesAndFestivals.push({
        id: `leave-${leave._id || leave.id}`,
        type: 'Leave',
        title: `${leave.employeeName || leave.employeeId || 'Employee'} - ${leave.leaveType || leave.type || 'Leave'}`,
        date: leave.dateRange || leave.startDate || leave.from || today,
      });
    }
  }

  const calendar = buildCalendarFromEmployees(
    employees,
    department,
    calendarAnchor || `${today.substring(0, 7)}-01`
  );

  const isHm = (v) => typeof v === 'string' && /^\d{1,2}:\d{2}$/.test(v.trim());
  const hmToIso = (day, hm) => {
    if (!day || !hm || !isHm(hm)) return null;
    const [h, m] = hm.trim().split(':').map(Number);
    return `${day}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
  };
  const deptKey = department && department !== 'all' ? normalizeDept(department) : null;
  const checkIns = (Array.isArray(attendanceRecords) ? attendanceRecords : [])
    .filter((r) => r && (r.status === 'present' || r.status === 'Present'))
    .filter((r) => !deptKey || normalizeDept(r.department || 'General') === deptKey)
    .map((r) => ({
      employeeId: r.biometricId || r.employeeId || r.id,
      employeeName: r.employeeName || r.name || 'Unknown',
      department: r.department || 'General',
      checkInTime: isHm(r.timeIn) ? hmToIso(r.date || today, r.timeIn) : (r.timeIn || r.checkInTime || null),
      checkOutTime: isHm(r.timeOut) ? hmToIso(r.date || today, r.timeOut) : (r.timeOut || r.checkOutTime || null),
      status: 'checked-in',
      date: r.date || today,
    }));

  const byDepartment = byDeptResult.json?.success ? byDeptResult.json.data?.byDepartment : null;
  const trends = trendsResult.json?.success ? trendsResult.json.data?.trends : [];
  const commandCenter = buildCommandCenter({
    employees,
    byDepartment,
    trends,
    department,
    totalEmployees: employees.length,
  });

  return {
    statsUnchanged,
    statsEtag: statsEtagOut,
    stats,
    dashboardData: {
      monthlyHeadcounts,
      recentActivities,
      upcomingEvents,
      upcomingLeavesAndFestivals,
      complianceReminders: complianceReminders(),
      birthdayCalendar: calendar.birthdayCalendar,
      workAnniversaryCalendar: calendar.workAnniversaryCalendar,
    },
    commandCenter,
    checkIns: {
      date: today,
      totalCheckedIn: checkIns.length,
      totalCheckedOut: checkIns.filter((c) => !!c.checkOutTime).length,
      checkIns,
    },
  };
}

function parseFlexibleDate(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const str = String(value).trim();
  if (!str) return null;
  const iso = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/);
  if (iso) {
    const dt = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  const dmy = str.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
  if (dmy) {
    const dt = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  const dt = new Date(str);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function toYmdLocal(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export async function loadCalendarBundle({ companyId, company, department, date, payrollCompany }) {
  const common = buildCommonParams({ companyId, company, department, date, payrollCompany });
  const qs = common.toString();
  const { json } = await fetchJson(`${API_BASE_URL}/admin-users${qs ? `?${qs}` : ''}`);
  const employees = json?.success && Array.isArray(json?.users) ? json.users : Array.isArray(json) ? json : [];
  return buildCalendarFromEmployees(employees, department, date);
}
