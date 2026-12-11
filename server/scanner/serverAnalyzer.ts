import type {
  ServerInfoResult,
  ServerTechnologyEvidence,
  VulnerabilityFinding,
} from '@shared/scanner';

export interface ServerAnalysisOutput {
  serverInfo: ServerInfoResult;
  findings: VulnerabilityFinding[];
}

function parseNameAndVersion(rawValue: string): { name: string; version: string | null } {
  const token = rawValue.trim().split(/\s+/)[0] ?? rawValue.trim();
  const slashIdx = token.indexOf('/');
  if (slashIdx > 0) {
    return {
      name: token.slice(0, slashIdx),
      version: token.slice(slashIdx + 1) || null,
    };
  }
  return { name: token, version: null };
}

export function analyzeServerInfo(
  headers: Record<string, string>,
  statusCode: number,
  bodyText: string,
  finalUrl: string
): ServerAnalysisOutput {
  const findings: VulnerabilityFinding[] = [];
  const technologies: ServerTechnologyEvidence[] = [];
  const disclosedHeaders: Array<{ name: string; value: string }> = [];

  const serverHeader = headers['server'];
  const poweredByHeader = headers['x-powered-by'];
  const aspNetHeader = headers['x-aspnet-version'];
  const generatorHeader = headers['x-generator'];

  let webServer = 'Not detected';
  let serverVersion = 'Not detected';
  let poweredBy = 'Not detected';

  if (serverHeader) {
    const parsed = parseNameAndVersion(serverHeader);
    webServer = parsed.name;
    serverVersion = parsed.version ?? 'Not detected';
    disclosedHeaders.push({ name: 'Server', value: serverHeader });
    technologies.push({
      category: 'Web Server / Proxy',
      name: parsed.name,
      version: parsed.version,
      evidenceHeader: `Server: ${serverHeader}`,
    });

    if (parsed.version) {
      findings.push({
        id: 'server-version-disclosed',
        title: 'Web Server Version Disclosed in HTTP Response',
        severity: 'Low',
        category: 'Server Disclosure',
        affectedUrl: finalUrl,
        evidence: `Server: ${serverHeader}`,
        explanation:
          'Exposing exact server product and version strings provides reconnaissance detail. Version disclosure alone does not confirm an unpatched CVE.',
        remediation:
          'Configure the web server to omit version tokens (e.g., server_tokens off in Nginx or ServerTokens Prod in Apache).',
        status: 'WARNING',
      });
    }
  }

  if (poweredByHeader) {
    const parsed = parseNameAndVersion(poweredByHeader);
    poweredBy = poweredByHeader;
    disclosedHeaders.push({ name: 'X-Powered-By', value: poweredByHeader });
    technologies.push({
      category: 'Runtime / Framework',
      name: parsed.name,
      version: parsed.version,
      evidenceHeader: `X-Powered-By: ${poweredByHeader}`,
    });

    findings.push({
      id: 'server-x-powered-by-disclosed',
      title: 'Framework / Runtime Disclosed via X-Powered-By Header',
      severity: 'Low',
      category: 'Server Disclosure',
      affectedUrl: finalUrl,
      evidence: `X-Powered-By: ${poweredByHeader}`,
      explanation:
        'The X-Powered-By header advertises backend framework or language runtime details unnecessarily.',
      remediation:
        'Remove or disable the X-Powered-By header in application or reverse-proxy configuration.',
      status: 'WARNING',
    });
  }

  if (aspNetHeader) {
    disclosedHeaders.push({ name: 'X-AspNet-Version', value: aspNetHeader });
    technologies.push({
      category: 'Framework',
      name: 'ASP.NET',
      version: aspNetHeader,
      evidenceHeader: `X-AspNet-Version: ${aspNetHeader}`,
    });
  }

  if (generatorHeader) {
    const parsed = parseNameAndVersion(generatorHeader);
    disclosedHeaders.push({ name: 'X-Generator', value: generatorHeader });
    technologies.push({
      category: 'Generator',
      name: parsed.name,
      version: parsed.version,
      evidenceHeader: `X-Generator: ${generatorHeader}`,
    });
  }

  const contentType = headers['content-type'] ?? null;
  if (contentType && contentType.toLowerCase().includes('text/html')) {
    const metaMatch =
      /<meta\s+[^>]*name=["']generator["'][^>]*content=["']([^"']{1,120})["'][^>]*>/i.exec(
        bodyText.slice(0, 16_384)
      );
    if (metaMatch?.[1]) {
      const parsed = parseNameAndVersion(metaMatch[1]);
      technologies.push({
        category: 'CMS / Generator Meta',
        name: parsed.name,
        version: parsed.version,
        evidenceHeader: `<meta name="generator" content="${metaMatch[1]}">`,
      });
    }
  }

  return {
    serverInfo: {
      webServer,
      serverVersion,
      poweredBy,
      statusCode,
      contentType,
      technologies,
      disclosedHeaders,
      note: 'Only technologies explicitly identified from HTTP response headers or HTML generator metadata are reported. Missing values are marked "Not detected" rather than guessed.',
    },
    findings,
  };
}
