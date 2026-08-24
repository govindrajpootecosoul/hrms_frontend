import { API_BASE_URL } from '@/lib/utils/constants';

/** Asset Watch only — employees from both company directories for assignment. */
export const ASSET_PORTAL_EMPLOYEE_COMPANIES = ['Ecosoul Home', 'Thrive'];

/**
 * Fetch active employees from Ecosoul Home + Thrive and merge (dedupe by email/id).
 * Do not use this for HRMS / other portals.
 */
export async function fetchMergedAssetPortalEmployees() {
  const results = await Promise.all(
    ASSET_PORTAL_EMPLOYEE_COMPANIES.map(async (company) => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/admin-users?company=${encodeURIComponent(company)}`
        );
        const data = await res.json();
        if (!data?.success || !Array.isArray(data.users)) return [];
        return data.users
          .filter((user) => user.active !== false)
          .map((user) => ({
            id: user.id || user._id,
            name: user.name || '',
            email: user.email || '',
            employeeId: user.employeeId || '',
            department: user.department || '',
            designation: user.designation || '',
            company: user.company || company,
            active: user.active !== false,
          }));
      } catch (err) {
        console.error(`[asset-tracker] employee fetch failed for ${company}:`, err);
        return [];
      }
    })
  );

  const merged = results.flat();
  const seen = new Set();
  const deduped = [];
  for (const emp of merged) {
    const key = (emp.email || emp.employeeId || emp.id || emp.name || '').toString().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    deduped.push(emp);
  }

  deduped.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  return deduped;
}
