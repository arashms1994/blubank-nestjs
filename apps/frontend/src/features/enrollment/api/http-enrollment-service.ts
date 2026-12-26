import type { EnrollmentService } from './enrollment-service';

function unavailable(method: string): Promise<never> {
  return Promise.reject(new Error(`HTTP enrollment service method is not connected: ${method}`));
}

export const httpEnrollmentService: EnrollmentService = {
  start: () => unavailable('start'),
  verify: () => unavailable('verify'),
  checkReferral: () => unavailable('checkReferral'),
  checkUsername: () => unavailable('checkUsername'),
  saveIdentity: () => unavailable('saveIdentity'),
  saveCredentials: () => unavailable('saveCredentials'),
  saveJob: () => unavailable('saveJob'),
  uploadVideo: () => unavailable('uploadVideo'),
  submit: () => unavailable('submit'),
  getStatus: () => unavailable('getStatus'),
  restart: () => unavailable('restart'),
};
