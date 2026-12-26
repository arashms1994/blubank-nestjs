'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarDays, UserRound } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { DateWheels, type JalaliDate } from '@/components/ui/date-wheels';
import { Icon } from '@/components/ui/icons';
import { birthDateFormSchema, fullNameFieldSchema, nationalIdFormSchema, toLatinDigits } from '@/features/enrollment/schemas/fields';

import { EnrollmentLayout, RoundNextButton } from '../components/enrollment-layout';
import { ScreenField } from '../components/screen-field';
import type { ScreenFixture } from '../dev/fixtures';

function parseBirthDate(value: string): JalaliDate {
  const [year = '1380', month = '01', day = '01'] = value.split('/');
  return { year: Number(year) || 1380, month: Number(month) || 1, day: Number(day) || 1 };
}

function currentJalaliDate(): JalaliDate {
  const parts = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    day: '2-digit',
    month: '2-digit',
    timeZone: 'Asia/Tehran',
    year: 'numeric',
  }).formatToParts(new Date());
  const part = (type: string, fallback: string) => toLatinDigits(parts.find((item) => item.type === type)?.value ?? fallback);
  return { year: Number(part('year', '1405')), month: Number(part('month', '01')), day: Number(part('day', '01')) };
}

function isAdult(birthDate: JalaliDate): boolean {
  const today = currentJalaliDate();
  const age = today.year - birthDate.year;
  return age > 18 || (age === 18 && (today.month > birthDate.month || (today.month === birthDate.month && today.day >= birthDate.day)));
}

export function NationalIdScreen({
  fixture,
  initialValue,
  onBack,
  onContinue,
}: {
  fixture: ScreenFixture;
  initialValue: string;
  onBack: () => void;
  onContinue: (value: string) => void;
}) {
  const form = useForm<{ nationalId: string }>({
    resolver: zodResolver(nationalIdFormSchema),
    defaultValues: { nationalId: fixture.value ?? initialValue },
    mode: 'onBlur',
  });
  const value = form.watch('nationalId');
  const error = fixture.error ?? form.formState.errors.nationalId?.message;
  const valid = nationalIdFormSchema.safeParse({ nationalId: value }).success;
  const registration = form.register('nationalId');
  return (
    <EnrollmentLayout footer={<RoundNextButton disabled={!valid || Boolean(error)} onClick={() => void form.handleSubmit(({ nationalId }) => onContinue(nationalId))()} />} title="ساخت حساب کاربری" onBack={onBack}>
      <ScreenField
        autoFocus={fixture.focus === true}
        icon={IconNationalId}
        inputMode="numeric"
        label="کد ملی خود را وارد کنید"
        maxLength={10}
        placeholder="کد ملی ۱۰ رقمی"
        {...registration}
        error={error}
        value={value}
        onChange={(event) => form.setValue('nationalId', toLatinDigits(event.currentTarget.value).slice(0, 10), { shouldDirty: true, shouldValidate: form.formState.touchedFields.nationalId })}
      />
    </EnrollmentLayout>
  );
}

function IconNationalId({ className }: { className?: string }) {
  return <Icon className={className} name="national-id" />;
}

export function FullNameScreen({
  fixture,
  firstName,
  lastName,
  onBack,
  onContinue,
}: {
  fixture: ScreenFixture;
  firstName: string;
  lastName: string;
  onBack: () => void;
  onContinue: (firstName: string, lastName: string) => void;
}) {
  const initialFullName = fixture.value ?? [firstName, lastName].filter(Boolean).join(' ');
  const form = useForm<{ fullName: string }>({
    resolver: zodResolver(fullNameFieldSchema),
    defaultValues: { fullName: initialFullName },
    mode: 'onBlur',
  });
  const fullName = form.watch('fullName');
  const registration = form.register('fullName');
  return (
    <EnrollmentLayout footer={<RoundNextButton disabled={!fullName.trim()} onClick={() => void form.handleSubmit(({ fullName: value }) => { const parts = value.trim().split(/\s+/); const last = parts.pop() ?? ''; onContinue(parts.join(' '), last); })()} />} title="ساخت حساب کاربری" onBack={onBack}>
      <div className="grid gap-2">
        <h2 className="text-base font-semibold">نام و نام خانوادگی خود را وارد کنید</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          باید دقیقاً مطابق کارت ملی شما باشد. این نام را در ویدیوی احراز هویت می‌خوانید و با کد ملی‌تان بررسی می‌شود؛ اگر مطابقت نداشته باشد، درخواستتان تایید نمی‌شود.
        </p>
          <ScreenField autoFocus={fixture.focus === true} icon={UserRound} label="نام و نام خانوادگی" labelClassName="sr-only" placeholder="نام و نام خانوادگی" {...registration} value={fullName} onChange={(event) => form.setValue('fullName', event.currentTarget.value, { shouldDirty: true, shouldValidate: form.formState.touchedFields.fullName })} />
        <p className="text-sm text-muted-foreground">مثلاً: زهرا محمدی</p>
      </div>
    </EnrollmentLayout>
  );
}

export function BirthDateScreen({
  fixture,
  initialValue,
  onBack,
  onContinue,
}: {
  fixture: ScreenFixture;
  initialValue: string;
  onBack: () => void;
  onContinue: (value: string) => void;
}) {
  const initialDate = fixture.value ?? (initialValue || '1380/01/01');
  const form = useForm<{ birthDate: string }>({ resolver: zodResolver(birthDateFormSchema), defaultValues: { birthDate: initialDate }, mode: 'onBlur' });
  const [value, setValue] = useState(parseBirthDate(initialDate));
  const [open, setOpen] = useState(true);
  const formatted = `${value.year}/${String(value.month).padStart(2, '0')}/${String(value.day).padStart(2, '0')}`;
  const oldEnough = isAdult(value);
  return (
    <EnrollmentLayout
      footerClassName="relative z-10 mb-48"
      footer={
        <div className="flex w-full items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">باید حداقل ۱۸ سال داشته باشید</p>
          <RoundNextButton disabled={!oldEnough || !birthDateFormSchema.safeParse({ birthDate: formatted }).success} onClick={() => { form.setValue('birthDate', formatted, { shouldValidate: true }); void form.handleSubmit(({ birthDate }) => onContinue(birthDate))(); }} />
        </div>
      }
      title="ساخت حساب کاربری"
      onBack={onBack}
    >
      <div className="grid gap-5">
        <ScreenField
            autoFocus={fixture.focus === true}
          icon={CalendarDays}
          label="تاریخ تولد خود را وارد کنید"
          readOnly
          value={formatted}
          onClick={() => setOpen((current) => !current)}
        />
        {open ? <DateWheels currentYear={currentJalaliDate().year} value={value} onChange={(next) => { setValue(next); form.setValue('birthDate', `${next.year}/${String(next.month).padStart(2, '0')}/${String(next.day).padStart(2, '0')}`, { shouldDirty: true, shouldValidate: form.formState.touchedFields.birthDate }); }} /> : null}
      </div>
    </EnrollmentLayout>
  );
}
