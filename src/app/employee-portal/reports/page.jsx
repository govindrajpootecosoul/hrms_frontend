'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ClipboardList, Clock } from 'lucide-react';
import { useAuth } from '@/lib/context/AuthContext';

const fallbackReportOptions = [
  { id: 'attendance', title: 'Attendance history', description: 'Daily presence, late marks, WFH logs.', icon: Clock, formats: ['CSV', 'PDF'] },
  { id: 'requests', title: 'Leave & request log', description: 'Leaves, WFH, and support tickets filed.', icon: ClipboardList, formats: ['CSV'] },
];

function parseFilename(contentDisposition, fallback) {
  const m = String(contentDisposition || '').match(/filename="([^"]+)"/i);
  return m?.[1] || fallback;
}

export default function EmployeeReportsPage() {
  const { user } = useAuth();
  const [reportsData, setReportsData] = useState(null);
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [downloadingKey, setDownloadingKey] = useState(null);
  const [downloadError, setDownloadError] = useState('');

  useEffect(() => {
    if (!user) return;
    const fromUser = user.company && String(user.company).trim();
    const fromSession = typeof window !== 'undefined' ? sessionStorage.getItem('selectedCompany') : null;
    const company = fromUser || fromSession;
    if (company) setSelectedCompany(company);
  }, [user?.id, user?.company]);

  useEffect(() => {
    const fetchReports = async () => {
      try {
        const token = localStorage.getItem('auth_token');
        const company =
          selectedCompany || (typeof window !== 'undefined' ? sessionStorage.getItem('selectedCompany') : null);
        const params = new URLSearchParams();
        if (user?.employeeId) params.append('employeeId', user.employeeId);
        if (company) params.append('company', company);

        const res = await fetch(`/api/portals/employee-portal/reports?${params.toString()}`, {
          headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        });
        if (res.ok) {
          const json = await res.json();
          if (json?.success && json?.data?.reports) {
            setReportsData(json.data.reports);
          }
        }
      } catch (err) {
        console.error('Reports fetch failed', err);
      }
    };
    if (user?.employeeId) fetchReports();
  }, [user, selectedCompany]);

  const reportOptions = (reportsData || fallbackReportOptions).filter((report) => report.id !== 'expenses');

  const handleDownload = async (reportId, format) => {
    if (!user?.employeeId) {
      setDownloadError('Employee ID is missing. Please sign in again.');
      return;
    }

    const key = `${reportId}:${format}`;
    setDownloadingKey(key);
    setDownloadError('');

    try {
      const token = localStorage.getItem('auth_token');
      const company =
        selectedCompany ||
        user.company ||
        (typeof window !== 'undefined' ? sessionStorage.getItem('selectedCompany') : null);

      const params = new URLSearchParams();
      params.append('employeeId', user.employeeId);
      params.append('format', format.toLowerCase());
      if (user.empCode) params.append('empCode', user.empCode);
      if (company) params.append('company', company);

      const res = await fetch(`/api/portals/employee-portal/reports/${reportId}/export?${params.toString()}`, {
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });

      if (!res.ok) {
        let message = `Download failed (${res.status})`;
        try {
          const json = await res.json();
          if (json?.error) message = json.error;
        } catch {
          const txt = await res.text();
          if (txt) message = txt;
        }
        throw new Error(message);
      }

      const blob = await res.blob();
      const ext = format.toLowerCase() === 'pdf' ? 'pdf' : 'csv';
      const fallbackName = `${reportId}_${user.employeeId}_${new Date().toISOString().slice(0, 10)}.${ext}`;
      const filename = parseFilename(res.headers.get('content-disposition'), fallbackName);

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Report download failed', err);
      setDownloadError(err?.message || 'Failed to download report');
    } finally {
      setDownloadingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="border-none bg-gradient-to-br from-violet-50 via-purple-50 to-fuchsia-50 shadow-lg shadow-violet-100/60">
        <CardHeader>
          <CardTitle className="text-violet-900">Download my reports</CardTitle>
          <CardDescription>
            Export personalised data for payroll queries, audits, or compliance needs.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          {reportOptions.map((report) => {
            const Icon = report.icon || Clock;
            return (
              <div key={report.id} className="rounded-xl border border-violet-200/70 bg-white/95 p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div className="rounded-full bg-slate-100 p-2 text-slate-600">
                    <Icon className="h-4 w-4" />
                  </div>
                  <Badge variant="outline">{report.formats.join(' / ')}</Badge>
                </div>
                <div>
                  <p className="font-semibold">{report.title}</p>
                  <p className="text-xs text-muted-foreground">{report.description}</p>
                </div>
                <div className="flex gap-2">
                  {report.formats.map((format) => {
                    const key = `${report.id}:${format}`;
                    const busy = downloadingKey === key;
                    return (
                      <Button
                        key={format}
                        variant="outline"
                        className="flex-1 text-xs"
                        disabled={Boolean(downloadingKey)}
                        onClick={() => handleDownload(report.id, format)}
                      >
                        {busy ? 'Downloading…' : `Download ${format}`}
                      </Button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {downloadError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{downloadError}</div>
      ) : null}

      <Card className="border-none bg-gradient-to-br from-amber-50 to-orange-100/60 shadow-lg shadow-amber-100/70">
        <CardHeader>
          <CardTitle className="text-amber-900">Need something else?</CardTitle>
          <CardDescription>
            For custom exports or corrections, contact HR/Finance with the reference IDs above.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-amber-900/80">
          Report generation is instant for the past 12 months. Older data will be delivered to your inbox within one
          business day.
        </CardContent>
      </Card>
    </div>
  );
}
