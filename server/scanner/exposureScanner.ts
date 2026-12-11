import type { ExposureCheckResult, SeverityLevel, VulnerabilityFinding } from '@shared/scanner';
import { fetchSafely } from './httpClient';

export interface ExposureScanOutput {
  exposures: ExposureCheckResult[];
  findings: VulnerabilityFinding[];
}

interface SafeExposureProbe {
  id: string;
  label: string;
  targetPath: string;
  severityIfExposed: SeverityLevel;
  remediation: string;
  isExposed: (
    statusCode: number,
    contentType: string,
    bodySnippet: string
  ) => {
    exposed: boolean;
    evidence: string;
  };
}

const SAFE_EXPOSURE_PROBES: readonly SafeExposureProbe[] = [
  {
    id: 'git-head',
    label: 'Git Repository Metadata (/.git/HEAD)',
    targetPath: '/.git/HEAD',
    severityIfExposed: 'High',
    remediation: 'Block public HTTP access to /.git/ directories in web server configuration.',
    isExposed(statusCode, _contentType, body) {
      const trimmed = body.trim();
      const looksLikeGitHead =
        statusCode === 200 && (/^ref:\s+refs\//i.test(trimmed) || /^[0-9a-f]{40}$/i.test(trimmed));
      return {
        exposed: looksLikeGitHead,
        evidence: looksLikeGitHead
          ? 'HTTP 200 with Git HEAD reference signature detected at /.git/HEAD (contents not stored).'
          : `HTTP ${statusCode}; no Git HEAD metadata signature detected.`,
      };
    },
  },
  {
    id: 'env-file',
    label: 'Environment Configuration (/.env)',
    targetPath: '/.env',
    severityIfExposed: 'Critical',
    remediation:
      'Remove .env files from the web root and deny access to dotfiles at the web server/CDN level.',
    isExposed(statusCode, contentType, body) {
      const isHtml = contentType.toLowerCase().includes('text/html');
      const hasEnvKeyPattern = /^[A-Z][A-Z0-9_]{1,40}=/m.test(body);
      const exposed = statusCode === 200 && !isHtml && hasEnvKeyPattern;
      return {
        exposed,
        evidence: exposed
          ? 'HTTP 200 non-HTML response matching environment variable assignment structure detected at /.env (values redacted and not stored).'
          : `HTTP ${statusCode}; no exposed environment file signature detected.`,
      };
    },
  },
  {
    id: 'phpinfo',
    label: 'PHP Diagnostic Page (/phpinfo.php)',
    targetPath: '/phpinfo.php',
    severityIfExposed: 'Medium',
    remediation: 'Remove diagnostic phpinfo scripts from production environments.',
    isExposed(statusCode, _contentType, body) {
      const exposed = statusCode === 200 && /<title>\s*phpinfo\(\)/i.test(body);
      return {
        exposed,
        evidence: exposed
          ? 'HTTP 200 response containing phpinfo() diagnostic page title.'
          : `HTTP ${statusCode}; diagnostic page not exposed.`,
      };
    },
  },
  {
    id: 'server-status',
    label: 'Web Server Status Endpoint (/server-status)',
    targetPath: '/server-status',
    severityIfExposed: 'Medium',
    remediation: 'Restrict /server-status to internal management IPs or disable mod_status.',
    isExposed(statusCode, _contentType, body) {
      const exposed = statusCode === 200 && /Apache Server Status for|Server Version:/i.test(body);
      return {
        exposed,
        evidence: exposed
          ? 'HTTP 200 response containing Apache Server Status disclosure.'
          : `HTTP ${statusCode}; server-status endpoint not publicly exposed.`,
      };
    },
  },
  {
    id: 'security-txt',
    label: 'Vulnerability Disclosure Contact (/.well-known/security.txt)',
    targetPath: '/.well-known/security.txt',
    severityIfExposed: 'Informational',
    remediation:
      'Publishing /.well-known/security.txt (RFC 9116) helps security researchers report issues responsibly.',
    isExposed(statusCode, _contentType, body) {
      const present = statusCode === 200 && /Contact:/i.test(body);
      return {
        exposed: false,
        evidence: present
          ? 'RFC 9116 security.txt file is published at /.well-known/security.txt.'
          : `HTTP ${statusCode}; /.well-known/security.txt not present.`,
      };
    },
  },
];

export async function runExposureChecks(
  finalUrl: string,
  primaryBodyText: string,
  options: {
    timeoutMs: number;
    maxRedirects: number;
    allowPrivateTargets: boolean;
    enableProbes: boolean;
  }
): Promise<ExposureScanOutput> {
  const exposures: ExposureCheckResult[] = [];
  const findings: VulnerabilityFinding[] = [];
  const origin = new URL(finalUrl).origin;

  // Check primary response for directory listing indicator
  const hasDirectoryListing =
    /<title>\s*Index of \//i.test(primaryBodyText) ||
    /Directory listing for \//i.test(primaryBodyText);

  exposures.push({
    id: 'directory-listing',
    label: 'Directory Listing Indicator (Root Response)',
    targetPath: '/',
    checkedUrl: finalUrl,
    statusCode: 200,
    status: hasDirectoryListing ? 'FAIL' : 'PASS',
    exposed: hasDirectoryListing,
    evidence: hasDirectoryListing
      ? 'HTML directory index signature ("Index of /" or "Directory listing for /") detected in response.'
      : 'No open directory listing signature observed in primary response.',
    remediation:
      'Disable automatic directory indexing (Options -Indexes in Apache, autoindex off in Nginx).',
  });

  if (hasDirectoryListing) {
    findings.push({
      id: 'exposure-directory-listing',
      title: 'Public Directory Listing Enabled',
      severity: 'Medium',
      category: 'Information Exposure',
      affectedUrl: finalUrl,
      evidence: 'Primary HTTP response returned an auto-generated directory index page.',
      explanation:
        'Open directory listings allow visitors to browse internal files, backups, or static assets that were not intended for discovery.',
      remediation: 'Disable directory auto-indexing on the web server.',
      status: 'FAIL',
    });
  }

  if (!options.enableProbes) {
    for (const probe of SAFE_EXPOSURE_PROBES) {
      exposures.push({
        id: probe.id,
        label: probe.label,
        targetPath: probe.targetPath,
        checkedUrl: `${origin}${probe.targetPath}`,
        statusCode: null,
        status: 'NOT_TESTED',
        exposed: false,
        evidence: 'Skipped by user scan configuration (exposure path probing disabled).',
        remediation: probe.remediation,
      });
    }
    return { exposures, findings };
  }

  for (const probe of SAFE_EXPOSURE_PROBES) {
    const probeUrl = `${origin}${probe.targetPath}`;
    try {
      const response = await fetchSafely(probeUrl, {
        timeoutMs: Math.min(options.timeoutMs, 5000),
        maxRedirects: Math.min(options.maxRedirects, 2),
        maxResponseBytes: 16 * 1024, // Peek only first 16 KiB; never store secrets
        allowPrivateTargets: options.allowPrivateTargets,
        method: 'GET',
      });

      const contentType = response.headers['content-type'] ?? '';
      const evaluation = probe.isExposed(response.statusCode, contentType, response.bodyText);

      exposures.push({
        id: probe.id,
        label: probe.label,
        targetPath: probe.targetPath,
        checkedUrl: probeUrl,
        statusCode: response.statusCode,
        status: evaluation.exposed ? 'FAIL' : 'PASS',
        exposed: evaluation.exposed,
        evidence: evaluation.evidence,
        remediation: probe.remediation,
      });

      if (evaluation.exposed) {
        findings.push({
          id: `exposure-${probe.id}`,
          title: `Publicly Accessible Sensitive Indicator: ${probe.targetPath}`,
          severity: probe.severityIfExposed,
          category: 'Information Exposure',
          affectedUrl: probeUrl,
          evidence: evaluation.evidence,
          explanation:
            'Sensitive configuration or diagnostic paths were accessible over unauthenticated HTTP. Actual file contents/secrets were not stored.',
          remediation: probe.remediation,
          status: 'FAIL',
        });
      }
    } catch (error) {
      exposures.push({
        id: probe.id,
        label: probe.label,
        targetPath: probe.targetPath,
        checkedUrl: probeUrl,
        statusCode: null,
        status: 'NOT_TESTED',
        exposed: false,
        evidence: `Probe did not complete: ${error instanceof Error ? error.message : 'Request failed'}`,
        remediation: probe.remediation,
      });
    }
  }

  return { exposures, findings };
}
