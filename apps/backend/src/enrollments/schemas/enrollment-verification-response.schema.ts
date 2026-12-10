import { z } from 'zod';

import { enrollmentStateResponseSchema } from './enrollment-state-response.schema.js';

export const enrollmentVerificationResponseSchema = z
  .object({
    accessToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
    expiresIn: z.number().int().positive(),
    enrollment: enrollmentStateResponseSchema,
  })
  .meta({ id: 'EnrollmentVerification' });

export type EnrollmentVerificationResponseDto = z.infer<
  typeof enrollmentVerificationResponseSchema
>;
