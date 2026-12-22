import { randomInt } from 'node:crypto';
import { once } from 'node:events';
import { PassThrough } from 'node:stream';

import type { MultipartFile } from '@fastify/multipart';
import { EntityManager, UniqueConstraintViolationException } from '@mikro-orm/core';
import { HttpStatus, Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';
import type { FastifyRequest } from 'fastify';
import { v7 as uuidv7 } from 'uuid';

import { AppException } from '../../common/app-exception.js';
import { RedisService } from '../../common/redis/redis.service.js';
import { StorageService } from '../../storage/services/storage.service.js';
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
import {
  detectVideoExtension,
  VIDEO_FILE_SIZE_LIMIT,
  VIDEO_HEADER_LIMIT,
  type VideoExtension,
} from './video-file.js';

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
    private readonly storageService: StorageService,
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

  async uploadVideo(
    enrollment: Enrollment,
    request: FastifyRequest,
    tokenHash: string,
  ): Promise<ReturnType<typeof toEnrollmentState>> {
    this.enrollmentStateMachine.assertCanExecuteStep(
      enrollment,
      EnrollmentStep.VIDEO_VERIFICATION,
      new Date(),
    );

    let key: string | undefined;
    try {
      if (!request.isMultipart()) {
        throw this.videoRequiredException();
      }

      let videoSeen = false;
      for await (const part of request.parts()) {
        if (part.type === 'field' || videoSeen || part.fieldname !== 'video') {
          throw this.videoRequiredException();
        }

        videoSeen = true;
        key = await this.uploadVideoPart(part, enrollment.publicId);
      }

      if (!videoSeen || key === undefined) {
        throw this.videoRequiredException();
      }

      const storedKey = key;
      this.enrollmentStateMachine.executeStep(
        enrollment,
        EnrollmentStep.VIDEO_VERIFICATION,
        new Date(),
        () => {
          enrollment.videoKey = storedKey;
        },
      );
      await this.em.flush();
      await this.enrollmentTokenService.revokeByHash(tokenHash);
      return toEnrollmentState(enrollment);
    } catch (error) {
      const normalizedError = this.normalizeVideoError(error);
      let cleanupError: unknown;
      if (key !== undefined) {
        try {
          await this.deleteVideoObject(key);
        } catch (deleteError) {
          cleanupError = deleteError;
        }
      }
      if (
        normalizedError instanceof AppException &&
        normalizedError.code === 'ENROLLMENT_EXPIRED'
      ) {
        try {
          await this.persistExpiration(enrollment);
        } catch (expirationError) {
          cleanupError ??= expirationError;
        }
      }
      if (cleanupError !== undefined) {
        if (cleanupError instanceof Error) {
          throw cleanupError;
        }
        throw new Error('The video upload cleanup failed');
      }
      throw normalizedError;
    }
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

  private async uploadVideoPart(part: MultipartFile, publicId: string): Promise<string> {
    let key: string | undefined;
    let uploadPromise: Promise<void> | undefined;
    let uploadStream: PassThrough | undefined;

    try {
      const iterator = part.file[Symbol.asyncIterator]();
      let header = Buffer.alloc(0);
      let bytes = 0;
      let extension: VideoExtension | null = null;

      while (uploadPromise === undefined) {
        const next = await iterator.next();
        if (next.done) {
          break;
        }

        const chunk = toBuffer(next.value);
        bytes += chunk.length;
        if (bytes > VIDEO_FILE_SIZE_LIMIT) {
          part.file.destroy();
          throw this.videoTooLargeException();
        }

        const previousHeader = header;
        const remainingHeaderBytes = VIDEO_HEADER_LIMIT - previousHeader.length;
        if (remainingHeaderBytes > 0) {
          header = Buffer.concat([previousHeader, chunk.subarray(0, remainingHeaderBytes)]);
        }
        extension = detectVideoExtension(header);
        if (extension === null) {
          if (header.length >= VIDEO_HEADER_LIMIT) {
            throw this.videoTypeNotAllowedException();
          }
          continue;
        }

        key = `enrollments/${publicId}/${uuidv7()}.${extension}`;
        uploadStream = new PassThrough();
        uploadPromise = this.storageService.upload(
          key,
          uploadStream,
          extension === 'mp4' ? 'video/mp4' : 'video/webm',
        );
        await this.writeUploadChunk(uploadStream, previousHeader);
        await this.writeUploadChunk(uploadStream, chunk);
      }

      if (uploadPromise === undefined || uploadStream === undefined || key === undefined) {
        throw this.videoTypeNotAllowedException();
      }

      while (true) {
        const next = await iterator.next();
        if (next.done) {
          break;
        }

        const chunk = toBuffer(next.value);
        bytes += chunk.length;
        if (bytes > VIDEO_FILE_SIZE_LIMIT) {
          part.file.destroy();
          throw this.videoTooLargeException();
        }
        await this.writeUploadChunk(uploadStream, chunk);
      }

      if (part.file.truncated) {
        throw this.videoTooLargeException();
      }

      uploadStream.end();
      await uploadPromise;
      return key;
    } catch (error) {
      uploadStream?.destroy(error instanceof Error ? error : undefined);
      if (uploadPromise !== undefined) {
        try {
          await uploadPromise;
        } catch {
          // The original upload or parser error is the useful response.
        }
      }
      if (key !== undefined) {
        await this.deleteVideoObject(key);
      }
      throw error;
    }
  }

  private async writeUploadChunk(stream: PassThrough, chunk: Buffer): Promise<void> {
    if (stream.write(chunk)) {
      return;
    }
    await once(stream, 'drain');
  }

  private normalizeVideoError(error: unknown): unknown {
    if (error instanceof AppException) {
      return error;
    }

    const code = this.errorCode(error);
    if (code === 'FST_REQ_FILE_TOO_LARGE') {
      return this.videoTooLargeException();
    }
    if (
      code === 'FST_INVALID_MULTIPART_CONTENT_TYPE' ||
      code === 'FST_FIELDS_LIMIT' ||
      code === 'FST_FILES_LIMIT' ||
      code === 'FST_PARTS_LIMIT'
    ) {
      return this.videoRequiredException();
    }
    return error;
  }

  private errorCode(error: unknown): string | undefined {
    if (error === null || typeof error !== 'object' || !('code' in error)) {
      return undefined;
    }
    const code = (error as { code?: unknown }).code;
    return typeof code === 'string' ? code : undefined;
  }

  private async persistExpiration(enrollment: Enrollment): Promise<void> {
    if (!this.enrollmentStateMachine.expireIfDue(enrollment, new Date())) {
      return;
    }
    await this.em.flush();
  }

  private async deleteVideoObject(key: string): Promise<void> {
    await this.storageService.delete(key);
  }

  private videoRequiredException(): AppException {
    return new AppException('VIDEO_REQUIRED', HttpStatus.BAD_REQUEST, 'بارگذاری ویدئو الزامی است');
  }

  private videoTooLargeException(): AppException {
    return new AppException(
      'VIDEO_TOO_LARGE',
      HttpStatus.PAYLOAD_TOO_LARGE,
      'حجم ویدئو نمی‌تواند بیشتر از ۲۰ مگابایت باشد',
    );
  }

  private videoTypeNotAllowedException(): AppException {
    return new AppException(
      'VIDEO_TYPE_NOT_ALLOWED',
      HttpStatus.UNSUPPORTED_MEDIA_TYPE,
      'نوع فایل ویدئو مجاز نیست',
    );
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

function toBuffer(value: unknown): Buffer {
  if (Buffer.isBuffer(value)) {
    return value;
  }
  if (typeof value === 'string') {
    return Buffer.from(value);
  }
  throw new TypeError('The multipart video stream returned a non-binary chunk');
}
