import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';

import { Enrollment } from '../entities/enrollment.entity.js';

interface EnrollmentRequest extends FastifyRequest {
  enrollment?: Enrollment;
}

export const CurrentEnrollment = createParamDecorator(
  (_data: unknown, context: ExecutionContext): Enrollment => {
    const enrollment = context.switchToHttp().getRequest<EnrollmentRequest>().enrollment;
    if (enrollment === undefined) {
      throw new Error('EnrollmentTokenGuard did not attach an enrollment to the request');
    }

    return enrollment;
  },
);
