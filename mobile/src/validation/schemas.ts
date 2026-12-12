/**
 * Zod schemas mirroring server/src/utils/validation.py and the request
 * schemas in server/src/schemas/*. The backend re-validates everything —
 * these rules exist for instant, friendly mobile feedback.
 */
import { z } from 'zod';

export const PHONE_ERROR = 'Please enter a valid mobile number.';
export const PASSWORD_ERROR = 'Password does not meet the required security rules.';
export const PASSWORD_MISMATCH_ERROR = 'Passwords do not match.';
export const NAME_ERROR = 'Please enter your full name.';
export const HALL_TICKET_ERROR = 'Please enter a valid hall ticket number.';

const INDIAN_MOBILE = /^[6-9]\d{9}$/;
const HALL_TICKET = /^[A-Z0-9][A-Z0-9/-]{3,19}$/;

export const OTP_LENGTH = 6;
export const ID_CARD_MAX_BYTES = 5 * 1024 * 1024;
export const PROFILE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const LISTING_IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const MAX_LISTING_IMAGES = 6;
export const ID_CARD_TYPES = ['image/png', 'image/jpeg'];

// ------------------------------------------------------------------- phone
export function digitsOnly(value: string): string {
  return (value || '').replace(/\D/g, '');
}

/** Server's normalize_indian_phone — returns `+91XXXXXXXXXX` or null. */
export function normalizeIndianPhone(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  let digits = raw.replace(/[\s\-()]/g, '');
  if (digits.startsWith('+91')) digits = digits.slice(3);
  else if (digits.startsWith('0091')) digits = digits.slice(4);
  else if (digits.startsWith('91') && digits.length === 12) digits = digits.slice(2);
  else if (digits.startsWith('0') && digits.length === 11) digits = digits.slice(1);
  if (!INDIAN_MOBILE.test(digits)) return null;
  return `+91${digits}`;
}

export const phoneSchema = z
  .string()
  .transform((v) => normalizeIndianPhone(v) ?? '')
  .refine((v) => v !== '', { message: PHONE_ERROR });

/** For form fields where we validate the raw input before submit. */
export function isValidIndianPhone(raw: string): boolean {
  return normalizeIndianPhone(raw) !== null;
}

// -------------------------------------------------------------------- otp
export const otpSchema = z
  .string()
  .regex(/^\d{6}$/, 'Enter the 6-digit code');

// --------------------------------------------------------- login / sign-up
export const loginSchema = z.object({
  phone: z
    .string()
    .min(1, 'Please enter your mobile number')
    .refine(isValidIndianPhone, { message: PHONE_ERROR }),
  password: z.string().min(1, 'Please enter your password'),
});

export const signupSchema = z.object({
  phone: z
    .string()
    .min(1, 'Please enter your mobile number')
    .refine(isValidIndianPhone, { message: PHONE_ERROR }),
});

// ---------------------------------------------------------------- password
export const PASSWORD_RULES = [
  { key: 'length', label: '8+ characters', test: (p: string) => p.length >= 8 && p.length <= 128 },
  { key: 'uppercase', label: 'Uppercase letter', test: (p: string) => /[A-Z]/.test(p) },
  { key: 'lowercase', label: 'Lowercase letter', test: (p: string) => /[a-z]/.test(p) },
  { key: 'number', label: 'One number', test: (p: string) => /\d/.test(p) },
  { key: 'special', label: 'Special character', test: (p: string) => /[^A-Za-z0-9]/.test(p) },
] as const;

export function passwordRuleStatus(password: string) {
  const value = password || '';
  return PASSWORD_RULES.map((rule) => ({ ...rule, met: rule.test(value) }));
}

export function isPasswordStrong(password: string): boolean {
  return passwordRuleStatus(password).every((r) => r.met);
}

export function passwordStrength(password: string): { label: string; level: 0 | 1 | 2 | 3 } {
  const value = password || '';
  const met = passwordRuleStatus(value).filter((r) => r.met).length;
  if (!value) return { label: '', level: 0 };
  if (met <= 2) return { label: 'Weak', level: 1 };
  if (met <= 4) return { label: 'Medium', level: 2 };
  return { label: 'Strong', level: 3 };
}

export const passwordSchema = z
  .string()
  .min(1, 'Please enter a password')
  .max(128, 'Password is too long')
  .refine(isPasswordStrong, { message: PASSWORD_ERROR });

export const passwordConfirmSchema = (password: string) =>
  z.string().min(1, 'Please confirm your password').refine((v) => v === password, {
    message: PASSWORD_MISMATCH_ERROR,
  });

// ------------------------------------------------------------ profile fields
export const fullNameSchema = z
  .string()
  .transform((v) => v.trim().replace(/\s+/g, ' '))
  .refine(
    (name) => {
      const letters = (name.match(/[A-Za-z]/g) || []).length;
      const allowed = /^[A-Za-z .'-]+$/.test(name);
      return name.length >= 2 && name.length <= 100 && letters >= 2 && allowed;
    },
    { message: NAME_ERROR },
  );

export const hallTicketSchema = z
  .string()
  .transform((v) => v.trim().toUpperCase())
  .refine((v) => HALL_TICKET.test(v), { message: HALL_TICKET_ERROR });

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Please enter your email')
  .max(255, 'Email is too long')
  .email('Please enter a valid email address');

export const yearOfStudySchema = z
  .number()
  .int()
  .min(1, 'Choose your year of study')
  .max(8, 'Choose your year of study');

export const bioSchema = z
  .string()
  .max(500, 'Bio must be 500 characters or fewer')
  .optional()
  .nullable();

// ---------------------------------------------------------------- listings
export const TITLE_MIN = 3;
export const TITLE_MAX = 120;
export const DESCRIPTION_MAX = 2000;
export const LOCATION_MAX = 200;
export const PRICE_MAX = 1_000_000;

export const listingFormSchema = z.object({
  title: z
    .string()
    .transform((v) => v.split(/\s+/).join(' ').trim())
    .refine((v) => v.length >= TITLE_MIN, { message: `Title must be at least ${TITLE_MIN} characters.` })
    .refine((v) => v.length <= TITLE_MAX, { message: `Title must be ${TITLE_MAX} characters or fewer.` }),
  description: z
    .string()
    .max(DESCRIPTION_MAX, `Description must be ${DESCRIPTION_MAX} characters or fewer.`)
    .nullable()
    .transform((v) => {
      const trimmed = (v ?? '').trim();
      return trimmed === '' ? null : trimmed;
    }),
  price: z
    .number({ error: 'Enter a valid price.' })
    .min(0, 'Price cannot be negative.')
    .max(PRICE_MAX, 'Price looks too high.'),
  category_id: z.string().min(1, 'Choose a category.'),
  condition: z.enum(['NEW', 'LIKE_NEW', 'GOOD', 'FAIR'], { error: 'Choose the item condition.' }),
  negotiable: z.boolean(),
  location: z
    .string()
    .max(LOCATION_MAX, `Location must be ${LOCATION_MAX} characters or fewer.`)
    .nullable()
    .transform((v) => {
      const trimmed = (v ?? '').trim();
      return trimmed === '' ? null : trimmed;
    }),
});

export type ListingFormInput = z.input<typeof listingFormSchema>;

// ---------------------------------------------------------------- messages
export const MESSAGE_MAX = 2000;
export const messageSchema = z
  .string()
  .min(1, 'Please type a message.')
  .max(MESSAGE_MAX, `Messages are limited to ${MESSAGE_MAX} characters.`)
  .transform((v) => v.trim())
  .refine((v) => v.length > 0, { message: 'Please type a message.' });

// ----------------------------------------------------------------- reports
export const REPORT_DESCRIPTION_MAX = 1000;

export const reportSchema = z.object({
  reason: z.string().min(1, 'Choose a reason.'),
  description: z
    .string()
    .max(REPORT_DESCRIPTION_MAX, `Description must be ${REPORT_DESCRIPTION_MAX} characters or fewer.`)
    .optional()
    .transform((v) => (v && v.trim() ? v.trim() : null)),
});

export const safetyReportSchema = z.object({
  category: z.string().min(1, 'Choose a category.'),
  description: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() ? v.trim() : null))
    .refine((v) => v === null || v.length === 0 || v.length >= 8, {
      message: 'Please provide at least 8 characters of detail, or leave the field blank.',
    })
    .refine((v) => v === null || v.length <= REPORT_DESCRIPTION_MAX, {
      message: `Description must be ${REPORT_DESCRIPTION_MAX} characters or fewer.`,
    }),
  target_reference: z
    .string()
    .max(300, 'Keep the reference under 300 characters.')
    .optional()
    .transform((v) => (v && v.trim() ? v.trim() : null)),
});

// -------------------------------------------------------- file type checks
export function isAcceptedIdCardFile(file: {
  name?: string;
  type?: string;
  size?: number;
} | null): boolean {
  if (!file) return false;
  const ext = (file.name?.split('.').pop() || '').toLowerCase();
  const typeOk = !file.type || ID_CARD_TYPES.includes(file.type);
  const extOk = ['png', 'jpg', 'jpeg'].includes(ext);
  return typeOk && extOk && (file.size ?? 1) > 0 && (file.size ?? 0) <= ID_CARD_MAX_BYTES;
}

export function isAcceptedListingImage(file: {
  name?: string;
  type?: string;
  size?: number;
} | null): boolean {
  if (!file) return false;
  const ext = (file.name?.split('.').pop() || '').toLowerCase();
  const typeOk = !file.type || ['image/jpeg', 'image/png', 'image/webp'].includes(file.type);
  const extOk = ['jpg', 'jpeg', 'png', 'webp'].includes(ext);
  return typeOk && extOk && (file.size ?? 1) > 0 && (file.size ?? 0) <= LISTING_IMAGE_MAX_BYTES;
}
