'use client';

import { useParams, usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { FileText, Wallet, CalendarDays } from 'lucide-react';

export default function AttendanceLeaveLayout({ children }) {
  const params = useParams();
  const pathname = usePathname();
  const router = useRouter();
  const [companyId, setCompanyId] = useState(params?.companyId);

  // Get companyId from params or sessionStorage if undefined
  useEffect(() => {
    let validCompanyId = params?.companyId;

    // If companyId is undefined, try to get it from sessionStorage
    if (!validCompanyId || validCompanyId === 'undefined') {
      if (typeof window !== 'undefined') {
        const storedCompanyId =
          sessionStorage.getItem('selectedCompany') ||
          sessionStorage.getItem('selected_company_id') ||
          localStorage.getItem('selected_company_id');
        if (storedCompanyId) {
          validCompanyId = storedCompanyId;
        }
      }
    }

    // If still no valid companyId, redirect to dashboard
    if (!validCompanyId || validCompanyId === 'undefined') {
      router.replace('/hrms/dashboard');
      return;
    }

    setCompanyId(validCompanyId);

    // Redirect base leave path to manage; retire overview route
    const isOnBasePath =
      pathname === `/hrms/${validCompanyId}/attendance/leave` ||
      pathname === `/hrms/undefined/attendance/leave` ||
      (pathname &&
        pathname.endsWith('/attendance/leave') &&
        !pathname.includes('/manage') &&
        !pathname.includes('/balance') &&
        !pathname.includes('/details'));

    const isOnOverviewPath =
      pathname && pathname.includes('/attendance/leave/overview');

    if (validCompanyId && validCompanyId !== 'undefined') {
      if (isOnOverviewPath) {
        router.replace(`/hrms/${validCompanyId}/attendance/leave/manage`);
        return;
      }
      if (isOnBasePath) {
        router.replace(`/hrms/${validCompanyId}/attendance/leave/manage`);
      }
    }
  }, [pathname, params?.companyId, router]);

  const tabs = [
    {
      id: 'manage',
      label: 'Leave Manage',
      icon: <FileText className="w-4 h-4" />,
    },
    {
      id: 'balance',
      label: 'Leave Balance',
      icon: <Wallet className="w-4 h-4" />,
    },
    {
      id: 'details',
      label: 'Leaves & WFH Details',
      icon: <CalendarDays className="w-4 h-4" />,
    },
  ];

  // Determine active tab based on pathname
  const getActiveTab = () => {
    if (pathname && pathname.includes('/attendance/leave/balance')) return 'balance';
    if (pathname && pathname.includes('/attendance/leave/details')) return 'details';
    return 'manage';
  };

  const activeTab = getActiveTab();

  const handleTabChange = (tabId) => {
    if (!companyId || companyId === 'undefined') {
      console.error('CompanyId is not available');
      return;
    }
    router.push(`/hrms/${companyId}/attendance/leave/${tabId}`);
  };

  return (
    <div className="min-h-screen space-y-8">
      {/* Page Header */}
      <div className="space-y-2">
        <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight text-slate-900">
          Leave Management
        </h1>
        <p className="text-sm text-slate-600">
          Manage employee leave requests and approvals
        </p>
      </div>

      {/* Tabs (pill-style, Reports-like) */}
      <div className="inline-flex items-center gap-1 rounded-2xl bg-slate-100 p-1 border border-slate-200/70">
        <div className="flex flex-wrap gap-1">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-white text-slate-900 shadow-sm border border-slate-200/70'
                    : 'text-slate-700 hover:text-slate-900 hover:bg-white/60'
                }`}
              >
                {tab.icon ? (
                  <span className={isActive ? 'text-slate-900' : 'text-slate-500'}>{tab.icon}</span>
                ) : null}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab content */}
      <div className="rounded-2xl bg-slate-50 border border-slate-200/60 p-4 sm:p-5">
        {children}
      </div>
    </div>
  );
}
