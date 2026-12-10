import { EntityManager } from '@mikro-orm/core';
import { type ExecutionContext, HttpStatus } from '@nestjs/common';

import { AppException } from '../../common/app-exception.js';
import { Enrollment } from '../entities/enrollment.entity.js';
import { EnrollmentStatus, EnrollmentStep } from '../entities/enrollment.enums.js';
import { EnrollmentStateMachineService } from '../services/enrollment-state-machine.service.js';
import { EnrollmentTokenService, hashEnrollmentToken } from '../services/enrollment-token.service.js';
import { EnrollmentTokenGuard } from './enrollment-token.guard.js';

describe('EnrollmentTokenGuard', () => {
  const PUBLIC_ID = '019b0000-0000-7000-8000-000000000042';
  const OTHER_PUBLIC_ID = '019b0000-0000-7000-8000-000000000043';
  const findOne = jest.fn<Promise<Enrollment | null>, [typeof Enrollment, { id: bigint }]>();
  const flush = jest.fn<Promise<void>, []>();
  const expireIfDue = jest.fn<boolean, [Enrollment, Date]>();
  const findEnrollmentId = jest.fn<Promise<string | null>, [string]>();
  const revokeByHash = jest.fn<Promise<void>, [string]>();
  const guard = new EnrollmentTokenGuard(
    { findOne, flush } as unknown as EntityManager,
    { expireIfDue } as unknown as EnrollmentStateMachineService,
    { findEnrollmentId, revokeByHash } as unknown as EnrollmentTokenService,
  );

  beforeEach(() => {
    findOne.mockReset();
    flush.mockReset().mockResolvedValue(undefined);
    expireIfDue.mockReset().mockReturnValue(false);
    findEnrollmentId.mockReset();
    revokeByHash.mockReset().mockResolvedValue(undefined);
  });

  function context(authorization?: string | string[], publicId = PUBLIC_ID): ExecutionContext {
    const request = { headers: { authorization }, params: { publicId } };
    return {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
  }

  function enrollment(status = EnrollmentStatus.INITIAL): Enrollment {
    return Object.assign(new Enrollment(), {
      id: 42n,
      publicId: PUBLIC_ID,
      status,
      currentStep: EnrollmentStep.NATIONAL_CODE,
      expiresAt: new Date(Date.now() + 60_000),
    });
  }

  async function expectInvalid(authorization?: string | string[]): Promise<void> {
    try {
      await guard.canActivate(context(authorization));
      throw new Error('Expected the guard to reject the token');
    } catch (error) {
      expect(error).toBeInstanceOf(AppException);
      expect((error as AppException).code).toBe('ENROLLMENT_TOKEN_INVALID');
      expect((error as AppException).getStatus()).toBe(HttpStatus.UNAUTHORIZED);
      expect((error as AppException).message).toBe(
        'اعتبار دسترسی ثبت‌نام نامعتبر یا منقضی شده است',
      );
    }
  }

  it.each([
    ['missing', undefined],
    ['malformed', 'Bearer too-short'],
    ['wrong scheme', 'Basic YWJj'],
    ['multiple headers', ['Bearer A'.repeat(1), 'Bearer B'.repeat(1)]],
  ])('returns the same invalid-token error for %s authorization', async (_name, authorization) => {
    await expectInvalid(authorization);
    expect(findEnrollmentId).not.toHaveBeenCalled();
  });

  it('rejects malformed public IDs before looking up a token', async () => {
    await expect(
      guard.canActivate(context(`Bearer ${'a'.repeat(43)}`, 'not-a-uuid')),
    ).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
      status: HttpStatus.BAD_REQUEST,
    });
    expect(findEnrollmentId).not.toHaveBeenCalled();
  });

  it('rejects an unknown token without revealing that it was unknown', async () => {
    findEnrollmentId.mockResolvedValue(null);

    await expectInvalid(`Bearer ${'a'.repeat(43)}`);

    expect(findEnrollmentId).toHaveBeenCalledWith(hashEnrollmentToken('a'.repeat(43)));
  });

  it('loads and attaches the enrollment for a valid token', async () => {
    const record = enrollment();
    findEnrollmentId.mockResolvedValue('42');
    findOne.mockResolvedValue(record);
    const request = {
      headers: { authorization: `Bearer ${'b'.repeat(43)}` },
      params: { publicId: PUBLIC_ID },
    };
    const executionContext = {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;

    await expect(guard.canActivate(executionContext)).resolves.toBe(true);

    expect(findOne).toHaveBeenCalledWith(Enrollment, { id: 42n });
    expect(request).toMatchObject({
      enrollment: record,
    });
    expect(expireIfDue).toHaveBeenCalledWith(record, expect.any(Date));
  });

  it('returns the same not-found error when a token targets another enrollment without changing either', async () => {
    const record = enrollment();
    findEnrollmentId.mockResolvedValue('42');
    findOne.mockResolvedValue(record);

    await expect(
      guard.canActivate(context(`Bearer ${'b'.repeat(43)}`, OTHER_PUBLIC_ID)),
    ).rejects.toMatchObject({ code: 'ENROLLMENT_NOT_FOUND', status: HttpStatus.NOT_FOUND });

    expect(expireIfDue).not.toHaveBeenCalled();
    expect(flush).not.toHaveBeenCalled();
    expect(revokeByHash).not.toHaveBeenCalled();
    expect(record.status).toBe(EnrollmentStatus.INITIAL);
  });

  it('returns not found for the removed legacy /me path', async () => {
    await expect(guard.canActivate(context(undefined, 'me'))).rejects.toMatchObject({
      code: 'ENROLLMENT_NOT_FOUND',
      status: HttpStatus.NOT_FOUND,
    });
    expect(findEnrollmentId).not.toHaveBeenCalled();
  });

  it('flushes expiry, revokes the token, and returns the enrollment-expired error', async () => {
    const record = enrollment();
    findEnrollmentId.mockResolvedValue('42');
    findOne.mockResolvedValue(record);
    expireIfDue.mockReturnValue(true);
    const tokenHash = hashEnrollmentToken('c'.repeat(43));

    await expect(guard.canActivate(context(`Bearer ${'c'.repeat(43)}`))).rejects.toMatchObject({
      code: 'ENROLLMENT_EXPIRED',
      status: HttpStatus.GONE,
    });

    expect(flush).toHaveBeenCalledTimes(1);
    expect(revokeByHash).toHaveBeenCalledWith(tokenHash);
  });

  it('treats an already expired enrollment as an invalid token', async () => {
    findEnrollmentId.mockResolvedValue('42');
    findOne.mockResolvedValue(enrollment(EnrollmentStatus.EXPIRED));

    await expectInvalid(`Bearer ${'d'.repeat(43)}`);

    expect(revokeByHash).toHaveBeenCalledWith(hashEnrollmentToken('d'.repeat(43)));
    expect(expireIfDue).not.toHaveBeenCalled();
  });
});
