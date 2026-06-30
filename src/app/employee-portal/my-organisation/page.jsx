'use client';

import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/lib/context/AuthContext';
import { mockData } from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ChevronDown, ChevronRight } from 'lucide-react';

function normalizeDept(value) {
  return String(value || '').trim().toLowerCase();
}

function deptNamesMatch(a, b) {
  const left = normalizeDept(a);
  const right = normalizeDept(b);
  if (!left || !right) return false;
  return left === right || left.includes(right) || right.includes(left);
}

function renderEmployeeList(employees, { highlightEmployeeId } = {}) {
  if (!employees?.length) {
    return <p className="text-sm text-muted-foreground">No employees listed for this department.</p>;
  }

  return (
    <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {employees.map((employee) => {
        const isSelf =
          highlightEmployeeId &&
          String(employee.employeeId || '').toLowerCase() === String(highlightEmployeeId).toLowerCase();
        return (
          <li
            key={`${employee.employeeId}-${employee.name}`}
            className={[
              'rounded-md border p-2 text-sm',
              isSelf ? 'border-indigo-300 bg-indigo-50/80' : 'border-slate-200 bg-white/90',
            ].join(' ')}
          >
            <p className="font-semibold text-slate-900">{employee.name}</p>
            {employee.designation ? (
              <p className="text-xs text-muted-foreground">{employee.designation}</p>
            ) : null}
            {employee.employeeId ? (
              <p className="text-xs text-slate-500">{employee.employeeId}</p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export default function EmployeeOrganisationPage() {
  const { user } = useAuth();
  const [orgData, setOrgData] = useState(null);
  const [loadingData, setLoadingData] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [expandedDept, setExpandedDept] = useState(null);

  useEffect(() => {
    if (!user) return;
    const fromUser = user.company && String(user.company).trim();
    const fromSession = typeof window !== 'undefined' ? sessionStorage.getItem('selectedCompany') : null;
    const company = fromUser || fromSession;
    if (company) setSelectedCompany(company);
  }, [user?.id, user?.company]);

  useEffect(() => {
    const fetchOrg = async () => {
      if (!user?.employeeId) return;
      try {
        setLoadingData(true);
        const token = localStorage.getItem('auth_token');
        const company =
          selectedCompany || (typeof window !== 'undefined' ? sessionStorage.getItem('selectedCompany') : null);

        const params = new URLSearchParams();
        params.append('employeeId', user.employeeId);
        if (company) params.append('company', company);

        const res = await fetch(`/api/portals/employee-portal/org?${params.toString()}`, {
          headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        });
        if (res.ok) {
          const json = await res.json();
          if (json?.success && json?.data) {
            setOrgData(json.data);
          }
        }
      } catch (err) {
        console.error('Org fetch failed', err);
      } finally {
        setLoadingData(false);
      }
    };
    fetchOrg();
  }, [user?.employeeId, selectedCompany]);

  const departments = orgData?.departments || mockData.orgChart.departments;

  const myDepartment = useMemo(() => {
    const myDeptName = orgData?.myDepartmentName || user?.department || '';
    if (!myDeptName) return null;
    return (
      departments.find((dept) => deptNamesMatch(dept.name, myDeptName) || deptNamesMatch(dept.liveDepartmentName, myDeptName)) ||
      null
    );
  }, [departments, orgData?.myDepartmentName, user?.department]);

  const otherDepartments = departments.filter((dept) => dept.id !== myDepartment?.id);

  const toggleDepartment = (id) => {
    setExpandedDept((prev) => (prev === id ? null : id));
  };

  const renderTree = (dept) => (
    <div className="mt-3 space-y-4 rounded-lg bg-white/70 p-4 text-sm shadow-inner">
      {(dept.cxo || dept.directors?.length || dept.seniorManagers?.length || dept.managers?.length || dept.leads?.length) && (
        <>
          {dept.cxo ? (
            <div className="rounded-lg bg-gradient-to-r from-sky-50 to-indigo-50 p-3">
              <p className="text-xs uppercase text-slate-500">CXO</p>
              <p className="font-semibold text-slate-900">{dept.cxo?.name}</p>
              <p className="text-xs text-slate-600">{dept.cxo?.title}</p>
            </div>
          ) : null}
          {dept.directors?.length ? (
            <div>
              <p className="text-xs uppercase text-slate-500">Directors</p>
              <div className="mt-1 grid gap-2 md:grid-cols-2">
                {dept.directors.map((leader) => (
                  <div key={leader.name} className="rounded-md border border-indigo-100 bg-indigo-50/70 p-2">
                    <p className="font-medium text-indigo-900">{leader.name}</p>
                    <p className="text-xs text-indigo-700">{leader.title}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          {dept.seniorManagers?.length ? (
            <div>
              <p className="text-xs uppercase text-slate-500">Senior Managers</p>
              <div className="mt-1 grid gap-2 md:grid-cols-2">
                {dept.seniorManagers.map((leader) => (
                  <div key={leader.name} className="rounded-md border border-purple-100 bg-purple-50/70 p-2">
                    <p className="font-medium text-purple-900">{leader.name}</p>
                    <p className="text-xs text-purple-700">{leader.title}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          {(dept.managers?.length || dept.leads?.length) ? (
            <div>
              <p className="text-xs uppercase text-slate-500">Managers / Leads</p>
              {dept.managers?.length ? (
                <div className="mt-1 grid gap-2 md:grid-cols-2">
                  {dept.managers.map((leader) => (
                    <div key={leader.name} className="rounded-md border border-emerald-100 bg-emerald-50/70 p-2">
                      <p className="font-medium text-emerald-900">{leader.name}</p>
                      <p className="text-xs text-emerald-700">{leader.title}</p>
                    </div>
                  ))}
                </div>
              ) : null}
              {dept.leads?.length ? (
                <div className="mt-2 grid gap-2 md:grid-cols-3">
                  {dept.leads.map((leader) => (
                    <div
                      key={leader.name}
                      className="rounded-md border border-dashed border-slate-300 bg-slate-50/80 p-2 text-xs text-slate-600"
                    >
                      <p className="font-medium text-slate-800">{leader.name}</p>
                      <p>{leader.title}</p>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </>
      )}

      <div>
        <p className="text-xs uppercase text-slate-500">Team members</p>
        {renderEmployeeList(dept.employees, { highlightEmployeeId: user?.employeeId })}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <Card className="border-none bg-gradient-to-br from-indigo-50 via-blue-50 to-cyan-50 shadow-lg shadow-indigo-100/60">
        <CardHeader>
          <CardTitle className="text-indigo-900">My department hierarchy</CardTitle>
          <CardDescription>
            Snapshot of your business unit before exploring the full organisational tree.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loadingData ? (
            <p className="text-sm text-muted-foreground">Loading organisation data…</p>
          ) : myDepartment ? (
            <>
              <div>
                <p className="text-lg font-semibold text-indigo-950">{myDepartment.name}</p>
                {myDepartment.description ? (
                  <p className="mt-1 text-sm text-muted-foreground">{myDepartment.description}</p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  <Badge variant="outline" className="bg-white">
                    Headcount: {myDepartment.employees?.length ?? myDepartment.headcount ?? 0}
                  </Badge>
                  {myDepartment.cxo?.name ? (
                    <Badge variant="outline" className="bg-white">
                      CXO: {myDepartment.cxo.name}
                    </Badge>
                  ) : null}
                </div>
              </div>

              <div>
                <p className="text-xs uppercase text-muted-foreground">Employees in your department</p>
                {renderEmployeeList(myDepartment.employees, { highlightEmployeeId: user?.employeeId })}
              </div>

              {(myDepartment.directors?.length || myDepartment.seniorManagers?.length || myDepartment.managers?.length) ? (
                <div className="grid gap-4 md:grid-cols-3">
                  {myDepartment.directors?.length ? (
                    <div>
                      <p className="text-xs uppercase text-muted-foreground">Directors</p>
                      <ul className="mt-2 space-y-1 text-sm">
                        {myDepartment.directors.map((leader) => (
                          <li key={leader.name} className="rounded-md border border-indigo-100 bg-white/90 p-2">
                            <p className="font-semibold">{leader.name}</p>
                            <p className="text-xs text-muted-foreground">{leader.title}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {myDepartment.seniorManagers?.length ? (
                    <div>
                      <p className="text-xs uppercase text-muted-foreground">Senior managers</p>
                      <ul className="mt-2 space-y-1 text-sm">
                        {myDepartment.seniorManagers.map((leader) => (
                          <li key={leader.name} className="rounded-md border border-indigo-100 bg-white/90 p-2">
                            <p className="font-semibold">{leader.name}</p>
                            <p className="text-xs text-muted-foreground">{leader.title}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {myDepartment.managers?.length ? (
                    <div>
                      <p className="text-xs uppercase text-muted-foreground">Managers & leads</p>
                      <ul className="mt-2 space-y-1 text-sm">
                        {myDepartment.managers.map((leader) => (
                          <li key={leader.name} className="rounded-md border border-indigo-100 bg-white/90 p-2">
                            <p className="font-semibold">{leader.name}</p>
                            <p className="text-xs text-muted-foreground">{leader.title}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              We couldn&apos;t find your department. Contact HR to map your profile to the org chart.
            </p>
          )}
        </CardContent>
      </Card>

      <Card className="border-none bg-gradient-to-br from-slate-50 via-slate-100/50 to-slate-50 shadow-lg shadow-slate-200/60">
        <CardHeader>
          <CardTitle className="text-slate-900">Complete organisation hierarchy</CardTitle>
          <CardDescription>
            Browse departments and view all employee names in each team.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {loadingData ? (
            <p className="text-sm text-muted-foreground">Loading departments…</p>
          ) : (
            [myDepartment, ...otherDepartments]
              .filter(Boolean)
              .map((dept) => (
                <div key={dept.id} className="rounded-xl border border-slate-200 bg-white/90 p-4 shadow-sm">
                  <button
                    type="button"
                    className="flex w-full items-center justify-between text-left"
                    onClick={() => toggleDepartment(dept.id)}
                  >
                    <div>
                      <p className="font-semibold">{dept.name}</p>
                      {dept.description ? (
                        <p className="text-xs text-muted-foreground">{dept.description}</p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant="outline">{dept.employees?.length ?? dept.headcount ?? 0} members</Badge>
                      {expandedDept === dept.id ? (
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      )}
                    </div>
                  </button>
                  {expandedDept === dept.id && renderTree(dept)}
                </div>
              ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
