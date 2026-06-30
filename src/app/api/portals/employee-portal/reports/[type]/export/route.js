import { API_BASE_URL } from '@/lib/utils/constants';

const EXPORT_PATHS = {
  attendance: 'reports/attendance/export',
  requests: 'reports/requests/export',
};

export async function GET(request, { params }) {
  try {
    const { type } = await params;
    const exportPath = EXPORT_PATHS[type];
    if (!exportPath) {
      return new Response(JSON.stringify({ success: false, error: 'Invalid report type' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const { searchParams } = new URL(request.url);
    const company = searchParams.get('company') || request.headers.get('x-company');
    const employeeId = searchParams.get('employeeId');
    const format = searchParams.get('format');

    if (!employeeId) {
      return new Response(JSON.stringify({ success: false, error: 'Employee ID is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const qs = new URLSearchParams();
    qs.append('employeeId', employeeId);
    if (format) qs.append('format', format);
    const empCode = searchParams.get('empCode');
    if (empCode) qs.append('empCode', empCode);
    if (company) qs.append('company', company);

    const backendUrl = `${API_BASE_URL}/employee/${exportPath}?${qs.toString()}`;
    const headers = {};
    if (company) headers['x-company'] = company;
    const authHeader = request.headers.get('authorization');
    if (authHeader) headers.Authorization = authHeader;

    const response = await fetch(backendUrl, { method: 'GET', headers });
    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    const contentDisposition = response.headers.get('content-disposition') || '';
    const body = await response.arrayBuffer();

    if (!response.ok) {
      let message = `Export failed (${response.status})`;
      try {
        const json = JSON.parse(new TextDecoder().decode(body));
        if (json?.error) message = json.error;
      } catch {
        // ignore
      }
      return new Response(JSON.stringify({ success: false, error: message }), {
        status: response.status,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        ...(contentDisposition ? { 'Content-Disposition': contentDisposition } : {}),
      },
    });
  } catch (error) {
    return new Response(JSON.stringify({ success: false, error: error.message || 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
