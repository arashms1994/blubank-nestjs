import { z } from 'zod';

import { Enrollment } from '../entities/enrollment.entity.js';
import { enrollmentStateResponseSchema } from './enrollment-state-response.schema.js';

export const enrollmentResponseSchema = enrollmentStateResponseSchema
  .extend({
    nationalCode: z.string().nullable(),
    firstName: z.string().nullable(),
    lastName: z.string().nullable(),
    birthDate: z.string().nullable(),
    referralCode: z.string().nullable(),
    username: z.string().nullable(),
    occupation: z.string().nullable(),
    hasVideo: z.boolean(),
  })
  .meta({ id: 'EnrollmentDetails' });

export type EnrollmentResponseDto = z.infer<typeof enrollmentResponseSchema>;

export function toEnrollmentResponse(enrollment: Enrollment): EnrollmentResponseDto {
  return {
    publicId: enrollment.publicId,
    status: enrollment.status,
    currentStep: enrollment.currentStep,
    expiresAt: enrollment.expiresAt.toISOString(),
    nationalCode: enrollment.nationalCode,
    firstName: enrollment.firstName,
    lastName: enrollment.lastName,
    birthDate: enrollment.birthDate,
    referralCode: enrollment.referralCode,
    username: enrollment.username,
    occupation: enrollment.occupation?.label ?? null,
    hasVideo: enrollment.videoKey !== null,
  };
}
