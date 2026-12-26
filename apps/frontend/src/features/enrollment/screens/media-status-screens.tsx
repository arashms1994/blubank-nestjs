'use client';

import { AlertCircle, ArrowUp, Check, CircleHelp, Clock3, LoaderCircle, MicOff, PartyPopper, RotateCcw, Video } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { brand } from '@/app/public-config';
import { Button, PrimaryButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/overlays';
import { SupportSheet } from '@/components/ui/support-sheet';
import type { EnrollmentStatus } from '@/features/enrollment/api/enrollment-service';

import { BrandWordmark, EnrollmentLayout } from '../components/enrollment-layout';
import type { ScreenFixture } from '../dev/fixtures';

type VideoPhase = 'opening' | 'ready' | 'recording' | 'review' | 'sending' | 'permission-denied' | 'no-microphone' | 'failed' | 'confirm';

const videoMimeTypes = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];

export function VideoScreen({
  fixture,
  onBack,
  onUpload,
  onContinue,
}: {
  fixture: ScreenFixture;
  onBack: () => void;
  onUpload: (video: Blob, onProgress: (progress: number) => void) => Promise<void>;
  onContinue: () => void;
}) {
  const [phase, setPhase] = useState<VideoPhase>((fixture.phase as VideoPhase | undefined) ?? 'ready');
  const [seconds, setSeconds] = useState(Number(fixture.value ?? 0));
  const [progress, setProgress] = useState(Number(fixture.value ?? 0));
  const [error, setError] = useState(fixture.error ?? '');
  const [recordedVideo, setRecordedVideo] = useState<Blob | null>(() => (
    fixture.phase === 'review' || fixture.phase === 'confirm' || fixture.phase === 'failed'
      ? new Blob(['fixture-video'], { type: 'video/webm' })
      : null
  ));
  const [stream, setStream] = useState<MediaStream | null>(null);
  const videoElement = useRef<HTMLVideoElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);

  useEffect(() => {
    if (videoElement.current && stream) videoElement.current.srcObject = stream;
  }, [stream]);

  useEffect(() => () => stream?.getTracks().forEach((track) => track.stop()), [stream]);

  useEffect(() => {
    if (phase !== 'recording' || fixture.phase === 'recording') return;
    const timer = window.setInterval(() => {
      setSeconds((current) => {
        if (current >= 19) recorder.current?.stop();
        return Math.min(current + 1, 20);
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [fixture.phase, phase]);

  async function openCamera() {
    setError('');
    setPhase('opening');
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('Camera is unavailable', 'NotFoundError');
      const nextStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: true });
      setStream(nextStream);
      setPhase('ready');
    } catch (cause) {
      const name = cause instanceof DOMException ? cause.name : '';
      setPhase(name === 'NotFoundError' || name === 'DevicesNotFoundError' ? 'no-microphone' : 'permission-denied');
    }
  }

  function startRecording() {
    if (!stream) {
      void openCamera();
      return;
    }
    chunks.current = [];
    const mimeType = videoMimeTypes.find((type) => MediaRecorder.isTypeSupported(type));
    const nextRecorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    recorder.current = nextRecorder;
    nextRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.current.push(event.data);
    };
    nextRecorder.onstop = () => {
      setRecordedVideo(new Blob(chunks.current, { type: nextRecorder.mimeType || 'video/webm' }));
      setPhase('review');
    };
    nextRecorder.start();
    setSeconds(0);
    setPhase('recording');
  }

  function stopRecording() {
    if (recorder.current?.state === 'recording') recorder.current.stop();
  }

  async function sendVideo() {
    if (!recordedVideo) return;
    if (recordedVideo.size > 10 * 1024 * 1024) {
      setError('حجم ویدئو باید کمتر از ۱۰ مگابایت باشد.');
      setPhase('failed');
      return;
    }
    setError('');
    setProgress(0);
    setPhase('sending');
    try {
      await onUpload(recordedVideo, setProgress);
      onContinue();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ویدئو ارسال نشد. دوباره تلاش کنید.');
      setPhase('failed');
    }
  }

  const currentPhase = phase;
  return (
    <EnrollmentLayout
      footer={
        <div className="grid gap-3">
          {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
          {currentPhase === 'ready' ? (
            <div className="flex justify-end" dir="ltr">
              <Button aria-label="شروع ضبط ویدئو" className="size-14 rounded-full" variant="danger" onClick={stream ? startRecording : () => void openCamera()} />
            </div>
          ) : null}
          {currentPhase === 'recording' ? (
            <div className="grid justify-items-center gap-4">
              <p className="text-center text-sm text-muted-foreground">در حال ضبط — {seconds.toLocaleString('fa-IR')} ثانیه</p>
              <Button aria-label="پایان ضبط" className="size-7 rounded-md" variant="danger" onClick={stopRecording} />
            </div>
          ) : null}
          {currentPhase === 'review' ? (
            <div className="flex items-center justify-center gap-10" dir="ltr">
              <PrimaryButton aria-label="تایید و ادامه" className="size-14 translate-x-6 rounded-full p-0" onClick={() => setPhase('confirm')}>
                <ArrowUp aria-hidden="true" className="size-6" />
              </PrimaryButton>
              <Button className="text-destructive" variant="quiet" onClick={() => { setRecordedVideo(null); setPhase('ready'); }}>
                ضبط دوباره <RotateCcw aria-hidden="true" className="size-5" />
              </Button>
            </div>
          ) : null}
          {currentPhase === 'sending' ? (
            <div className="grid gap-4">
              <p className="text-center text-sm text-muted-foreground">در حال ارسال ویدئو… {progress.toLocaleString('fa-IR')}٪</p>
              <div aria-label={`پیشرفت ارسال ${progress} درصد`} className="mx-auto h-2 w-1/2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemax={100} aria-valuemin={0} aria-valuenow={progress}>
                <div className="upload-progress h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
              </div>
            </div>
          ) : null}
          {currentPhase === 'failed' ? (
            <div className="grid grid-cols-2 gap-3">
              <PrimaryButton className="h-11" onClick={() => void sendVideo()}>ارسال دوباره</PrimaryButton>
              <Button className="h-11 text-muted-foreground" variant="quiet" onClick={() => { setError(''); setRecordedVideo(null); setPhase('ready'); }}>ضبط دوباره</Button>
            </div>
          ) : null}
          {(currentPhase === 'permission-denied' || currentPhase === 'no-microphone') ? (
            <PrimaryButton className="h-14 w-full" onClick={() => void openCamera()}>تلاش دوباره</PrimaryButton>
          ) : null}
        </div>
      }
      contentClassName="flex-1 pt-2"
      footerClassName={currentPhase === 'ready' || currentPhase === 'recording' || currentPhase === 'review' || currentPhase === 'sending' || currentPhase === 'failed' ? 'mb-32' : undefined}
      title="شناسایی هویت"
      onBack={onBack}
    >
      <div className="grid gap-4">
        <div className="video-preview relative -mx-1 overflow-hidden rounded-sheet bg-muted">
          {stream ? (
            <video ref={videoElement} autoPlay className="size-full object-cover" data-camera-preview muted playsInline />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-b from-muted to-background text-muted-foreground" data-camera-preview>
              {currentPhase === 'opening' ? <LoaderCircle aria-hidden="true" className="size-9 animate-spin" /> : <Video aria-hidden="true" className="size-10" />}
              <span className="text-sm">{currentPhase === 'opening' ? 'در حال آماده‌سازی دوربین…' : 'نمای دوربین'}</span>
            </div>
          )}
          {currentPhase === 'no-microphone' ? <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/90 p-6 text-center"><MicOff aria-hidden="true" className="size-9 text-destructive" /><p className="text-sm">میکروفون پیدا نشد. اتصال میکروفون را بررسی کنید.</p></div> : null}
          {currentPhase === 'permission-denied' ? <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/90 p-6 text-center"><AlertCircle aria-hidden="true" className="size-9 text-destructive" /><p className="text-sm">اجازهٔ دسترسی به دوربین و میکروفون داده نشد.</p></div> : null}
          {currentPhase === 'review' ? <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/70"><Check aria-hidden="true" className="size-10 rounded-full bg-credit p-2 text-on-fill" /><span className="text-sm font-semibold">ویدئو آمادهٔ بررسی است</span></div> : null}
        </div>
      </div>
      <ConfirmDialog
        cancelLabel="دوباره بررسی می‌کنم"
        checklist={['صدا واضح و رسا است', 'چهره مقابل دوربین است', 'نور مناسب است']}
        confirmLabel="تایید و ارسال"
        centeredHeading
        description="در صورت درست بودن موارد زیر، ویدیو خود را ارسال کنید"
        icon={<Video aria-hidden="true" className="size-6" />}
        open={currentPhase === 'confirm'}
        title="بررسی ویدیو"
        onConfirm={() => void sendVideo()}
        onOpenChange={(open) => { if (!open) setPhase('review'); }}
      />
    </EnrollmentLayout>
  );
}

export function StatusScreen({
  status,
  loading,
  error,
  onRetry,
  onEnterApp,
}: {
  status: EnrollmentStatus | null;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  onEnterApp: () => void;
}) {
  const [errorDialogOpen, setErrorDialogOpen] = useState(error);
  const [supportOpen, setSupportOpen] = useState(false);
  useEffect(() => setErrorDialogOpen(error), [error]);
  return (
    <div className="mx-auto flex min-h-dvh w-full flex-col px-5" style={{ maxWidth: 'var(--app-column-width)' }}>
      <header className="app-header-grid grid min-h-14 shrink-0 items-center gap-2 pt-2">
        <span aria-hidden="true" />
        <div className="whitespace-nowrap text-center text-3xl leading-none text-brand-fill"><BrandWordmark /></div>
        <Button aria-label="پشتیبانی" className="size-11 text-primary" onClick={() => setSupportOpen(true)} size="fab" variant="quiet">
          <CircleHelp aria-hidden="true" className="size-6" />
        </Button>
      </header>
      <main className="flex flex-1 items-center justify-center py-8">
      <div className="grid justify-items-center gap-5 pt-8 text-center">
        {loading ? (
          <p className="text-lg text-muted-foreground">در حال بررسی وضعیت...</p>
        ) : error ? (
          <>
            <AlertCircle aria-hidden="true" className="size-12 text-destructive" />
            <h2 className="text-lg font-semibold">دریافت وضعیت با خطا روبه‌رو شد</h2>
            <PrimaryButton onClick={onRetry}>تلاش دوباره</PrimaryButton>
          </>
        ) : status?.state === 'approved' ? (
          <>
            <div className="flex size-16 items-center justify-center rounded-full bg-brand-100 text-brand-fill">
              <PartyPopper aria-hidden="true" className="size-8" />
            </div>
            <h2 className="text-xl font-bold">حساب شما باز شد</h2>
            <p className="text-base leading-relaxed text-muted-foreground">
              حالا می‌توانید با نام کاربری <bdi className="latin-digits font-semibold" dir="ltr">{status.username}</bdi> و رمزی که انتخاب کرده‌اید وارد شوید.
            </p>
          </>
        ) : status?.state === 'rejected' ? (
          <>
            <div className="flex size-16 items-center justify-center rounded-full bg-red-50 text-destructive">
              <AlertCircle aria-hidden="true" className="size-8" />
            </div>
            <h2 className="text-xl font-bold">درخواست شما تایید نشد</h2>
            <p className="text-base leading-relaxed text-muted-foreground">برای راهنمایی بیشتر با پشتیبانی تماس بگیرید.</p>
            <Button variant="quiet" onClick={() => setSupportOpen(true)}><CircleHelp aria-hidden="true" className="size-4" /> پشتیبانی</Button>
          </>
        ) : (
          <>
            <div className="flex size-16 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Clock3 aria-hidden="true" className="size-8" />
            </div>
            <h2 className="text-xl font-bold">در حال بررسی اطلاعات شما</h2>
            <p className="text-base leading-relaxed text-muted-foreground">
              ویدیو و اطلاعات شما دریافت شد و در حال بررسی است. نتیجه را با پیامک به شمارهٔ <bdi dir="ltr">+98912***6789</bdi> اطلاع می‌دهیم.
            </p>
            <p className="text-base leading-relaxed text-muted-foreground">
              تا تایید نهایی هنوز حسابی ندارید؛ بنابراین ورود با نام کاربری ممکن نیست. نام کاربری <bdi className="latin-digits font-semibold" dir="ltr">{status?.username}</bdi> برای شما نگه داشته شده است.
            </p>
          </>
        )}
      </div>
      </main>
      {!loading && status?.state === 'approved' ? (
        <footer className="safe-area-bottom mt-auto py-5">
          <PrimaryButton className="h-14 w-full text-base" onClick={onEnterApp}>
            ورود به <span data-brand-text>{brand.shortName}</span>
          </PrimaryButton>
        </footer>
      ) : null}
      <ConfirmDialog
        confirmLabel="تلاش دوباره"
        description="ارتباط برقرار نشد. اتصال خود را بررسی کنید و دوباره تلاش کنید."
        open={errorDialogOpen}
        title="وضعیت درخواست دریافت نشد"
        onConfirm={() => { setErrorDialogOpen(false); onRetry(); }}
        onOpenChange={setErrorDialogOpen}
      />
      <SupportSheet open={supportOpen} supportLineName={brand.supportLineName} tagline={brand.tagline} onOpenChange={setSupportOpen} />
    </div>
  );
}
