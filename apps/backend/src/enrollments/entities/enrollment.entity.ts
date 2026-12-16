import { type Opt, OptionalProps } from '@mikro-orm/core';
import { Entity, Enum, Index, ManyToOne, Property } from '@mikro-orm/decorators/legacy';

import { BaseEntity } from '../../common/database/base.entity.js';
import { EnrollmentStatus, EnrollmentStep } from './enrollment.enums.js';
import { Occupation } from './occupation.entity.js';

@Entity({ tableName: 'enrollments' })
@Index({
  name: 'enrollments_phone_number_not_expired_unique',
  expression:
    `create unique index "enrollments_phone_number_not_expired_unique" on "enrollments" ("phone_number") where "status" <> 'EXPIRED'`,
})
@Index({
  name: 'enrollments_national_code_not_expired_unique',
  expression:
    `create unique index "enrollments_national_code_not_expired_unique" on "enrollments" ("national_code") where "national_code" is not null and "status" <> 'EXPIRED'`,
})
@Index({
  name: 'enrollments_username_not_expired_unique',
  expression:
    `create unique index "enrollments_username_not_expired_unique" on "enrollments" ("username") where "username" is not null and "status" <> 'EXPIRED'`,
})
export class Enrollment extends BaseEntity {
  [OptionalProps]?: 'status' | 'currentStep' | 'version';

  @Property({ type: 'string', length: 11 })
  declare phoneNumber: string;

  @Property({ type: 'uuid', unique: true, defaultRaw: 'uuidv7()' })
  declare publicId: Opt<string>;

  @Property({
    type: Date,
    columnType: 'timestamptz',
    defaultRaw: `now() + interval '1 day'`,
  })
  declare expiresAt: Opt<Date>;

  @Enum({ items: () => EnrollmentStatus, default: EnrollmentStatus.INITIAL })
  status = EnrollmentStatus.INITIAL;

  @Enum({ items: () => EnrollmentStep, default: EnrollmentStep.NATIONAL_CODE })
  currentStep = EnrollmentStep.NATIONAL_CODE;

  @Property({ type: 'number', version: true })
  declare version: number;

  @Property({ type: 'string', length: 10, nullable: true })
  declare nationalCode: string | null;

  @Property({ type: 'string', length: 50, nullable: true })
  declare firstName: string | null;

  @Property({ type: 'string', length: 50, nullable: true })
  declare lastName: string | null;

  @Property({ type: 'string', columnType: 'date', nullable: true })
  declare birthDate: string | null;

  @Property({ type: 'string', length: 20, nullable: true })
  declare referralCode: string | null;

  @Property({ type: 'string', length: 30, nullable: true })
  declare username: string | null;

  @Property({ type: 'text', nullable: true })
  declare passwordHash: string | null;

  @ManyToOne(() => Occupation, { nullable: true, eager: true })
  declare occupation: Occupation | null;

  @Property({ type: 'string', length: 500, nullable: true })
  declare videoKey: string | null;
}
