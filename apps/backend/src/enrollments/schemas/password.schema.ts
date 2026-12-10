import { z } from 'zod';

export const passwordSchema = z
  .object({
    password: z
      .string()
      .min(8)
      .max(64)
      .refine((value) => /\p{L}/u.test(value) && /\d/.test(value)),
  })
  .meta({ id: 'EnrollmentPasswordRequest' });

export type PasswordDto = z.infer<typeof passwordSchema>;
