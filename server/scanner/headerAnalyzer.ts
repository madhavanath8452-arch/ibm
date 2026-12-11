import type { SecurityHeaderCheck, VulnerabilityFinding } from '@shared/scanner';

export interface HeaderAnalysisOutput {
  checks: SecurityHeaderCheck[];
  findings: VulnerabilityFinding[];
}

function hasFrameAncestorsDirective(cspValue: string): boolean {
  return /\bframe-ancestors\b/i.test(cspValue);
}

export function analyzeSecurityHeaders(
  headers: Record<string, string>,
  finalUrl: string
): HeaderAnalysisOutput {
  const isHttps = finalUrl.startsWith('https://');
  const checks: SecurityHeaderCheck[] = [];
  const findings: VulnerabilityFinding[] = [];

  // 1. Content-Security-Policy (CSP)
  const csp = headers['content-security-policy'];
  if (!csp) {
    checks.push({
      headerName: 'Content-Security-Policy',
      present: false,
      observedValue: null,
      status: 'FAIL',
      whyItMatters:
        'CSP restricts which scripts, styles, frames, and network endpoints a browser may execute or load, mitigating XSS and data injection.',
      contextAndLimitations:
        'Some APIs or non-HTML endpoints rely less on CSP, and CSP can also be delivered via <meta> tags (less complete than HTTP headers).',
      remediation:
        "Define a strict Content-Security-Policy HTTP header (e.g. default-src 'self'; object-src 'none'; base-uri 'self').",
    });
    findings.push({
      id: 'header-csp-missing',
      title: 'Missing Content-Security-Policy (CSP) Header',
      severity: 'Medium',
      category: 'Security Headers',
      affectedUrl: finalUrl,
      evidence: 'HTTP response did not include a Content-Security-Policy header.',
      explanation:
        'Without CSP, browsers lack an additional defense-in-depth layer to restrict inline scripts or unauthorized third-party resource execution if an XSS flaw exists.',
      remediation:
        "Implement a Content-Security-Policy header tailored to your application assets, avoiding 'unsafe-inline' and 'unsafe-eval' where feasible.",
      status: 'FAIL',
    });
  } else {
    const weakDirectives: string[] = [];
    if (/'unsafe-inline'/i.test(csp)) weakDirectives.push("'unsafe-inline'");
    if (/'unsafe-eval'/i.test(csp)) weakDirectives.push("'unsafe-eval'");
    if (/(?:default-src|script-src)\s+[^;]*\*/i.test(csp)) weakDirectives.push('wildcard (*)');

    if (weakDirectives.length > 0) {
      checks.push({
        headerName: 'Content-Security-Policy',
        present: true,
        observedValue: csp,
        status: 'WARNING',
        whyItMatters:
          'CSP limits script execution and resource loading sources to reduce XSS impact.',
        contextAndLimitations:
          'Permissive directives weaken script isolation, though nonces/hashes can sometimes coexist with fallback keywords for legacy browsers.',
        remediation: `Review and tighten weak CSP tokens (${weakDirectives.join(', ')}) by adopting nonces or strict origin allowlists.`,
      });
      findings.push({
        id: 'header-csp-weak',
        title: 'Permissive Content-Security-Policy Directives Observed',
        severity: 'Low',
        category: 'Security Headers',
        affectedUrl: finalUrl,
        evidence: `Observed CSP includes ${weakDirectives.join(', ')}: ${csp}`,
        explanation:
          'Keywords such as unsafe-inline, unsafe-eval, or wildcard sources reduce CSP protection against cross-site scripting.',
        remediation:
          'Replace unsafe-inline/unsafe-eval with cryptographic nonces or hashes and restrict script-src to trusted origins.',
        status: 'WARNING',
      });
    } else {
      checks.push({
        headerName: 'Content-Security-Policy',
        present: true,
        observedValue: csp,
        status: 'PASS',
        whyItMatters:
          'CSP limits script execution and resource loading sources to reduce XSS impact.',
        contextAndLimitations:
          'Presence of a CSP header does not validate every directive against your application logic.',
        remediation: 'Continue maintaining least-privilege CSP rules as application assets evolve.',
      });
    }
  }

  // 2. Strict-Transport-Security (HSTS)
  const hsts = headers['strict-transport-security'];
  if (!isHttps) {
    checks.push({
      headerName: 'Strict-Transport-Security',
      present: Boolean(hsts),
      observedValue: hsts ?? null,
      status: hsts ? 'WARNING' : 'NOT_TESTED',
      whyItMatters:
        'HSTS instructs browsers to connect strictly over HTTPS and prevents SSL-stripping downgrade attacks.',
      contextAndLimitations:
        'Per RFC 6797, browsers ignore Strict-Transport-Security headers sent over plain HTTP. HSTS can only take effect on HTTPS responses.',
      remediation:
        'Serve the site over HTTPS and send Strict-Transport-Security: max-age=31536000; includeSubDomains.',
    });
  } else if (!hsts) {
    checks.push({
      headerName: 'Strict-Transport-Security',
      present: false,
      observedValue: null,
      status: 'FAIL',
      whyItMatters:
        'HSTS enforces HTTPS connections in browsers after the first visit and mitigates downgrade/SSL-stripping attacks.',
      contextAndLimitations:
        'Only activate HSTS with long max-age once all subdomains and endpoints reliably support valid HTTPS.',
      remediation:
        'Add Strict-Transport-Security: max-age=31536000; includeSubDomains to HTTPS responses.',
    });
    findings.push({
      id: 'header-hsts-missing',
      title: 'Missing Strict-Transport-Security (HSTS) Header',
      severity: 'Medium',
      category: 'Security Headers',
      affectedUrl: finalUrl,
      evidence: 'HTTPS response did not include a Strict-Transport-Security header.',
      explanation:
        'Without HSTS, initial plain HTTP requests remain susceptible to protocol downgrade interception before redirecting to HTTPS.',
      remediation:
        'Configure Strict-Transport-Security with at least max-age=15552000 (180 days) or 31536000 (1 year).',
      status: 'FAIL',
    });
  } else {
    const maxAgeMatch = /max-age=(\d+)/i.exec(hsts);
    const maxAge = maxAgeMatch?.[1] ? Number.parseInt(maxAgeMatch[1], 10) : 0;

    if (maxAge < 15_552_000) {
      checks.push({
        headerName: 'Strict-Transport-Security',
        present: true,
        observedValue: hsts,
        status: 'WARNING',
        whyItMatters: 'HSTS enforces HTTPS connections in browsers after the first visit.',
        contextAndLimitations:
          'Short max-age values are common during staged rollouts before committing to long-term enforcement.',
        remediation: 'Increase HSTS max-age to at least 15552000 (6 months) or 31536000 (1 year).',
      });
      findings.push({
        id: 'header-hsts-short-max-age',
        title: 'Short Strict-Transport-Security max-age Value',
        severity: 'Low',
        category: 'Security Headers',
        affectedUrl: finalUrl,
        evidence: `Observed Strict-Transport-Security: ${hsts}`,
        explanation: `HSTS max-age (${maxAge} seconds) is shorter than the commonly recommended 180-day minimum.`,
        remediation: 'Raise max-age to 31536000 once HTTPS stability is verified.',
        status: 'WARNING',
      });
    } else {
      checks.push({
        headerName: 'Strict-Transport-Security',
        present: true,
        observedValue: hsts,
        status: 'PASS',
        whyItMatters: 'HSTS enforces HTTPS connections in browsers after the first visit.',
        contextAndLimitations:
          'First-ever visits before browser HSTS caching still depend on HTTP-to-HTTPS redirects unless preloaded.',
        remediation: 'Maintain HSTS policy across all HTTPS endpoints.',
      });
    }
  }

  // 3. X-Content-Type-Options
  const xcto = headers['x-content-type-options'];
  if (!xcto || xcto.toLowerCase() !== 'nosniff') {
    checks.push({
      headerName: 'X-Content-Type-Options',
      present: Boolean(xcto),
      observedValue: xcto ?? null,
      status: 'FAIL',
      whyItMatters:
        'Prevents browsers from MIME-sniffing responses away from the declared Content-Type, reducing script/style injection risks.',
      contextAndLimitations:
        'Primarily protects responses serving user-uploaded or ambiguous content types alongside an accurate Content-Type header.',
      remediation: 'Set X-Content-Type-Options: nosniff on all HTTP responses.',
    });
    findings.push({
      id: 'header-xcto-missing',
      title: xcto
        ? 'Invalid X-Content-Type-Options Header Value'
        : 'Missing X-Content-Type-Options Header',
      severity: 'Low',
      category: 'Security Headers',
      affectedUrl: finalUrl,
      evidence: xcto
        ? `Observed X-Content-Type-Options: ${xcto} (expected "nosniff")`
        : 'HTTP response did not include X-Content-Type-Options: nosniff.',
      explanation:
        'Without nosniff, certain browsers may interpret non-executable files as scripts or stylesheets via MIME sniffing.',
      remediation: 'Configure the web server or proxy to send X-Content-Type-Options: nosniff.',
      status: 'FAIL',
    });
  } else {
    checks.push({
      headerName: 'X-Content-Type-Options',
      present: true,
      observedValue: xcto,
      status: 'PASS',
      whyItMatters:
        'Prevents browsers from MIME-sniffing responses away from the declared Content-Type.',
      contextAndLimitations: 'Always pair with accurate Content-Type response headers.',
      remediation: 'Maintain X-Content-Type-Options: nosniff.',
    });
  }

  // 4. X-Frame-Options (contextualized with CSP frame-ancestors)
  const xfo = headers['x-frame-options'];
  const cspCoversFraming = Boolean(csp && hasFrameAncestorsDirective(csp));
  if (!xfo) {
    if (cspCoversFraming) {
      checks.push({
        headerName: 'X-Frame-Options',
        present: false,
        observedValue: null,
        status: 'PASS',
        whyItMatters:
          'Protects pages against clickjacking by controlling whether the site may be embedded in iframes.',
        contextAndLimitations:
          'X-Frame-Options is absent, but CSP frame-ancestors is present and supersedes X-Frame-Options in modern browsers.',
        remediation:
          'Optionally add X-Frame-Options: SAMEORIGIN or DENY only if older legacy browsers must be supported.',
      });
    } else {
      checks.push({
        headerName: 'X-Frame-Options',
        present: false,
        observedValue: null,
        status: 'FAIL',
        whyItMatters:
          'Protects pages against clickjacking by controlling whether the site may be embedded in external iframes.',
        contextAndLimitations:
          'Public embeddable widgets intentionally omit framing restrictions; verify whether this endpoint is meant to be framed.',
        remediation:
          "Send X-Frame-Options: DENY (or SAMEORIGIN) and/or CSP frame-ancestors 'self'.",
      });
      findings.push({
        id: 'header-clickjacking-protection-missing',
        title: 'Missing Clickjacking Protection (X-Frame-Options / CSP frame-ancestors)',
        severity: 'Medium',
        category: 'Security Headers',
        affectedUrl: finalUrl,
        evidence:
          'Neither X-Frame-Options nor a CSP frame-ancestors directive was present in the response.',
        explanation:
          'Without framing restrictions, attackers may embed interactive pages inside invisible iframes to trick users into unintended actions (clickjacking).',
        remediation:
          "Configure X-Frame-Options: DENY (or SAMEORIGIN) and add frame-ancestors 'none' or 'self' to Content-Security-Policy.",
        status: 'FAIL',
      });
    }
  } else {
    const normalizedXfo = xfo.trim().toUpperCase();
    const validXfo = normalizedXfo === 'DENY' || normalizedXfo === 'SAMEORIGIN';
    checks.push({
      headerName: 'X-Frame-Options',
      present: true,
      observedValue: xfo,
      status: validXfo ? 'PASS' : 'WARNING',
      whyItMatters: 'Controls whether external sites may frame pages in iframes (clickjacking).',
      contextAndLimitations:
        'ALLOW-FROM is deprecated and ignored by modern browsers; prefer CSP frame-ancestors for granular rules.',
      remediation: validXfo
        ? 'Maintain X-Frame-Options alongside CSP frame-ancestors.'
        : 'Use DENY or SAMEORIGIN, or migrate to CSP frame-ancestors.',
    });
    if (!validXfo) {
      findings.push({
        id: 'header-xfo-nonstandard',
        title: 'Non-Standard or Deprecated X-Frame-Options Value',
        severity: 'Low',
        category: 'Security Headers',
        affectedUrl: finalUrl,
        evidence: `Observed X-Frame-Options: ${xfo}`,
        explanation:
          'Modern browsers only reliably enforce DENY and SAMEORIGIN; ALLOW-FROM directives are widely unsupported.',
        remediation: 'Replace with X-Frame-Options: SAMEORIGIN/DENY or CSP frame-ancestors.',
        status: 'WARNING',
      });
    }
  }

  // 5. Referrer-Policy
  const referrerPolicy = headers['referrer-policy'];
  if (!referrerPolicy) {
    checks.push({
      headerName: 'Referrer-Policy',
      present: false,
      observedValue: null,
      status: 'WARNING',
      whyItMatters:
        'Limits how much URL path and query information is shared in the Referer header when users navigate to external origins.',
      contextAndLimitations:
        'Modern browsers default to strict-origin-when-cross-origin when no header is specified, so missing headers are lower risk unless sensitive tokens appear in URLs.',
      remediation:
        'Explicitly set Referrer-Policy: strict-origin-when-cross-origin or no-referrer.',
    });
    findings.push({
      id: 'header-referrer-policy-missing',
      title: 'Missing Referrer-Policy Header',
      severity: 'Low',
      category: 'Security Headers',
      affectedUrl: finalUrl,
      evidence: 'HTTP response did not explicitly declare a Referrer-Policy header.',
      explanation:
        'Explicitly defining Referrer-Policy ensures predictable cross-origin referrer behavior across older and newer user agents.',
      remediation:
        'Add Referrer-Policy: strict-origin-when-cross-origin (or no-referrer) to HTTP responses.',
      status: 'WARNING',
    });
  } else {
    const isUnsafe = /\bunsafe-url\b/i.test(referrerPolicy);
    checks.push({
      headerName: 'Referrer-Policy',
      present: true,
      observedValue: referrerPolicy,
      status: isUnsafe ? 'WARNING' : 'PASS',
      whyItMatters:
        'Controls how much URL context is leaked in the Referer header to third-party destinations.',
      contextAndLimitations:
        'Assess alongside whether URLs contain sensitive paths, IDs, or query parameters.',
      remediation: isUnsafe
        ? 'Avoid unsafe-url; prefer strict-origin-when-cross-origin or no-referrer.'
        : 'Maintain strict Referrer-Policy.',
    });
    if (isUnsafe) {
      findings.push({
        id: 'header-referrer-policy-unsafe',
        title: 'Permissive Referrer-Policy (unsafe-url)',
        severity: 'Low',
        category: 'Security Headers',
        affectedUrl: finalUrl,
        evidence: `Observed Referrer-Policy: ${referrerPolicy}`,
        explanation:
          'unsafe-url transmits full paths and query strings in Referer headers even across insecure or third-party links.',
        remediation: 'Change Referrer-Policy to strict-origin-when-cross-origin or no-referrer.',
        status: 'WARNING',
      });
    }
  }

  // 6. Permissions-Policy
  const permissionsPolicy = headers['permissions-policy'];
  if (!permissionsPolicy) {
    checks.push({
      headerName: 'Permissions-Policy',
      present: false,
      observedValue: null,
      status: 'WARNING',
      whyItMatters:
        'Restricts browser features (camera, microphone, geolocation, payment) available to the page and embedded iframes.',
      contextAndLimitations:
        'Missing Permissions-Policy does not directly expose a vulnerability by itself; it reduces browser feature hardening.',
      remediation:
        'Add a Permissions-Policy header disabling unused browser capabilities (e.g. camera=(), microphone=(), geolocation=()).',
    });
    findings.push({
      id: 'header-permissions-policy-missing',
      title: 'Missing Permissions-Policy Header',
      severity: 'Informational',
      category: 'Security Headers',
      affectedUrl: finalUrl,
      evidence: 'HTTP response did not include a Permissions-Policy header.',
      explanation:
        'Explicitly disabling unused browser hardware and sensor APIs helps limit the impact of third-party scripts or embedded frames.',
      remediation:
        'Define a minimal Permissions-Policy header such as geolocation=(), microphone=(), camera=().',
      status: 'WARNING',
    });
  } else {
    checks.push({
      headerName: 'Permissions-Policy',
      present: true,
      observedValue: permissionsPolicy,
      status: 'PASS',
      whyItMatters: 'Restricts browser APIs available to the page and embedded subframes.',
      contextAndLimitations:
        'Review policy directives whenever new embedded integrations are added.',
      remediation: 'Keep Permissions-Policy aligned with required features only.',
    });
  }

  return { checks, findings };
}
