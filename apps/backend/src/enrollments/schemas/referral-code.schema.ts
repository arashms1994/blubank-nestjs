import { z } from 'zod';

export const referralCodeSchema = z
  .object({
    referralCode: z.union([z.string().regex(/^[A-Z0-9]{6,20}$/), z.null()]),
  })
  .meta({ id: 'EnrollmentReferralCodeRequest' });

export type ReferralCodeDto = z.infer<typeof referralCodeSchema>;
