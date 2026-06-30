'use client';

import { useEffect, useMemo, useState } from 'react';
import { LogOut } from 'lucide-react';
import { useAuth } from '@/lib/context/AuthContext';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const PROFILE_SECTIONS = [
  {
    title: 'Account',
    keys: [
      'name',
      'email',
      'role',
      'employeeId',
      'emp_code',
      'company',
      'department',
      'portals',
      'active',
      'hasCredentialAccess',
      'hasSubscriptionAccess',
    ],
  },
  {
    title: 'Personal',
    keys: [
      'phone',
      'workPhone',
      'homePhone',
      'personalEmail',
      'fatherName',
      'dateOfBirth',
      'actualDob',
      'gender',
      'maritalStatus',
      'bloodGroup',
      'age',
      'presentAddress',
      'permanentAddress',
      'emergencyPhone',
      'emergencyRelation',
      'familyDetails',
    ],
  },
  {
    title: 'Work',
    keys: [
      'jobTitle',
      'payrollCompany',
      'location',
      'reportingManager',
      'joiningDate',
      'exitDate',
      'card_no',
    ],
  },
  {
    title: 'Bank & statutory',
    keys: [
      'bankAccount',
      'ifsc',
      'bankName',
      'bankBranchName',
      'pan',
      'aadhaar',
      'rationNumber',
      'uan',
      'esiNo',
      'pfNo',
      'pfRule',
      'pfSlabId',
      'annualCtc',
    ],
  },
  {
    title: 'System',
    keys: ['createdAt', 'updatedAt', 'id'],
  },
];

const FIELD_LABELS = {
  employeeId: 'Employee ID',
  emp_code: 'Employee code',
  card_no: 'Card number',
  personalEmail: 'Personal email',
  workPhone: 'Work phone',
  homePhone: 'Home phone',
  fatherName: 'Father name',
  dateOfBirth: 'Date of birth',
  actualDob: 'Actual DOB',
  maritalStatus: 'Marital status',
  bloodGroup: 'Blood group',
  presentAddress: 'Present address',
  permanentAddress: 'Permanent address',
  emergencyPhone: 'Emergency phone',
  emergencyRelation: 'Emergency relation',
  familyDetails: 'Family details',
  jobTitle: 'Job title',
  payrollCompany: 'Payroll company',
  reportingManager: 'Reporting manager',
  joiningDate: 'Joining date',
  exitDate: 'Exit date',
  bankAccount: 'Bank account',
  bankBranchName: 'Bank branch',
  annualCtc: 'Annual CTC',
  pfRule: 'PF rule',
  pfSlabId: 'PF slab',
  hasCredentialAccess: 'Credential access',
  hasSubscriptionAccess: 'Subscription access',
  createdAt: 'Created at',
  updatedAt: 'Updated at',
};

function humanizeKey(key) {
  if (FIELD_LABELS[key]) return FIELD_LABELS[key];
  return String(key)
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatDisplayValue(key, value) {
  if (value === '' || value == null) return '—';
  if (Array.isArray(value)) return value.length ? value.join(', ') : '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (key === 'createdAt' || key === 'updatedAt' || key.toLowerCase().includes('date')) {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d.toLocaleString();
  }
  return String(value);
}

function ProfileField({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 break-words text-sm text-slate-900">{value}</div>
    </div>
  );
}

export default function UserProfileModal({ open, onClose, onLogout }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [profileData, setProfileData] = useState(null);

  useEffect(() => {
    if (!open || !user) return undefined;

    const fetchProfile = async () => {
      try {
        setLoading(true);
        setError('');
        const token = localStorage.getItem('auth_token');
        const company =
          user.company ||
          (typeof window !== 'undefined' ? sessionStorage.getItem('selectedCompany') : null);

        const params = new URLSearchParams();
        if (user.employeeId) params.append('employeeId', user.employeeId);
        if (user.email) params.append('email', user.email);
        if (company) params.append('company', company);

        const res = await fetch(`/api/portals/employee-portal/profile?${params.toString()}`, {
          headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.success) {
          throw new Error(json?.error || 'Could not load profile');
        }
        setProfileData(json.data);
      } catch (err) {
        setProfileData(null);
        setError(err?.message || 'Could not load profile');
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [open, user?.employeeId, user?.email, user?.company]);

  useEffect(() => {
    if (!open) {
      setProfileData(null);
      setError('');
      setLoading(false);
    }
  }, [open]);

  const sections = useMemo(() => {
    const profile = profileData?.profile || {};
    const extras = profileData?.extras || {};
    const used = new Set();

    const built = PROFILE_SECTIONS.map((section) => {
      const fields = section.keys.map((key) => {
        used.add(key);
        return {
          key,
          label: humanizeKey(key),
          value: formatDisplayValue(key, profile[key]),
        };
      });

      return { ...section, fields };
    }).filter((section) => section.fields.length > 0);

    const extraFields = Object.entries(extras)
      .filter(([, value]) => value !== '' && value != null)
      .map(([key, value]) => ({
        key,
        label: humanizeKey(key),
        value: formatDisplayValue(key, value),
      }));

    if (extraFields.length) {
      built.push({ title: 'Other details', fields: extraFields });
    }

    return built;
  }, [profileData]);

  const handleOpenChange = (nextOpen) => {
    if (!nextOpen) onClose?.();
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="z-[10050] flex max-h-[90vh] w-full max-w-3xl flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <DialogHeader className="border-b border-slate-200 px-5 py-4 text-left">
          <DialogTitle className="text-lg font-semibold text-slate-900">My profile</DialogTitle>
          <DialogDescription className="text-sm text-slate-500">
            All details stored in your employee record.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {loading ? (
            <p className="py-10 text-center text-sm text-slate-500">Loading profile…</p>
          ) : error ? (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>
          ) : (
            <div className="space-y-6">
              {sections.map((section) => (
                <section key={section.title}>
                  <h3 className="mb-3 text-sm font-semibold text-slate-900">{section.title}</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {section.fields.map((field) => (
                      <ProfileField key={`${section.title}-${field.key}`} label={field.label} value={field.value} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>

        <DialogFooter className="border-t border-slate-200 px-5 py-4 sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onClose?.();
              onLogout?.();
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
