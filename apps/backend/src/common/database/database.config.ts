import { Migrator } from '@mikro-orm/migrations';
import { type Options, PostgreSqlDriver } from '@mikro-orm/postgresql';

export function databaseOptions(clientUrl: string): Options {
  return {
    driver: PostgreSqlDriver,
    clientUrl,
    forceUtcTimezone: true,
    extensions: [Migrator],
    migrations: {
      path: './dist/common/database/migrations',
      pathTs: './src/common/database/migrations',
    },
  };
}
