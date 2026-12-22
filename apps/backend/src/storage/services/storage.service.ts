import type { Readable } from 'node:stream';

import { DeleteObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { Inject, Injectable } from '@nestjs/common';

import { AppConfigService } from '../../config/app-config.service.js';

@Injectable()
export class StorageService {
  constructor(
    @Inject(S3Client) private readonly client: S3Client,
    private readonly config: AppConfigService,
  ) {}

  async upload(key: string, stream: Readable, contentType: string): Promise<void> {
    const upload = new Upload({
      client: this.client,
      leavePartsOnError: false,
      params: {
        Bucket: this.config.get('S3_BUCKET'),
        Key: key,
        Body: stream,
        ContentType: contentType,
      },
    });

    await upload.done();
  }

  async delete(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.config.get('S3_BUCKET'),
        Key: key,
      }),
    );
  }
}
