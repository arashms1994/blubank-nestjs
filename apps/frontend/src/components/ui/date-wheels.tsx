'use client';

import { getJalaliDays, getJalaliYears, jalaliMonthNames } from '@/lib/jalali';
import { cn } from '@/lib/utils';

export interface JalaliDate {
  year: number;
  month: number;
  day: number;
}

export interface DateWheelsProps {
  value: JalaliDate;
  onChange: (value: JalaliDate) => void;
  currentYear: number;
  disabled?: boolean;
}

export function DateWheels({ value, onChange, currentYear, disabled = false }: DateWheelsProps) {
  const years = getJalaliYears(currentYear);
  const days = getJalaliDays(value.month);

  function update(partial: Partial<JalaliDate>) {
    const next = { ...value, ...partial };
    const maximumDay = getJalaliDays(next.month).length;
    onChange({ ...next, day: Math.min(next.day, maximumDay) });
  }

  const selectClass = cn(
    'h-12 min-w-0 rounded-control border border-input bg-background px-3 text-center text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
  );

  return (
    <div className="grid grid-cols-3 gap-2" dir="rtl">
      <label className="grid gap-2 text-xs text-muted-foreground">
        روز
        <select
          aria-label="روز"
          className={selectClass}
          disabled={disabled}
          value={value.day}
          onChange={(event) => update({ day: Number(event.currentTarget.value) })}
        >
          {days.map((day) => (
            <option key={day} value={day}>
              {day.toLocaleString('fa-IR')}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-2 text-xs text-muted-foreground">
        ماه
        <select
          aria-label="ماه"
          className={selectClass}
          disabled={disabled}
          value={value.month}
          onChange={(event) => update({ month: Number(event.currentTarget.value) })}
        >
          {jalaliMonthNames.map((month, index) => (
            <option key={month} value={index + 1}>
              {month}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-2 text-xs text-muted-foreground">
        سال
        <select
          aria-label="سال"
          className={selectClass}
          disabled={disabled}
          value={value.year}
          onChange={(event) => update({ year: Number(event.currentTarget.value) })}
        >
          {years.map((year) => (
            <option key={year} value={year}>
              {year.toLocaleString('fa-IR')}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
