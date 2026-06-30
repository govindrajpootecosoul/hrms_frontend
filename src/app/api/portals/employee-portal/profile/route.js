import { NextResponse } from 'next/server';
import { API_BASE_URL } from '@/lib/utils/constants';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const company = searchParams.get('company') || request.headers.get('x-company');
    const employeeId = searchParams.get('employeeId');
    const email = searchParams.get('email');

    const params = new URLSearchParams();
    if (employeeId) params.append('employeeId', employeeId);
    if (email) params.append('email', email);
    if (company) params.append('company', company);

    const backendUrl = `${API_BASE_URL}/employee/profile?${params.toString()}`;
    const headers = {};
    if (company) headers['x-company'] = company;
    const authHeader = request.headers.get('authorization');
    if (authHeader) headers.Authorization = authHeader;

    const response = await fetch(backendUrl, { method: 'GET', headers });
    const data = await response.json().catch(() => null);

    if (!response.ok) {
      return NextResponse.json(
        { success: false, error: data?.error || `Backend error: ${response.status}` },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
  }
}
