/**
 * Unit tests for the zod validation mirrors of server rules
 * (server/src/utils/validation.py + route-level schema constraints).
 */
import {
  phoneSchema,
  passwordSchema,
  otpSchema,
  fullNameSchema,
  hallTicketSchema,
  listingFormSchema,
} from '../schemas';

describe('phoneSchema (server: ^[6-9][0-9]{9}$, normalized +91)', () => {
  it('accepts a valid 10-digit Indian mobile', () => {
    expect(phoneSchema.safeParse('9876543210').success).toBe(true);
    expect(phoneSchema.safeParse('6123456789').success).toBe(true);
  });

  it('rejects numbers not starting with 6-9', () => {
    expect(phoneSchema.safeParse('5123456789').success).toBe(false);
    expect(phoneSchema.safeParse('1234567890').success).toBe(false);
  });

  it('rejects wrong lengths and letters', () => {
    expect(phoneSchema.safeParse('987654321').success).toBe(false);
    expect(phoneSchema.safeParse('98765432101').success).toBe(false);
    expect(phoneSchema.safeParse('98765abc10').success).toBe(false);
  });
});

describe('passwordSchema (server: 8–128, upper, lower, digit, special)', () => {
  const valid = 'Str0ng!Pass';

  it('accepts a compliant password', () => {
    expect(passwordSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects missing character classes', () => {
    expect(passwordSchema.safeParse('alllowercase').success).toBe(false);
    expect(passwordSchema.safeParse('ALLUPPERCASE1').success).toBe(false);
    expect(passwordSchema.safeParse('NoDigits!!').success).toBe(false);
    expect(passwordSchema.safeParse('NoSpecial123').success).toBe(false);
  });

  it('rejects short and over-long passwords', () => {
    expect(passwordSchema.safeParse('Aa1!xx').success).toBe(false); // 6 < 8
    expect(passwordSchema.safeParse('Aa1!' + 'x'.repeat(130)).success).toBe(false); // > 128
  });
});

describe('otpSchema (server: 6 digits)', () => {
  it('accepts exactly six digits', () => {
    expect(otpSchema.safeParse('123456').success).toBe(true);
  });

  it('rejects non-six-digit input', () => {
    expect(otpSchema.safeParse('12345').success).toBe(false);
    expect(otpSchema.safeParse('1234567').success).toBe(false);
    expect(otpSchema.safeParse('12345a').success).toBe(false);
  });
});

describe('fullNameSchema (server: 2–100, ≥2 letters)', () => {
  it('accepts a normal full name', () => {
    expect(fullNameSchema.safeParse('Krishna Kumar').success).toBe(true);
  });

  it('rejects too short and letter-less names', () => {
    expect(fullNameSchema.safeParse('A').success).toBe(false);
    expect(fullNameSchema.safeParse('12').success).toBe(false);
    expect(fullNameSchema.safeParse('').success).toBe(false);
  });

  it('rejects names over 100 characters', () => {
    expect(fullNameSchema.safeParse('A'.repeat(101)).success).toBe(false);
  });
});

describe('hallTicketSchema (server: ^[A-Z0-9][A-Z0-9/\\-]{3,19}$)', () => {
  it('accepts typical hall tickets and uppercases them', () => {
    const parsed = hallTicketSchema.safeParse('21cs001');
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data).toBe('21CS001');
    expect(hallTicketSchema.safeParse('AB/CS-1234').success).toBe(true);
  });

  it('rejects too short, spaces and bad characters', () => {
    expect(hallTicketSchema.safeParse('A1B').success).toBe(false); // 3 < 4
    expect(hallTicketSchema.safeParse('AB CD12').success).toBe(false);
    expect(hallTicketSchema.safeParse('AB_CD12').success).toBe(false);
  });
});

describe('listingFormSchema (client listingErrors.js validateListing rules)', () => {
  const base = {
    title: 'Scientific calculator',
    description: 'Used for one semester',
    price: 750,
    category_id: 'cat-1',
    condition: 'GOOD' as const,
    negotiable: true,
    location: 'Hostel B',
  };

  it('accepts a complete valid listing', () => {
    expect(listingFormSchema.safeParse(base).success).toBe(true);
  });

  it('enforces title 3–120 (trimmed/collapsed)', () => {
    expect(listingFormSchema.safeParse({ ...base, title: 'AB' }).success).toBe(false);
    expect(listingFormSchema.safeParse({ ...base, title: 'A'.repeat(121) }).success).toBe(false);
    const parsed = listingFormSchema.safeParse({ ...base, title: '  hello   world  ' });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.title).toBe('hello world');
  });

  it('enforces price 0–1,000,000 and rejects NaN', () => {
    expect(listingFormSchema.safeParse({ ...base, price: -1 }).success).toBe(false);
    expect(listingFormSchema.safeParse({ ...base, price: 1_000_001 }).success).toBe(false);
    expect(listingFormSchema.safeParse({ ...base, price: 0 }).success).toBe(true);
    expect(listingFormSchema.safeParse({ ...base, price: Number.NaN }).success).toBe(false);
  });

  it('enforces description ≤2000 and location ≤200', () => {
    expect(listingFormSchema.safeParse({ ...base, description: 'x'.repeat(2001) }).success).toBe(false);
    expect(listingFormSchema.safeParse({ ...base, location: 'x'.repeat(201) }).success).toBe(false);
    expect(listingFormSchema.safeParse({ ...base, description: null, location: null }).success).toBe(true);
  });

  it('requires category and condition', () => {
    expect(listingFormSchema.safeParse({ ...base, category_id: '' }).success).toBe(false);
    expect(listingFormSchema.safeParse({ ...base, condition: 'MINT' as never }).success).toBe(false);
  });

  it('normalizes empty optional text to null', () => {
    const parsed = listingFormSchema.safeParse({ ...base, description: '   ', location: '' });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.description).toBeNull();
      expect(parsed.data.location).toBeNull();
    }
  });
});
