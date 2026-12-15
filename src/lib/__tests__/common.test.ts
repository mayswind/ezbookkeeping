import { describe, expect, it } from 'vitest';

import { isTextualUUID, limitText } from '@/lib/common.ts';

describe('isTextualUUID', () => {
	it('should return false for null', () => {
		expect(isTextualUUID(null)).toBe(false);
	});

	it('should return false for undefined', () => {
		expect(isTextualUUID(undefined)).toBe(false);
	});

	it('should return false for number', () => {
		expect(isTextualUUID(12345)).toBe(false);
	});

	it('should return false for boolean', () => {
		expect(isTextualUUID(true)).toBe(false);
	});

	it('should return false for object', () => {
		expect(isTextualUUID({})).toBe(false);
	});

	it('should return false for empty string', () => {
		expect(isTextualUUID('')).toBe(false);
	});

	it('should return false for string without hyphens', () => {
		expect(isTextualUUID('notauuid')).toBe(false);
	});

	it('should return false for UUID with wrong number of segments', () => {
		expect(isTextualUUID('1234-5678')).toBe(false);
	});

	it('should return false for UUID with wrong segment lengths', () => {
		expect(isTextualUUID('1234567-1234-1234-1234-123456789012')).toBe(false);
	});

	it('should return false for UUID containing non-hex characters', () => {
		expect(isTextualUUID('1234567g-1234-1234-1234-123456789012')).toBe(false);
	});

	it('should return false for UUID with uppercase non-hex characters', () => {
		expect(isTextualUUID('1234567G-1234-1234-1234-123456789012')).toBe(false);
	});

	it('should return true for valid lowercase UUID', () => {
		expect(isTextualUUID('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
	});

	it('should return true for valid uppercase UUID', () => {
		expect(isTextualUUID('550E8400-E29B-41D4-A716-446655440000')).toBe(true);
	});

	it('should return true for valid mixed-case UUID', () => {
		expect(isTextualUUID('550e8400-E29B-41d4-A716-446655440000')).toBe(true);
	});

	it('should return true for all-zero UUID', () => {
		expect(isTextualUUID('00000000-0000-0000-0000-000000000000')).toBe(true);
	});

	it('should return true for all-f UUID', () => {
		expect(isTextualUUID('ffffffff-ffff-ffff-ffff-ffffffffffff')).toBe(true);
	});
});

describe('limitText', () => {
	it('should preserve an Eastern Arabic amount within the limit', () => {
		expect(limitText('١,١٠٥.٤٥ ¥', 16)).toBe('١,١٠٥.٤٥ ¥');
	});

	it('should preserve Eastern Arabic digits at the limit', () => {
		expect(limitText('١٢٣٤٥٦٧٨٩٠١٢٣٤٥٦', 16)).toBe('١٢٣٤٥٦٧٨٩٠١٢٣٤٥٦');
	});

	it('should truncate Eastern Arabic digits exceeding the limit', () => {
		expect(limitText('١٢٣٤٥٦٧٨٩٠١٢٣٤٥٦٧', 16)).toBe('١٢٣٤٥٦٧٨٩٠١٢٣...');
	});

	it('should preserve a Persian amount within the limit', () => {
		expect(limitText('۱,۱۰۵.۴۵ ¥', 16)).toBe('۱,۱۰۵.۴۵ ¥');
	});

	it('should preserve Western Arabic digits at the limit', () => {
		expect(limitText('1234567890123456', 16)).toBe('1234567890123456');
	});

	it('should truncate Western Arabic digits exceeding the limit', () => {
		expect(limitText('12345678901234567', 16)).toBe('1234567890123...');
	});

	it('should preserve Chinese characters at the double-width limit', () => {
		expect(limitText('人民币', 6)).toBe('人民币');
	});

	it('should truncate Chinese characters exceeding the double-width limit', () => {
		expect(limitText('人民币', 5)).toBe('人民...');
	});
});
