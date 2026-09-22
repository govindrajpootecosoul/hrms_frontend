'use client';

import { useParams, usePathname, useRouter } from 'next/navigation';
import { BarChart3, Receipt, CheckSquare, FileCheck } from 'lucide-react';

export default function ExpensesLayout({ children }) {
  const params = useParams();
  const pathname = usePathname();
  const router = useRouter();
  const companyId = params.companyId;

  const tabs = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <BarChart3 className="w-4 h-4" />,
    },
    {
      id: 'expenses-advances',
      label: 'Expenses & Advances',
      icon: <Receipt className="w-4 h-4" />,
    },
    {
      id: 'management',
      label: 'Approval Management',
      icon: <CheckSquare className="w-4 h-4" />,
    },
    {
      id: 'claims-policies',
      label: 'Claims and Policies',
      icon: <FileCheck className="w-4 h-4" />,
    },
  ];

  const getActiveTab = () => {
    if (pathname.includes('/expenses/expenses-advances')) return 'expenses-advances';
    if (pathname.includes('/expenses/management')) return 'management';
    if (pathname.includes('/expenses/claims-policies')) return 'claims-policies';
    if (pathname.includes('/expenses/approvals')) return 'management';
    if (pathname.includes('/expenses/overview')) return 'overview';
    if (pathname === `/hrms/${companyId}/expenses` || pathname.endsWith('/expenses')) return 'overview';
    return 'overview';
  };

  const activeTab = getActiveTab();

  const handleTabChange = (tabId) => {
    const basePath = `/hrms/${companyId}/expenses`;

    if (tabId === 'overview') {
      router.push(`${basePath}/overview`);
    } else if (tabId === 'expenses-advances') {
      router.push(`${basePath}/expenses-advances`);
    } else if (tabId === 'management') {
      router.push(`${basePath}/management`);
    } else {
      router.push(`${basePath}/${tabId}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border-2 border-neutral-200 bg-white p-2">
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-all duration-200 ${
                  isActive
                    ? 'bg-gradient-to-br from-blue-600 via-indigo-600 to-blue-700 text-white shadow-md'
                    : 'bg-neutral-50 text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                <span className={isActive ? 'text-white' : 'text-neutral-500'}>{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {children}
    </div>
  );
}
