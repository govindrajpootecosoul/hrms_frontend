'use client';

import { useMemo, useState } from 'react';
import { format, startOfDay } from 'date-fns';
import { Calendar as CalendarIcon } from 'lucide-react';
import { DayPicker } from 'react-day-picker';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { getLeaveWfhDateWindow, isDateInLeaveWfhWindow } from '@/lib/utils/leaveRequestDateWindow';
import {
  nativeCalendarClassNames,
  nativeCalendarComponents,
  NativeCalendarFooter,
} from '@/components/employee-portal/nativeCalendarShared';
import 'react-day-picker/style.css';

function formatRangeLabel(range) {
  if (!range?.from) return '';
  if (!range.to || range.from.getTime() === range.to.getTime()) {
    return format(range.from, 'MM/dd/yyyy');
  }
  return `${format(range.from, 'MM/dd/yyyy')} – ${format(range.to, 'MM/dd/yyyy')}`;
}

export default function LeaveDateRangePicker({
  id = 'leave-date-range',
  value,
  onChange,
  className = '',
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const { min: minDate, max: maxDate, today } = useMemo(() => getLeaveWfhDateWindow(), []);

  const isOutOfWindow = (date) => date && !isDateInLeaveWfhWindow(date);

  const handleSelect = (range) => {
    if (!range?.from) {
      onChange?.({ from: undefined, to: undefined });
      return;
    }

    if (isOutOfWindow(range.from) || (range.to && isOutOfWindow(range.to))) {
      return;
    }

    if (range.from && range.to) {
      onChange?.({ from: range.from, to: range.to });
      setOpen(false);
      return;
    }

    onChange?.({ from: range.from, to: range.from });
  };

  const handleClear = () => {
    onChange?.({ from: undefined, to: undefined });
    setOpen(false);
  };

  const handleDone = () => {
    setOpen(false);
  };

  const display = formatRangeLabel(value);

  return (
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          disabled={disabled}
          className={cn(
            'flex h-12 w-full items-center rounded-2xl border border-slate-300 bg-white pt-5 px-3 text-left text-sm',
            'text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/40',
            disabled && 'cursor-not-allowed opacity-50',
            className
          )}
        >
          <span className={cn('flex-1 truncate', display ? 'text-slate-900' : 'text-slate-400')}>
            {display || 'mm/dd/yyyy'}
          </span>
          <CalendarIcon className="ml-2 h-4 w-4 shrink-0 text-slate-500" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="z-[200] w-auto border border-slate-200 bg-white p-0 shadow-xl"
        align="start"
        sideOffset={6}
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DayPicker
          mode="range"
          min={1}
          selected={value}
          onSelect={handleSelect}
          numberOfMonths={1}
          showOutsideDays
          captionLayout="dropdown"
          navLayout="after"
          defaultMonth={today}
          startMonth={minDate}
          endMonth={maxDate}
          disabled={{ before: minDate, after: maxDate }}
          excludeDisabled
          classNames={nativeCalendarClassNames}
          components={nativeCalendarComponents}
        />
        <NativeCalendarFooter onClear={handleClear} onDone={handleDone} />
      </PopoverContent>
    </Popover>
  );
}
