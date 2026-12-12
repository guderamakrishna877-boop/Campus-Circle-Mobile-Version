/** Unit tests for display formatters (mirror of web utils formatting). */
import {
  formatPrice,
  formatCompactPrice,
  formatPhone,
  initials,
  pluralize,
  relativeTime,
  clockTime,
  CONDITION_LABELS,
  STATUS_LABELS,
} from '../formatters';

describe('formatPrice (en-IN currency)', () => {
  it('renders Indian digit grouping with ₹', () => {
    expect(formatPrice(1234)).toBe('₹1,234');
    expect(formatPrice(100000)).toBe('₹1,00,000');
    expect(formatPrice(10000000)).toBe('₹1,00,00,000');
    expect(formatPrice(0)).toBe('₹0');
  });

  it('renders — for null/undefined/NaN', () => {
    expect(formatPrice(null)).toBe('—');
    expect(formatPrice(undefined)).toBe('—');
    expect(formatPrice(Number.NaN)).toBe('—');
  });
});

describe('formatCompactPrice', () => {
  it('compacts thousands, lakhs and crores', () => {
    expect(formatCompactPrice(999)).toBe('₹999');
    expect(formatCompactPrice(1500)).toBe('₹1.5K');
    expect(formatCompactPrice(2450000)).toBe('₹24.5L');
    expect(formatCompactPrice(10000000)).toBe('₹1.0Cr'); // 10 million = 1 crore
  });
});

describe('formatPhone', () => {
  it('formats 10-digit and +91 numbers as +91 XXXXX XXXXX', () => {
    expect(formatPhone('+919876543210')).toBe('+91 98765 43210');
    expect(formatPhone('9876543210')).toBe('+91 98765 43210');
  });

  it('passes through empty and unknown shapes', () => {
    expect(formatPhone(null)).toBe('');
    expect(formatPhone('123')).toBe('123');
  });
});

describe('initials', () => {
  it('takes first letters of first and last name', () => {
    expect(initials('Ada Lovelace')).toBe('AL');
    expect(initials('krishna')).toBe('K');
    expect(initials(null)).toBe('?');
    expect(initials('  ')).toBe('?');
  });
});

describe('pluralize', () => {
  it('appends s / applies custom plural', () => {
    expect(pluralize(1, 'listing')).toBe('1 listing');
    expect(pluralize(3, 'listing')).toBe('3 listings');
    expect(pluralize(0, 'message')).toBe('0 messages');
    expect(pluralize(2, 'person', 'people')).toBe('2 people');
  });
});

describe('relativeTime', () => {
  it('renders just-now and minute offsets deterministically', () => {
    const now = Date.now();
    expect(relativeTime(new Date(now - 10_000).toISOString())).toBe('Just now');
    expect(relativeTime(new Date(now - 60_000).toISOString())).toBe('1m ago');
    expect(relativeTime(new Date(now - 45 * 60_000).toISOString())).toBe('45m ago');
  });

  it('handles null and invalid input', () => {
    expect(relativeTime(null)).toBe('');
    expect(relativeTime('not-a-date')).toBe('');
  });
});

describe('clockTime', () => {
  it('formats a valid timestamp and tolerates null', () => {
    expect(clockTime('2026-01-05T09:05:00Z')).not.toBe('');
    expect(clockTime(null)).toBe('');
    expect(clockTime('garbage')).toBe('');
  });
});

describe('label maps', () => {
  it('covers every server condition value', () => {
    for (const c of ['NEW', 'LIKE_NEW', 'GOOD', 'FAIR']) {
      expect(CONDITION_LABELS[c]).toBeTruthy();
    }
  });

  it('covers listing and verification statuses', () => {
    for (const s of ['ACTIVE', 'SOLD', 'RESERVED']) {
      expect(STATUS_LABELS[s]).toBeTruthy();
    }
    for (const s of ['VERIFIED', 'PENDING', 'REJECTED', 'UNVERIFIED']) {
      expect(STATUS_LABELS[s]).toBeTruthy();
    }
  });
});
