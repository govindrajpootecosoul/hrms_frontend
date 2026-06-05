import { NextResponse } from 'next/server';
import { API_BASE_URL } from '@/lib/utils/constants';

// Proxy route for HRMS portal attendance data
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const company = searchParams.get('company') || request.headers.get('x-company');
    const companyId = searchParams.get('companyId');
    const date = searchParams.get('date');
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const department = searchParams.get('department');
    const payrollCompany = searchParams.get('payrollCompany');

    // Forward request to backend
    const params = new URLSearchParams();
    if (date) {
      params.append('date', date);
    }
    if (startDate) {
      params.append('startDate', startDate);
    }
    if (endDate) {
      params.append('endDate', endDate);
    }
    if (company) {
      params.append('company', company);
    }
    if (companyId) {
      params.append('companyId', companyId);
    }
    if (department && department !== 'all') {
      params.append('department', department);
    }
    if (payrollCompany && payrollCompany !== 'all') {
      params.append('payrollCompany', payrollCompany);
    }

    const backendUrl = `${API_BASE_URL}/hrms/attendance${params.toString() ? `?${params.toString()}` : ''}`;
    
    console.log('Proxying attendance request to:', backendUrl);

    const headers = {};
    if (company) {
      headers['x-company'] = company;
    }

    const response = await fetch(backendUrl, {
      method: 'GET',
      headers,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Backend error:', response.status, errorText);
      return NextResponse.json(
        { success: false, error: `Backend error: ${response.status}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Attendance proxy error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

