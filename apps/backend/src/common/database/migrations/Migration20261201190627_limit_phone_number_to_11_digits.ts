import { Migration } from '@mikro-orm/migrations';

export class Migration20261201190627_limit_phone_number_to_11_digits extends Migration {
  override name = 'Migration20261201190627_limit_phone_number_to_11_digits';

  override up(): void | Promise<void> {
    this.addSql(`lock table "enrollments" in access exclusive mode;`);
    this.addSql(`
      do $$
      begin
        if exists (select 1 from "enrollments" where length("phone_number") > 11) then
          raise exception 'Enrollment phone numbers must be at most 11 characters.';
        end if;
      end
      $$;
    `);
    this.addSql(
      `alter table "enrollments" alter column "phone_number" type varchar(11) using ("phone_number"::varchar(11));`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(
      `alter table "enrollments" alter column "phone_number" type varchar(16) using ("phone_number"::varchar(16));`,
    );
  }
}
