import { z } from 'zod';

export const RESERVED_USERNAMES: readonly string[] = [
  // The bank and its brand.
  'blubank',
  'bluebank',
  'bluapp',
  'samanbank',
  'bank',
  'banking',
  'banker',
  'official',
  'verified',

  // Other Iranian banks and payment networks, so no one poses as them.
  'melli',
  'bankmelli',
  'mellat',
  'bankmellat',
  'sepah',
  'tejarat',
  'saderat',
  'pasargad',
  'parsian',
  'ayandeh',
  'refah',
  'keshavarzi',
  'maskan',
  'shaparak',
  'shetab',
  'centralbank',

  // Staff and roles.
  'admin',
  'administrator',
  'admins',
  'root',
  'superuser',
  'superadmin',
  'sysadmin',
  'system',
  'moderator',
  'owner',
  'staff',
  'team',
  'manager',
  'management',
  'operator',
  'reviewer',
  'employee',
  'agent',
  'modir',
  'modiriat',
  'karmand',

  // Support and contact.
  'support',
  'support_team',
  'help',
  'helpdesk',
  'customerservice',
  'service',
  'services',
  'contact',
  'info',
  'feedback',
  'poshtibani',

  // Security and compliance.
  'security',
  'abuse',
  'fraud',
  'compliance',
  'legal',
  'privacy',
  'terms',
  'audit',

  // Mail and system accounts.
  'postmaster',
  'hostmaster',
  'webmaster',
  'mailer_daemon',
  'noreply',
  'daemon',
  'nobody',
  'anonymous',
  'guest',
  'null',
  'undefined',
  'none',
  'unknown',
  'everyone',
  'test',
  'tester',
  'testing',
  'demo',
  'example',

  // App words and routes.
  'account',
  'accounts',
  'user',
  'users',
  'username',
  'login',
  'logout',
  'signin',
  'signup',
  'register',
  'password',
  'settings',
  'profile',
  'dashboard',
  'enrollment',
  'enrollments',
  'verify',
  'verification',
  'auth',
  'oauth',
  'token',
  'health',
  'status',
  'about',
  'home',
  'wallet',
  'payment',
  'payments',
  'transfer',
  'billing',
  'card',
  'cards',
  'loan',
  'loans',
  'deposit',
  'withdraw',
  'chatbot',
  'robot',
];

const RESERVED_USERNAMES_LOWERCASE = new Set(RESERVED_USERNAMES);

export function normalizeUsername(value: string): string {
  return value.toLowerCase();
}

function isAllowedUsername(value: string): boolean {
  // Validate the original input as ASCII so Unicode homoglyphs cannot lowercase
  // into an allowed English character (for example, the Kelvin sign to "k").
  if (!/^[A-Za-z][A-Za-z0-9_]{3,29}$/.test(value)) {
    return false;
  }

  return !RESERVED_USERNAMES_LOWERCASE.has(normalizeUsername(value));
}

export const usernameSchema = z
  .object({
    username: z.string().refine(isAllowedUsername),
  })
  .meta({ id: 'EnrollmentUsernameRequest' });

export type UsernameDto = z.infer<typeof usernameSchema>;
