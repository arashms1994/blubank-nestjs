'use client';

import { useEffect, useState } from 'react';

import { OtpInput } from '@/components/ui/otp-input';
import { otpSchema, toLatinDigits } from '@/features/enrollment/schemas/fields';

import { EnrollmentLayout, RoundNextButton } from '../components/enrollment-layout';
import type { ScreenFixture } from '../dev/fixtures';

export function OtpScreen({
  fixture,
  phone,
  onBack,
  onContinue,
}: {
  fixture: ScreenFixture;
  phone: string;
  onBack: () => void;
  onContinue: (code: string) => void;
}) {
  const [code, setCode] = useState(fixture.value ?? '');
  const [error, setError] = useState(fixture.error ?? '');

  useEffect(() => {
    setCode(fixture.value ?? '');
    setError(fixture.error ?? '');
  }, [fixture]);

  return (
    <EnrollmentLayout
      footer={
        <div className="flex w-full justify-end">
          <RoundNextButton
            disabled={!otpSchema.safeParse(code).success || fixture.loading}
            label="تایید کد"
            onClick={() => onContinue(otpSchema.parse(code))}
          />
        </div>
      }
      title="ساخت حساب کاربری"
      onBack={onBack}
    >
      <div className="grid gap-3">
        <h2 className="text-base font-semibold">
          کد تایید ارسال شده به <bdi dir="ltr">{phone || '۰۹۱۲۳۴۵۶۷۸۹'}</bdi> را وارد کنید
        </h2>
        <OtpInput disabled={fixture.loading} label="کد تایید" value={code} onChange={(next) => { setCode(toLatinDigits(next)); setError(''); }} />
        {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
      </div>
    </EnrollmentLayout>
  );
}
