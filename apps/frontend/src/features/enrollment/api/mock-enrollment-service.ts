import { enrollmentErrorMessages } from '../messages';
import { EnrollmentError, type EnrollmentService } from './enrollment-service';

const pause = (duration = 180) => new Promise<void>((resolve) => window.setTimeout(resolve, duration));

function applyScenario(): void {
  if (typeof window === 'undefined') return;
  const scenario = new URLSearchParams(window.location.search).get('scenario');
  if (!scenario || !(scenario in enrollmentErrorMessages)) return;
  const code = scenario as keyof typeof enrollmentErrorMessages;
  throw new EnrollmentError(code, enrollmentErrorMessages[code]);
}

export const mockEnrollmentService: EnrollmentService = {
  async start(phone) {
    applyScenario();
    await pause();
    if (!/^09\d{9}$/.test(phone)) throw new EnrollmentError('Unknown', enrollmentErrorMessages.Unknown);
    if (phone === '09999999999') throw new EnrollmentError('RateLimited', enrollmentErrorMessages.RateLimited, 60);
    return { verificationId: 'mock-verification' };
  },
  async verify(code) {
    applyScenario();
    await pause();
    if (code !== '123456') throw new EnrollmentError('InvalidCode', enrollmentErrorMessages.InvalidCode);
    return { verified: true };
  },
  async checkReferral(referral) {
    applyScenario();
    await pause(120);
    if (referral === 'UNKNOWN') throw new EnrollmentError('ReferralUnknown', enrollmentErrorMessages.ReferralUnknown);
  },
  async checkUsername(username) {
    applyScenario();
    await pause(120);
    return { available: username.toLowerCase() !== 'taken_user' };
  },
  async saveIdentity(identity) {
    applyScenario();
    await pause();
    if (identity.nationalId === '0000000000') throw new EnrollmentError('NationalIdTaken', enrollmentErrorMessages.NationalIdTaken);
  },
  async saveCredentials(username) {
    applyScenario();
    await pause();
    if (username === 'taken_user') throw new EnrollmentError('UsernameTaken', enrollmentErrorMessages.UsernameTaken);
  },
  async saveJob(job) {
    applyScenario();
    await pause();
    if (!job) throw new EnrollmentError('Unknown', enrollmentErrorMessages.Unknown);
  },
  async uploadVideo(video, onProgress) {
    applyScenario();
    if (video.size > 10 * 1024 * 1024) throw new EnrollmentError('VideoTooLarge', enrollmentErrorMessages.VideoTooLarge);
    for (const progress of [10, 35, 65, 100]) {
      await pause(90);
      onProgress?.(progress);
    }
    return { videoId: 'mock-video' };
  },
  async submit() {
    applyScenario();
    await pause();
  },
  async getStatus() {
    applyScenario();
    await pause();
    return { state: 'pending', username: 'zahra_m', phone: '09123456789' };
  },
  async restart() {
    applyScenario();
    await pause(80);
  },
};
