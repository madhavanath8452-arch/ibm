export type SeverityLevel = 'Critical' | 'High' | 'Medium' | 'Low' | 'Informational';

export type CheckStatus = 'PASS' | 'FAIL' | 'WARNING' | 'NOT_TESTED';

export type ScanExecutionStatus = 'queued' | 'running' | 'completed' | 'failed';

export type FindingCategory =
  | 'Transport Security'
  | 'Security Headers'
  | 'Information Exposure'
  | 'Server Disclosure'
  | 'Availability';

export interface RedirectHop {
  statusCode: number;
  fromUrl: string;
  toUrl: string;
}

export interface ReachabilityResult {
  reachable: boolean;
  requestedUrl: string;
  finalUrl: string | null;
  statusCode: number | null;
  responseTimeMs: number | null;
  resolvedIps: string[];
  redirectChain: RedirectHop[];
  errorMessage?: string;
}

export interface SecurityHeaderCheck {
  headerName: string;
  present: boolean;
  observedValue: string | null;
  status: CheckStatus;
  whyItMatters: string;
  contextAndLimitations: string;
  remediation: string;
}

export interface TlsInspectionResult {
  httpsSupported: boolean;
  tlsConnected: boolean;
  protocolVersion: string | null;
  certificateValid: boolean | null;
  authorizationError: string | null;
  validFrom: string | null;
  validTo: string | null;
  daysUntilExpiry: number | null;
  issuer: string | null;
  subject: string | null;
  hostnameMatch: boolean | null;
  status: CheckStatus;
  limitationNote: string;
}

export interface ExposureCheckResult {
  id: string;
  label: string;
  targetPath: string;
  checkedUrl: string;
  statusCode: number | null;
  status: CheckStatus;
  exposed: boolean;
  evidence: string;
  remediation: string;
}

export interface ServerTechnologyEvidence {
  category: string;
  name: string;
  version: string | null;
  evidenceHeader: string;
}

export interface ServerInfoResult {
  webServer: string;
  serverVersion: string;
  poweredBy: string;
  statusCode: number | null;
  contentType: string | null;
  technologies: ServerTechnologyEvidence[];
  disclosedHeaders: Array<{ name: string; value: string }>;
  note: string;
}

export interface VulnerabilityFinding {
  id: string;
  title: string;
  severity: SeverityLevel;
  category: FindingCategory;
  affectedUrl: string;
  evidence: string;
  explanation: string;
  remediation: string;
  status: Exclude<CheckStatus, 'PASS'>;
}

export interface RiskAssessmentSummary {
  score: number;
  rating: SeverityLevel;
  methodologyDescription: string;
  disclaimer: string;
  countsBySeverity: Record<SeverityLevel, number>;
  totalFindings: number;
}

export interface ScanReport {
  id: string;
  targetUrl: string;
  normalizedUrl: string;
  authorizationConfirmed: boolean;
  status: ScanExecutionStatus;
  progressPercent: number;
  currentPhase: string;
  startedAt: string;
  completedAt: string | null;
  durationMs: number | null;
  reachability: ReachabilityResult | null;
  headers: SecurityHeaderCheck[];
  tls: TlsInspectionResult | null;
  exposures: ExposureCheckResult[];
  serverInfo: ServerInfoResult | null;
  findings: VulnerabilityFinding[];
  riskAssessment: RiskAssessmentSummary | null;
  limitations: string[];
  errorMessage?: string;
}

export interface ScanSummary {
  id: string;
  targetUrl: string;
  normalizedUrl: string;
  status: ScanExecutionStatus;
  startedAt: string;
  completedAt: string | null;
  durationMs: number | null;
  riskScore: number | null;
  riskRating: SeverityLevel | null;
  totalFindings: number;
  criticalAndHighCount: number;
  errorMessage?: string;
}

export interface OverviewMetrics {
  totalCompletedScans: number;
  totalFailedScans: number;
  vulnerabilitiesDetected: number;
  criticalAndHighFindings: number;
  latestScan: ScanSummary | null;
  recentScans: ScanSummary[];
}

export interface ScannerSettings {
  requestTimeoutMs: number;
  enableExposureChecks: boolean;
  maxRedirects: number;
}

export interface ScannerPolicyInfo {
  allowPrivateTargets: boolean;
  rateLimitWindowMs: number;
  rateLimitMaxScans: number;
  maxConcurrentScans: number;
  maxResponseBytes: number;
}

export interface SettingsPayload {
  settings: ScannerSettings;
  policy: ScannerPolicyInfo;
}

export const SEVERITY_WEIGHTS: Record<SeverityLevel, number> = {
  Critical: 25,
  High: 15,
  Medium: 8,
  Low: 3,
  Informational: 0,
};

export const SEVERITY_ORDER: readonly SeverityLevel[] = [
  'Critical',
  'High',
  'Medium',
  'Low',
  'Informational',
] as const;
