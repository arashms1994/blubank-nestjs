import { Migration } from '@mikro-orm/migrations';

export class Migration20261201165217_create_enrollments extends Migration {
  override name = 'Migration20261201165217_create_enrollments';

  override up(): void | Promise<void> {
    this.addSql(`create table "enrollments" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "created_by" uuid null, "updated_by" uuid null, "phone_number" varchar(11) not null, primary key ("id"));`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table "enrollments";`);
  }
}
