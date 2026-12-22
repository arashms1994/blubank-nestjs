import { Readable } from 'node:stream';

import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { ConfigService } from '@nestjs/config';

import { AppConfigService } from '../../config/app-config.service.js';
import type { Env } from '../../config/env.schema.js';
import { StorageService } from './storage.service.js';

describe('StorageService', () => {
  it('uploads a readable stream with the configured bucket and content type', async () => {
    const send = jest.fn<Promise<Record<string, never>>, [unknown]>().mockResolvedValue({});
    const client = {
      send,
      config: {
        endpoint: () => Promise.resolve(new URL('http://127.0.0.1:9000')),
        forcePathStyle: true,
      },
    } as unknown as S3Client;
    const service = new StorageService(client, new AppConfigService(createConfig()));

    await service.upload(
      'enrollments/public/video.mp4',
      Readable.from([Buffer.from('video')]),
      'video/mp4',
    );

    const command = send.mock.calls[0]?.[0];
    expect(command).toBeInstanceOf(PutObjectCommand);
    expect((command as PutObjectCommand).input).toMatchObject({
      Bucket: 'enrollment-videos',
      Key: 'enrollments/public/video.mp4',
      ContentType: 'video/mp4',
    });
  });

  it('deletes an object from the configured bucket', async () => {
    const send = jest.fn<Promise<Record<string, never>>, [unknown]>().mockResolvedValue({});
    const client = { send } as unknown as S3Client;
    const service = new StorageService(client, new AppConfigService(createConfig()));

    await service.delete('enrollments/public/video.mp4');

    const command = send.mock.calls[0]?.[0];
    expect(command).toBeInstanceOf(DeleteObjectCommand);
    expect((command as DeleteObjectCommand).input).toMatchObject({
      Bucket: 'enrollment-videos',
      Key: 'enrollments/public/video.mp4',
    });
  });
});

function createConfig(): ConfigService<Env, true> {
  const values: Partial<Env> = { S3_BUCKET: 'enrollment-videos' };
  return {
    get: (key: keyof Env) => values[key],
  } as unknown as ConfigService<Env, true>;
}
