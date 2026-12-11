// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  createPinnedLookup,
  isPrivateOrReservedIp,
  ScannerSecurityError,
  validateTargetUrlInput,
} from '../server/security/ssrfGuard';

describe('SSRF protection and URL validation', () => {
  it('accepts valid public HTTP and HTTPS URLs', () => {
    const httpsInfo = validateTargetUrlInput('https://example.com/path?a=1');
    expect(httpsInfo.protocol).toBe('https:');
    expect(httpsInfo.hostname).toBe('example.com');
    expect(httpsInfo.port).toBe(443);

    const httpInfo = validateTargetUrlInput('http://example.org:8080');
    expect(httpInfo.protocol).toBe('http:');
    expect(httpInfo.port).toBe(8080);
  });

  it('rejects empty, malformed, credentialed, and non-HTTP(S) URLs', () => {
    expect(() => validateTargetUrlInput('')).toThrow(ScannerSecurityError);
    expect(() => validateTargetUrlInput('not-a-url')).toThrow(ScannerSecurityError);
    expect(() => validateTargetUrlInput('ftp://example.com')).toThrow(ScannerSecurityError);
    expect(() => validateTargetUrlInput('file:///etc/passwd')).toThrow(ScannerSecurityError);
    expect(() => validateTargetUrlInput('https://admin:secret@example.com')).toThrow(
      ScannerSecurityError
    );
  });

  it('blocks localhost, private IPv4/IPv6 ranges, metadata IPs, and restricted ports', () => {
    expect(() => validateTargetUrlInput('http://localhost:3000')).toThrow(ScannerSecurityError);
    expect(() => validateTargetUrlInput('http://127.0.0.1')).toThrow(ScannerSecurityError);
    expect(() => validateTargetUrlInput('http://169.254.169.254/latest/meta-data')).toThrow(
      ScannerSecurityError
    );
    expect(() => validateTargetUrlInput('https://example.com:22')).toThrow(ScannerSecurityError);

    expect(isPrivateOrReservedIp('127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('10.10.1.5')).toBe(true);
    expect(isPrivateOrReservedIp('172.16.5.4')).toBe(true);
    expect(isPrivateOrReservedIp('192.168.1.10')).toBe(true);
    expect(isPrivateOrReservedIp('169.254.169.254')).toBe(true);
    expect(isPrivateOrReservedIp('::1')).toBe(true);
    expect(isPrivateOrReservedIp('fc00::1')).toBe(true);
    expect(isPrivateOrReservedIp('fe80::1')).toBe(true);
    expect(isPrivateOrReservedIp('::ffff:127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('::ffff:7f00:1')).toBe(true);
    expect(isPrivateOrReservedIp('93.184.216.34')).toBe(false);
    expect(isPrivateOrReservedIp('2606:2800:220:1:248:1893:25c8:1946')).toBe(false);
  });

  it('pins resolved IP in lookup callback to prevent DNS rebinding', () => {
    const lookup = createPinnedLookup('93.184.216.34', 4);

    lookup('example.com', {}, (err, address, family) => {
      expect(err).toBeNull();
      expect(address).toBe('93.184.216.34');
      expect(family).toBe(4);
    });

    lookup('example.com', { all: true }, (err, addresses) => {
      expect(err).toBeNull();
      expect(addresses).toEqual([{ address: '93.184.216.34', family: 4 }]);
    });
  });
});
