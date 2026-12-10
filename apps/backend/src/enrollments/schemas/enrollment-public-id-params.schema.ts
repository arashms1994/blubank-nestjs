import { z } from 'zod';

export const enrollmentPublicIdParamsSchema = z
  .object({ publicId: z.uuid() })
  .meta({ id: 'EnrollmentPublicIdParams' });

export type EnrollmentPublicIdParamsDto = z.infer<typeof enrollmentPublicIdParamsSchema>;
