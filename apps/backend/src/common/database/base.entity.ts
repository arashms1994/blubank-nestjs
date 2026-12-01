import { BigIntType, type Opt } from '@mikro-orm/core';
import { Entity, PrimaryKey, Property } from '@mikro-orm/decorators/legacy';

@Entity({ abstract: true })
export abstract class BaseEntity {
  @PrimaryKey({
    type: BigIntType,
    autoincrement: true,
    generated: 'by default as identity',
  })
  declare id: bigint;

  @Property({ type: Date, columnType: 'timestamptz', onCreate: () => new Date() })
  declare createdAt: Opt<Date>;

  @Property({
    type: Date,
    columnType: 'timestamptz',
    nullable: true,
    onCreate: () => null,
    onUpdate: () => new Date(),
  })
  declare updatedAt: Opt<Date | null>;

  @Property({ type: BigIntType, nullable: true, onCreate: () => null })
  declare createdBy: bigint | null;

  @Property({ type: BigIntType, nullable: true, onCreate: () => null, onUpdate: () => null })
  declare updatedBy: bigint | null;
}
