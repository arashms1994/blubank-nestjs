import { S3Client } from '@aws-sdk/client-s3';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { AppConfigService } from '../config/app-config.service.js';
import { StorageService } from './services/storage.service.js';

@Module({
  imports: [ConfigModule],
  providers: [
    AppConfigService,
    {
      provide: S3Client,
      inject: [AppConfigService],
      useFactory: (config: AppConfigService): S3Client =>
        new S3Client({
          endpoint: config.get('S3_ENDPOINT'),
          region: config.get('S3_REGION'),
          credentials: {
            accessKeyId: config.get('S3_ACCESS_KEY_ID'),
            secretAccessKey: config.get('S3_SECRET_ACCESS_KEY'),
          },
          forcePathStyle: config.get('S3_FORCE_PATH_STYLE'),
        }),
    },
    StorageService,
  ],
  exports: [StorageService],
})
export class StorageModule {}
