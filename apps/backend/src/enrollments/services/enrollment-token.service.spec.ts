import { createHash } from 'node:crypto';

import { RedisService } from '../../common/redis/redis.service.js';
import { Enrollment } from '../entities/enrollment.entity.js';
import { EnrollmentStatus, EnrollmentStep } from '../entities/enrollment.enums.js';
import { ENROLLMENT_TOKEN_TTL_MS, EnrollmentTokenService } from './enrollment-token.service.js';

describe('EnrollmentTokenService', () => {
  const setStringUntil = jest.fn<Promise<void>, [string, string, Date]>();
  const redisService = { setStringUntil } as unknown as RedisService;
  const service = new EnrollmentTokenService(redisService);

  beforeEach(() => {
    setStringUntil.mockReset().mockResolvedValue(undefined);
  });

  function enrollment(status: EnrollmentStatus, expiresAt: Date): Enrollment {
    return Object.assign(new Enrollment(), {
      id: 42n,
      status,
      currentStep: EnrollmentStep.NATIONAL_CODE,
      expiresAt,
    });
  }

  it('stores only the token hash and caps its expiry at the enrollment expiry', async () => {
    const now = new Date('2026-12-06T10:00:00.000Z');
    const expiresAt = new Date(now.getTime() + 5 * 60 * 1_000);
    const issued = await service.issue(enrollment(EnrollmentStatus.IN_PROGRESS, expiresAt), now);
    const expectedHash = createHash('sha256').update(issued.accessToken).digest('hex');

    expect(issued.accessToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(issued.expiresIn).toBe(300);
    expect(setStringUntil).toHaveBeenCalledWith(
      `enrollment:token:${expectedHash}`,
      '42',
      expiresAt,
    );
    expect(setStringUntil.mock.calls[0]?.[0]).not.toContain(issued.accessToken);
    expect(setStringUntil.mock.calls[0]?.[1]).not.toContain(issued.accessToken);
  });

  it('uses a twenty-four-hour expiry for statuses that do not expire while filling', async () => {
    const now = new Date('2026-12-06T10:00:00.000Z');
    const pastExpiry = new Date(now.getTime() - 1);
    const issued = await service.issue(
      enrollment(EnrollmentStatus.PENDING_REVIEW, pastExpiry),
      now,
    );

    expect(issued.expiresIn).toBe(ENROLLMENT_TOKEN_TTL_MS / 1_000);
    expect(setStringUntil.mock.calls[0]?.[2].getTime()).toBe(
      now.getTime() + ENROLLMENT_TOKEN_TTL_MS,
    );
  });
});
