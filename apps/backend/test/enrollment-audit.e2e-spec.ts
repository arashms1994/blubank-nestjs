import { randomInt } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { setTimeout } from 'node:timers/promises';
import { parseEnv } from 'node:util';

import { MikroORM } from '@mikro-orm/postgresql';

import { databaseOptions } from '../src/common/database/database.config.js';
import { databaseUrlSchema } from '../src/config/env.schema.js';
import { Enrollment } from '../src/enrollments/entities/enrollment.entity.js';

describe('Enrollment audit fields (local PostgreSQL)', () => {
  it('generates bigint IDs and fills the inherited audit fields', async () => {
    const clientUrl = databaseUrlSchema.safeParse(
      process.env.DATABASE_URL ??
        [`.env.${process.env.NODE_ENV ?? 'development'}`, '.env']
          .filter((file) => existsSync(file))
          .map((file) => parseEnv(readFileSync(file, 'utf8')).DATABASE_URL)
          .find((value) => value !== undefined),
    );
    if (
      !clientUrl.success ||
      !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(clientUrl.data).hostname)
    ) {
      throw new Error('The enrollment audit test requires a local PostgreSQL database.');
    }

    const orm = await MikroORM.init({ ...databaseOptions(clientUrl.data), entities: [Enrollment] });
    try {
      const em = orm.em.fork();
      await em.begin();
      try {
        const phoneNumber = `09${String(randomInt(0, 1_000_000_000)).padStart(9, '0')}`;
        const enrollment = em.create(Enrollment, { phoneNumber });
        const anotherEnrollment = em.create(Enrollment, {
          phoneNumber: `09${String(randomInt(0, 1_000_000_000)).padStart(9, '0')}`,
        });
        await em.flush();
        em.clear();

        expect(typeof enrollment.id).toBe('bigint');
        expect(anotherEnrollment.id).toBeGreaterThan(enrollment.id);
        const before = await em.findOneOrFail(Enrollment, enrollment.id);
        expect(before.createdBy).toBeNull();
        expect(before.updatedBy).toBeNull();
        expect(before.updatedAt).toBeNull();
        const createdAt = before.createdAt.getTime();

        await setTimeout(10);
        before.phoneNumber = `09${String(randomInt(0, 1_000_000_000)).padStart(9, '0')}`;
        await em.flush();
        em.clear();

        const after = await em.findOneOrFail(Enrollment, enrollment.id);
        expect(after.createdBy).toBeNull();
        expect(after.updatedBy).toBeNull();
        expect(after.createdAt.getTime()).toBe(createdAt);
        expect(after.updatedAt).toBeInstanceOf(Date);
        expect(after.updatedAt?.getTime()).toBeGreaterThan(createdAt);
      } finally {
        await em.rollback();
      }
    } finally {
      await orm.close(true);
    }
  });
});
