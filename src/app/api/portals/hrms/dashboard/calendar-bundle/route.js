import { NextResponse } from 'next/server';
import { loadCalendarBundle } from '@/lib/portals/hrms/dashboardBundle';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const companyId = searchParams.get('companyId');
    const company = searchParams.get('company');
    const department = searchParams.get('department');
    const date = searchParams.get('date');
    const payrollCompany = searchParams.get('payrollCompany');

    const data = await loadCalendarBundle({
      companyId,
      company,
      department,
      date,
      payrollCompany,
    });

    return NextResponse.json(
      { success: true, data },
      {
        headers: {
          'Cache-Control': 'private, max-age=120',
        },
      }
    );
  } catch (error) {
    console.error('Calendar bundle API Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
