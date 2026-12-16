import { z } from 'zod';

export const occupationSelectionSchema = z
  .object({
    occupationCode: z.string().regex(/^[a-z][a-z0-9_]{1,49}$/),
  })
  .meta({ id: 'EnrollmentOccupationRequest' });

export const occupationOptionSchema = z
  .object({
    code: z.string(),
    label: z.string(),
    category: z.string(),
  })
  .meta({ id: 'OccupationOption' });

export type OccupationDto = z.infer<typeof occupationSelectionSchema>;
export type OccupationOptionDto = z.infer<typeof occupationOptionSchema>;
