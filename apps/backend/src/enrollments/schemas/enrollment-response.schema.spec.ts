import { Enrollment } from '../entities/enrollment.entity.js';
import { EnrollmentStatus, EnrollmentStep } from '../entities/enrollment.enums.js';
import { Occupation } from '../entities/occupation.entity.js';
import { toEnrollmentResponse } from './enrollment-response.schema.js';

describe('toEnrollmentResponse', () => {
  it('returns only the public enrollment state and filled data', () => {
    const enrollment = Object.assign(new Enrollment(), {
      id: 42n,
      publicId: '019b0000-0000-7000-8000-000000000042',
      version: 3,
      phoneNumber: '09123456789',
      status: EnrollmentStatus.IN_PROGRESS,
      currentStep: EnrollmentStep.PASSWORD,
      expiresAt: new Date('2026-12-08T20:00:00.000Z'),
      nationalCode: '1234567891',
      firstName: 'علی',
      lastName: 'رضایی',
      birthDate: '1990-05-10',
      referralCode: null,
      username: 'applicant_1',
      passwordHash: 'private-password-hash',
      occupation: Object.assign(new Occupation(), {
        code: 'engineer',
        label: 'مهندس',
        category: 'مشاغل آزاد، تخصصی و فنی',
        position: 9,
      }),
      videoKey: 'private-video-key',
    });

    const response = toEnrollmentResponse(enrollment);
    expect(response).toMatchObject({
      publicId: enrollment.publicId,
      nationalCode: enrollment.nationalCode,
      firstName: enrollment.firstName,
      lastName: enrollment.lastName,
      birthDate: enrollment.birthDate,
      referralCode: null,
      username: enrollment.username,
      occupation: enrollment.occupation?.label,
      hasVideo: true,
    });
    expect(Object.keys(response).sort()).toEqual([
      'birthDate',
      'currentStep',
      'expiresAt',
      'firstName',
      'hasVideo',
      'lastName',
      'nationalCode',
      'occupation',
      'publicId',
      'referralCode',
      'status',
      'username',
    ]);
    expect(JSON.stringify(response)).not.toContain('private-password-hash');
    expect(JSON.stringify(response)).not.toContain('private-video-key');
    expect(JSON.stringify(response)).not.toContain('09123456789');
  });
});
