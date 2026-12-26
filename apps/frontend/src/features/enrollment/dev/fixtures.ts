import type { EnrollmentScreenId } from '../routes';

export interface ScreenFixture {
  value?: string;
  secondValue?: string;
  query?: string;
  error?: string;
  openSupport?: boolean;
  accepted?: boolean;
  loading?: boolean;
  phase?: string;
  status?: 'pending' | 'approved' | 'rejected';
  visible?: boolean;
  statusError?: boolean;
  focus?: boolean;
}

const phoneFixtures: Record<string, ScreenFixture> = {
  default: {},
  focus: { focus: true },
  filled: { value: '09123456789' },
  error: { value: '0999123', error: 'شماره تلفن همراه معتبر نیست.' },
  'rate-limited': { value: '09123456789', error: 'درخواست‌های شما بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.' },
  'support-sheet': { openSupport: true },
};

const overviewFixtures: Record<string, ScreenFixture> = {
  default: { accepted: false },
  accepted: { accepted: true },
};

const otpFixtures: Record<string, ScreenFixture> = {
  default: {},
  partial: { value: '123' },
  verifying: { value: '123456', loading: true },
  error: { value: '123456', error: 'کد تایید واردشده معتبر نیست.' },
  'rate-limited': { value: '123456', error: 'درخواست‌های شما بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.' },
  'network-error': { value: '123456', error: 'ارتباط برقرار نشد. اتصال خود را بررسی کنید.' },
};

const nationalIdFixtures: Record<string, ScreenFixture> = {
  default: {},
  filled: { value: '1234567891' },
  error: { value: '123', error: 'کد ملی باید ۱۰ رقم باشد.' },
};

const nameFixtures: Record<string, ScreenFixture> = {
  default: {},
  filled: { value: 'زهرا محمدی' },
};

const birthDateFixtures: Record<string, ScreenFixture> = { default: { value: '1380/01/01' } };

const referralFixtures: Record<string, ScreenFixture> = {
  default: {},
  filled: { value: 'BLU7Q2' },
  saving: { value: 'BLU7Q2', loading: true },
  'validation-error': { value: '??', error: 'کد معرف معتبر نیست.' },
  error: { value: 'NOPE99', error: 'کد معرف پیدا نشد. آن را دوباره بررسی کنید یا از این مرحله بگذرید.' },
};

const usernameFixtures: Record<string, ScreenFixture> = {
  default: {},
  filled: { value: 'zahra_m' },
  invalid: { value: 'ab' },
  taken: { value: 'zahra_m', error: 'این نام کاربری قبلاً انتخاب شده است.' },
};

const passwordFixtures: Record<string, ScreenFixture> = {
  default: {},
  partial: { value: 'blue123' },
  valid: { value: 'Blubank2026' },
  revealed: { value: 'Blubank2026', visible: true },
  error: { value: 'short', error: 'رمز عبور باید دست‌کم ۸ نویسه داشته باشد.' },
};

const jobs = ['کارمند / کارشناس', 'مهندس', 'مدیر', 'پزشک', 'معلم', 'دانشجو', 'آزاد', 'خانه‌دار', 'بازنشسته', 'سایر'];
const jobFixtures: Record<string, ScreenFixture> = {
  default: {},
  search: { value: 'مهندس', query: 'مهندس' },
  'search-empty': { value: 'مهندس', query: 'فضانورد' },
  selected: { value: 'مهندس' },
  error: { value: jobs[0], error: 'ارتباط برقرار نشد. دوباره تلاش کنید.' },
};

const videoFixtures: Record<string, ScreenFixture> = {
  opening: { phase: 'opening' },
  ready: { phase: 'ready' },
  recording: { phase: 'recording', value: '19' },
  review: { phase: 'review' },
  sending: { phase: 'sending', loading: true, value: '65' },
  'permission-denied': { phase: 'permission-denied' },
  'no-microphone': { phase: 'no-microphone' },
  failed: { phase: 'failed', error: 'ویدئو ارسال نشد. دوباره تلاش کنید.' },
  confirm: { phase: 'confirm' },
};

const statusFixtures: Record<string, ScreenFixture> = {
  loading: { status: 'pending', loading: true },
  pending: { status: 'pending' },
  approved: { status: 'approved' },
  rejected: { status: 'rejected' },
  error: { statusError: true },
};

const fixtureMap: Partial<Record<EnrollmentScreenId, Record<string, ScreenFixture>>> = {
  E02: overviewFixtures,
  E03: phoneFixtures,
  E04: otpFixtures,
  E05: nationalIdFixtures,
  E06: nameFixtures,
  E07: birthDateFixtures,
  E08: referralFixtures,
  E09: usernameFixtures,
  E10: passwordFixtures,
  E11: jobFixtures,
  E12: videoFixtures,
  E13: statusFixtures,
};

export function getScreenFixture(screenId: EnrollmentScreenId, state: string | null): ScreenFixture {
  if (!state) return {};
  return fixtureMap[screenId]?.[state] ?? {};
}
