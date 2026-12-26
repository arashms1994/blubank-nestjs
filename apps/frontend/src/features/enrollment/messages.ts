import type { EnrollmentErrorCode } from './api/enrollment-service';

export const enrollmentErrorMessages: Record<EnrollmentErrorCode, string> = {
  InvalidCode: 'کد تایید واردشده معتبر نیست.',
  RateLimited: 'درخواست‌های شما بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.',
  UsernameTaken: 'این نام کاربری قبلاً انتخاب شده است.',
  ReferralUnknown: 'کد معرف پیدا نشد.',
  NationalIdTaken: 'این کد ملی قبلاً ثبت شده است.',
  VideoTooLarge: 'حجم ویدئو باید کمتر از ۱۰ مگابایت باشد.',
  Locked: 'درخواست شما موقتاً قفل شده است. کمی بعد دوباره تلاش کنید.',
  Network: 'ارتباط برقرار نشد. اتصال خود را بررسی کنید.',
  Timeout: 'پاسخی دریافت نشد. دوباره تلاش کنید.',
  Unknown: 'مشکلی پیش آمد. دوباره تلاش کنید.',
};
