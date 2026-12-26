'use client';

import { getJalaliDays, getJalaliYears, jalaliMonthNames } from '@/lib/jalali';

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
  const selectedYearIndex = years.indexOf(value.year);

  function update(partial: Partial<JalaliDate>) {
    const next = { ...value, ...partial };
    const maximumDay = getJalaliDays(next.month).length;
    onChange({ ...next, day: Math.min(next.day, maximumDay) });
  }

  const dayValues = Array.from({ length: 5 }, (_, index) => {
    const offset = index - 2;
    const day = ((value.day - 1 + offset + days.length) % days.length) + 1;
    return { day, offset };
  });
  const monthValues = Array.from({ length: 5 }, (_, index) => {
    const offset = index - 2;
    const absoluteMonth = value.month - 1 + offset;
    const month = ((absoluteMonth % 12) + 12) % 12 + 1;
    const year = value.year + Math.floor(absoluteMonth / 12);
    return { month, year, offset };
  });
  const yearValues = Array.from({ length: 5 }, (_, index) => {
    const offset = index - 2;
    return { year: years[selectedYearIndex + offset] ?? value.year - offset, offset };
  });
  const selectedClass = 'jalali-wheel-item jalali-wheel-item-selected';
  const mutedClass = 'jalali-wheel-item jalali-wheel-item-muted';

  return (
    <div aria-label="انتخاب تاریخ تولد" className="jalali-wheel" dir="ltr">
      <div aria-hidden="true" className="jalali-wheel-selection" />
      <div aria-label="روز" className="jalali-wheel-column" onWheel={(event) => { if (event.deltaY !== 0) update({ day: ((value.day - 1 + Math.sign(event.deltaY) + days.length) % days.length) + 1 }); }} role="group">
        {dayValues.map(({ day, offset }) => (
          <button aria-label={`روز ${day.toLocaleString('fa-IR', { useGrouping: false })}`} aria-pressed={offset === 0} className={offset === 0 ? selectedClass : mutedClass} disabled={disabled} key={`${day}-${offset}`} type="button" onClick={() => update({ day })}>
            {day.toLocaleString('fa-IR', { useGrouping: false })}
          </button>
        ))}
      </div>
      <div aria-label="ماه" className="jalali-wheel-column" onWheel={(event) => { if (event.deltaY !== 0) update({ month: ((value.month - 1 + Math.sign(event.deltaY) + 12) % 12) + 1 }); }} role="group">
        {monthValues.map(({ month, year, offset }) => (
          <button aria-label={`ماه ${jalaliMonthNames[month - 1]}`} aria-pressed={offset === 0} className={offset === 0 ? selectedClass : mutedClass} disabled={disabled} key={`${month}-${year}-${offset}`} type="button" onClick={() => update({ month, year })}>
            {jalaliMonthNames[month - 1]}
          </button>
        ))}
      </div>
      <div aria-label="سال" className="jalali-wheel-column" onWheel={(event) => { if (event.deltaY !== 0) update({ year: value.year - Math.sign(event.deltaY) }); }} role="group">
        {yearValues.map(({ year, offset }) => (
          <button aria-label={`سال ${year.toLocaleString('fa-IR', { useGrouping: false })}`} aria-pressed={offset === 0} className={offset === 0 ? selectedClass : mutedClass} disabled={disabled} key={`${year}-${offset}`} type="button" onClick={() => update({ year })}>
            {year.toLocaleString('fa-IR', { useGrouping: false })}
          </button>
        ))}
      </div>
    </div>
  );
}
