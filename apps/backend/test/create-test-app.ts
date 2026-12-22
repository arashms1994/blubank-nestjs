import multipart from '@fastify/multipart';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import type { TestingModule } from '@nestjs/testing';

import { VIDEO_FILE_SIZE_LIMIT } from '../src/enrollments/services/video-file.js';

export async function createTestApp(
  moduleFixture: TestingModule,
  configure?: (app: NestFastifyApplication) => void,
): Promise<NestFastifyApplication> {
  const app = moduleFixture.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
    logger: false,
  });
  await app.register(multipart as unknown as Parameters<typeof app.register>[0], {
    limits: {
      files: 1,
      fields: 0,
      fileSize: VIDEO_FILE_SIZE_LIMIT,
    },
    throwFileSizeLimit: true,
  });
  configure?.(app);
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return app;
}
