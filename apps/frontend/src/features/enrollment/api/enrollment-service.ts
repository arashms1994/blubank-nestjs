export type EnrollmentErrorCode =
  | 'InvalidCode'
  | 'RateLimited'
  | 'UsernameTaken'
  | 'ReferralUnknown'
  | 'NationalIdTaken'
  | 'VideoTooLarge'
  | 'Locked'
  | 'Network'
  | 'Timeout'
  | 'Unknown';

export class EnrollmentError extends Error {
  constructor(
    public readonly code: EnrollmentErrorCode,
    message: string,
    public readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'EnrollmentError';
  }
}

export interface IdentityInput {
  nationalId: string;
  firstName: string;
  lastName: string;
  birthDate: string;
}

export interface EnrollmentStatus {
  state: 'pending' | 'approved' | 'rejected';
  username: string;
  phone: string;
}

export interface EnrollmentService {
  start(phone: string): Promise<{ verificationId: string }>;
  verify(code: string): Promise<{ verified: true }>;
  checkReferral(referral: string): Promise<void>;
  checkUsername(username: string): Promise<{ available: boolean }>;
  saveIdentity(identity: IdentityInput): Promise<void>;
  saveCredentials(username: string, password: string): Promise<void>;
  saveJob(job: string): Promise<void>;
  uploadVideo(video: Blob, onProgress?: (progress: number) => void): Promise<{ videoId: string }>;
  submit(): Promise<void>;
  getStatus(): Promise<EnrollmentStatus>;
  restart(): Promise<void>;
}
