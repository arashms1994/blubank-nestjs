'use client';

import { Smartphone } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Field } from '@/components/ui/field';
import { phoneSchema, toLatinDigits } from '@/features/enrollment/schemas/fields';

import { EnrollmentLayout, RoundNextButton } from '../components/enrollment-layout';
import type { ScreenFixture } from '../dev/fixtures';

export function PhoneScreen({
  fixture,
  initialValue,
  onBack,
  onContinue,
}: {
  fixture: ScreenFixture;
  initialValue: string;
  onBack: () => void;
  onContinue: (phone: string) => void;
}) {
  const [phone, setPhone] = useState(fixture.value ?? initialValue);
  const [error, setError] = useState(fixture.error ?? '');
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (fixture.value !== undefined) setPhone(fixture.value);
    if (fixture.error) setError(fixture.error);
    if (fixtureStateFocus(fixture)) document.getElementById('phone-number')?.focus();
  }, [fixture]);

  const valid = phoneSchema.safeParse(phone).success;
  const validationError = touched && phone && !valid ? 'شماره تلفن همراه معتبر نیست.' : '';
  return (
    <EnrollmentLayout
      footer={
        <div className="flex w-full items-center justify-between gap-4">
          <p className="text-sm text-primary">در ادامه کد تایید برای شما ارسال می‌شود</p>
          <RoundNextButton disabled={!valid || Boolean(error)} onClick={() => onContinue(phone)} />
        </div>
      }
      supportOpen={fixture.openSupport}
      title="ساخت حساب کاربری"
      onBack={onBack}
    >
      <div className="grid gap-2">
        <label aria-hidden="true" className="text-base font-semibold" htmlFor="phone-number">
          شماره تلفن همراه خود را وارد کنید
        </label>
        <div className="relative">
          <Smartphone aria-hidden="true" className="absolute end-4 top-1/2 z-10 size-6 -translate-y-1/2 text-primary" />
          <Field
            autoFocus={fixtureStateFocus(fixture)}
            autoComplete="tel-national"
              className={`h-14 bg-muted pe-14 text-right text-base${error || validationError ? '' : ' border-primary'}`}
            containerClassName="grid gap-0"
              dir="ltr"
            id="phone-number"
            inputMode="numeric"
            label="شماره تلفن همراه خود را وارد کنید"
            labelClassName="sr-only"
            maxLength={11}
            placeholder="مانند: ۰۹۱۲ ۳۴۵ ۶۷۸۹"
            value={phone}
            error={error || validationError}
            onBlur={() => setTouched(true)}
            onChange={(event) => {
              setPhone(toLatinDigits(event.currentTarget.value.replace(/\s/g, '')));
              setError('');
            }}
          />
        </div>
      </div>
    </EnrollmentLayout>
  );
}

function fixtureStateFocus(fixture: ScreenFixture): boolean {
  return fixture.focus === true;
}
