import { randomInt } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { parseEnv } from 'node:util';

import {
  DeleteObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  S3Client,
} from '@aws-sdk/client-s3';
import { MikroORM, OptimisticLockError } from '@mikro-orm/core';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import { Global, Module, VersioningType } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import * as argon2 from 'argon2';
import { PinoLogger } from 'nestjs-pino';
import { z } from 'zod';

import { ApiResponseInterceptor } from '../src/common/api-response.interceptor.js';
import { databaseOptions } from '../src/common/database/database.config.js';
import { HttpExceptionFilter } from '../src/common/http-exception.filter.js';
import { RedisService } from '../src/common/redis/redis.service.js';
import { databaseUrlSchema, validateEnv } from '../src/config/env.schema.js';
import { EnrollmentsModule } from '../src/enrollments/enrollments.module.js';
import { Enrollment } from '../src/enrollments/entities/enrollment.entity.js';
import { EnrollmentStatus, EnrollmentStep } from '../src/enrollments/entities/enrollment.enums.js';
import { enrollmentResponseSchema } from '../src/enrollments/schemas/enrollment-response.schema.js';
import { enrollmentStateResponseSchema } from '../src/enrollments/schemas/enrollment-state-response.schema.js';
import { enrollmentVerificationResponseSchema } from '../src/enrollments/schemas/enrollment-verification-response.schema.js';
import { createTestApp } from './create-test-app.js';

const VIDEO_BUCKET = 'enrollment-videos';
const MP4_HEADER = Buffer.from('0000ftypisom', 'ascii');

const redisValues = new Map<string, string>();

const testRedisService = {
  getClient: () => ({ eval: () => Promise.resolve(1) }),
  setStringUntil: (key: string, value: string) => {
    redisValues.set(key, value);
    return Promise.resolve();
  },
  getString: (key: string) => Promise.resolve(redisValues.get(key) ?? null),
  del: (...keys: string[]) => {
    let deleted = 0;
    for (const key of keys) {
      deleted += Number(redisValues.delete(key));
    }
    return Promise.resolve(deleted);
  },
};

@Global()
@Module({
  providers: [{ provide: RedisService, useValue: testRedisService }],
  exports: [RedisService],
})
class TestRedisModule {}

describe('Enrollment API (local PostgreSQL)', () => {
  let app: NestFastifyApplication;
  let orm: MikroORM;
  const ownedPublicIds = new Set<string>();
  const ownedVideoKeys = new Set<string>();
  const videoPublicIdsForCleanup = new Set<string>();
  let s3Client: S3Client | undefined;

  beforeAll(async () => {
    if (process.env.NODE_ENV !== 'development') {
      throw new Error('Enrollment API tests run only in the dedicated local e2e command.');
    }

    const clientUrl = databaseUrlSchema.safeParse(
      process.env.DATABASE_URL ??
        [`.env.${process.env.NODE_ENV}`, '.env']
          .filter((file) => existsSync(file))
          .map((file) => parseEnv(readFileSync(file, 'utf8')).DATABASE_URL)
          .find((value) => value !== undefined),
    );
    if (
      !clientUrl.success ||
      !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(clientUrl.data).hostname)
    ) {
      throw new Error(
        'Enrollment phase 1 API tests require the configured local PostgreSQL database.',
      );
    }

    const url = new URL(clientUrl.data);
    const expectedDatabase = decodeURIComponent(url.pathname.slice(1));
    orm = await MikroORM.init({
      driver: PostgreSqlDriver,
      ...databaseOptions(clientUrl.data),
      entities: [Enrollment],
    });
    const databaseRows = (await orm.em
      .getConnection()
      .execute('select current_database() as database_name')) as unknown;
    const [databaseRow] = z.array(z.object({ database_name: z.string() })).parse(databaseRows);
    if (databaseRow?.database_name !== expectedDatabase) {
      await orm.close(true);
      throw new Error('The connected PostgreSQL database does not match DATABASE_URL.');
    }

    const moduleBuilder = Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: [`.env.${process.env.NODE_ENV ?? 'development'}`, '.env'],
          validate: validateEnv,
        }),
        TestRedisModule,
        MikroOrmModule.forRoot({
          driver: PostgreSqlDriver,
          ...databaseOptions(clientUrl.data),
          entities: [Enrollment],
          registerRequestContext: true,
        }),
        EnrollmentsModule,
      ],
      providers: [
        ApiResponseInterceptor,
        HttpExceptionFilter,
        { provide: PinoLogger, useValue: { error: jest.fn() } },
      ],
    });
    const moduleFixture = await moduleBuilder.compile();
    s3Client = moduleFixture.get(S3Client);
    app = await createTestApp(moduleFixture, (testApp) => {
      testApp.useGlobalInterceptors(testApp.get(ApiResponseInterceptor));
      testApp.useGlobalFilters(testApp.get(HttpExceptionFilter));
      testApp.setGlobalPrefix('api');
      testApp.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    });
  }, 15_000);

  afterAll(async () => {
    for (const key of ownedVideoKeys) {
      await s3Client?.send(
        new DeleteObjectCommand({
          Bucket: VIDEO_BUCKET,
          Key: key,
        }),
      );
    }
    if (ownedPublicIds.size > 0) {
      await orm.em.fork().nativeDelete(Enrollment, { publicId: { $in: [...ownedPublicIds] } });
    }
    await app?.close();
    await orm?.close(true);
  });

  afterEach(async () => {
    for (const publicId of videoPublicIdsForCleanup) {
      for (const key of await listVideoKeys(publicId)) {
        await getS3Client().send(new DeleteObjectCommand({ Bucket: VIDEO_BUCKET, Key: key }));
      }
    }
    ownedVideoKeys.clear();
    videoPublicIdsForCleanup.clear();
  });

  async function verify(phoneNumber: string) {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/enrollments/verify',
      payload: { phoneNumber, otp: '123456' },
    });
    const body = z
      .object({ success: z.literal(true), data: enrollmentVerificationResponseSchema })
      .parse(response.json());
    expect(response.statusCode).toBe(200);
    ownedPublicIds.add(body.data.enrollment.publicId);
    return body.data;
  }

  async function readyForVideo(phoneNumber: string) {
    const verified = await verify(phoneNumber);
    videoPublicIdsForCleanup.add(verified.enrollment.publicId);
    await orm.em
      .fork()
      .nativeUpdate(
        Enrollment,
        { publicId: verified.enrollment.publicId },
        { status: EnrollmentStatus.IN_PROGRESS, currentStep: EnrollmentStep.VIDEO_VERIFICATION },
      );
    return verified;
  }

  function publicPath(publicId: string, step?: string): string {
    return `/api/v1/enrollments/${publicId}${step === undefined ? '' : `/${step}`}`;
  }

  async function putStep(
    verified: Awaited<ReturnType<typeof verify>>,
    step: string,
    payload: Record<string, unknown>,
  ) {
    return app.inject({
      method: 'PUT',
      url: publicPath(verified.enrollment.publicId, step),
      headers: { authorization: `Bearer ${verified.accessToken}` },
      payload,
    });
  }

  function multipartVideo(
    content: Buffer,
    options: { fieldName?: string; filename?: string; contentType?: string } = {},
  ): { payload: Buffer; contentType: string } {
    const boundary = `video-${randomInt(1_000_000, 9_999_999)}`;
    const fieldName = options.fieldName ?? 'video';
    const filename = options.filename ?? 'ignored.mp4';
    const contentType = options.contentType ?? 'application/octet-stream';
    const prefix = Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${fieldName}"; filename="${filename}"\r\nContent-Type: ${contentType}\r\n\r\n`,
    );
    const suffix = Buffer.from(`\r\n--${boundary}--\r\n`);
    return {
      payload: Buffer.concat([prefix, content, suffix]),
      contentType: `multipart/form-data; boundary=${boundary}`,
    };
  }

  async function putVideo(
    verified: Awaited<ReturnType<typeof verify>>,
    content: Buffer,
    options: { fieldName?: string; filename?: string; contentType?: string } = {},
  ) {
    const form = multipartVideo(content, options);
    return app.inject({
      method: 'PUT',
      url: `${publicPath(verified.enrollment.publicId)}/video`,
      headers: {
        authorization: `Bearer ${verified.accessToken}`,
        'content-type': form.contentType,
      },
      payload: form.payload,
    });
  }

  async function listVideoKeys(publicId: string): Promise<string[]> {
    if (s3Client === undefined) {
      throw new Error('The S3 client has not been initialized.');
    }
    const result = await s3Client.send(
      new ListObjectsV2Command({
        Bucket: VIDEO_BUCKET,
        Prefix: `enrollments/${publicId}/`,
      }),
    );
    return (result.Contents ?? []).flatMap((item) => (item.Key === undefined ? [] : [item.Key]));
  }

  function getS3Client(): S3Client {
    if (s3Client === undefined) {
      throw new Error('The S3 client has not been initialized.');
    }
    return s3Client;
  }

  function delayedMultipartVideo(content: Buffer): { payload: Readable; contentType: string } {
    const boundary = `video-${randomInt(1_000_000, 9_999_999)}`;
    const prefix = Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="video"; filename="ignored.mp4"\r\nContent-Type: video/mp4\r\n\r\n`,
    );
    const suffix = Buffer.from(`\r\n--${boundary}--\r\n`);
    const payload = Readable.from(
      (async function* () {
        yield prefix;
        yield content.subarray(0, 8);
        await new Promise((resolve) => setTimeout(resolve, 1_200));
        yield content.subarray(8);
        yield suffix;
      })(),
    );
    return { payload, contentType: `multipart/form-data; boundary=${boundary}` };
  }

  async function newUniqueNationalCode(): Promise<string> {
    const em = orm.em.fork();
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const digits = String(randomInt(100_000_000, 1_000_000_000));
      if (/^(\d)\1{8}$/.test(digits)) {
        continue;
      }
      const weightedSum = [...digits].reduce(
        (sum, digit, index) => sum + Number(digit) * (10 - index),
        0,
      );
      const remainder = weightedSum % 11;
      const checksum = remainder < 2 ? remainder : 11 - remainder;
      const nationalCode = `${digits}${checksum}`;
      const existing = await em.findOne(Enrollment, {
        nationalCode,
        status: { $ne: EnrollmentStatus.EXPIRED },
      });
      if (existing === null) {
        return nationalCode;
      }
    }
    throw new Error('Unable to create a unique national code for an e2e test.');
  }

  async function advanceToUsername(
    verified: Awaited<ReturnType<typeof verify>>,
    nationalCode: string,
  ): Promise<void> {
    const steps = [
      ['national-code', { nationalCode }],
      ['full-name', { firstName: 'علی', lastName: 'رضایی' }],
      ['birth-date', { birthDate: '1990-05-10' }],
      ['referral-code', { referralCode: null }],
    ] as const;
    for (const [step, payload] of steps) {
      const response = await putStep(verified, step, payload);
      expect(response.statusCode).toBe(200);
    }
  }

  async function withPhone(run: (phoneNumber: string) => Promise<void>): Promise<void> {
    const phoneNumber = `09${String(randomInt(0, 1_000_000_000)).padStart(9, '0')}`;
    const preexisting = await orm.em.fork().findOne(Enrollment, { phoneNumber });
    if (preexisting !== null) {
      throw new Error('The generated enrollment test phone number is already in use.');
    }
    await run(phoneNumber);
  }

  it('returns the same public ID when the phone number is verified twice', async () => {
    await withPhone(async (phoneNumber) => {
      const first = await verify(phoneNumber);
      const second = await verify(phoneNumber);

      expect(second.enrollment.publicId).toBe(first.enrollment.publicId);
      expect(first.enrollment.status).toBe(EnrollmentStatus.INITIAL);
      expect(first.enrollment.currentStep).toBe(EnrollmentStep.NATIONAL_CODE);
    });
  });

  it('expires the old enrollment, keeps its data, and permits the national code again', async () => {
    await withPhone(async (phoneNumber) => {
      const first = await verify(phoneNumber);
      const nationalCode = await newUniqueNationalCode();
      const assigned = await putStep(first, 'national-code', { nationalCode });
      expect(assigned.statusCode).toBe(200);
      const em = orm.em.fork();
      await em.nativeUpdate(
        Enrollment,
        { publicId: first.enrollment.publicId },
        {
          expiresAt: new Date(Date.now() - 1),
        },
      );

      const second = await verify(phoneNumber);
      expect(second.enrollment.publicId).not.toBe(first.enrollment.publicId);

      const old = await em.findOneOrFail(Enrollment, { publicId: first.enrollment.publicId });
      expect(old.status).toBe(EnrollmentStatus.EXPIRED);
      expect(old.nationalCode).toBe(nationalCode);

      await withPhone(async (otherPhone) => {
        const other = await verify(otherPhone);
        const reused = await putStep(other, 'national-code', { nationalCode });
        expect(reused.statusCode).toBe(200);
      });
    });
  });

  it('does not expire a pending review enrollment after expiresAt', async () => {
    await withPhone(async (phoneNumber) => {
      const em = orm.em.fork();
      const enrollment = em.create(Enrollment, {
        phoneNumber,
        status: EnrollmentStatus.PENDING_REVIEW,
        currentStep: EnrollmentStep.COMPLETED,
      });
      await em.flush();
      ownedPublicIds.add(enrollment.publicId);
      await em.nativeUpdate(
        Enrollment,
        { publicId: enrollment.publicId },
        { expiresAt: new Date(Date.now() - 1) },
      );

      const state = await verify(phoneNumber);
      expect(state.enrollment.publicId).toBe(enrollment.publicId);
      expect(state.enrollment.status).toBe(EnrollmentStatus.PENDING_REVIEW);
      expect(
        (await em.findOneOrFail(Enrollment, { publicId: state.enrollment.publicId })).status,
      ).toBe(EnrollmentStatus.PENDING_REVIEW);
    });
  });

  it('returns a conflict when a second entity manager flushes a stale version', async () => {
    await withPhone(async (phoneNumber) => {
      const state = await verify(phoneNumber);
      const firstEm = orm.em.fork();
      const staleEm = orm.em.fork();
      const first = await firstEm.findOneOrFail(Enrollment, {
        publicId: state.enrollment.publicId,
      });
      const stale = await staleEm.findOneOrFail(Enrollment, {
        publicId: state.enrollment.publicId,
      });

      first.firstName = 'First';
      await firstEm.flush();
      stale.lastName = 'Stale';

      await expect(staleEm.flush()).rejects.toBeInstanceOf(OptimisticLockError);
    });
  });

  it('uses the returned token to read only safe enrollment fields', async () => {
    await withPhone(async (phoneNumber) => {
      const verified = await verify(phoneNumber);
      const em = orm.em.fork();
      await em.nativeUpdate(
        Enrollment,
        { publicId: verified.enrollment.publicId },
        {
          nationalCode: `1${phoneNumber.slice(2)}`,
          firstName: 'Applicant',
          lastName: 'Example',
          passwordHash: 'private-password-hash',
          videoKey: 'private-video-key',
        },
      );

      const response = await app.inject({
        method: 'GET',
        url: publicPath(verified.enrollment.publicId),
        headers: { authorization: `Bearer ${verified.accessToken}` },
      });
      expect(response.statusCode).toBe(200);
      const responseBody = z.object({ data: enrollmentResponseSchema }).parse(response.json());
      expect(responseBody.data).toMatchObject({
        publicId: verified.enrollment.publicId,
        nationalCode: `1${phoneNumber.slice(2)}`,
        firstName: 'Applicant',
        lastName: 'Example',
        hasVideo: true,
      });
      expect(JSON.stringify(response.json())).not.toContain('phoneNumber');
      expect(JSON.stringify(response.json())).not.toContain('passwordHash');
      expect(JSON.stringify(response.json())).not.toContain('private-password-hash');
      expect(JSON.stringify(response.json())).not.toContain('videoKey');
      expect(JSON.stringify(response.json())).not.toContain('private-video-key');
    });
  });

  it('requires the token and returns 404 for removed legacy routes', async () => {
    await withPhone(async (phoneNumber) => {
      const verified = await verify(phoneNumber);
      const missingToken = await app.inject({
        method: 'GET',
        url: publicPath(verified.enrollment.publicId),
      });
      expect(missingToken.statusCode).toBe(401);
      expect(
        z.object({ error: z.object({ code: z.string() }) }).parse(missingToken.json()).error.code,
      ).toBe('ENROLLMENT_TOKEN_INVALID');

      const oldMe = await app.inject({
        method: 'GET',
        url: '/api/v1/enrollments/me',
        headers: { authorization: `Bearer ${verified.accessToken}` },
      });
      expect(oldMe.statusCode).toBe(404);

      const oldRevoke = await app.inject({
        method: 'DELETE',
        url: '/api/v1/enrollments/me/token',
      });
      expect(oldRevoke.statusCode).toBe(404);
    });
  });

  it('expires an enrollment on token use after expiresAt', async () => {
    await withPhone(async (phoneNumber) => {
      const verified = await verify(phoneNumber);
      const em = orm.em.fork();
      await em.nativeUpdate(
        Enrollment,
        { publicId: verified.enrollment.publicId },
        { expiresAt: new Date(Date.now() - 1) },
      );

      const response = await app.inject({
        method: 'GET',
        url: publicPath(verified.enrollment.publicId),
        headers: { authorization: `Bearer ${verified.accessToken}` },
      });
      expect(response.statusCode).toBe(410);
      expect(
        z.object({ error: z.object({ code: z.string() }) }).parse(response.json()).error.code,
      ).toBe('ENROLLMENT_EXPIRED');
      expect(
        (await em.findOneOrFail(Enrollment, { publicId: verified.enrollment.publicId })).status,
      ).toBe(EnrollmentStatus.EXPIRED);
    });
  });

  it('accepts the complete text-step path and stores only a password hash', async () => {
    await withPhone(async (phoneNumber) => {
      const verified = await verify(phoneNumber);
      const nationalCode = await newUniqueNationalCode();
      const username = `user${phoneNumber.slice(-6)}`;
      const steps = [
        ['national-code', { nationalCode }],
        ['full-name', { firstName: ' علي ', lastName: 'كاظم' }],
        ['birth-date', { birthDate: '1990-05-10' }],
        ['referral-code', { referralCode: 'AB1234' }],
        ['username', { username: username.toUpperCase() }],
        ['password', { password: 'Applicant8' }],
        ['occupation', { occupationCode: 'engineer' }],
      ] as const;

      for (const [step, payload] of steps) {
        const response = await putStep(verified, step, payload);
        expect(response.statusCode).toBe(200);
        z.object({ data: enrollmentStateResponseSchema }).parse(response.json());
      }

      const enrollment = await orm.em.fork().findOneOrFail(Enrollment, {
        publicId: verified.enrollment.publicId,
      });
      expect(enrollment).toMatchObject({
        nationalCode,
        firstName: 'علی',
        lastName: 'کاظم',
        birthDate: '1990-05-10',
        referralCode: 'AB1234',
        username: username.toLowerCase(),
        occupation: { code: 'engineer', label: 'مهندس' },
        currentStep: EnrollmentStep.VIDEO_VERIFICATION,
        status: EnrollmentStatus.IN_PROGRESS,
      });
      expect(enrollment.passwordHash).not.toBe('Applicant8');
      await expect(argon2.verify(enrollment.passwordHash ?? '', 'Applicant8')).resolves.toBe(true);
      expect(JSON.stringify(steps)).not.toContain(enrollment.passwordHash ?? '');
    });
  });

  it('rejects skipping ahead and preserves the current step while editing an earlier step', async () => {
    await withPhone(async (phoneNumber) => {
      const verified = await verify(phoneNumber);
      const skipped = await putStep(verified, 'birth-date', { birthDate: '1990-05-10' });
      expect(skipped.statusCode).toBe(409);
      expect(
        z.object({ error: z.object({ code: z.string() }) }).parse(skipped.json()).error.code,
      ).toBe('ENROLLMENT_STEP_NOT_ALLOWED');

      const firstCode = await newUniqueNationalCode();
      const nationalCode = await putStep(verified, 'national-code', { nationalCode: firstCode });
      expect(nationalCode.statusCode).toBe(200);
      const fullName = await putStep(verified, 'full-name', {
        firstName: 'علی',
        lastName: 'رضایی',
      });
      expect(fullName.statusCode).toBe(200);

      const edited = await putStep(verified, 'national-code', {
        nationalCode: await newUniqueNationalCode(),
      });
      expect(edited.statusCode).toBe(200);
      const state = z.object({ data: enrollmentStateResponseSchema }).parse(edited.json()).data;
      expect(state.currentStep).toBe(EnrollmentStep.BIRTH_DATE);
    });
  });

  it('returns conflicts for duplicate national codes and usernames', async () => {
    const nationalCode = await newUniqueNationalCode();
    await withPhone(async (firstPhone) => {
      const first = await verify(firstPhone);
      expect((await putStep(first, 'national-code', { nationalCode })).statusCode).toBe(200);
      await withPhone(async (secondPhone) => {
        const second = await verify(secondPhone);
        const duplicate = await putStep(second, 'national-code', { nationalCode });
        expect(duplicate.statusCode).toBe(409);
        expect(
          z.object({ error: z.object({ code: z.string() }) }).parse(duplicate.json()).error.code,
        ).toBe('NATIONAL_CODE_TAKEN');
      });
    });

    const username = `user${String(randomInt(0, 1_000_000)).padStart(6, '0')}`;
    await withPhone(async (firstPhone) => {
      const first = await verify(firstPhone);
      await advanceToUsername(first, await newUniqueNationalCode());
      expect((await putStep(first, 'username', { username })).statusCode).toBe(200);
      await withPhone(async (secondPhone) => {
        const second = await verify(secondPhone);
        await advanceToUsername(second, await newUniqueNationalCode());
        const duplicate = await putStep(second, 'username', { username });
        expect(duplicate.statusCode).toBe(409);
        expect(
          z.object({ error: z.object({ code: z.string() }) }).parse(duplicate.json()).error.code,
        ).toBe('USERNAME_TAKEN');
      });
    });
  });

  it('does not let a token access another public ID and validates malformed IDs', async () => {
    await withPhone(async (firstPhone) => {
      const first = await verify(firstPhone);
      await withPhone(async (secondPhone) => {
        const second = await verify(secondPhone);
        const before = await orm.em.fork().findOneOrFail(Enrollment, {
          publicId: second.enrollment.publicId,
        });
        const forbidden = await app.inject({
          method: 'PUT',
          url: publicPath(second.enrollment.publicId, 'full-name'),
          headers: { authorization: `Bearer ${first.accessToken}` },
          payload: { firstName: 'علی', lastName: 'رضایی' },
        });
        expect(forbidden.statusCode).toBe(404);
        expect(
          z.object({ error: z.object({ code: z.string() }) }).parse(forbidden.json()).error.code,
        ).toBe('ENROLLMENT_NOT_FOUND');
        const after = await orm.em.fork().findOneOrFail(Enrollment, {
          publicId: second.enrollment.publicId,
        });
        expect(after.firstName).toBe(before.firstName);
        expect(after.lastName).toBe(before.lastName);
        expect(after.currentStep).toBe(before.currentStep);

        const malformed = await app.inject({
          method: 'GET',
          url: '/api/v1/enrollments/not-a-uuid',
          headers: { authorization: `Bearer ${first.accessToken}` },
        });
        expect(malformed.statusCode).toBe(400);
        expect(
          z.object({ error: z.object({ code: z.string() }) }).parse(malformed.json()).error.code,
        ).toBe('VALIDATION_FAILED');
      });
    });
  });

  it('uploads a video to Silo, completes enrollment, and revokes the old token', async () => {
    await withPhone(async (phoneNumber) => {
      const verified = await readyForVideo(phoneNumber);
      const response = await putVideo(verified, MP4_HEADER, {
        filename: 'misleading.png',
        contentType: 'image/png',
      });

      expect(response.statusCode).toBe(200);
      const state = z.object({ data: enrollmentStateResponseSchema }).parse(response.json()).data;
      expect(state).toMatchObject({
        publicId: verified.enrollment.publicId,
        status: EnrollmentStatus.PENDING_REVIEW,
        currentStep: EnrollmentStep.COMPLETED,
      });

      const enrollment = await orm.em.fork().findOneOrFail(Enrollment, {
        publicId: verified.enrollment.publicId,
      });
      expect(enrollment.videoKey).toMatch(
        new RegExp(`^enrollments/${verified.enrollment.publicId}/[0-9a-f-]+\\.mp4$`),
      );
      const videoKey = enrollment.videoKey;
      if (videoKey === null) {
        throw new Error('The successful video upload did not save its object key.');
      }
      ownedVideoKeys.add(videoKey);
      await getS3Client().send(new HeadObjectCommand({ Bucket: VIDEO_BUCKET, Key: videoKey }));

      const oldToken = await app.inject({
        method: 'GET',
        url: publicPath(verified.enrollment.publicId),
        headers: { authorization: `Bearer ${verified.accessToken}` },
      });
      expect(oldToken.statusCode).toBe(401);

      const renewed = await verify(phoneNumber);
      expect(renewed.enrollment.publicId).toBe(verified.enrollment.publicId);
      expect(renewed.enrollment.status).toBe(EnrollmentStatus.PENDING_REVIEW);
      expect(renewed.accessToken).not.toBe(verified.accessToken);

      const details = await app.inject({
        method: 'GET',
        url: publicPath(verified.enrollment.publicId),
        headers: { authorization: `Bearer ${renewed.accessToken}` },
      });
      expect(z.object({ data: enrollmentResponseSchema }).parse(details.json()).data.hasVideo).toBe(
        true,
      );

      const lockedStep = await putStep(renewed, 'occupation', { occupationCode: 'engineer' });
      expect(lockedStep.statusCode).toBe(409);
      expect(
        z.object({ error: z.object({ code: z.string() }) }).parse(lockedStep.json()).error.code,
      ).toBe('ENROLLMENT_LOCKED');

      const secondVideo = await putVideo(renewed, MP4_HEADER);
      expect(secondVideo.statusCode).toBe(409);
      expect(
        z.object({ error: z.object({ code: z.string() }) }).parse(secondVideo.json()).error.code,
      ).toBe('ENROLLMENT_LOCKED');
      expect(await listVideoKeys(verified.enrollment.publicId)).toEqual([videoKey]);
    });
  });

  it('rejects a video before occupation is complete without storing an object', async () => {
    await withPhone(async (phoneNumber) => {
      const verified = await verify(phoneNumber);
      await orm.em
        .fork()
        .nativeUpdate(
          Enrollment,
          { publicId: verified.enrollment.publicId },
          { status: EnrollmentStatus.IN_PROGRESS, currentStep: EnrollmentStep.OCCUPATION },
        );

      const response = await putVideo(verified, MP4_HEADER);
      expect(response.statusCode).toBe(409);
      expect(
        z.object({ error: z.object({ code: z.string() }) }).parse(response.json()).error.code,
      ).toBe('ENROLLMENT_STEP_NOT_ALLOWED');
      expect(await listVideoKeys(verified.enrollment.publicId)).toEqual([]);
    });
  });

  it('returns VIDEO_TOO_LARGE and removes any partial upload', async () => {
    await withPhone(async (phoneNumber) => {
      const verified = await readyForVideo(phoneNumber);
      const video = Buffer.alloc(20 * 1024 * 1024 + 1);
      MP4_HEADER.copy(video);

      const response = await putVideo(verified, video);
      expect(response.statusCode).toBe(413);
      expect(
        z.object({ error: z.object({ code: z.string() }) }).parse(response.json()).error.code,
      ).toBe('VIDEO_TOO_LARGE');
      expect(await listVideoKeys(verified.enrollment.publicId)).toEqual([]);
    });
  }, 15_000);

  it('rejects a mislabeled PNG as VIDEO_TYPE_NOT_ALLOWED without storing it', async () => {
    await withPhone(async (phoneNumber) => {
      const verified = await readyForVideo(phoneNumber);
      const response = await putVideo(
        verified,
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        { filename: 'video.mp4', contentType: 'video/mp4' },
      );
      expect(response.statusCode).toBe(415);
      expect(
        z.object({ error: z.object({ code: z.string() }) }).parse(response.json()).error.code,
      ).toBe('VIDEO_TYPE_NOT_ALLOWED');
      expect(await listVideoKeys(verified.enrollment.publicId)).toEqual([]);
    });
  });

  it('returns VIDEO_REQUIRED when no multipart file is present', async () => {
    await withPhone(async (phoneNumber) => {
      const verified = await readyForVideo(phoneNumber);
      const response = await app.inject({
        method: 'PUT',
        url: `${publicPath(verified.enrollment.publicId)}/video`,
        headers: { authorization: `Bearer ${verified.accessToken}` },
        payload: { video: 'missing multipart file' },
      });
      expect(response.statusCode).toBe(400);
      expect(
        z.object({ error: z.object({ code: z.string() }) }).parse(response.json()).error.code,
      ).toBe('VIDEO_REQUIRED');
      expect(await listVideoKeys(verified.enrollment.publicId)).toEqual([]);
    });
  });

  it('expires during upload, marks the enrollment expired, and removes the object', async () => {
    await withPhone(async (phoneNumber) => {
      const verified = await readyForVideo(phoneNumber);
      await orm.em
        .fork()
        .nativeUpdate(
          Enrollment,
          { publicId: verified.enrollment.publicId },
          { expiresAt: new Date(Date.now() + 1_000) },
        );
      const form = delayedMultipartVideo(MP4_HEADER);
      const response = await app.inject({
        method: 'PUT',
        url: `${publicPath(verified.enrollment.publicId)}/video`,
        headers: {
          authorization: `Bearer ${verified.accessToken}`,
          'content-type': form.contentType,
        },
        payload: form.payload,
      });

      expect(response.statusCode).toBe(410);
      expect(
        z.object({ error: z.object({ code: z.string() }) }).parse(response.json()).error.code,
      ).toBe('ENROLLMENT_EXPIRED');
      expect(
        (await orm.em.fork().findOneOrFail(Enrollment, { publicId: verified.enrollment.publicId }))
          .status,
      ).toBe(EnrollmentStatus.EXPIRED);
      expect(await listVideoKeys(verified.enrollment.publicId)).toEqual([]);
    });
  }, 10_000);

  it('returns ENROLLMENT_CHANGED and deletes the uploaded object when flush loses a race', async () => {
    await withPhone(async (phoneNumber) => {
      const verified = await readyForVideo(phoneNumber);
      const form = delayedMultipartVideo(MP4_HEADER);
      const uploadResponse = app.inject({
        method: 'PUT',
        url: `${publicPath(verified.enrollment.publicId)}/video`,
        headers: {
          authorization: `Bearer ${verified.accessToken}`,
          'content-type': form.contentType,
        },
        payload: form.payload,
      });

      await new Promise((resolve) => setTimeout(resolve, 200));
      const concurrentEm = orm.em.fork();
      const concurrent = await concurrentEm.findOneOrFail(Enrollment, {
        publicId: verified.enrollment.publicId,
      });
      concurrent.firstName = 'Concurrent';
      await concurrentEm.flush();

      const response = await uploadResponse;
      expect(response.statusCode).toBe(409);
      expect(
        z.object({ error: z.object({ code: z.string() }) }).parse(response.json()).error.code,
      ).toBe('ENROLLMENT_CHANGED');
      expect(await listVideoKeys(verified.enrollment.publicId)).toEqual([]);
    });
  }, 10_000);

  it('rejects another enrollment public ID before storing its video', async () => {
    await withPhone(async (firstPhone) => {
      const first = await verify(firstPhone);
      await withPhone(async (secondPhone) => {
        const second = await readyForVideo(secondPhone);
        const form = multipartVideo(MP4_HEADER);
        const response = await app.inject({
          method: 'PUT',
          url: `${publicPath(second.enrollment.publicId)}/video`,
          headers: {
            authorization: `Bearer ${first.accessToken}`,
            'content-type': form.contentType,
          },
          payload: form.payload,
        });
        expect(response.statusCode).toBe(404);
        expect(
          z.object({ error: z.object({ code: z.string() }) }).parse(response.json()).error.code,
        ).toBe('ENROLLMENT_NOT_FOUND');
        expect(await listVideoKeys(second.enrollment.publicId)).toEqual([]);
      });
    });
  });
});
