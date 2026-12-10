import { z } from 'zod';

export function normalizeUsername(value: string): string {
  return value.toLowerCase();
}

export const usernameSchema = z
  .object({
    username: z.string().refine((value) => /^[a-z][a-z0-9_]{3,29}$/.test(normalizeUsername(value))),
  })
  .meta({ id: 'EnrollmentUsernameRequest' });

export type UsernameDto = z.infer<typeof usernameSchema>;
