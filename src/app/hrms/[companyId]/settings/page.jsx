'use client';

import { Settings } from 'lucide-react';

export default function HrmsSettingsPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
      <div className="w-14 h-14 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center">
        <Settings className="w-7 h-7 text-slate-500" />
      </div>
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-slate-900">Settings</h1>
        <p className="text-lg text-slate-600">Coming soon</p>
        <p className="text-sm text-slate-500 max-w-md">
          This section is coming soon. Design will be provided shortly.
        </p>
      </div>
    </div>
  );
}
