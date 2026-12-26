export const screenRoutes = {
  E01: '/welcome',
  E02: '/onboarding',
  E03: '/onboarding/phone',
  E04: '/otp',
  E05: '/national-id',
  E06: '/full-name',
  E07: '/birth-date',
  E08: '/referral',
  E09: '/username',
  E10: '/password',
  E11: '/job',
  E12: '/video',
  E13: '/status',
} as const;

export type EnrollmentScreenId = keyof typeof screenRoutes;

const routeScreens = Object.fromEntries(
  Object.entries(screenRoutes).map(([screenId, route]) => [route, screenId]),
) as Record<string, EnrollmentScreenId>;

export function getScreenId(pathname: string): EnrollmentScreenId {
  const route = pathname.replace(/\/+$/, '') || '/welcome';
  return routeScreens[route] ?? 'E01';
}

export function routeForScreen(screenId: EnrollmentScreenId): string {
  return screenRoutes[screenId];
}

export function navigateTo(path: string, replace = false): void {
  if (replace) {
    window.history.replaceState(null, '', path);
  } else {
    window.history.pushState(null, '', path);
  }
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export function getFixtureState(): string | null {
  const enabled = process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_FIXTURES === '1';
  if (!enabled) return null;
  return new URLSearchParams(window.location.search).get('fixture');
}
