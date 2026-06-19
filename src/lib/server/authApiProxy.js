import { NextResponse } from 'next/server';
import { API_BASE_URL } from '@/lib/utils/constants';

function getBackendApiBase() {
  const raw = API_BASE_URL && String(API_BASE_URL).trim();
  if (!raw) return null;
  return raw.replace(/\/$/, '');
}

/**
 * Proxy POST /api/auth/* to backend /auth/* (server-side — avoids browser CORS).
 */
export async function proxyAuthPost(request, authPath) {
  const apiBase = getBackendApiBase();
  if (!apiBase) {
    return NextResponse.json(
      { success: false, error: 'Backend API URL is not configured on the server.' },
      { status: 500 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: 'Invalid request body' },
      { status: 400 }
    );
  }

  const backendUrl = `${apiBase}/auth/${authPath}`;

  try {
    const response = await fetch(backendUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      const notDeployed =
        response.status === 404 &&
        (text.includes('Cannot POST') || text.includes('Not Found'));
      data = {
        success: false,
        error: notDeployed
          ? 'Password reset is not enabled on the server yet. Please deploy the latest HRMS backend and configure Microsoft Graph email.'
          : `Unexpected server response (${response.status})`,
      };
    }

    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error(`[Auth proxy ${authPath}]`, error);
    return NextResponse.json(
      { success: false, error: 'Unable to reach the authentication server. Please try again later.' },
      { status: 502 }
    );
  }
}
