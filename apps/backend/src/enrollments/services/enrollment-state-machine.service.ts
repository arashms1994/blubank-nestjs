import { HttpStatus, Injectable } from '@nestjs/common';

import { AppException } from '../../common/app-exception.js';
import { Enrollment } from '../entities/enrollment.entity.js';
import {
  ENROLLMENT_STATUS_TRANSITIONS,
  ENROLLMENT_STEPS,
  EnrollmentStatus,
  EnrollmentStep,
  EXPIRABLE_STATUSES,
} from '../entities/enrollment.enums.js';

interface EnrollmentNextState {
  status: EnrollmentStatus;
  currentStep: EnrollmentStep;
}

// State = status + currentStep. Events are a submitted step or time running out.
// The guard checks whether the event is allowed now; the transition chooses the next state.
@Injectable()
export class EnrollmentStateMachineService {
  expireIfDue(enrollment: Enrollment, now: Date): boolean {
    if (!EXPIRABLE_STATUSES.includes(enrollment.status as (typeof EXPIRABLE_STATUSES)[number])) {
      return false;
    }

    if (enrollment.expiresAt > now) {
      return false;
    }

    this.transitionTo(enrollment, EnrollmentStatus.EXPIRED);
    return true;
  }

  executeStep(
    enrollment: Enrollment,
    step: EnrollmentStep,
    now: Date,
    apply: () => void,
  ): void {
    this.assertCanExecuteStep(enrollment, step, now);
    apply();
    const nextState = this.resolveNextState(enrollment, step);
    if (nextState.status !== enrollment.status) {
      this.transitionTo(enrollment, nextState.status);
    }
    enrollment.currentStep = nextState.currentStep;
  }

  private assertCanExecuteStep(enrollment: Enrollment, step: EnrollmentStep, now: Date): void {
    if (
      enrollment.status === EnrollmentStatus.EXPIRED ||
      (EXPIRABLE_STATUSES.includes(
        enrollment.status as (typeof EXPIRABLE_STATUSES)[number],
      ) &&
        enrollment.expiresAt <= now)
    ) {
      throw new AppException(
        'ENROLLMENT_EXPIRED',
        HttpStatus.GONE,
        'مهلت ثبت‌نام به پایان رسیده است. لطفاً دوباره ثبت‌نام را آغاز کنید',
      );
    }

    if (
      enrollment.status === EnrollmentStatus.PENDING_REVIEW ||
      enrollment.status === EnrollmentStatus.REJECTED ||
      enrollment.status === EnrollmentStatus.APPROVED
    ) {
      throw new AppException(
        'ENROLLMENT_LOCKED',
        HttpStatus.CONFLICT,
        'این ثبت‌نام در وضعیت فعلی امکان ویرایش ندارد',
      );
    }

    const stepIndex = ENROLLMENT_STEPS.indexOf(step);
    const currentStepIndex = ENROLLMENT_STEPS.indexOf(enrollment.currentStep);
    if (
      step === EnrollmentStep.COMPLETED ||
      stepIndex > currentStepIndex ||
      stepIndex === -1
    ) {
      throw new AppException(
        'ENROLLMENT_STEP_NOT_ALLOWED',
        HttpStatus.CONFLICT,
        'این مرحله در وضعیت فعلی ثبت‌نام قابل انجام نیست',
        { currentStep: enrollment.currentStep },
      );
    }
  }

  private resolveNextState(enrollment: Enrollment, step: EnrollmentStep): EnrollmentNextState {
    const stepIndex = ENROLLMENT_STEPS.indexOf(step);
    const currentStepIndex = ENROLLMENT_STEPS.indexOf(enrollment.currentStep);
    if (stepIndex < currentStepIndex) {
      return {
        status:
          enrollment.status === EnrollmentStatus.INITIAL
            ? EnrollmentStatus.IN_PROGRESS
            : enrollment.status,
        currentStep: enrollment.currentStep,
      };
    }

    const nextStep = ENROLLMENT_STEPS[stepIndex + 1];
    if (nextStep === undefined) {
      throw new Error(`No next enrollment step is defined after ${step}`);
    }

    return {
      status:
        enrollment.status === EnrollmentStatus.INITIAL
          ? EnrollmentStatus.IN_PROGRESS
          : nextStep === EnrollmentStep.COMPLETED
            ? EnrollmentStatus.PENDING_REVIEW
            : enrollment.status,
      currentStep: nextStep,
    };
  }

  private transitionTo(enrollment: Enrollment, next: EnrollmentStatus): void {
    const allowedTransitions = ENROLLMENT_STATUS_TRANSITIONS[enrollment.status];
    if (!allowedTransitions.includes(next)) {
      throw new Error(`Illegal enrollment status transition: ${enrollment.status} -> ${next}`);
    }

    enrollment.status = next;
  }
}
