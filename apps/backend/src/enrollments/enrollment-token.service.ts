import { createHash, randomBytes } from 'node:crypto';

import { HttpStatus, Injectable } from '@nestjs/common';
import type { ThrottlerGetTrackerFunction } from '@nestjs/throttler';
import type { FastifyRequest } from 'fastify';

import { AppException } from '../common/app-exception.js';
import { RedisService } from '../common/redis/redis.service.js';
import { Enrollment } from './entities/enrollment.entity.js';
import { EnrollmentStatus, EXPIRABLE_STATUSES } from './entities/enrollment.enums.js';

export const ENROLLMENT_TOKEN_TTL_MS = 30 * 60 * 1_000;
export const ENROLLMENT_TOKEN_KEY_PREFIX = 'enrollment:token:';

export interface IssuedEnrollmentToken {
  accessToken: string;
  expiresIn: number;
}

export function hashEnrollmentToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function extractEnrollmentBearerToken(
  authorization: string | string[] | undefined,
): string | null {
  if (typeof authorization !== 'string') {
    return null;
  }

  const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization);
  return match?.[1] ?? null;
}

export const getEnrollmentTokenTracker: ThrottlerGetTrackerFunction = (_request, context) => {
  const request = context.switchToHttp().getRequest<FastifyRequest>();
  const token = extractEnrollmentBearerToken(request.headers.authorization);
  if (token === null) {
    const ip = request.ip;
    return typeof ip === 'string' ? ip : 'unknown';
  }

  return `enrollment-token:${hashEnrollmentToken(token)}`;
};

@Injectable()
export class EnrollmentTokenService {
  constructor(private readonly redisService: RedisService) {}

  async issue(enrollment: Enrollment, now: Date): Promise<IssuedEnrollmentToken> {
    if (enrollment.status === EnrollmentStatus.EXPIRED) {
      throw new AppException(
        'ENROLLMENT_EXPIRED',
        HttpStatus.GONE,
        'مهلت ثبت‌نام به پایان رسیده است. لطفاً دوباره ثبت‌نام را آغاز کنید',
      );
    }

    const token = randomBytes(32).toString('base64url');
    const tokenExpiresAt = new Date(now.getTime() + ENROLLMENT_TOKEN_TTL_MS);
    const isExpirable = EXPIRABLE_STATUSES.some((status) => status === enrollment.status);
    if (isExpirable && enrollment.expiresAt < tokenExpiresAt) {
      tokenExpiresAt.setTime(enrollment.expiresAt.getTime());
    }

    if (tokenExpiresAt.getTime() <= now.getTime()) {
      throw new AppException(
        'ENROLLMENT_EXPIRED',
        HttpStatus.GONE,
        'مهلت ثبت‌نام به پایان رسیده است. لطفاً دوباره ثبت‌نام را آغاز کنید',
      );
    }

    await this.redisService.setStringUntil(
      `${ENROLLMENT_TOKEN_KEY_PREFIX}${hashEnrollmentToken(token)}`,
      enrollment.id.toString(),
      tokenExpiresAt,
    );

    return {
      accessToken: token,
      expiresIn: Math.ceil((tokenExpiresAt.getTime() - now.getTime()) / 1_000),
    };
  }

  async findEnrollmentId(tokenHash: string): Promise<string | null> {
    return this.redisService.getString(`${ENROLLMENT_TOKEN_KEY_PREFIX}${tokenHash}`);
  }

  async revokeByHash(tokenHash: string): Promise<void> {
    await this.redisService.del(`${ENROLLMENT_TOKEN_KEY_PREFIX}${tokenHash}`);
  }
}
