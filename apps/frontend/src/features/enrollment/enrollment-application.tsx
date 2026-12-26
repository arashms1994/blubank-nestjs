'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { EnrollmentError } from './api/enrollment-service';
import {
  useCheckReferral,
  useCheckUsername,
  useSaveCredentials,
  useSaveIdentity,
  useSaveJob,
  useStartEnrollment,
  useSubmitEnrollment,
  useUploadVideo,
  useVerifyEnrollmentCode,
} from './api/hooks';
import { enrollmentService } from './api/service';
import { getScreenFixture } from './dev/fixtures';
import { useEnrollmentStore } from './enrollment-store';
import { getFixtureState, getScreenId, navigateTo, routeForScreen } from './routes';
import { JobScreen, PasswordScreen, ReferralScreen, UsernameScreen } from './screens/form-screens';
import { BirthDateScreen, FullNameScreen, NationalIdScreen } from './screens/identity-screens';
import { StatusScreen, VideoScreen } from './screens/media-status-screens';
import { OtpScreen } from './screens/otp-screen';
import { OverviewScreen } from './screens/overview-screen';
import { PhoneScreen } from './screens/phone-screen';
import { WelcomeScreen } from './screens/welcome-screen';

const flow = ['E03', 'E04', 'E05', 'E06', 'E07', 'E08', 'E09', 'E10', 'E11', 'E12'] as const;

function failureMessage(error: unknown): string {
  if (error instanceof EnrollmentError) return error.message;
  return 'ارتباط برقرار نشد. اتصال خود را بررسی کنید.';
}

export function EnrollmentApplication() {
  const [pathname, setPathname] = useState(() => window.location.pathname);
  const [fixtureState, setFixtureState] = useState(() => getFixtureState());
  const [workflowError, setWorkflowError] = useState('');
  const [hydrated, setHydrated] = useState(() => useEnrollmentStore.persist.hasHydrated());
  const screenId = getScreenId(pathname);
  const hasFixture = fixtureState !== null;
  const fixture = getScreenFixture(screenId, fixtureState);

  const started = useEnrollmentStore((state) => state.started);
  const acceptedTerms = useEnrollmentStore((state) => state.acceptedTerms);
  const phone = useEnrollmentStore((state) => state.phone);
  const nationalId = useEnrollmentStore((state) => state.nationalId);
  const firstName = useEnrollmentStore((state) => state.firstName);
  const lastName = useEnrollmentStore((state) => state.lastName);
  const birthDate = useEnrollmentStore((state) => state.birthDate);
  const referral = useEnrollmentStore((state) => state.referral);
  const username = useEnrollmentStore((state) => state.username);
  const job = useEnrollmentStore((state) => state.job);
  const completed = useEnrollmentStore((state) => state.completed);
  const acceptTerms = useEnrollmentStore((state) => state.acceptTerms);
  const startDraft = useEnrollmentStore((state) => state.start);
  const setPhone = useEnrollmentStore((state) => state.setPhone);
  const complete = useEnrollmentStore((state) => state.complete);
  const setNationalId = useEnrollmentStore((state) => state.setNationalId);
  const setName = useEnrollmentStore((state) => state.setName);
  const setBirthDate = useEnrollmentStore((state) => state.setBirthDate);
  const setReferral = useEnrollmentStore((state) => state.setReferral);
  const setUsername = useEnrollmentStore((state) => state.setUsername);
  const setJob = useEnrollmentStore((state) => state.setJob);

  const startMutation = useStartEnrollment();
  const verifyMutation = useVerifyEnrollmentCode();
  const identityMutation = useSaveIdentity();
  const usernameMutation = useCheckUsername();
  const referralMutation = useCheckReferral();
  const credentialsMutation = useSaveCredentials();
  const jobMutation = useSaveJob();
  const uploadMutation = useUploadVideo();
  const submitMutation = useSubmitEnrollment();
  const statusQuery = useQuery({
    queryKey: ['enrollment-status'],
    queryFn: () => enrollmentService.getStatus(),
    enabled: screenId === 'E13' && !hasFixture,
    retry: false,
  });

  useEffect(() => {
    const unsubscribe = useEnrollmentStore.persist.onFinishHydration(() => setHydrated(true));
    if (useEnrollmentStore.persist.hasHydrated()) setHydrated(true);
    return unsubscribe;
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname);
      setFixtureState(getFixtureState());
      setWorkflowError('');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!hydrated || hasFixture) return;
    if (!started && screenId !== 'E01' && screenId !== 'E02') {
      navigateTo(routeForScreen('E01'), true);
      return;
    }
    if (screenId === 'E01' || screenId === 'E02') return;
    const targetIndex = screenId === 'E13' ? flow.length : flow.indexOf(screenId);
    const incomplete = flow.slice(0, Math.max(targetIndex, 0)).find((step) => !completed.includes(step));
    if (incomplete) navigateTo(routeForScreen(incomplete), true);
  }, [completed, hasFixture, hydrated, screenId, started]);

  async function submitPhone(value: string) {
    setWorkflowError('');
    try {
      await startMutation.mutateAsync(value);
      setPhone(value);
      complete('E03');
      navigateTo(routeForScreen('E04'));
    } catch (error) {
      setWorkflowError(failureMessage(error));
    }
  }

  async function submitCode(code: string) {
    setWorkflowError('');
    try {
      await verifyMutation.mutateAsync(code);
      complete('E04');
      navigateTo(routeForScreen('E05'));
    } catch (error) {
      setWorkflowError(failureMessage(error));
    }
  }

  function submitIdentityNumber(value: string) {
    setNationalId(value);
    complete('E05');
    navigateTo(routeForScreen('E06'));
  }

  function submitName(first: string, last: string) {
    setName(first, last);
    complete('E06');
    navigateTo(routeForScreen('E07'));
  }

  async function submitBirthDate(value: string) {
    setBirthDate(value);
    setWorkflowError('');
    try {
      await identityMutation.mutateAsync({ nationalId, firstName, lastName, birthDate: value });
      complete('E07');
      navigateTo(routeForScreen('E08'));
    } catch (error) {
      setWorkflowError(failureMessage(error));
    }
  }

  async function finishReferral(value: string) {
    setWorkflowError('');
    try {
      if (value) await referralMutation.mutateAsync(value);
      setReferral(value);
      complete('E08');
      navigateTo(routeForScreen('E09'));
    } catch (error) {
      setWorkflowError(failureMessage(error));
    }
  }

  async function submitUsername(value: string) {
    setWorkflowError('');
    try {
      const result = await usernameMutation.mutateAsync(value);
      if (!result.available) {
        setWorkflowError('این نام کاربری قبلاً انتخاب شده است.');
        return;
      }
      setUsername(value);
      complete('E09');
      navigateTo(routeForScreen('E10'));
    } catch (error) {
      setWorkflowError(failureMessage(error));
    }
  }

  async function submitPassword(value: string) {
    setWorkflowError('');
    try {
      await credentialsMutation.mutateAsync({ username, password: value });
      complete('E10');
      navigateTo(routeForScreen('E11'));
    } catch (error) {
      setWorkflowError(failureMessage(error));
    }
  }

  async function submitJob(value: string) {
    setWorkflowError('');
    try {
      await jobMutation.mutateAsync(value);
      setJob(value);
      complete('E11');
      navigateTo(routeForScreen('E12'));
    } catch (error) {
      setWorkflowError(failureMessage(error));
    }
  }

  async function uploadVideo(video: Blob, onProgress: (progress: number) => void) {
    await uploadMutation.mutateAsync({ video, onProgress });
  }

  async function finishVideo() {
    await submitMutation.mutateAsync();
    complete('E12');
    navigateTo(routeForScreen('E13'));
  }

  if (!hydrated && !hasFixture) return null;
  if (screenId === 'E01') return <WelcomeScreen onOpenAccount={() => navigateTo(routeForScreen('E02'))} />;
  if (screenId === 'E02') {
    return (
      <OverviewScreen
        accepted={fixture.accepted ?? acceptedTerms}
        onAccept={acceptTerms}
        onClose={() => navigateTo(routeForScreen('E01'))}
        onStart={() => { startDraft(); navigateTo(routeForScreen('E03')); }}
      />
    );
  }
  if (screenId === 'E03') {
    return (
      <PhoneScreen
        fixture={fixture.error ? fixture : { ...fixture, error: workflowError || undefined }}
        initialValue={phone}
        onBack={() => navigateTo(routeForScreen('E02'))}
        onContinue={(value) => void submitPhone(value)}
      />
    );
  }
  if (screenId === 'E04') {
    return (
      <OtpScreen
        fixture={fixture.error || fixture.loading ? fixture : { ...fixture, error: workflowError || undefined }}
        phone={phone}
        onBack={() => navigateTo(routeForScreen('E03'))}
        onContinue={(code) => void submitCode(code)}
      />
    );
  }
  if (screenId === 'E05') return <NationalIdScreen fixture={fixture} initialValue={nationalId} onBack={() => navigateTo(routeForScreen('E04'))} onContinue={(value) => void submitIdentityNumber(value)} />;
  if (screenId === 'E06') return <FullNameScreen fixture={fixture} firstName={firstName} lastName={lastName} onBack={() => navigateTo(routeForScreen('E05'))} onContinue={submitName} />;
  if (screenId === 'E07') return <BirthDateScreen fixture={fixture} initialValue={birthDate} onBack={() => navigateTo(routeForScreen('E06'))} onContinue={(value) => void submitBirthDate(value)} />;
  if (screenId === 'E08') return <ReferralScreen fixture={fixture.error ? fixture : { ...fixture, error: workflowError || undefined }} initialValue={referral} onBack={() => navigateTo(routeForScreen('E07'))} onContinue={finishReferral} onSkip={() => void finishReferral('')} />;
  if (screenId === 'E09') return <UsernameScreen fixture={fixture.error ? fixture : { ...fixture, error: workflowError || undefined }} initialValue={username} onBack={() => navigateTo(routeForScreen('E08'))} onContinue={(value) => void submitUsername(value)} />;
  if (screenId === 'E10') return <PasswordScreen fixture={fixture.error ? fixture : { ...fixture, error: workflowError || undefined }} onBack={() => navigateTo(routeForScreen('E09'))} onContinue={(value) => void submitPassword(value)} />;
  if (screenId === 'E11') return <JobScreen fixture={fixture.error ? fixture : { ...fixture, error: workflowError || undefined }} initialValue={job} onBack={() => navigateTo(routeForScreen('E10'))} onContinue={(value) => void submitJob(value)} />;
  if (screenId === 'E12') return <VideoScreen fixture={fixture} onBack={() => navigateTo(routeForScreen('E11'))} onUpload={uploadVideo} onContinue={() => void finishVideo()} />;

  const statusFixture = fixture.status ? { state: fixture.status, username: 'zahra_m', phone: phone || '09123456789' } : null;
  return (
    <StatusScreen
      error={fixture.statusError === true || (!hasFixture && statusQuery.isError)}
      loading={hasFixture ? fixture.loading ?? false : statusQuery.isLoading}
      status={statusFixture ?? statusQuery.data ?? null}
      onRetry={() => void statusQuery.refetch()}
      onEnterApp={() => navigateTo(routeForScreen('E01'))}
    />
  );
}
