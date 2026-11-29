import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';

import type { Options } from '@mikro-orm/postgresql';

import { databaseOptions } from './src/common/database/database.config.js';
import { databaseUrlSchema } from './src/config/env.schema.js';

for (const file of [`.env.${process.env.NODE_ENV ?? 'development'}`, '.env']) {
  if (existsSync(file)) {
    loadEnvFile(file);
  }
}

const clientUrl = databaseUrlSchema.safeParse(process.env.DATABASE_URL);
if (!clientUrl.success) {
  throw new Error('DATABASE_URL must be a PostgreSQL connection URL');
}

const config: Options = {
  ...databaseOptions(clientUrl.data),
  preferTs: true,
  entities: ['./dist/**/*.entity.js'],
  entitiesTs: ['./src/**/*.entity.ts'],
};

export default config;
