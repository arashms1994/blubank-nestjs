import { z } from 'zod';

import { Enrollment } from '../entities/enrollment.entity.js';
import { enrollmentStateResponseSchema } from './enrollment-state-response.dto.js';

export const enrollmentMeResponseSchema = enrollmentStateResponseSchema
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

export type EnrollmentMeResponseDto = z.infer<typeof enrollmentMeResponseSchema>;

export function toEnrollmentMe(enrollment: Enrollment): EnrollmentMeResponseDto {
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
    occupation: enrollment.occupation,
    hasVideo: enrollment.videoKey !== null,
  };
}
