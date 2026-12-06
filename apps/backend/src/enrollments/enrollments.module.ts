import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';

import { EnrollmentStateMachineService } from './enrollment-state-machine.service.js';
import { EnrollmentTokenGuard } from './enrollment-token.guard.js';
import { EnrollmentTokenService } from './enrollment-token.service.js';
import { EnrollmentsController } from './enrollments.controller.js';
import { EnrollmentsService } from './enrollments.service.js';
import { Enrollment } from './entities/enrollment.entity.js';

@Module({
  imports: [MikroOrmModule.forFeature([Enrollment])],
  controllers: [EnrollmentsController],
  providers: [
    EnrollmentsService,
    EnrollmentStateMachineService,
    EnrollmentTokenService,
    EnrollmentTokenGuard,
  ],
})
export class EnrollmentsModule {}
