import { ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';

export const nativeCalendarClassNames = {
  root: 'leave-native-picker w-[296px] bg-white p-3',
  months: 'relative',
  month: 'space-y-2',
  month_caption: 'flex items-center justify-between gap-2 mb-2 px-0.5',
  dropdowns: 'flex items-center gap-1',
  dropdown:
    'appearance-none border-0 bg-transparent text-sm font-semibold text-slate-900 outline-none cursor-pointer pr-5',
  months_dropdown: 'text-sm font-semibold text-slate-900',
  years_dropdown: 'text-sm font-semibold text-slate-900',
  caption_label: 'sr-only',
  nav: 'flex flex-col gap-0.5',
  button_previous:
    'inline-flex h-6 w-6 items-center justify-center rounded-sm text-slate-700 hover:bg-slate-100 disabled:opacity-40',
  button_next:
    'inline-flex h-6 w-6 items-center justify-center rounded-sm text-slate-700 hover:bg-slate-100 disabled:opacity-40',
  month_grid: 'w-full border-collapse',
  weekdays: 'flex',
  weekday: 'w-10 text-center text-xs font-normal text-slate-900',
  week: 'mt-1 flex w-full',
  day: 'relative p-0 text-center',
  day_button:
    'inline-flex h-9 w-10 items-center justify-center rounded-sm text-sm font-normal text-slate-900 hover:bg-slate-100 focus:outline-none',
  selected:
    '!bg-slate-700 !text-white hover:!bg-slate-700 hover:!text-white focus:!bg-slate-700 focus:!text-white',
  range_start:
    '!bg-slate-700 !text-white rounded-sm hover:!bg-slate-700 hover:!text-white',
  range_end:
    '!bg-slate-700 !text-white rounded-sm hover:!bg-slate-700 hover:!text-white',
  range_middle: 'bg-slate-100 text-slate-900 rounded-none',
  outside: 'text-slate-400 opacity-100',
  disabled: 'text-slate-300 opacity-40 cursor-not-allowed hover:bg-transparent',
  today: 'font-semibold text-slate-900',
};

export const nativeCalendarComponents = {
  Chevron: ({ orientation, className, ...props }) => {
    if (orientation === 'up') {
      return <ChevronUp className={cn('h-4 w-4', className)} {...props} />;
    }
    return <ChevronDown className={cn('h-4 w-4', className)} {...props} />;
  },
  PreviousMonthButton: ({ className, ...props }) => (
    <button type="button" className={className} {...props} aria-label="Previous month">
      <ChevronUp className="h-4 w-4" />
    </button>
  ),
  NextMonthButton: ({ className, ...props }) => (
    <button type="button" className={className} {...props} aria-label="Next month">
      <ChevronDown className="h-4 w-4" />
    </button>
  ),
};

export function NativeCalendarFooter({ onClear, onDone }) {
  return (
    <div className="flex items-center justify-between border-t border-slate-200 px-4 py-2.5">
      <button
        type="button"
        onClick={onClear}
        className="text-sm font-medium text-blue-600 hover:text-blue-700"
      >
        Clear
      </button>
      <button
        type="button"
        onClick={onDone}
        className="text-sm font-medium text-blue-600 hover:text-blue-700"
      >
        Done
      </button>
    </div>
  );
}
