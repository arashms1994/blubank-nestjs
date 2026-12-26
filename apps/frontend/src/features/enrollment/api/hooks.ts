'use client';

import { useMutation } from '@tanstack/react-query';

import { enrollmentService } from './service';

export function useStartEnrollment() {
  return useMutation({ mutationFn: (phone: string) => enrollmentService.start(phone) });
}

export function useVerifyEnrollmentCode() {
  return useMutation({ mutationFn: (code: string) => enrollmentService.verify(code) });
}

export function useCheckReferral() {
  return useMutation({ mutationFn: (referral: string) => enrollmentService.checkReferral(referral) });
}

export function useSaveIdentity() {
  return useMutation({ mutationFn: (identity: Parameters<typeof enrollmentService.saveIdentity>[0]) => enrollmentService.saveIdentity(identity) });
}

export function useCheckUsername() {
  return useMutation({ mutationFn: (username: string) => enrollmentService.checkUsername(username) });
}

export function useSaveCredentials() {
  return useMutation({ mutationFn: ({ username, password }: { username: string; password: string }) => enrollmentService.saveCredentials(username, password) });
}

export function useSaveJob() {
  return useMutation({ mutationFn: (job: string) => enrollmentService.saveJob(job) });
}

export function useUploadVideo() {
  return useMutation({ mutationFn: ({ video, onProgress }: { video: Blob; onProgress?: (progress: number) => void }) => enrollmentService.uploadVideo(video, onProgress) });
}

export function useSubmitEnrollment() {
  return useMutation({ mutationFn: () => enrollmentService.submit() });
}

export function useRestartEnrollment() {
  return useMutation({ mutationFn: () => enrollmentService.restart() });
}
