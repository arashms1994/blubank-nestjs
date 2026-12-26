import { isPhoneNumberValid, verifyIranianNationalId } from '@persian-tools/persian-tools';
import { z } from 'zod';

export function toLatinDigits(value: string): string {
  return value.replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
}

export const phoneSchema = z.string().transform(toLatinDigits).pipe(
  z.string().refine(isPhoneNumberValid, 'شماره تلفن همراه معتبر نیست.'),
);

export const otpSchema = z.string().transform(toLatinDigits).pipe(
  z.string().regex(/^\d{6}$/, 'کد تایید باید ۶ رقم باشد.'),
);

export const nationalIdSchema = z.string().transform(toLatinDigits).pipe(
  z.string().refine(verifyIranianNationalId, 'کد ملی معتبر نیست.'),
);

export const birthDateSchema = z.string().regex(/^\d{4}\/\d{2}\/\d{2}$/, 'تاریخ تولد معتبر نیست.');

export const usernameSchema = z.string().regex(/^[A-Za-z][A-Za-z0-9_]{4,19}$/, 'نام کاربری باید با حرف انگلیسی شروع شود و دست‌کم ۵ نویسه داشته باشد.');

export const passwordSchema = z.string()
  .min(8, 'رمز عبور باید دست‌کم ۸ نویسه داشته باشد.')
  .regex(/[A-Z]/, 'رمز عبور باید یک حرف بزرگ انگلیسی داشته باشد.')
  .regex(/[a-z]/, 'رمز عبور باید یک حرف کوچک انگلیسی داشته باشد.')
  .regex(/\d/, 'رمز عبور باید یک عدد داشته باشد.');

export const nationalIdFormSchema = z.object({ nationalId: nationalIdSchema });
export const fullNameFormSchema = z.object({
  firstName: z.string().trim().min(1, 'نام را وارد کنید.'),
  lastName: z.string().trim().min(1, 'نام خانوادگی را وارد کنید.'),
});
export const fullNameFieldSchema = z.object({
  fullName: z.string().trim().min(1, 'نام و نام خانوادگی را وارد کنید.'),
});
export const birthDateFormSchema = z.object({ birthDate: birthDateSchema });
export const referralFormSchema = z.object({
  referral: z.string().trim().regex(/^(|[A-Za-z0-9]{4,20})$/, 'کد معرف معتبر نیست.'),
});
export const usernameFormSchema = z.object({ username: usernameSchema });
export const passwordFormSchema = z.object({ password: passwordSchema });
