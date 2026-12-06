import { randomInt } from 'node:crypto';

import { EntityManager } from '@mikro-orm/core';
import { HttpStatus, Injectable } from '@nestjs/common';

import { AppException } from '../common/app-exception.js';
import { RedisService } from '../common/redis/redis.service.js';
import { toEnrollmentState } from './dto/enrollment-state-response.dto.js';
import type { EnrollmentVerificationResponseDto } from './dto/enrollment-verification-response.dto.js';
import { EnrollmentStateMachineService } from './enrollment-state-machine.service.js';
import { EnrollmentTokenService } from './enrollment-token.service.js';
import { Enrollment } from './entities/enrollment.entity.js';
import { EnrollmentStatus } from './entities/enrollment.enums.js';

const OTP_TTL_MS = 120_000;
const OTP_VERIFICATION_LIMIT = 5;
const CHALLENGE_WINDOW_MS = 3_600_000;
const CHALLENGE_LIMIT = 5;

const createChallengeScript = `
local challengeKey, quotaKey = KEYS[1], KEYS[2]
local otp, cooldown, window, limit = ARGV[1], tonumber(ARGV[2]), tonumber(ARGV[3]), tonumber(ARGV[4])
local time = redis.call('TIME')
local now = tonumber(time[1]) * 1000 + math.floor(tonumber(time[2]) / 1000)
local cutoff = now - window

if redis.call('ZCOUNT', quotaKey, '(' .. cutoff, '+inf') >= limit then
  return 'limited'
end

if not redis.call('SET', challengeKey, otp, 'PX', cooldown, 'NX') then
  return 'active'
end

redis.call('ZREMRANGEBYSCORE', quotaKey, '-inf', cutoff)
-- A successful SET NX with the cooldown makes the millisecond timestamp unique per phone.
redis.call('ZADD', quotaKey, now, now)
redis.call('PEXPIRE', quotaKey, window)
return 'created'
`;

const verifyChallengeScript = `
local challengeKey = KEYS[1]
local submittedOtp, limit = ARGV[1], tonumber(ARGV[2])
local stored = redis.call('GET', challengeKey)
if not stored then
  return 0
end

local otp, failures = string.match(stored, '^(%d%d%d%d%d%d):(%d+)$')
if not otp then
  otp = string.match(stored, '^%d%d%d%d%d%d$')
end
failures = tonumber(failures) or 0
if not otp or failures >= limit then
  return 0
end

if otp == submittedOtp then
  return redis.call('SET', challengeKey, 'used', 'XX', 'KEEPTTL') and 1 or 0
end

local nextFailures = failures + 1
local nextState = nextFailures >= limit and 'locked' or (otp .. ':' .. nextFailures)
redis.call('SET', challengeKey, nextState, 'XX', 'KEEPTTL')
return 0
`;

@Injectable()
export class EnrollmentsService {
  constructor(
    private readonly redisService: RedisService,
    private readonly em: EntityManager,
    private readonly enrollmentStateMachine: EnrollmentStateMachineService,
    private readonly enrollmentTokenService: EnrollmentTokenService,
  ) {}

  async createChallenge(phoneNumber: string): Promise<void> {
    const otp = String(randomInt(100_000, 1_000_000));
    const result: unknown = await this.redisService
      .getClient()
      .eval(
        createChallengeScript,
        2,
        `enrollments:challenge:${phoneNumber}`,
        `enrollments:challenge-quota:${phoneNumber}`,
        otp,
        OTP_TTL_MS,
        CHALLENGE_WINDOW_MS,
        CHALLENGE_LIMIT,
      );

    if (result === 'limited') {
      throw new AppException(
        'OTP_CHALLENGE_LIMIT_REACHED',
        HttpStatus.TOO_MANY_REQUESTS,
        'تعداد درخواست‌های کد تأیید برای این شماره به سقف مجاز رسیده است. لطفاً بعداً دوباره تلاش کنید',
      );
    }

    if (result === 'active') {
      throw new AppException(
        'OTP_ALREADY_SENT',
        HttpStatus.TOO_MANY_REQUESTS,
        'کد تأیید قبلاً ارسال شده است. لطفاً کمی بعد دوباره تلاش کنید',
      );
    }

    if (result !== 'created') {
      throw new TypeError('Unexpected Redis result while creating an enrollment challenge');
    }
  }

  async verify(phoneNumber: string, otp: string): Promise<EnrollmentVerificationResponseDto> {
    const result: unknown = await this.redisService
      .getClient()
      .eval(
        verifyChallengeScript,
        1,
        `enrollments:challenge:${phoneNumber}`,
        otp,
        OTP_VERIFICATION_LIMIT,
      );

    if (result === 0) {
      throw new AppException(
        'INVALID_OR_EXPIRED_OTP',
        HttpStatus.BAD_REQUEST,
        'کد وارد شده صحیح نیست یا منقضی شده است',
      );
    }

    if (result !== 1) {
      throw new TypeError('Unexpected Redis result while verifying an enrollment challenge');
    }

    const now = new Date();
    const existing = await this.em.findOne(Enrollment, {
      phoneNumber,
      status: { $ne: EnrollmentStatus.EXPIRED },
    });

    if (existing !== null && !this.enrollmentStateMachine.expireIfDue(existing, now)) {
      return this.createVerificationResponse(existing);
    }

    if (existing !== null) {
      await this.em.flush();
    }

    const enrollment = this.em.create(Enrollment, { phoneNumber });
    await this.em.flush();
    return this.createVerificationResponse(enrollment);
  }

  async revokeToken(tokenHash: string): Promise<void> {
    await this.enrollmentTokenService.revokeByHash(tokenHash);
  }

  private async createVerificationResponse(
    enrollment: Enrollment,
  ): Promise<EnrollmentVerificationResponseDto> {
    const now = new Date();
    if (this.enrollmentStateMachine.expireIfDue(enrollment, now)) {
      await this.em.flush();
      const replacement = this.em.create(Enrollment, { phoneNumber: enrollment.phoneNumber });
      await this.em.flush();
      return this.createVerificationResponse(replacement);
    }

    const token = await this.enrollmentTokenService.issue(enrollment, now);
    return {
      ...token,
      enrollment: toEnrollmentState(enrollment),
    };
  }
}
