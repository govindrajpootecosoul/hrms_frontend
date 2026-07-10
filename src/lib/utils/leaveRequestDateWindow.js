import { addDays, format, startOfDay } from 'date-fns';

export const LEAVE_WFH_PAST_DAYS = 30;
export const LEAVE_WFH_FUTURE_DAYS = 60;

export const LEAVE_TYPE_OPTIONS = ['Leave', 'Work From Home'];

export function formatLeaveTypeLabel(leaveType) {
  const raw = String(leaveType || '').trim();
  if (!raw) return 'Leave';
  const lower = raw.toLowerCase();
  if (lower === 'casual leave' || lower === 'time off' || lower === 'leave') return 'Leave';
  if (lower === 'work from home' || lower === 'wfh') return 'Work From Home';
  return raw;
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
