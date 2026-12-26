const staticRoutes = [
  'welcome',
  'onboarding',
  'onboarding/phone',
  'otp',
  'national-id',
  'full-name',
  'birth-date',
  'referral',
  'username',
  'password',
  'job',
  'video',
  'status',
];

export const dynamicParams = false;

export function generateStaticParams() {
  return staticRoutes.map((route) => ({ route: route.split('/') }));
}

export default function StaticEnrollmentRoute() {
  return null;
}
