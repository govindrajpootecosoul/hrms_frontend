'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Button from '@/components/common/Button';
import { Play, Square } from 'lucide-react';
import { CHECKIN_STATUS_POLL_MS, WORKDAY_TARGET_MINUTES } from '@/lib/utils/constants';
import { usePageVisible } from '@/lib/hooks/usePageVisible';

const BIOMETRIC_TIME_DRIFT_MINUTES = 6;
const STATUS_POLL_MS = CHECKIN_STATUS_POLL_MS;

const getTodayKey = () => new Date().toISOString().split('T')[0];

const formatHmsTimer = (minutes) => {
  const totalSeconds = Math.floor(Math.max(0, minutes) * 60);
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const formatTime = (iso, source = 'manual') => {
  const raw = iso == null ? '' : String(iso).trim();
  if (/^\d{1,2}:\d{2}$/.test(raw)) {
    const [hStr, mStr] = raw.split(':');
    const h = Number(hStr);
    const m = Number(mStr);
    if (Number.isFinite(h) && Number.isFinite(m)) {
      const mer = h >= 12 ? 'PM' : 'AM';
      const h12 = h % 12 === 0 ? 12 : h % 12;
      return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${mer}`;
    }
  }
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '—';
  const drift = String(source || 'manual') === 'manual' ? 0 : BIOMETRIC_TIME_DRIFT_MINUTES;
  const shifted = drift ? new Date(date.getTime() + drift * 60000) : date;
  return shifted.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

/** Check-in + workday target (8:30) → expected checkout label. */
const formatExpectedCheckout = (iso, source = 'manual') => {
  if (!iso) return null;
  const raw = String(iso).trim();
  const drift = String(source || 'manual') === 'manual' ? 0 : BIOMETRIC_TIME_DRIFT_MINUTES;
  let baseMs = null;
  if (/^\d{1,2}:\d{2}$/.test(raw)) {
    const [hStr, mStr] = raw.split(':');
    const h = Number(hStr);
    const m = Number(mStr);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
    const d = new Date();
    d.setHours(h, m + drift, 0, 0);
    baseMs = d.getTime();
  } else {
    const date = new Date(iso);
    if (!Number.isFinite(date.getTime())) return null;
    baseMs = date.getTime() + drift * 60000;
  }
  const expected = new Date(baseMs + WORKDAY_TARGET_MINUTES * 60000);
  return expected.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

function baseMinutesFromCheckinStatus({ status, checkInTime, totalMinutes, source = 'manual', nowDate }) {
  let baseMinutes = totalMinutes || 0;
  if (status === 'checked-in' && checkInTime) {
    try {
      const checkInTimeDate = new Date(checkInTime);
      const nowRef = nowDate instanceof Date ? nowDate : new Date();
      const currentSessionMinutes = Math.max(0, (nowRef.getTime() - checkInTimeDate.getTime()) / 60000);
      baseMinutes = Math.max(0, (totalMinutes || 0) - currentSessionMinutes);
    } catch {
      baseMinutes = totalMinutes || 0;
    }
  }
  return baseMinutes;
}

function CircularProgress({ value = 0 }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  const r = 18;
  const c = 2 * Math.PI * r;
  const dash = (pct / 100) * c;
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" className="shrink-0">
      <circle cx="22" cy="22" r={r} fill="none" stroke="#E2E8F0" strokeWidth="4" />
      <circle
        cx="22"
        cy="22"
        r={r}
        fill="none"
        stroke="#7C3AED"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={`${dash} ${c - dash}`}
        transform="rotate(-90 22 22)"
      />
    </svg>
  );
}

/**
 * Self-contained attendance block: polls check-in status and ticks the timer
 * without re-rendering the rest of the employee home page.
 */
export default function AttendanceHomeCard({ employeeId, selectedCompany }) {
  const pageVisible = usePageVisible();
  const [timeState, setTimeState] = useState({
    status: 'checked-out',
    checkInTime: null,
    checkOutTime: null,
    lastSessionCheckInTime: null,
    totalMinutes: 0,
    source: 'manual',
    machinePunchOutTime: null,
  });
  const [now, setNow] = useState(() => new Date());
  const [serverOffsetMs, setServerOffsetMs] = useState(0);

  useEffect(() => {
    const sync = async () => {
      try {
        const res = await fetch('/api/portals/employee-portal/time', { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json();
        const serverTimeMs = json?.data?.serverTimeMs;
        if (typeof serverTimeMs === 'number' && Number.isFinite(serverTimeMs)) {
          setServerOffsetMs(serverTimeMs - Date.now());
          setNow(new Date(serverTimeMs));
        }
      } catch {
        // ignore
      }
    };
    sync();
    const interval = setInterval(sync, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const fetchStatus = useCallback(async () => {
    if (!employeeId) return;
    try {
      const token = localStorage.getItem('auth_token');
      const company =
        selectedCompany || (typeof window !== 'undefined' ? sessionStorage.getItem('selectedCompany') : null);
      let apiUrl = `/api/portals/employee-portal/checkin/status?employeeId=${encodeURIComponent(employeeId)}`;
      if (company) apiUrl += `&company=${encodeURIComponent(company)}`;

      const res = await fetch(apiUrl, {
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });
      if (!res.ok) return;
      const json = await res.json();
      if (!json?.success || !json?.data) return;

      const {
        status,
        checkInTime,
        checkOutTime,
        lastSessionCheckInTime,
        totalMinutes,
        earliestPunchInTime,
        machinePunchOutTime,
      } = json.data;
      const source = json.data?.source || 'manual';
      const resolvedStatus = status || 'checked-out';
      const baseMinutes = baseMinutesFromCheckinStatus({
        status: resolvedStatus,
        checkInTime,
        totalMinutes,
        source,
        nowDate: new Date(Date.now() + serverOffsetMs),
      });

      setTimeState({
        status: resolvedStatus,
        checkInTime: resolvedStatus === 'checked-in' ? checkInTime || null : null,
        checkOutTime: resolvedStatus === 'checked-out' ? checkOutTime || machinePunchOutTime || null : null,
        lastSessionCheckInTime: lastSessionCheckInTime || null,
        earliestPunchInTime: earliestPunchInTime || null,
        machinePunchOutTime: machinePunchOutTime || null,
        totalMinutes: resolvedStatus === 'checked-out' ? Number(totalMinutes || 0) : baseMinutes,
        source,
      });
    } catch (err) {
      console.error('Attendance card status fetch failed', err);
    }
  }, [employeeId, selectedCompany, serverOffsetMs]);

  useEffect(() => {
    if (!pageVisible) return undefined;
    fetchStatus();
    const interval = setInterval(fetchStatus, STATUS_POLL_MS);
    return () => clearInterval(interval);
  }, [fetchStatus, pageVisible]);

  // Live timer tick only while checked in (checked-out time is frozen).
  useEffect(() => {
    if (timeState.status !== 'checked-in') return undefined;
    const tick = setInterval(() => setNow(new Date(Date.now() + serverOffsetMs)), 1000);
    return () => clearInterval(tick);
  }, [timeState.status, serverOffsetMs]);

  const workedMinutes = useMemo(() => {
    if (timeState.status === 'checked-out') {
      return Math.max(0, Number(timeState.totalMinutes || 0));
    }
    if (timeState.status !== 'checked-in' || !timeState.checkInTime) {
      return Math.max(0, Number(timeState.totalMinutes || 0));
    }
    const checkInDate = new Date(timeState.checkInTime);
    const drift = String(timeState.source || 'manual') === 'manual' ? 0 : BIOMETRIC_TIME_DRIFT_MINUTES;
    const effectiveCheckIn = drift ? new Date(checkInDate.getTime() + drift * 60000) : checkInDate;
    const nowDate = new Date(now);
    if (!Number.isFinite(effectiveCheckIn.getTime()) || !Number.isFinite(nowDate.getTime())) {
      return Math.max(0, Number(timeState.totalMinutes || 0));
    }
    const elapsed = (nowDate.getTime() - effectiveCheckIn.getTime()) / 60000;
    const base = Number(timeState.totalMinutes || 0);
    return Math.max(0, base + Math.max(0, elapsed));
  }, [timeState, now]);

  const handleToggleCheck = async () => {
    if (!employeeId) return;
    if (timeState.source === 'machine') return;

    const token = localStorage.getItem('auth_token');
    const company =
      selectedCompany || (typeof window !== 'undefined' ? sessionStorage.getItem('selectedCompany') : null);
    const isCheckingIn = timeState.status === 'checked-out';
    let apiUrl = `/api/portals/employee-portal/${isCheckingIn ? 'checkin' : 'checkout'}`;
    if (company) apiUrl += `?company=${encodeURIComponent(company)}`;

    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ employeeId }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.success) {
      alert(json?.error || `Failed to ${isCheckingIn ? 'check in' : 'check out'}`);
      return;
    }
    await fetchStatus();
  };

  const pct = Math.min(100, Math.round((workedMinutes / WORKDAY_TARGET_MINUTES) * 100));
  const expectedCheckout =
    timeState.status === 'checked-in' && timeState.checkInTime
      ? formatExpectedCheckout(timeState.checkInTime, timeState.source)
      : null;

  return (
    <div className="relative">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Attendance</p>
            <p className="mt-2 font-mono text-4xl font-semibold tracking-tight text-slate-900">
              {formatHmsTimer(workedMinutes)}
            </p>
            <div className="mt-1 text-xs text-slate-500">
              {timeState.status === 'checked-in' && timeState.checkInTime ? (
                <div className="flex flex-col items-start gap-1.5">
                  <span>Checked in at {formatTime(timeState.checkInTime, timeState.source)}</span>
                  {expectedCheckout ? (
                    <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                      Expected checkout {expectedCheckout}
                    </span>
                  ) : null}
                </div>
              ) : timeState.status === 'checked-out' &&
                (timeState.checkOutTime || timeState.machinePunchOutTime) ? (
                <span>
                  {(timeState.lastSessionCheckInTime || timeState.checkInTime) && (
                    <>
                      Checked in at{' '}
                      {formatTime(timeState.lastSessionCheckInTime || timeState.checkInTime, timeState.source)} ·{' '}
                    </>
                  )}
                  Checked out at{' '}
                  {formatTime(
                    timeState.checkOutTime || timeState.machinePunchOutTime,
                    timeState.machinePunchOutTime ? 'machine' : timeState.source
                  )}
                </span>
              ) : (
                'Not checked in yet'
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3">
            <CircularProgress value={pct} />
            <div className="text-right">
              <p className="text-[11px] font-semibold text-slate-500">Target</p>
              <p className="text-sm font-semibold text-slate-900">8:30</p>
              <p className="text-[11px] text-slate-500">{pct}%</p>
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-2">
          {timeState.source === 'machine' ? (
            <div className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
              {timeState.status === 'checked-out'
                ? 'Session closed from biometric punch-out (3 PM or later)'
                : 'Checked in via biometric'}
            </div>
          ) : (
            <Button
              onClick={handleToggleCheck}
              className={[
                'w-full rounded-2xl shadow-sm',
                timeState.status === 'checked-in'
                  ? 'border border-rose-200 bg-white text-rose-700 hover:bg-rose-50'
                  : '',
              ].join(' ')}
            >
              {timeState.status === 'checked-in' ? (
                <>
                  <Square className="mr-2 h-4 w-4" />
                  Check out
                </>
              ) : (
                <>
                  <Play className="mr-2 h-4 w-4" />
                  Check in
                </>
              )}
            </Button>
          )}
        </div>
    </div>
  );
}
