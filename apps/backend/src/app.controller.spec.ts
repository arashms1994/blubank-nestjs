import { MikroORM } from '@mikro-orm/core';
import { ServiceUnavailableException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';

import { HealthController } from './health.controller';

describe('HealthController', () => {
  let healthController: HealthController;
  const checkConnection = jest.fn<ReturnType<MikroORM['checkConnection']>, []>();

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: MikroORM, useValue: { checkConnection } }],
    }).compile();

    healthController = app.get<HealthController>(HealthController);
  });

  describe('health', () => {
    it('returns an ok status', async () => {
      checkConnection.mockResolvedValueOnce({ ok: true });
      await expect(healthController.getHealth()).resolves.toEqual({ status: 'ok' });
    });

    it('returns service unavailable without exposing the connection error', async () => {
      checkConnection.mockResolvedValueOnce({ ok: false, reason: 'private connection detail' });
      await expect(healthController.getHealth()).rejects.toThrow(ServiceUnavailableException);
    });
  });
});
