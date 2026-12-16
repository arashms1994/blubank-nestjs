import { Entity, Property } from '@mikro-orm/decorators/legacy';

import { BaseEntity } from '../../common/database/base.entity.js';

@Entity({ tableName: 'occupations' })
export class Occupation extends BaseEntity {
  @Property({ type: 'string', length: 50, unique: true })
  declare code: string;

  @Property({ type: 'string', length: 100 })
  declare label: string;

  @Property({ type: 'string', length: 100 })
  declare category: string;

  @Property({ type: 'number' })
  declare position: number;
}
