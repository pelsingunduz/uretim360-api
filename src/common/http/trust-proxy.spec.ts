import { parseTrustProxyHops } from './trust-proxy';

describe('parseTrustProxyHops', () => {
  it('trusts no proxy when unset or empty', () => {
    expect(parseTrustProxyHops(undefined)).toBe(0);
    expect(parseTrustProxyHops('')).toBe(0);
    expect(parseTrustProxyHops('  ')).toBe(0);
  });

  it('accepts small whole numbers', () => {
    expect(parseTrustProxyHops('1')).toBe(1);
    expect(parseTrustProxyHops(' 2 ')).toBe(2);
  });

  it('rejects values that would silently trust spoofed headers', () => {
    expect(() => parseTrustProxyHops('true')).toThrow();
    expect(() => parseTrustProxyHops('-1')).toThrow();
    expect(() => parseTrustProxyHops('1.5')).toThrow();
    expect(() => parseTrustProxyHops('6')).toThrow();
  });
});
