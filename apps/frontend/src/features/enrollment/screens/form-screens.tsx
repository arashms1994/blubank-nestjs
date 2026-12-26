'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Search, Ticket, X } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { Button, PrimaryButton } from '@/components/ui/button';
import { Field, PasswordField } from '@/components/ui/field';
import { Icon } from '@/components/ui/icons';
import {
  passwordFormSchema,
  referralFormSchema,
  usernameFormSchema,
} from '@/features/enrollment/schemas/fields';

import { EnrollmentLayout, RoundNextButton } from '../components/enrollment-layout';
import { ScreenField } from '../components/screen-field';
import type { ScreenFixture } from '../dev/fixtures';

export function ReferralScreen({
  fixture,
  initialValue,
  onBack,
  onContinue,
  onSkip,
}: {
  fixture: ScreenFixture;
  initialValue: string;
  onBack: () => void;
  onContinue: (referral: string) => void | Promise<void>;
  onSkip: () => void;
}) {
  const form = useForm<{ referral: string }>({
    resolver: zodResolver(referralFormSchema),
    defaultValues: { referral: fixture.value ?? initialValue },
    mode: 'onBlur',
  });
  const registration = form.register('referral');
  const error = fixture.error ?? form.formState.errors.referral?.message;
  return (
    <EnrollmentLayout
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <p className="whitespace-nowrap text-sm text-muted-foreground">کد معرف اختیاری است و می‌توانید از این مرحله بگذرید</p>
          <RoundNextButton
            disabled={fixture.loading}
            loading={fixture.loading}
            onClick={() => void form.handleSubmit(({ referral }) => referral ? onContinue(referral) : onSkip())()}
          />
        </div>
      }
      title="ساخت حساب کاربری"
      onBack={onBack}
    >
      <div className="grid gap-4">
        <h2 className="text-base font-semibold">اگر کد معرف دارید وارد کنید</h2>
        <div className="relative">
          <Ticket aria-hidden="true" className="absolute end-4 top-1/2 z-10 size-6 -translate-y-1/2 text-primary" />
          <Field
            autoCapitalize="characters"
            autoComplete="off"
            className="h-14 border-ring bg-muted pe-14 text-base latin-digits"
            error={error}
            label="کد معرف"
            labelClassName="sr-only"
            placeholder="کد معرف (اختیاری)"
            {...registration}
            onChange={(event) => {
              void registration.onChange(event);
              if (form.formState.touchedFields.referral) form.clearErrors('referral');
            }}
          />
        </div>
      </div>
    </EnrollmentLayout>
  );
}

export function UsernameScreen({
  fixture,
  initialValue,
  onBack,
  onContinue,
}: {
  fixture: ScreenFixture;
  initialValue: string;
  onBack: () => void;
  onContinue: (username: string) => void;
}) {
  const form = useForm<{ username: string }>({
    resolver: zodResolver(usernameFormSchema),
    defaultValues: { username: fixture.value ?? initialValue },
    mode: 'onBlur',
  });
  const error = fixture.error ?? form.formState.errors.username?.message;
  const valueIsValid = usernameFormSchema.safeParse({ username: form.watch('username') }).success;
  return (
    <EnrollmentLayout
      footer={<RoundNextButton disabled={!valueIsValid || Boolean(error)} onClick={() => void form.handleSubmit(({ username }) => onContinue(username))()} />}
      title="ساخت حساب کاربری"
      onBack={onBack}
    >
        <div className="grid gap-2">
          <h2 className="text-base font-semibold">نام کاربری دلخواه وارد کنید</h2>
        <div className="relative">
          <span aria-hidden="true" className="absolute start-4 top-1/2 z-10 -translate-y-1/2 text-lg text-muted-foreground">@</span>
          <ScreenField
            autoCapitalize="none"
            autoComplete="username"
              autoFocus={fixture.focus === true}
            className="latin-digits ps-12"
            error={error}
            label="نام کاربری"
            labelClassName="sr-only"
            placeholder="نام کاربری"
            spellCheck={false}
            {...form.register('username')}
          />
        </div>
        <p className="text-sm text-muted-foreground">با حرف انگلیسی شروع شود و حداقل ۵ کاراکتر باشد.</p>
      </div>
    </EnrollmentLayout>
  );
}

export function PasswordScreen({
  fixture,
  onBack,
  onContinue,
}: {
  fixture: ScreenFixture;
  onBack: () => void;
  onContinue: (password: string) => void;
}) {
  const form = useForm<{ password: string }>({
    resolver: zodResolver(passwordFormSchema),
    defaultValues: { password: fixture.value ?? '' },
    mode: 'onBlur',
  });
  const password = form.watch('password');
  const error = fixture.error ?? form.formState.errors.password?.message;
  const valueIsValid = passwordFormSchema.safeParse({ password }).success;
  const passwordIsValid = passwordFormSchema.safeParse({ password }).success;
  const rules = [
    { label: 'شامل حروف کوچک و بزرگ انگلیسی', met: passwordIsValid },
    { label: 'شامل حداقل ۸ کاراکتر', met: passwordIsValid },
    { label: 'شامل عدد', met: passwordIsValid },
  ];
  const { onChange, ...registration } = form.register('password');
  return (
    <EnrollmentLayout
      footer={
        <div className="flex w-full items-center justify-between gap-4">
          {error ? null : <p className="text-sm text-muted-foreground">رمز عبور شما همان رمز بانکی شماست!</p>}
          <Button
            aria-label="ادامه"
            className="size-14 rounded-full"
            disabled={!valueIsValid || Boolean(error)}
            size="fab"
            variant="solid"
            onClick={() => void form.handleSubmit(({ password: next }) => onContinue(next))()}
          >
            <Icon className="size-6" name={error ? 'next' : 'check'} />
          </Button>
        </div>
      }
      title="ساخت حساب کاربری"
      onBack={onBack}
    >
      <div className="grid gap-4">
        <h2 className="text-base font-semibold">رمز عبور امنی برای خود انتخاب کنید</h2>
        <PasswordField
          autoComplete="new-password"
          autoFocus
          className="latin-digits"
          defaultVisible={fixture.visible}
          error={error}
          label="رمز عبور"
          labelClassName="sr-only"
          placeholder="رمز عبور"
          rules={rules}
          {...registration}
          onChange={(event) => {
            void onChange(event);
            form.clearErrors('password');
          }}
        />
      </div>
    </EnrollmentLayout>
  );
}

export function JobScreen({
  fixture,
  initialValue,
  onBack,
  onContinue,
}: {
  fixture: ScreenFixture;
  initialValue: string;
  onBack: () => void;
  onContinue: (job: string) => void;
}) {
  const [query, setQuery] = useState(fixture.query ?? '');
  const [selected, setSelected] = useState(fixture.value ?? initialValue);
  const occupations = [
    'کارمند / کارشناس', 'مهندس', 'مدیر', 'پزشک', 'پرستار', 'معلم', 'استاد دانشگاه', 'دانشجو',
    'فروشنده', 'کارآفرین', 'حسابدار', 'وکیل', 'مشاور', 'هنرمند', 'راننده', 'بازنشسته',
    'خانه‌دار', 'کارگر', 'کشاورز', 'طراح', 'برنامه‌نویس', 'سایر',
  ];
  const filtered = occupations.filter((job) => job.includes(query.trim()));
  return (
    <EnrollmentLayout
      footer={
        <div className="grid w-full gap-3">
          {fixture.error ? <p className="text-sm text-destructive" role="alert">{fixture.error}</p> : null}
          <PrimaryButton className="h-14 w-full text-base" disabled={!selected} onClick={() => onContinue(selected)}>
            تایید و ادامه
          </PrimaryButton>
        </div>
      }
      contentClassName="flex min-h-0 flex-1 flex-col pt-2"
      title="شناسایی هویت"
      onBack={onBack}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <div className="relative">
          <Search aria-hidden="true" className="absolute start-4 top-1/2 z-10 size-5 -translate-y-1/2 text-muted-foreground" />
          <Field
            autoFocus={Boolean(fixture.query)}
            aria-label="جست‌وجوی شغل"
            className={`h-12 border-0 bg-muted ps-12 text-base ${query ? 'pe-12' : ''}`}
            label="جست‌وجوی شغل"
            labelClassName="sr-only"
            placeholder="جست‌وجوی شغل"
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
          />
          {query ? (
            <button
              aria-label="پاک‌کردن جست‌وجو"
              className="absolute left-4 top-1/2 -translate-y-1/2 text-primary"
              type="button"
              onClick={() => setQuery('')}
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          ) : null}
        </div>
        <h2 className="text-base font-semibold">شغل خود را انتخاب کنید</h2>
        <div aria-label="فهرست شغل‌ها" className="min-h-0 flex-1 overflow-y-auto pb-2" role="listbox">
          {filtered.map((job) => (
            <button
              key={job}
              aria-selected={selected === job}
              className={`flex ${query ? 'min-h-8' : 'min-h-14'} w-full items-center justify-between px-1 text-right text-sm hover:bg-muted`}
              role="option"
              type="button"
              onClick={() => setSelected(job)}
            >
              {query && job === 'مهندس' ? 'مهندس (رایانه، راه و ساختمان، پزشکی، صنعت و ...)' : job}
              {selected === job && !query ? <Check aria-hidden="true" className="size-5 text-primary" /> : null}
            </button>
          ))}
          {filtered.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">نتیجه‌ای پیدا نشد.</p> : null}
        </div>
      </div>
    </EnrollmentLayout>
  );
}
