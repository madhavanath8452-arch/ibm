// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { analyzeSecurityHeaders } from '../server/scanner/headerAnalyzer';
import { buildRiskAssessment } from '../server/scanner/riskAssessor';
import { analyzeServerInfo } from '../server/scanner/serverAnalyzer';

describe('Security header, server disclosure, and risk assessment engines', () => {
  it('detects missing headers and contextualizes CSP frame-ancestors and HTTP-only HSTS', () => {
    const httpsResult = analyzeSecurityHeaders(
      {
        'content-security-policy': "default-src 'self'; frame-ancestors 'none'",
        'x-content-type-options': 'nosniff',
      },
      'https://example.com/'
    );

    const xfoCheck = httpsResult.checks.find((c) => c.headerName === 'X-Frame-Options');
    expect(xfoCheck?.status).toBe('PASS'); // Covered by CSP frame-ancestors

    const hstsCheck = httpsResult.checks.find((c) => c.headerName === 'Strict-Transport-Security');
    expect(hstsCheck?.status).toBe('FAIL');

    const httpResult = analyzeSecurityHeaders({}, 'http://example.com/');
    const httpHsts = httpResult.checks.find((c) => c.headerName === 'Strict-Transport-Security');
    expect(httpHsts?.status).toBe('NOT_TESTED');
  });

  it('flags weak CSP unsafe-inline without inventing absent headers', () => {
    const result = analyzeSecurityHeaders(
      {
        'content-security-policy': "default-src 'self' 'unsafe-inline'",
      },
      'https://example.com/'
    );

    const cspCheck = result.checks.find((c) => c.headerName === 'Content-Security-Policy');
    expect(cspCheck?.status).toBe('WARNING');
    expect(cspCheck?.observedValue).toBe("default-src 'self' 'unsafe-inline'");
  });

  it('extracts explicit server info and reports Not detected when absent', () => {
    const disclosed = analyzeServerInfo(
      {
        server: 'nginx/1.24.0',
        'x-powered-by': 'Express',
        'content-type': 'text/html; charset=utf-8',
      },
      200,
      '<html><head><meta name="generator" content="WordPress 6.5"></head></html>',
      'https://example.com/'
    );

    expect(disclosed.serverInfo.webServer).toBe('nginx');
    expect(disclosed.serverInfo.serverVersion).toBe('1.24.0');
    expect(disclosed.serverInfo.poweredBy).toBe('Express');
    expect(disclosed.serverInfo.technologies.some((t) => t.name === 'WordPress')).toBe(true);

    const hidden = analyzeServerInfo({}, 200, '<html></html>', 'https://example.com/');
    expect(hidden.serverInfo.webServer).toBe('Not detected');
    expect(hidden.serverInfo.serverVersion).toBe('Not detected');
    expect(hidden.serverInfo.poweredBy).toBe('Not detected');
  });

  it('calculates deterministic risk score and includes methodology disclaimer', () => {
    const assessment = buildRiskAssessment([
      {
        id: '1',
        title: 'Critical Issue',
        severity: 'Critical',
        category: 'Information Exposure',
        affectedUrl: 'https://example.com/.env',
        evidence: 'HTTP 200',
        explanation: 'Exposed',
        remediation: 'Remove',
        status: 'FAIL',
      },
      {
        id: '2',
        title: 'High Issue',
        severity: 'High',
        category: 'Transport Security',
        affectedUrl: 'http://example.com',
        evidence: 'HTTP only',
        explanation: 'Plaintext',
        remediation: 'Use HTTPS',
        status: 'FAIL',
      },
      {
        id: '3',
        title: 'Medium Issue',
        severity: 'Medium',
        category: 'Security Headers',
        affectedUrl: 'https://example.com',
        evidence: 'Missing CSP',
        explanation: 'No CSP',
        remediation: 'Add CSP',
        status: 'FAIL',
      },
    ]);

    expect(assessment.score).toBe(48); // 25 + 15 + 8
    expect(assessment.rating).toBe('High');
    expect(assessment.countsBySeverity.Critical).toBe(1);
    expect(assessment.countsBySeverity.High).toBe(1);
    expect(assessment.countsBySeverity.Medium).toBe(1);
    expect(assessment.disclaimer).toContain('NOT a guarantee');
  });
});
