import { addDays, format, startOfDay } from 'date-fns';

export const LEAVE_WFH_PAST_DAYS = 30;
export const LEAVE_WFH_FUTURE_DAYS = 60;

export const LEAVE_TYPE_OPTIONS = ['Leave', 'Work From Home'];

/** DB balance key for the general leave bucket (displayed as "Leave"). */
export const LEAVE_BALANCE_KEY = 'Casual Leave';
export const WFH_BALANCE_KEY = 'Work From Home';
export const MATERNITY_BALANCE_KEY = 'Maternity Leave';

export function formatLeaveTypeLabel(leaveType) {
  const raw = String(leaveType || '').trim();
  if (!raw) return 'Leave';
  const lower = raw.toLowerCase();
  if (lower === 'casual leave' || lower === 'time off' || lower === 'leave') return 'Leave';
  if (lower === 'work from home' || lower === 'wfh') return 'Work From Home';
  if (lower === 'maternity leave' || lower === 'maternity') return 'Maternity Leave';
  return raw;
}

export function resolveLeaveBalance(balancesOrList, kind = 'leave') {
  if (balancesOrList && !Array.isArray(balancesOrList)) {
    const b = balancesOrList;
    if (kind === 'wfh') return Number(b[WFH_BALANCE_KEY] ?? 0);
    if (kind === 'maternity') return Number(b[MATERNITY_BALANCE_KEY] ?? 0);
    return Number(b[LEAVE_BALANCE_KEY] ?? b.Leave ?? 0);
  }
  const list = Array.isArray(balancesOrList) ? balancesOrList : [];
  if (kind === 'wfh') {
    const item = list.find((row) => String(row?.type || '').toLowerCase() === 'work from home');
    return Number(item?.balance ?? 0);
  }
  if (kind === 'maternity') {
    const item = list.find((row) => {
      const t = String(row?.type || '').toLowerCase();
      return t === 'maternity leave' || t === 'maternity';
    });
    return item == null ? null : Number(item?.balance ?? 0);
  }
  const item = list.find((row) => {
    const t = String(row?.type || '').toLowerCase();
    return t === 'leave' || t === 'casual leave' || t === 'time off';
  });
  return Number(item?.balance ?? 0);
}

export function getLeaveWfhDateWindow(referenceDate = new Date()) {
  const today = startOfDay(referenceDate);
  return {
    min: addDays(today, -LEAVE_WFH_PAST_DAYS),
    max: addDays(today, LEAVE_WFH_FUTURE_DAYS),
    today,
  };
}

export function isDateInLeaveWfhWindow(date, referenceDate = new Date()) {
  if (!date) return false;
  const d = startOfDay(date);
  const { min, max } = getLeaveWfhDateWindow(referenceDate);
  return d >= min && d <= max;
}

export function leaveWfhMinDateKey(referenceDate = new Date()) {
  return format(getLeaveWfhDateWindow(referenceDate).min, 'yyyy-MM-dd');
}

export function leaveWfhMaxDateKey(referenceDate = new Date()) {
  return format(getLeaveWfhDateWindow(referenceDate).max, 'yyyy-MM-dd');
}

export function leaveWfhWindowErrorMessage(referenceDate = new Date()) {
  const { min, max } = getLeaveWfhDateWindow(referenceDate);
  return `You can apply only from ${format(min, 'MMM dd, yyyy')} to ${format(max, 'MMM dd, yyyy')} (up to ${LEAVE_WFH_PAST_DAYS} days in the past and ${LEAVE_WFH_FUTURE_DAYS} days ahead).`;
}

export function validateLeaveWfhDateRange(from, to, referenceDate = new Date()) {
  if (!from || !to) {
    return { ok: false, error: 'Please select date(s) within the allowed window.' };
  }
  if (!isDateInLeaveWfhWindow(from, referenceDate) || !isDateInLeaveWfhWindow(to, referenceDate)) {
    return { ok: false, error: leaveWfhWindowErrorMessage(referenceDate) };
  }
  return { ok: true };
}
