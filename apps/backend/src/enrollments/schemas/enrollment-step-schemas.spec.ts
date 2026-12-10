import { birthDateSchema, isAdultOnTehranDate } from './birth-date.schema.js';
import { fullNameSchema, normalizePersianName } from './full-name.schema.js';
import { hasValidIranianNationalCode, nationalCodeSchema } from './national-code.schema.js';
import { normalizeOccupation, occupationSchema } from './occupation.schema.js';
import { passwordSchema } from './password.schema.js';
import { referralCodeSchema } from './referral-code.schema.js';
import { normalizeUsername, usernameSchema } from './username.schema.js';

const persianNationalCode = '\u06f1\u06f1\u06f1\u06f1\u06f1\u06f1\u06f1\u06f1\u06f1\u06f1';
const arabicNationalCode = '\u0661\u0661\u0661\u0661\u0661\u0661\u0661\u0661\u0661\u0661';
const arabicName = '\u0639\u0644\u064a';
const arabicKafName = '\u0643\u0627\u0638\u0645';
const normalizedName = '\u0639\u0644\u06cc \u06a9\u0627\u0638\u0645';
const persianOccupation = '\u0645\u0647\u0646\u062f\u0633';
const validPersianLastName = '\u0631\u0636\u0627\u06cc\u06cc';

describe('enrollment step schemas', () => {
  it.each(['1234567891', '1111111111', persianNationalCode, arabicNationalCode])(
    'accepts a valid Iranian national code in digit form %s',
    (nationalCode) => {
      expect(nationalCodeSchema.safeParse({ nationalCode }).success).toBe(true);
    },
  );

  it.each(['1234567890', '\u06f1\u06f1\u06f1\u06f1\u06f1\u06f1\u06f1\u06f1\u06f1\u06f0', '12345678ab'])(
    'rejects invalid national code %s',
    (nationalCode) => {
      expect(nationalCodeSchema.safeParse({ nationalCode }).success).toBe(false);
    },
  );

  it('normalizes Persian and Arabic digits before storing', () => {
    expect(hasValidIranianNationalCode(persianNationalCode)).toBe(true);
    expect(hasValidIranianNationalCode(arabicNationalCode)).toBe(true);
  });

  it('accepts Persian names and normalizes Arabic Yeh and Kaf', () => {
    expect(fullNameSchema.safeParse({ firstName: `  ${arabicName} `, lastName: ` ${arabicKafName} ` }).success).toBe(
      true,
    );
    expect(normalizePersianName(` ${arabicName} ${arabicKafName} `)).toBe(normalizedName);
  });

  it.each([
    { firstName: 'Amin', lastName: validPersianLastName },
    { firstName: '\u0627', lastName: validPersianLastName },
    { firstName: '\u0645\u0631\u06cc\u0645', lastName: `${validPersianLastName}1` },
  ])('rejects invalid full name input %#', (input) => {
    expect(fullNameSchema.safeParse(input).success).toBe(false);
  });

  it('accepts an adult on their eighteenth birthday in Tehran calendar time', () => {
    const now = new Date('2026-12-08T20:00:00.000Z');
    expect(isAdultOnTehranDate('2008-12-08', now)).toBe(true);
    expect(isAdultOnTehranDate('2008-12-09', now)).toBe(false);
    expect(isAdultOnTehranDate('2026-12-09', now)).toBe(false);
  });

  it.each(['2024-02-30', '2024-1-01', 'not-a-date'])(
    'rejects invalid birth date %s',
    (birthDate) => {
      expect(birthDateSchema.safeParse({ birthDate }).success).toBe(false);
    },
  );

  it('accepts a referral code or null when skipped', () => {
    expect(referralCodeSchema.safeParse({ referralCode: 'AB1234' }).success).toBe(true);
    expect(referralCodeSchema.safeParse({ referralCode: null }).success).toBe(true);
  });

  it.each(['abc123', 'ABC12', 'A'.repeat(21)])(
    'rejects invalid referral code %s',
    (referralCode) => {
      expect(referralCodeSchema.safeParse({ referralCode }).success).toBe(false);
    },
  );

  it('accepts and lowercases a valid username', () => {
    expect(usernameSchema.safeParse({ username: 'Applicant_1' }).success).toBe(true);
    expect(normalizeUsername('Applicant_1')).toBe('applicant_1');
  });

  it.each(['1abc', 'abc', 'a'.repeat(31), 'a-bcd'])('rejects invalid username %s', (username) => {
    expect(usernameSchema.safeParse({ username }).success).toBe(false);
  });

  it('accepts passwords with a letter and a digit', () => {
    expect(passwordSchema.safeParse({ password: 'correct8' }).success).toBe(true);
  });

  it.each(['short1', 'allletters', '12345678', 'a'.repeat(65)])(
    'rejects invalid password input %s',
    (password) => {
      expect(passwordSchema.safeParse({ password }).success).toBe(false);
    },
  );

  it('trims occupation and enforces its normalized length', () => {
    expect(occupationSchema.safeParse({ occupation: ` ${persianOccupation} ` }).success).toBe(true);
    expect(normalizeOccupation(` ${persianOccupation} `)).toBe(persianOccupation);
    expect(occupationSchema.safeParse({ occupation: ' a ' }).success).toBe(false);
    expect(occupationSchema.safeParse({ occupation: ` ${'a'.repeat(101)} ` }).success).toBe(false);
  });
});