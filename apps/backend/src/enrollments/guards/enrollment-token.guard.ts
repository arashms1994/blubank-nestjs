import { EntityManager } from '@mikro-orm/core';
import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';

import { AppException } from '../../common/app-exception.js';
import { parseInput } from '../../common/zod-validation.pipe.js';
import { Enrollment } from '../entities/enrollment.entity.js';
import { EnrollmentStatus } from '../entities/enrollment.enums.js';
import { enrollmentPublicIdParamsSchema } from '../schemas/enrollment-public-id-params.schema.js';
import { EnrollmentStateMachineService } from '../services/enrollment-state-machine.service.js';
import {
  EnrollmentTokenService,
  extractEnrollmentBearerToken,
  hashEnrollmentToken,
} from '../services/enrollment-token.service.js';

interface EnrollmentRequest extends FastifyRequest {
  enrollment?: Enrollment;
}

@Injectable()
export class EnrollmentTokenGuard implements CanActivate {
  constructor(
    private readonly em: EntityManager,
    private readonly enrollmentStateMachine: EnrollmentStateMachineService,
    private readonly enrollmentTokenService: EnrollmentTokenService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<EnrollmentRequest>();
    const rawParams = request.params as Record<string, unknown>;
    if (rawParams.publicId === 'me') {
      throw this.enrollmentNotFoundException();
    }
    const { publicId } = await parseInput(enrollmentPublicIdParamsSchema, request.params);

    const token = extractEnrollmentBearerToken(request.headers.authorization);
    if (token === null) {
      throw this.invalidTokenException();
    }

    const tokenHash = hashEnrollmentToken(token);
    const enrollmentId = await this.enrollmentTokenService.findEnrollmentId(tokenHash);
    if (enrollmentId === null || !/^\d+$/.test(enrollmentId)) {
      throw this.invalidTokenException();
    }

    const enrollment = await this.em.findOne(Enrollment, { id: BigInt(enrollmentId) });
    if (enrollment === null) {
      await this.enrollmentTokenService.revokeByHash(tokenHash);
      throw this.invalidTokenException();
    }

    if (enrollment.publicId !== publicId) {
      throw this.enrollmentNotFoundException();
    }

    if (enrollment.status === EnrollmentStatus.EXPIRED) {
      await this.enrollmentTokenService.revokeByHash(tokenHash);
      throw this.invalidTokenException();
    }

    if (this.enrollmentStateMachine.expireIfDue(enrollment, new Date())) {
      await this.em.flush();
      await this.enrollmentTokenService.revokeByHash(tokenHash);
      throw new AppException(
        'ENROLLMENT_EXPIRED',
        HttpStatus.GONE,
        'مهلت ثبت‌نام به پایان رسیده است. لطفاً دوباره ثبت‌نام را آغاز کنید',
      );
    }

    request.enrollment = enrollment;
    return true;
  }

  private enrollmentNotFoundException(): AppException {
    return new AppException(
      'ENROLLMENT_NOT_FOUND',
      HttpStatus.NOT_FOUND,
      'ثبت‌نام موردنظر پیدا نشد',
    );
  }

  private invalidTokenException(): AppException {
    return new AppException(
      'ENROLLMENT_TOKEN_INVALID',
      HttpStatus.UNAUTHORIZED,
      'اعتبار دسترسی ثبت‌نام نامعتبر یا منقضی شده است',
    );
  }
}
