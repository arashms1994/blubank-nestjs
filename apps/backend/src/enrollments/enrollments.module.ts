import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';

import { EnrollmentsController } from './enrollments.controller.js';
import { Enrollment } from './entities/enrollment.entity.js';
import { Occupation } from './entities/occupation.entity.js';
import { EnrollmentTokenGuard } from './guards/enrollment-token.guard.js';
import { EnrollmentStateMachineService } from './services/enrollment-state-machine.service.js';
import { EnrollmentTokenService } from './services/enrollment-token.service.js';
import { EnrollmentsService } from './services/enrollments.service.js';

@Module({
  imports: [MikroOrmModule.forFeature([Enrollment, Occupation])],
  controllers: [EnrollmentsController],
  providers: [
    EnrollmentsService,
    EnrollmentStateMachineService,
    EnrollmentTokenService,
    EnrollmentTokenGuard,
  ],
})
export class EnrollmentsModule {}
