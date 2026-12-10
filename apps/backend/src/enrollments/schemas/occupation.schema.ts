import { z } from 'zod';

export function normalizeOccupation(value: string): string {
  return value.trim();
}

export const occupationSchema = z
  .object({
    occupation: z.string().refine((value) => {
      const normalized = normalizeOccupation(value);
      return normalized.length >= 2 && normalized.length <= 100;
    }),
  })
  .meta({ id: 'EnrollmentOccupationRequest' });

export type OccupationDto = z.infer<typeof occupationSchema>;
