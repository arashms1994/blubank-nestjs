import { AppException } from '../../common/app-exception.js';
import { Enrollment } from '../entities/enrollment.entity.js';
import {
  ENROLLMENT_STATUS_TRANSITIONS,
  ENROLLMENT_STEPS,
  EnrollmentStatus,
  EnrollmentStep,
  EXPIRABLE_STATUSES,
} from '../entities/enrollment.enums.js';
import { EnrollmentStateMachineService } from './enrollment-state-machine.service.js';

const NOW = new Date('2026-12-05T08:00:00.000Z');
const EXPIRES_AT = new Date('2026-12-06T08:00:00.000Z');

function createEnrollment(
  status = EnrollmentStatus.INITIAL,
  currentStep = EnrollmentStep.NATIONAL_CODE,
  expiresAt = EXPIRES_AT,
): Enrollment {
  return Object.assign(new Enrollment(), { status, currentStep, expiresAt });
}

describe('EnrollmentStateMachineService', () => {
  let service: EnrollmentStateMachineService;

  beforeEach(() => {
    service = new EnrollmentStateMachineService();
  });

  it.each([
    [EnrollmentStatus.INITIAL, EnrollmentStatus.IN_PROGRESS, EnrollmentStatus.EXPIRED],
    [EnrollmentStatus.IN_PROGRESS, EnrollmentStatus.PENDING_REVIEW, EnrollmentStatus.EXPIRED],
    [EnrollmentStatus.PENDING_REVIEW, undefined, undefined],
    [EnrollmentStatus.EXPIRED, undefined, undefined],
    [EnrollmentStatus.REJECTED, undefined, undefined],
    [EnrollmentStatus.APPROVED, undefined, undefined],
  ])('declares only the configured transitions from %s', (status, first, second) => {
    expect(ENROLLMENT_STATUS_TRANSITIONS[status]).toEqual(
      [first, second].filter((value) => value !== undefined),
    );
  });

  it.each(EXPIRABLE_STATUSES)('%s expires when time runs out', (status) => {
    const enrollment = createEnrollment(status, EnrollmentStep.NATIONAL_CODE, NOW);

    expect(service.expireIfDue(enrollment, NOW)).toBe(true);
    expect(enrollment.status).toBe(EnrollmentStatus.EXPIRED);
  });

  it.each(Object.values(EnrollmentStatus))(
    'does not expire %s just before its expiry time',
    (status) => {
      const enrollment = createEnrollment(
        status,
        EnrollmentStep.NATIONAL_CODE,
        new Date(NOW.getTime() + 1),
      );

      expect(service.expireIfDue(enrollment, NOW)).toBe(false);
      expect(enrollment.status).toBe(status);
    },
  );

  it.each([
    ...EXPIRABLE_STATUSES.map((status) => [status, NOW] as const),
    ...EXPIRABLE_STATUSES.map(
      (status) => [status, new Date(NOW.getTime() - 1)] as const,
    ),
  ])('%s expires at or after expiresAt', (status, expiresAt) => {
    const enrollment = createEnrollment(status, EnrollmentStep.NATIONAL_CODE, expiresAt);

    expect(service.expireIfDue(enrollment, NOW)).toBe(true);
    expect(enrollment.status).toBe(EnrollmentStatus.EXPIRED);
  });

  it.each([
    [
      'already expired',
      createEnrollment(EnrollmentStatus.EXPIRED),
      EnrollmentStep.NATIONAL_CODE,
      NOW,
      'ENROLLMENT_EXPIRED',
      410,
    ],
    [
      'initial enrollment past expiry',
      createEnrollment(EnrollmentStatus.INITIAL, EnrollmentStep.NATIONAL_CODE, NOW),
      EnrollmentStep.NATIONAL_CODE,
      NOW,
      'ENROLLMENT_EXPIRED',
      410,
    ],
    [
      'in-progress enrollment past expiry',
      createEnrollment(EnrollmentStatus.IN_PROGRESS, EnrollmentStep.NATIONAL_CODE, NOW),
      EnrollmentStep.NATIONAL_CODE,
      NOW,
      'ENROLLMENT_EXPIRED',
      410,
    ],
    [
      'pending review enrollment',
      createEnrollment(EnrollmentStatus.PENDING_REVIEW),
      EnrollmentStep.NATIONAL_CODE,
      NOW,
      'ENROLLMENT_LOCKED',
      409,
    ],
    [
      'rejected enrollment',
      createEnrollment(EnrollmentStatus.REJECTED),
      EnrollmentStep.NATIONAL_CODE,
      NOW,
      'ENROLLMENT_LOCKED',
      409,
    ],
    [
      'approved enrollment',
      createEnrollment(EnrollmentStatus.APPROVED),
      EnrollmentStep.NATIONAL_CODE,
      NOW,
      'ENROLLMENT_LOCKED',
      409,
    ],
    [
      'a step after the current step',
      createEnrollment(EnrollmentStatus.IN_PROGRESS),
      EnrollmentStep.FULL_NAME,
      NOW,
      'ENROLLMENT_STEP_NOT_ALLOWED',
      409,
    ],
    [
      'the completed marker',
      createEnrollment(EnrollmentStatus.IN_PROGRESS),
      EnrollmentStep.COMPLETED,
      NOW,
      'ENROLLMENT_STEP_NOT_ALLOWED',
      409,
    ],
  ])('rejects %s before apply runs', (_case, enrollment, step, now, code, status) => {
    const apply = jest.fn();

    try {
      service.executeStep(enrollment, step, now, apply);
      throw new Error('Expected the step guard to reject the event');
    } catch (error) {
      expect(error).toBeInstanceOf(AppException);
      expect(error).toMatchObject({ code, status });
    }

    expect(apply).not.toHaveBeenCalled();
  });

  it('moves INITIAL to IN_PROGRESS and advances the current step after apply', () => {
    const enrollment = createEnrollment();
    const apply = jest.fn();

    service.executeStep(enrollment, EnrollmentStep.NATIONAL_CODE, NOW, apply);

    expect(apply).toHaveBeenCalledTimes(1);
    expect(enrollment.status).toBe(EnrollmentStatus.IN_PROGRESS);
    expect(enrollment.currentStep).toBe(EnrollmentStep.FULL_NAME);
  });

  it('keeps the current step when editing an earlier step', () => {
    const enrollment = createEnrollment(
      EnrollmentStatus.IN_PROGRESS,
      EnrollmentStep.BIRTH_DATE,
    );

    service.executeStep(enrollment, EnrollmentStep.NATIONAL_CODE, NOW, () => undefined);

    expect(enrollment.status).toBe(EnrollmentStatus.IN_PROGRESS);
    expect(enrollment.currentStep).toBe(EnrollmentStep.BIRTH_DATE);
  });

  it('moves to PENDING_REVIEW when the final user step is submitted', () => {
    const enrollment = createEnrollment(
      EnrollmentStatus.IN_PROGRESS,
      EnrollmentStep.VIDEO_VERIFICATION,
    );

    service.executeStep(enrollment, EnrollmentStep.VIDEO_VERIFICATION, NOW, () => undefined);

    expect(enrollment.status).toBe(EnrollmentStatus.PENDING_REVIEW);
    expect(enrollment.currentStep).toBe(EnrollmentStep.COMPLETED);
  });

  it('throws when asked to apply a transition absent from the transition table', () => {
    const enrollment = createEnrollment();
    const transitionTo = service as unknown as {
      transitionTo: (target: Enrollment, next: EnrollmentStatus) => void;
    };

    expect(() => transitionTo.transitionTo(enrollment, EnrollmentStatus.PENDING_REVIEW)).toThrow(
      'Illegal enrollment status transition: INITIAL -> PENDING_REVIEW',
    );
  });

  it('keeps the fixed ordered step list', () => {
    expect(ENROLLMENT_STEPS).toEqual(Object.values(EnrollmentStep));
  });
});
