import { z } from 'zod';

export function normalizePersianName(value: string): string {
  return value.trim().replaceAll('ي', 'ی').replaceAll('ك', 'ک');
}

function isValidPersianName(value: string): boolean {
  const normalized = normalizePersianName(value);
  return (
    normalized.length >= 2 &&
    normalized.length <= 50 &&
    /^[\u0621-\u063a\u0641-\u064a\u067e\u0686\u0698\u06a9\u06af\u06cc ]+$/.test(normalized)
  );
}

export const fullNameSchema = z
  .object({
    firstName: z.string().refine(isValidPersianName),
    lastName: z.string().refine(isValidPersianName),
  })
  .meta({ id: 'EnrollmentFullNameRequest' });

export type FullNameDto = z.infer<typeof fullNameSchema>;
