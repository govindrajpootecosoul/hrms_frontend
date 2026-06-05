import { NextResponse } from 'next/server';
import { loadDashboardBundle } from '@/lib/portals/hrms/dashboardBundle';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const companyId = searchParams.get('companyId');
    const company = searchParams.get('company');
    const department = searchParams.get('department');
    const date = searchParams.get('date');
    const payrollCompany = searchParams.get('payrollCompany');
    const calendarDate = searchParams.get('calendarDate');
    const statsEtag = request.headers.get('if-none-match');

    const bundle = await loadDashboardBundle({
      companyId,
      company,
      department,
      date,
      payrollCompany,
      statsEtag,
      calendarAnchor: calendarDate,
    });

    const headers = { 'Cache-Control': 'private, max-age=30' };
    if (bundle.statsEtag) headers.ETag = bundle.statsEtag;

    if (bundle.statsUnchanged && !bundle.stats) {
      return new NextResponse(null, { status: 304, headers });
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          stats: bundle.stats,
          dashboardData: bundle.dashboardData,
          commandCenter: bundle.commandCenter,
          checkIns: bundle.checkIns,
        },
      },
      { headers }
    );
  } catch (error) {
    console.error('Dashboard bundle API Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
