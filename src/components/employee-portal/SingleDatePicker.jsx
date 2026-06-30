'use client';

import { useMemo, useState } from 'react';
import { format, startOfDay } from 'date-fns';
import { Calendar as CalendarIcon } from 'lucide-react';
import { DayPicker } from 'react-day-picker';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import {
  nativeCalendarClassNames,
  nativeCalendarComponents,
  NativeCalendarFooter,
} from '@/components/employee-portal/nativeCalendarShared';
import 'react-day-picker/style.css';

export default function SingleDatePicker({
  id = 'single-date',
  value,
  onChange,
  className = '',
  disabled = false,
  placeholder = 'mm/dd/yyyy',
}) {
  const [open, setOpen] = useState(false);
  const currentYear = new Date().getFullYear();
  const todayStart = useMemo(() => startOfDay(new Date()), []);

  const isBeforeToday = (date) => date && startOfDay(date) < todayStart;

  const handleSelect = (date) => {
    if (!date) {
      onChange?.(undefined);
      return;
    }
    if (isBeforeToday(date)) return;
    onChange?.(date);
  };

  const handleClear = () => {
    onChange?.(undefined);
    setOpen(false);
  };

  const handleDone = () => {
    setOpen(false);
  };

  const display = value ? format(value, 'MM/dd/yyyy') : '';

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
            {display || placeholder}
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
          mode="single"
          selected={value}
          onSelect={handleSelect}
          numberOfMonths={1}
          showOutsideDays
          captionLayout="dropdown"
          navLayout="after"
          defaultMonth={value || todayStart}
          startMonth={todayStart}
          endMonth={new Date(currentYear + 5, 11)}
          disabled={{ before: todayStart }}
          classNames={nativeCalendarClassNames}
          components={nativeCalendarComponents}
        />
        <NativeCalendarFooter onClear={handleClear} onDone={handleDone} />
      </PopoverContent>
    </Popover>
  );
}
