import {
  type RiskAssessmentSummary,
  SEVERITY_ORDER,
  SEVERITY_WEIGHTS,
  type SeverityLevel,
  type VulnerabilityFinding,
} from '@shared/scanner';
import { computeSeverityRating } from '../db/database';

export function buildRiskAssessment(
  findings: readonly VulnerabilityFinding[]
): RiskAssessmentSummary {
  const countsBySeverity: Record<SeverityLevel, number> = {
    Critical: 0,
    High: 0,
    Medium: 0,
    Low: 0,
    Informational: 0,
  };

  let rawScore = 0;

  for (const finding of findings) {
    countsBySeverity[finding.severity] += 1;
    rawScore += SEVERITY_WEIGHTS[finding.severity];
  }

  const score = Math.min(100, rawScore);
  const rating = computeSeverityRating(score);

  return {
    score,
    rating,
    totalFindings: findings.length,
    countsBySeverity,
    methodologyDescription:
      'Weighted sum of verified findings capped at 100: Critical (+25), High (+15), Medium (+8), Low (+3), Informational (+0). Rating tiers: 70–100 Critical, 45–69 High, 20–44 Medium, 1–19 Low, 0 Informational.',
    disclaimer:
      'This score is an application-defined assessment based strictly on non-invasive HTTP header, TLS handshake, server disclosure, and public path checks. It is NOT a guarantee that a website is secure or free of other vulnerabilities.',
  };
}

export function sortFindingsBySeverity(
  findings: readonly VulnerabilityFinding[]
): VulnerabilityFinding[] {
  const rank = new Map<SeverityLevel, number>(SEVERITY_ORDER.map((sev, idx) => [sev, idx]));
  return [...findings].sort((a, b) => (rank.get(a.severity) ?? 99) - (rank.get(b.severity) ?? 99));
}
