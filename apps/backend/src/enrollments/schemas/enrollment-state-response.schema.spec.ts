import { Enrollment } from '../entities/enrollment.entity.js';
import { EnrollmentStatus, EnrollmentStep } from '../entities/enrollment.enums.js';
import { toEnrollmentState } from './enrollment-state-response.schema.js';

describe('toEnrollmentState', () => {
  it('returns only public state fields', () => {
    const enrollment = Object.assign(new Enrollment(), {
      id: 15n,
      publicId: '019b0000-0000-7000-8000-000000000001',
      version: 4,
      phoneNumber: '09123456789',
      status: EnrollmentStatus.IN_PROGRESS,
      currentStep: EnrollmentStep.FULL_NAME,
      expiresAt: new Date('2026-12-06T08:00:00.000Z'),
      passwordHash: 'private-password-hash',
      videoKey: 'private/video/key',
    });

    expect(toEnrollmentState(enrollment)).toEqual({
      publicId: '019b0000-0000-7000-8000-000000000001',
      status: EnrollmentStatus.IN_PROGRESS,
      currentStep: EnrollmentStep.FULL_NAME,
      expiresAt: '2026-12-06T08:00:00.000Z',
    });
    expect(Object.keys(toEnrollmentState(enrollment)).sort()).toEqual([
      'currentStep',
      'expiresAt',
      'publicId',
      'status',
    ]);
  });
});
