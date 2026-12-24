export const jalaliMonthNames = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

export function getJalaliDays(month: number): number[] {
  const dayCount = month >= 1 && month <= 6 ? 31 : month >= 7 && month <= 11 ? 30 : 29;
  return Array.from({ length: dayCount }, (_, index) => index + 1);
}

export function getJalaliYears(currentYear: number, minimumAge = 18, maximumAge = 120): number[] {
  const latestYear = currentYear - minimumAge;
  return Array.from({ length: maximumAge - minimumAge + 1 }, (_, index) => latestYear - index);
}
