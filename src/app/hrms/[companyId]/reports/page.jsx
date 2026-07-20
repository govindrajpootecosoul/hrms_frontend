'use client';

import { useCallback, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import * as XLSX from 'xlsx';
import {
  FileText,
  Download,
  Mail,
  Settings,
  Users,
  Calendar,
  FileCheck,
  TrendingUp,
  UserCheck,
  Building2,
  Shield,
  Clock,
  ClipboardList,
  Briefcase,
  FileSpreadsheet,
} from 'lucide-react';
import Card from '@/components/common/Card';
import Button from '@/components/common/Button';
import Modal from '@/components/common/Modal';
import Input from '@/components/common/Input';
import { useCompany } from '@/lib/context/CompanyContext';
import { useToast } from '@/components/common/Toast';
import { API_BASE_URL } from '@/lib/utils/constants';

const reportTypes = [
  {
    id: 'birthday',
    name: 'Birthday Report',
    description: 'List of employees with upcoming birthdays',
    icon: Calendar,
    gradient: 'from-pink-600 via-rose-600 to-pink-700',
    shadow: 'shadow-pink-500/30',
  },
  {
    id: 'contact',
    name: 'Contact Directory',
    description: 'Employee contact information directory',
    icon: Users,
    gradient: 'from-blue-600 via-indigo-600 to-blue-700',
    shadow: 'shadow-blue-500/30',
  },
  {
    id: 'id-card',
    name: 'ID Card Directory',
    description: 'Employee ID card information',
    icon: UserCheck,
    gradient: 'from-purple-600 via-violet-600 to-purple-700',
    shadow: 'shadow-purple-500/30',
  },
  {
    id: 'department',
    name: 'Department Report',
    description: 'Department-wise employee distribution',
    icon: Building2,
    gradient: 'from-emerald-600 via-teal-600 to-emerald-700',
    shadow: 'shadow-emerald-500/30',
  },
  {
    id: 'insurance',
    name: 'Insurance Report',
    description: 'Employee insurance and health benefits',
    icon: Shield,
    gradient: 'from-cyan-600 via-blue-600 to-cyan-700',
    shadow: 'shadow-cyan-500/30',
  },
  {
    id: 'all-employee',
    name: 'All Employee Data Report',
    description: 'Complete employee master data',
    icon: FileText,
    gradient: 'from-orange-600 via-amber-600 to-orange-700',
    shadow: 'shadow-orange-500/30',
  },
  {
    id: 'attendance',
    name: 'Attendance Report',
    description: 'Daily and monthly attendance records',
    icon: Clock,
    gradient: 'from-yellow-600 via-amber-600 to-yellow-700',
    shadow: 'shadow-yellow-500/30',
  },
  {
    id: 'tenure',
    name: 'Tenure Report',
    description: 'Employee tenure and service period',
    icon: TrendingUp,
    gradient: 'from-green-600 via-emerald-600 to-green-700',
    shadow: 'shadow-green-500/30',
  },
  {
    id: 'candidate-interview',
    name: 'Candidate Interview Report',
    description: 'Interview and recruitment statistics',
    icon: Briefcase,
    gradient: 'from-indigo-600 via-purple-600 to-indigo-700',
    shadow: 'shadow-indigo-500/30',
  },
  {
    id: 'office-policy',
    name: 'Office Policy Report',
    description: 'Company policies and acknowledgments',
    icon: ClipboardList,
    gradient: 'from-red-600 via-rose-600 to-red-700',
    shadow: 'shadow-red-500/30',
  },
  {
    id: 'new-joining',
    name: 'New Joining Form Report',
    description: 'New employee joining forms and data',
    icon: FileCheck,
    gradient: 'from-teal-600 via-cyan-600 to-teal-700',
    shadow: 'shadow-teal-500/30',
  },
];

function formatDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
}

function ymdLocal(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function calcTenure(joiningDate) {
  if (!joiningDate) return '-';
  const start = new Date(joiningDate);
  if (Number.isNaN(start.getTime())) return '-';
  const now = new Date();
  let years = now.getFullYear() - start.getFullYear();
  let months = now.getMonth() - start.getMonth();
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years > 0 && months > 0) return `${years}y ${months}m`;
  if (years > 0) return `${years} year${years > 1 ? 's' : ''}`;
  if (months > 0) return `${months} month${months > 1 ? 's' : ''}`;
  return 'Less than a month';
}

function downloadExcel(rows, sheetName, fileName) {
  const data = Array.isArray(rows) && rows.length ? rows : [{ Info: 'No records found' }];
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}

function downloadPdfPrint(rows, title) {
  const data = Array.isArray(rows) && rows.length ? rows : [{ Info: 'No records found' }];
  const keys = Object.keys(data[0] || { Info: '' });
  const header = keys.map((k) => `<th style="border:1px solid #ccc;padding:6px;background:#f1f5f9;text-align:left">${k}</th>`).join('');
  const body = data
    .map(
      (row) =>
        `<tr>${keys
          .map((k) => `<td style="border:1px solid #ddd;padding:6px">${row[k] ?? ''}</td>`)
          .join('')}</tr>`
    )
    .join('');
  const html = `<!DOCTYPE html><html><head><title>${title}</title>
    <style>body{font-family:Arial,sans-serif;padding:24px} h1{font-size:18px} table{border-collapse:collapse;width:100%;font-size:12px}</style>
    </head><body>
    <h1>${title}</h1>
    <p>Generated: ${new Date().toLocaleString('en-IN')}</p>
    <table><thead><tr>${header}</tr></thead><tbody>${body}</tbody></table>
    <script>window.onload=function(){window.print();}</script>
    </body></html>`;
  const w = window.open('', '_blank');
  if (!w) throw new Error('Popup blocked. Allow popups to download PDF.');
  w.document.write(html);
  w.document.close();
}

export default function ReportsPage() {
  const params = useParams();
  const companyId = params?.companyId;
  const { currentCompany } = useCompany();
  const toast = useToast?.() || { error: () => {}, success: () => {}, info: () => {} };

  const [selectedReport, setSelectedReport] = useState(null);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);
  const [reportConfig, setReportConfig] = useState({
    dateRange: 'last-month',
    startDate: '',
    endDate: '',
    department: 'all',
    status: 'all',
    format: 'xlsx',
  });

  const getCompanyName = useCallback(() => {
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
  }, [currentCompany, companyId]);

  const fetchEmployees = useCallback(async () => {
    const company = getCompanyName();
    if (!company) throw new Error('Company is required');
    let apiUrl = `${API_BASE_URL}/admin-users?company=${encodeURIComponent(company)}`;
    if (String(company).toLowerCase() === 'thrive' && typeof window !== 'undefined') {
      const pc = sessionStorage.getItem('hrms_payroll_company');
      if (pc && pc !== 'all') apiUrl += `&payrollCompany=${encodeURIComponent(pc)}`;
    }
    const res = await fetch(apiUrl);
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) throw new Error(json?.error || 'Failed to load employees');
    return Array.isArray(json.users) ? json.users : [];
  }, [getCompanyName]);

  const fetchAttendance = useCallback(
    async (dateStr) => {
      const company = getCompanyName();
      if (!company) throw new Error('Company is required');
      const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
      const qs = new URLSearchParams({ company, date: dateStr });
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      headers['x-company'] = company;
      const res = await fetch(`/api/portals/hrms/attendance?${qs}`, { headers });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Failed to load attendance');
      return json.data?.records || json.data?.attendance || [];
    },
    [getCompanyName]
  );

  const fetchInterviews = useCallback(async () => {
    const company = getCompanyName();
    if (!company) throw new Error('Company is required');
    const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
    const qs = new URLSearchParams({ company });
    const headers = { 'x-company': company };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`/api/portals/hrms/recruitment/interviews?${qs}`, { headers });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      // fallback empty — some tenants may not have interviews
      return [];
    }
    return json.data?.interviews || json.data || [];
  }, [getCompanyName]);

  const buildReportRows = useCallback(
    async (reportId) => {
      if (reportId === 'attendance') {
        const dateStr = reportConfig.startDate || ymdLocal();
        const records = await fetchAttendance(dateStr);
        return records.map((r) => ({
          Date: r.date || dateStr,
          'Employee Name': r.employeeName || r.name || '',
          'Employee Code': r.biometricId || r.emp_code || r.employeeId || '',
          Department: r.department || '',
          'Check In': r.timeIn || r.checkInTime || '',
          'Check Out': r.timeOut || r.checkOutTime || '',
          Status: r.status || '',
          Source: r.source || r.checkInType || '',
        }));
      }

      if (reportId === 'candidate-interview') {
        const interviews = await fetchInterviews();
        if (!interviews.length) {
          const company = getCompanyName();
          const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
          const qs = new URLSearchParams({ company });
          const headers = { 'x-company': company };
          if (token) headers.Authorization = `Bearer ${token}`;
          const res = await fetch(`/api/portals/hrms/recruitment/candidates?${qs}`, { headers });
          const json = await res.json().catch(() => null);
          const candidates = json?.data?.candidates || json?.data || [];
          return (Array.isArray(candidates) ? candidates : []).map((c) => ({
            Name: c.name || c.candidateName || '',
            Email: c.email || '',
            Phone: c.phone || c.mobile || '',
            Position: c.position || c.role || c.jobTitle || '',
            Status: c.status || c.stage || '',
            Recruiter: c.recruiter || c.recruiterName || '',
            'Created At': formatDate(c.createdAt || c.submittedAt),
          }));
        }
        return interviews.map((i) => ({
          Candidate: i.candidateName || i.name || '',
          Position: i.position || i.role || '',
          Interviewer: i.interviewer || i.interviewerName || '',
          Date: formatDate(i.date || i.interviewDate || i.scheduledAt),
          Status: i.status || '',
          Mode: i.mode || i.type || '',
          Feedback: i.feedback || '',
        }));
      }

      if (reportId === 'office-policy') {
        return [
          {
            Info: 'Office policy acknowledgment data is not stored in a dedicated collection yet.',
            Note: 'Export will be available when policy tracking is enabled.',
          },
        ];
      }

      const users = await fetchEmployees();
      const activeUsers = users.filter((u) => u.isActive !== false && u.active !== false);

      const filterByDept = (list) => {
        if (!reportConfig.department || reportConfig.department === 'all') return list;
        return list.filter(
          (u) => String(u.department || '').toLowerCase() === String(reportConfig.department).toLowerCase()
        );
      };

      const list = filterByDept(activeUsers);

      switch (reportId) {
        case 'birthday': {
          const month = new Date().getMonth();
          const withDob = list
            .map((u) => ({
              'Employee Name': u.name || '',
              'Employee ID': u.employeeId || '',
              Department: u.department || '',
              'Date of Birth': formatDate(u.dateOfBirth),
              Email: u.email || '',
              Phone: u.phone || u.mobile || '',
            }))
            .filter((r) => r['Date of Birth']);
          // Prefer current-month birthdays first, then all with DOB
          const thisMonth = withDob.filter((r) => {
            const d = list.find((u) => (u.name || '') === r['Employee Name'])?.dateOfBirth;
            if (!d) return false;
            return new Date(d).getMonth() === month;
          });
          return thisMonth.length ? thisMonth : withDob;
        }
        case 'contact':
          return list.map((u) => ({
            'Employee Name': u.name || '',
            'Employee ID': u.employeeId || '',
            Email: u.email || '',
            Phone: u.phone || u.mobile || '',
            Department: u.department || '',
            Designation: u.jobTitle || u.designation || '',
            Location: u.location || '',
          }));
        case 'id-card':
          return list.map((u) => ({
            'Employee Name': u.name || '',
            'Employee ID': u.employeeId || '',
            'Emp Code': u.emp_code || '',
            'Card No': u.card_no || '',
            Department: u.department || '',
            Designation: u.jobTitle || u.designation || '',
            Company: u.company || '',
          }));
        case 'department': {
          const counts = new Map();
          list.forEach((u) => {
            const d = u.department || 'Unassigned';
            counts.set(d, (counts.get(d) || 0) + 1);
          });
          const summary = Array.from(counts.entries()).map(([Department, Count]) => ({
            Department,
            'Employee Count': Count,
          }));
          return summary.length ? summary : [{ Department: '—', 'Employee Count': 0 }];
        }
        case 'insurance':
          return list.map((u) => ({
            'Employee Name': u.name || '',
            'Employee ID': u.employeeId || '',
            Department: u.department || '',
            'Blood Group': u.bloodGroup || '',
            'Date of Birth': formatDate(u.dateOfBirth),
            Gender: u.gender || '',
            Email: u.email || '',
            Phone: u.phone || u.mobile || '',
          }));
        case 'all-employee':
          return list.map((u) => ({
            Name: u.name || '',
            'Employee ID': u.employeeId || '',
            'Emp Code': u.emp_code || '',
            Email: u.email || '',
            Phone: u.phone || u.mobile || '',
            Department: u.department || '',
            Designation: u.jobTitle || u.designation || '',
            Location: u.location || '',
            'Joining Date': formatDate(u.joiningDate),
            'Date of Birth': formatDate(u.dateOfBirth),
            Gender: u.gender || '',
            'Blood Group': u.bloodGroup || '',
            'Payroll Company': u.payrollCompany || '',
            Status: u.isActive === false || u.active === false ? 'Inactive' : 'Active',
          }));
        case 'tenure':
          return list.map((u) => ({
            'Employee Name': u.name || '',
            'Employee ID': u.employeeId || '',
            Department: u.department || '',
            'Joining Date': formatDate(u.joiningDate || u.createdAt),
            Tenure: calcTenure(u.joiningDate || u.createdAt),
            Status: u.isActive === false || u.active === false ? 'Inactive' : 'Active',
          }));
        case 'new-joining': {
          const cutoff = new Date();
          cutoff.setDate(cutoff.getDate() - 90);
          return list
            .filter((u) => {
              const jd = u.joiningDate || u.createdAt;
              if (!jd) return false;
              const d = new Date(jd);
              return !Number.isNaN(d.getTime()) && d >= cutoff;
            })
            .map((u) => ({
              'Employee Name': u.name || '',
              'Employee ID': u.employeeId || '',
              Email: u.email || '',
              Department: u.department || '',
              Designation: u.jobTitle || u.designation || '',
              'Joining Date': formatDate(u.joiningDate || u.createdAt),
              Location: u.location || '',
            }));
        }
        default:
          throw new Error('Unknown report type');
      }
    },
    [fetchEmployees, fetchAttendance, fetchInterviews, getCompanyName, reportConfig]
  );

  const runDownload = useCallback(
    async (reportId, format) => {
      const report = reportTypes.find((r) => r.id === reportId);
      if (!report) return;
      setDownloadingId(`${reportId}-${format}`);
      try {
        const rows = await buildReportRows(reportId);
        const stamp = ymdLocal();
        const base = `${report.name.replace(/\s+/g, '_')}_${stamp}`;
        if (format === 'xlsx') {
          downloadExcel(rows, report.name, `${base}.xlsx`);
        } else {
          downloadPdfPrint(rows, report.name);
        }
        toast.success(`${report.name} ready (${format.toUpperCase()})`);
      } catch (e) {
        toast.error(e.message || 'Download failed');
      } finally {
        setDownloadingId(null);
      }
    },
    [buildReportRows, toast]
  );

  const handleDownload = (reportId, format) => {
    runDownload(reportId, format);
  };

  const handleSend = () => {
    toast.info('Email send is not configured yet. Please download the report and share manually.');
  };

  const handleConfigure = (reportId) => {
    setSelectedReport(reportId);
    setIsConfigModalOpen(true);
  };

  const handleGenerateReport = async () => {
    if (!selectedReport) return;
    await runDownload(selectedReport, reportConfig.format || 'xlsx');
    setIsConfigModalOpen(false);
  };

  const kpiCards = useMemo(
    () => [
      {
        title: 'Available Report Types',
        value: reportTypes.length,
        icon: FileText,
        gradient: 'from-blue-600 via-indigo-600 to-blue-700',
        shadow: 'shadow-blue-500/30',
      },
      {
        title: 'Export Formats',
        value: 'Excel + PDF',
        icon: Download,
        gradient: 'from-green-600 via-emerald-600 to-green-700',
        shadow: 'shadow-green-500/30',
      },
      {
        title: 'Data Source',
        value: 'Live HRMS',
        icon: FileCheck,
        gradient: 'from-purple-600 via-violet-600 to-purple-700',
        shadow: 'shadow-purple-500/30',
      },
      {
        title: 'Company',
        value: getCompanyName() || '—',
        icon: Calendar,
        gradient: 'from-orange-600 via-amber-600 to-orange-700',
        shadow: 'shadow-orange-500/30',
      },
    ],
    [getCompanyName]
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        {kpiCards.map((kpi, index) => {
          const Icon = kpi.icon;
          return (
            <div
              key={index}
              className={`relative overflow-hidden rounded-xl bg-gradient-to-br ${kpi.gradient} ${kpi.shadow} shadow-xl transition-all duration-300 hover:scale-[1.02] hover:shadow-2xl`}
            >
              <div className={`absolute inset-0 bg-gradient-to-br ${kpi.gradient} opacity-100`} />
              <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent" />
              <div className="relative z-10 p-4 lg:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="bg-white/20 p-2.5 rounded-lg backdrop-blur-sm flex-shrink-0 shadow-lg">
                    <Icon className="h-5 w-5 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-semibold text-white/90 mb-2 uppercase tracking-wide truncate">
                      {kpi.title}
                    </p>
                    <h3 className="text-2xl lg:text-3xl font-bold text-white leading-tight drop-shadow-sm truncate">
                      {kpi.value}
                    </h3>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="space-y-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Standard Reports</h2>
          <p className="text-sm text-slate-600 mt-1">
            Downloads use live employee / attendance / recruitment data. Excel saves a file; PDF opens a print view.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {reportTypes.map((report) => {
            const Icon = report.icon;
            const busyPdf = downloadingId === `${report.id}-pdf`;
            const busyXlsx = downloadingId === `${report.id}-xlsx`;
            return (
              <Card
                key={report.id}
                className="hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group border-2 p-0 overflow-hidden"
              >
                <div
                  className={`p-6 transition-all duration-300 rounded-lg group-hover:bg-gradient-to-br ${report.gradient} group-hover:bg-opacity-90`}
                >
                  <div className="flex items-start gap-4 mb-4">
                    <div
                      className={`p-3 rounded-lg bg-gradient-to-br ${report.gradient} ${report.shadow} shadow-lg group-hover:bg-white/20`}
                    >
                      <Icon className="h-6 w-6 text-white" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg mb-1 group-hover:text-white transition-colors">
                        {report.name}
                      </h3>
                      <p className="text-sm text-slate-600 group-hover:text-white/90 transition-colors">
                        {report.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 mt-4">
                    <Button
                      size="sm"
                      disabled={Boolean(downloadingId)}
                      onClick={() => handleDownload(report.id, 'pdf')}
                      className="flex-1 bg-transparent border border-neutral-300 text-neutral-700 hover:bg-neutral-50 group-hover:bg-white/20 group-hover:text-white group-hover:border-white/30"
                    >
                      <FileText className="mr-2 h-4 w-4" />
                      {busyPdf ? '…' : 'PDF'}
                    </Button>
                    <Button
                      size="sm"
                      disabled={Boolean(downloadingId)}
                      onClick={() => handleDownload(report.id, 'xlsx')}
                      className="flex-1 bg-transparent border border-neutral-300 text-neutral-700 hover:bg-neutral-50 group-hover:bg-white/20 group-hover:text-white group-hover:border-white/30"
                    >
                      <FileSpreadsheet className="mr-2 h-4 w-4" />
                      {busyXlsx ? '…' : 'Excel'}
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => handleSend(report.id)}
                      className="flex-1 bg-transparent border border-neutral-300 text-neutral-700 hover:bg-neutral-50 group-hover:bg-white/20 group-hover:text-white group-hover:border-white/30"
                    >
                      <Mail className="mr-2 h-4 w-4" />
                      Send
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => handleConfigure(report.id)}
                      className="flex-1 bg-transparent border border-neutral-300 text-neutral-700 hover:bg-neutral-50 group-hover:bg-white/20 group-hover:text-white group-hover:border-white/30"
                    >
                      <Settings className="mr-2 h-4 w-4" />
                      Configure
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      <Modal
        isOpen={isConfigModalOpen}
        onClose={() => {
          setIsConfigModalOpen(false);
          setSelectedReport(null);
        }}
        title={
          selectedReport
            ? `Configure Report - ${reportTypes.find((r) => r.id === selectedReport)?.name}`
            : 'Configure Report'
        }
        size="md"
        footer={
          <>
            <Button
              onClick={() => {
                setIsConfigModalOpen(false);
                setSelectedReport(null);
              }}
              className="bg-transparent border border-neutral-300 text-neutral-700 hover:bg-neutral-50"
            >
              Cancel
            </Button>
            <Button
              onClick={handleGenerateReport}
              disabled={Boolean(downloadingId)}
              className="bg-indigo-600 text-white hover:bg-indigo-700"
            >
              {downloadingId ? 'Generating…' : 'Generate & Download'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {selectedReport === 'attendance' ? (
            <div>
              <label className="block text-sm font-medium mb-2">Attendance Date</label>
              <Input
                type="date"
                value={reportConfig.startDate || ymdLocal()}
                onChange={(e) => setReportConfig({ ...reportConfig, startDate: e.target.value })}
              />
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium mb-2">Department filter</label>
              <Input
                type="text"
                placeholder="all or department name"
                value={reportConfig.department}
                onChange={(e) => setReportConfig({ ...reportConfig, department: e.target.value })}
              />
            </div>
          )}
          <div>
            <label className="block text-sm font-medium mb-2">Export Format</label>
            <select
              value={reportConfig.format}
              onChange={(e) => setReportConfig({ ...reportConfig, format: e.target.value })}
              className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm"
            >
              <option value="xlsx">Excel (.xlsx)</option>
              <option value="pdf">PDF (print)</option>
            </select>
          </div>
        </div>
      </Modal>
    </div>
  );
}
