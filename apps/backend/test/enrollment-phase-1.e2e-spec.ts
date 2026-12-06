import { randomInt } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

import { MikroORM, OptimisticLockError } from '@mikro-orm/core';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import { Global, Module, VersioningType } from '@nestjs/common';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { z } from 'zod';

import { ApiResponseInterceptor } from '../src/common/api-response.interceptor.js';
import { databaseOptions } from '../src/common/database/database.config.js';
import { RedisService } from '../src/common/redis/redis.service.js';
import { databaseUrlSchema } from '../src/config/env.schema.js';
import { EnrollmentsModule } from '../src/enrollments/enrollments.module.js';
import { Enrollment } from '../src/enrollments/entities/enrollment.entity.js';
import { EnrollmentStatus, EnrollmentStep } from '../src/enrollments/entities/enrollment.enums.js';

@Global()
@Module({
  providers: [{ provide: RedisService, useValue: { getClient: () => ({ eval: () => 1 }) } }],
  exports: [RedisService],
})
class TestRedisModule {}

describe('Enrollment phase 1 API (local PostgreSQL)', () => {
  let app: NestFastifyApplication;
  let orm: MikroORM;
  const ownedPublicIds = new Set<string>();

  beforeAll(async () => {
    if (process.env.NODE_ENV !== 'development') {
      throw new Error('Enrollment phase 1 API tests run only in the dedicated local e2e command.');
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
      throw new Error('Enrollment phase 1 API tests require the configured local PostgreSQL database.');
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
    const [databaseRow] = z
      .array(z.object({ database_name: z.string() }))
      .parse(databaseRows);
    if (databaseRow?.database_name !== expectedDatabase) {
      await orm.close(true);
      throw new Error('The connected PostgreSQL database does not match DATABASE_URL.');
    }

    const moduleFixture = await Test.createTestingModule({
      imports: [
        TestRedisModule,
        MikroOrmModule.forRoot({
          driver: PostgreSqlDriver,
          ...databaseOptions(clientUrl.data),
          entities: [Enrollment],
          registerRequestContext: true,
        }),
        EnrollmentsModule,
      ],
      providers: [ApiResponseInterceptor],
    }).compile();
    app = moduleFixture.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: false,
    });
    app.useGlobalInterceptors(app.get(ApiResponseInterceptor));
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  }, 15_000);

  afterAll(async () => {
    if (ownedPublicIds.size > 0) {
      await orm.em.fork().nativeDelete(Enrollment, { publicId: { $in: [...ownedPublicIds] } });
    }
    await app?.close();
    await orm?.close(true);
  });

  async function verify(phoneNumber: string) {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/enrollments/verify',
      payload: { phoneNumber, otp: '123456' },
    });
    const body = z
      .object({
        success: z.literal(true),
        data: z.object({
          publicId: z.uuid(),
          status: z.enum(EnrollmentStatus),
          currentStep: z.enum(EnrollmentStep),
          expiresAt: z.iso.datetime(),
        }),
      })
      .parse(response.json());
    expect(response.statusCode).toBe(200);
    ownedPublicIds.add(body.data.publicId);
    return body.data;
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

      expect(second.publicId).toBe(first.publicId);
      expect(first.status).toBe(EnrollmentStatus.INITIAL);
      expect(first.currentStep).toBe(EnrollmentStep.NATIONAL_CODE);
    });
  });

  it('expires the old enrollment, keeps its data, and permits the national code again', async () => {
    await withPhone(async (phoneNumber) => {
      const first = await verify(phoneNumber);
      const em = orm.em.fork();
      await em.nativeUpdate(
        Enrollment,
        { publicId: first.publicId },
        { expiresAt: new Date(Date.now() - 1), nationalCode: '1234567890' },
      );

      const second = await verify(phoneNumber);
      expect(second.publicId).not.toBe(first.publicId);

      const old = await em.findOneOrFail(Enrollment, { publicId: first.publicId });
      expect(old.status).toBe(EnrollmentStatus.EXPIRED);
      expect(old.nationalCode).toBe('1234567890');

      const fresh = await em.findOneOrFail(Enrollment, { publicId: second.publicId });
      fresh.nationalCode = '1234567890';
      await em.flush();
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
      expect(state.publicId).toBe(enrollment.publicId);
      expect(state.status).toBe(EnrollmentStatus.PENDING_REVIEW);
      expect((await em.findOneOrFail(Enrollment, { publicId: state.publicId })).status).toBe(
        EnrollmentStatus.PENDING_REVIEW,
      );
    });
  });

  it('returns a conflict when a second entity manager flushes a stale version', async () => {
    await withPhone(async (phoneNumber) => {
      const state = await verify(phoneNumber);
      const firstEm = orm.em.fork();
      const staleEm = orm.em.fork();
      const first = await firstEm.findOneOrFail(Enrollment, { publicId: state.publicId });
      const stale = await staleEm.findOneOrFail(Enrollment, { publicId: state.publicId });

      first.firstName = 'First';
      await firstEm.flush();
      stale.lastName = 'Stale';

      await expect(staleEm.flush()).rejects.toBeInstanceOf(OptimisticLockError);
    });
  });
});
