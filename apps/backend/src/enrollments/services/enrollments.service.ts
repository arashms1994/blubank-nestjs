import { randomInt } from 'node:crypto';

import { EntityManager, UniqueConstraintViolationException } from '@mikro-orm/core';
import { HttpStatus, Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';

import { AppException } from '../../common/app-exception.js';
import { RedisService } from '../../common/redis/redis.service.js';
import { Enrollment } from '../entities/enrollment.entity.js';
import { EnrollmentStatus, EnrollmentStep } from '../entities/enrollment.enums.js';
import { Occupation } from '../entities/occupation.entity.js';
import type { BirthDateDto } from '../schemas/birth-date.schema.js';
import { toEnrollmentState } from '../schemas/enrollment-state-response.schema.js';
import type { EnrollmentVerificationResponseDto } from '../schemas/enrollment-verification-response.schema.js';
import type { FullNameDto } from '../schemas/full-name.schema.js';
import { normalizePersianName } from '../schemas/full-name.schema.js';
import type { NationalCodeDto } from '../schemas/national-code.schema.js';
import { normalizeIranianDigits } from '../schemas/national-code.schema.js';
import type { OccupationDto } from '../schemas/occupation.schema.js';
import type { PasswordDto } from '../schemas/password.schema.js';
import type { ReferralCodeDto } from '../schemas/referral-code.schema.js';
import type { UsernameDto } from '../schemas/username.schema.js';
import { normalizeUsername } from '../schemas/username.schema.js';
import { EnrollmentStateMachineService } from './enrollment-state-machine.service.js';
import { EnrollmentTokenService } from './enrollment-token.service.js';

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

  async setNationalCode(
    enrollment: Enrollment,
    input: NationalCodeDto,
  ): Promise<ReturnType<typeof toEnrollmentState>> {
    const nationalCode = normalizeIranianDigits(input.nationalCode);
    await this.assertNationalCodeAvailable(enrollment, nationalCode);
    return this.executeStep(
      enrollment,
      EnrollmentStep.NATIONAL_CODE,
      () => {
        enrollment.nationalCode = nationalCode;
      },
      'NATIONAL_CODE_TAKEN',
    );
  }

  async setFullName(
    enrollment: Enrollment,
    input: FullNameDto,
  ): Promise<ReturnType<typeof toEnrollmentState>> {
    const firstName = normalizePersianName(input.firstName);
    const lastName = normalizePersianName(input.lastName);
    return this.executeStep(enrollment, EnrollmentStep.FULL_NAME, () => {
      enrollment.firstName = firstName;
      enrollment.lastName = lastName;
    });
  }

  async setBirthDate(
    enrollment: Enrollment,
    input: BirthDateDto,
  ): Promise<ReturnType<typeof toEnrollmentState>> {
    return this.executeStep(enrollment, EnrollmentStep.BIRTH_DATE, () => {
      enrollment.birthDate = input.birthDate;
    });
  }

  async setReferralCode(
    enrollment: Enrollment,
    input: ReferralCodeDto,
  ): Promise<ReturnType<typeof toEnrollmentState>> {
    return this.executeStep(enrollment, EnrollmentStep.REFERRAL_CODE, () => {
      enrollment.referralCode = input.referralCode;
    });
  }

  async setUsername(
    enrollment: Enrollment,
    input: UsernameDto,
  ): Promise<ReturnType<typeof toEnrollmentState>> {
    const username = normalizeUsername(input.username);
    await this.assertUsernameAvailable(enrollment, username);
    return this.executeStep(
      enrollment,
      EnrollmentStep.USERNAME,
      () => {
        enrollment.username = username;
      },
      'USERNAME_TAKEN',
    );
  }

  async setPassword(
    enrollment: Enrollment,
    input: PasswordDto,
  ): Promise<ReturnType<typeof toEnrollmentState>> {
    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
    return this.executeStep(enrollment, EnrollmentStep.PASSWORD, () => {
      enrollment.passwordHash = passwordHash;
    });
  }

  async setOccupation(
    enrollment: Enrollment,
    input: OccupationDto,
  ): Promise<ReturnType<typeof toEnrollmentState>> {
    const occupation = await this.em.findOne(Occupation, { code: input.occupationCode });
    if (occupation === null) {
      throw new AppException(
        'OCCUPATION_INVALID',
        HttpStatus.BAD_REQUEST,
        'لطفاً یکی از مشاغل موجود در فهرست را انتخاب کنید',
      );
    }

    return this.executeStep(enrollment, EnrollmentStep.OCCUPATION, () => {
      enrollment.occupation = occupation;
    });
  }

  async listOccupations(): Promise<Occupation[]> {
    return this.em.find(Occupation, {}, { orderBy: { position: 'asc' } });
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

  private async executeStep(
    enrollment: Enrollment,
    step: EnrollmentStep,
    apply: () => void,
    conflictCode?: 'NATIONAL_CODE_TAKEN' | 'USERNAME_TAKEN',
  ): Promise<ReturnType<typeof toEnrollmentState>> {
    this.enrollmentStateMachine.executeStep(enrollment, step, new Date(), apply);
    try {
      await this.em.flush();
    } catch (error) {
      if (conflictCode === undefined || !(error instanceof UniqueConstraintViolationException)) {
        throw error;
      }
      throw this.valueTakenException(conflictCode);
    }
    return toEnrollmentState(enrollment);
  }

  private async assertNationalCodeAvailable(
    enrollment: Enrollment,
    nationalCode: string,
  ): Promise<void> {
    const existing = await this.em.findOne(Enrollment, {
      nationalCode,
      status: { $ne: EnrollmentStatus.EXPIRED },
      publicId: { $ne: enrollment.publicId },
    });
    if (existing !== null) {
      throw this.valueTakenException('NATIONAL_CODE_TAKEN');
    }
  }

  private async assertUsernameAvailable(enrollment: Enrollment, username: string): Promise<void> {
    const existing = await this.em.findOne(Enrollment, {
      username,
      status: { $ne: EnrollmentStatus.EXPIRED },
      publicId: { $ne: enrollment.publicId },
    });
    if (existing !== null) {
      throw this.valueTakenException('USERNAME_TAKEN');
    }
  }

  private valueTakenException(code: 'NATIONAL_CODE_TAKEN' | 'USERNAME_TAKEN'): AppException {
    const fieldName = code === 'NATIONAL_CODE_TAKEN' ? 'کد ملی' : 'نام کاربری';
    return new AppException(
      code,
      HttpStatus.CONFLICT,
      `${fieldName} قبلاً برای یک ثبت‌نام فعال ثبت شده است`,
    );
  }
}
