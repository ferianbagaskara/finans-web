import { describe, expect, it } from 'vitest';
import {
  formatAmountInput,
  formatIdrInput,
  formatLiveAmountString,
  formatLiveIdrString,
  parseAmountInput,
  parseIdrInput,
} from './idrInput';

describe('amount input helpers (en-US & id-ID, up to 2 decimals)', () => {
  it('formats integers and fractional amounts with locale-matched separators', () => {
    expect(formatAmountInput(1_500_000)).toBe('1,500,000');
    expect(formatAmountInput(1_250.5, 'en')).toBe('1,250.50');
    expect(formatAmountInput(1_250.55, 'en')).toBe('1,250.55');
    expect(formatAmountInput(0)).toBe('0');
    expect(formatAmountInput(null)).toBe('');
    expect(formatAmountInput(undefined)).toBe('');
    expect(formatAmountInput(-500)).toBe('0');

    expect(formatIdrInput(1_500_000, 'id')).toBe('1.500.000');
    expect(formatAmountInput(1_250.5, 'id')).toBe('1.250,50');
    expect(formatAmountInput(0, 'id')).toBe('0');
  });

  it('parses formatted strings preserving up to 2 decimals using active locale separators', () => {
    expect(parseAmountInput('Rp 1,500,000')).toBe(1_500_000);
    expect(parseAmountInput('1,500,000')).toBe(1_500_000);
    expect(parseAmountInput('1,250.50', 'en')).toBe(1250.5);
    expect(parseAmountInput('1,500,000.75', 'en')).toBe(1_500_000.75);
    expect(parseAmountInput('1250.559', 'en')).toBe(1250.56);
    expect(parseAmountInput('0')).toBe(0);
    expect(parseAmountInput('')).toBeNull();
    expect(parseAmountInput('abc')).toBeNull();
    expect(parseAmountInput('Rp ')).toBeNull();

    expect(parseIdrInput('Rp 1.500.000', 'id')).toBe(1_500_000);
    expect(parseAmountInput('1.250,50', 'id')).toBe(1250.5);
    expect(parseAmountInput('1.500.000,75', 'id')).toBe(1_500_000.75);
    expect(parseAmountInput('250000,4', 'id')).toBe(250_000.4);
  });

  it('formats live input strings while preserving in-progress decimal typing', () => {
    expect(formatLiveAmountString('')).toBe('');
    expect(formatLiveAmountString('abc')).toBe('');
    expect(formatLiveAmountString('1500000')).toBe('1,500,000');
    expect(formatLiveAmountString('005000')).toBe('5,000');
    expect(formatLiveAmountString('1250.')).toBe('1,250.');
    expect(formatLiveAmountString('1250.0')).toBe('1,250.0');
    expect(formatLiveAmountString('1250.559')).toBe('1,250.55');
    expect(formatLiveAmountString('.5')).toBe('0.5');

    expect(formatLiveIdrString('1500000', 'id')).toBe('1.500.000');
    expect(formatLiveAmountString('1250,', 'id')).toBe('1.250,');
    expect(formatLiveAmountString('1250,0', 'id')).toBe('1.250,0');
    expect(formatLiveAmountString('1250,559', 'id')).toBe('1.250,55');
    expect(formatLiveAmountString(',5', 'id')).toBe('0,5');
  });
});
