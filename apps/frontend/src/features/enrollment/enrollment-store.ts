'use client';

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface EnrollmentDraft {
  started: boolean;
  acceptedTerms: boolean;
  phone: string;
  nationalId: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  referral: string;
  username: string;
  job: string;
  completed: string[];
}

interface EnrollmentState extends EnrollmentDraft {
  acceptTerms: (accepted: boolean) => void;
  start: () => void;
  setPhone: (phone: string) => void;
  complete: (screenId: string) => void;
  setNationalId: (nationalId: string) => void;
  setName: (firstName: string, lastName: string) => void;
  setBirthDate: (birthDate: string) => void;
  setReferral: (referral: string) => void;
  setUsername: (username: string) => void;
  setJob: (job: string) => void;
  restart: () => void;
}

const initialDraft: EnrollmentDraft = {
  started: false,
  acceptedTerms: false,
  phone: '',
  nationalId: '',
  firstName: '',
  lastName: '',
  birthDate: '',
  referral: '',
  username: '',
  job: '',
  completed: [],
};

export const useEnrollmentStore = create<EnrollmentState>()(
  persist(
    (set) => ({
      ...initialDraft,
      acceptTerms: (acceptedTerms) => set({ acceptedTerms }),
      start: () => set({ started: true }),
      setPhone: (phone) => set({ phone }),
      complete: (screenId) =>
        set((state) => ({
          completed: state.completed.includes(screenId)
            ? state.completed
            : [...state.completed, screenId],
        })),
      setNationalId: (nationalId) => set({ nationalId }),
      setName: (firstName, lastName) => set({ firstName, lastName }),
      setBirthDate: (birthDate) => set({ birthDate }),
      setReferral: (referral) => set({ referral }),
      setUsername: (username) => set({ username }),
      setJob: (job) => set({ job }),
      restart: () => set(initialDraft),
    }),
    {
      name: 'enrollment-draft',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({
        started: state.started,
        acceptedTerms: state.acceptedTerms,
        phone: state.phone,
        nationalId: state.nationalId,
        firstName: state.firstName,
        lastName: state.lastName,
        birthDate: state.birthDate,
        referral: state.referral,
        username: state.username,
        job: state.job,
        completed: state.completed,
      }),
    },
  ),
);
