import { NextResponse } from 'next/server';
import { API_BASE_URL } from '@/lib/utils/constants';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const company = searchParams.get('company') || request.headers.get('x-company');
    const monthCount = searchParams.get('monthCount') || '6';
    const payrollCompany = searchParams.get('payrollCompany');

    const params = new URLSearchParams();
    params.append('monthCount', monthCount);
    if (company) params.append('company', company);
    if (payrollCompany && payrollCompany !== 'all') params.append('payrollCompany', payrollCompany);

    const backendUrl = `${API_BASE_URL}/hrms/payroll/employees-multi-month-overview?${params.toString()}`;
    const headers = {};
    if (company) headers['x-company'] = company;

    const response = await fetch(backendUrl, { method: 'GET', headers });
    if (!response.ok) {
      const t = await response.text();
      console.error('[employees-multi-month-overview] backend error:', response.status, t);
      return NextResponse.json(
        { success: false, error: `Backend error: ${response.status}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('employees-multi-month-overview proxy error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
