import { z } from 'zod';

function tehranCalendarDate(now: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA-u-ca-gregory-nu-latn', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const values = new Map(parts.map((part) => [part.type, part.value]));
  return `${values.get('year')}-${values.get('month')}-${values.get('day')}`;
}

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function isAdultOnTehranDate(value: string, now: Date): boolean {
  if (!isCalendarDate(value)) {
    return false;
  }
  const today = tehranCalendarDate(now);
  if (value > today) {
    return false;
  }

  const eighteenthBirthday = new Date(`${today}T00:00:00.000Z`);
  eighteenthBirthday.setUTCFullYear(eighteenthBirthday.getUTCFullYear() - 18);
  return value <= eighteenthBirthday.toISOString().slice(0, 10);
}

export const birthDateSchema = z
  .object({
    birthDate: z.string().refine((value) => isAdultOnTehranDate(value, new Date())),
  })
  .meta({ id: 'EnrollmentBirthDateRequest' });

export type BirthDateDto = z.infer<typeof birthDateSchema>;
