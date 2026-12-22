import { describe, expect, it } from 'vitest';
import { formatIdrInput, formatLiveIdrString, parseIdrInput } from './idrInput';

describe('idrInput helpers', () => {
  it('formats integers with en-US commas', () => {
    expect(formatIdrInput(1_500_000)).toBe('1,500,000');
    expect(formatIdrInput(0)).toBe('0');
    expect(formatIdrInput(null)).toBe('');
    expect(formatIdrInput(undefined)).toBe('');
    expect(formatIdrInput(-500)).toBe('0');
  });

  it('parses formatted strings and strips non-digits', () => {
    expect(parseIdrInput('Rp 1,500,000')).toBe(1_500_000);
    expect(parseIdrInput('1,500,000')).toBe(1_500_000);
    expect(parseIdrInput('0')).toBe(0);
    expect(parseIdrInput('')).toBeNull();
    expect(parseIdrInput('abc')).toBeNull();
    expect(parseIdrInput('Rp ')).toBeNull();
  });

  it('formats live input strings cleanly', () => {
    expect(formatLiveIdrString('')).toBe('');
    expect(formatLiveIdrString('abc')).toBe('');
    expect(formatLiveIdrString('1500000')).toBe('1,500,000');
    expect(formatLiveIdrString('005000')).toBe('5,000');
    expect(formatLiveIdrString('Rp 250000')).toBe('250,000');
  });
});
