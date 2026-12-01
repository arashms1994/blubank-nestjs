import { Migration } from '@mikro-orm/migrations';

export class Migration20261201182409_allow_null_updated_at extends Migration {
  override name = 'Migration20261201182409_allow_null_updated_at';

  override up(): void | Promise<void> {
    this.addSql(`alter table "enrollments" alter column "updated_at" drop not null;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`update "enrollments" set "updated_at" = "created_at" where "updated_at" is null;`);
    this.addSql(`alter table "enrollments" alter column "updated_at" set not null;`);
  }
}
