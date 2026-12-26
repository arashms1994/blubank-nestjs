import assert from 'node:assert/strict';
import test from 'node:test';

import {
  birthDateFormSchema,
  fullNameFormSchema,
  nationalIdSchema,
  otpSchema,
  passwordSchema,
  phoneSchema,
  referralFormSchema,
  toLatinDigits,
  usernameSchema,
} from './fields.ts';

test('normalizes Persian and Arabic digits to Latin digits', () => {
  assert.equal(toLatinDigits('۰۹۱۲٣٤'), '091234');
});

test('validates an Iranian mobile number and six-digit code', () => {
  assert.equal(phoneSchema.safeParse('۰۹۱۲۳۴۵۶۷۸۹').success, true);
  assert.equal(phoneSchema.safeParse('۱۲۳۴').success, false);
  assert.equal(otpSchema.safeParse('۱۲۳۴۵۶').success, true);
  assert.equal(otpSchema.safeParse('123').success, false);
});

test('validates a national ID with its checksum', () => {
  assert.equal(nationalIdSchema.safeParse('۱۲۳۴۵۶۷۸۹۱').success, true);
  assert.equal(nationalIdSchema.safeParse('۱۲۳۴۵۶۷۸۹۰').success, false);
});

test('validates the remaining enrollment fields', () => {
  assert.equal(fullNameFormSchema.safeParse({ firstName: 'زهرا', lastName: 'محمدی' }).success, true);
  assert.equal(birthDateFormSchema.safeParse({ birthDate: '1380/01/01' }).success, true);
  assert.equal(referralFormSchema.safeParse({ referral: '' }).success, true);
  assert.equal(referralFormSchema.safeParse({ referral: 'BAD CODE' }).success, false);
  assert.equal(usernameSchema.safeParse('zahra_m').success, true);
  assert.equal(usernameSchema.safeParse('zahra m').success, false);
  assert.equal(passwordSchema.safeParse('Blubank2026').success, true);
  assert.equal(passwordSchema.safeParse('short').success, false);
});
