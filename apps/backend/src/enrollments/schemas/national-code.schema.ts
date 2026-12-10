import { z } from 'zod';

export function normalizeIranianDigits(value: string): string {
  return [...value]
    .map((character) => {
      const codePoint = character.codePointAt(0);
      if (codePoint === undefined) {
        return character;
      }
      if (codePoint >= 0x06f0 && codePoint <= 0x06f9) {
        return String(codePoint - 0x06f0);
      }
      if (codePoint >= 0x0660 && codePoint <= 0x0669) {
        return String(codePoint - 0x0660);
      }
      return character;
    })
    .join('');
}

export function hasValidIranianNationalCode(value: string): boolean {
  const digits = normalizeIranianDigits(value);
  if (!/^\d{10}$/.test(digits)) {
    return false;
  }

  const weightedSum = [...digits.slice(0, 9)].reduce(
    (sum, digit, index) => sum + Number(digit) * (10 - index),
    0,
  );
  const remainder = weightedSum % 11;
  const checksum = Number(digits[9]);
  return remainder < 2 ? checksum === remainder : checksum === 11 - remainder;
}

export const nationalCodeSchema = z
  .object({
    nationalCode: z.string().refine(hasValidIranianNationalCode),
  })
  .meta({ id: 'EnrollmentNationalCodeRequest' });

export type NationalCodeDto = z.infer<typeof nationalCodeSchema>;
