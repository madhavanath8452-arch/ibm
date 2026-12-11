import { type FormEvent, useEffect, useState } from 'react';
import { AlertTriangle, Play, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useScanner, useToast } from '@/app/providers';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ProgressBar,
} from '@/components/ui';
import { fetchSettings, validateClientUrlInput } from '@/lib/api';
import { normalizeError } from '@/lib/utils';

export interface NewScanFeatureProps {
  onScanCompleteNavigate: () => void;
}

export function NewScanFeature({ onScanCompleteNavigate }: NewScanFeatureProps) {
  const { activeScan, isScanning, runScan } = useScanner();
  const { notify } = useToast();

  const [targetUrl, setTargetUrl] = useState('');
  const [authorizationConfirmed, setAuthorizationConfirmed] = useState(false);
  const [enableExposureChecks, setEnableExposureChecks] = useState(true);
  const [requestTimeoutMs, setRequestTimeoutMs] = useState(8000);
  const [formError, setFormError] = useState<string | null>(null);
  const [allowPrivateTargets, setAllowPrivateTargets] = useState(false);

  useEffect(() => {
    void fetchSettings()
      .then((payload) => {
        setEnableExposureChecks(payload.settings.enableExposureChecks);
        setRequestTimeoutMs(payload.settings.requestTimeoutMs);
        setAllowPrivateTargets(payload.policy.allowPrivateTargets);
      })
      .catch(() => {
        // Default state already initialized cleanly
      });
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const urlValidationError = validateClientUrlInput(targetUrl);
    if (urlValidationError) {
      setFormError(urlValidationError);
      return;
    }

    if (!authorizationConfirmed) {
      setFormError(
        'Confirm that you own or have explicit authorization to scan this website before starting.'
      );
      return;
    }

    try {
      const completed = await runScan({
        url: targetUrl.trim(),
        authorizationConfirmed: true,
        settings: {
          enableExposureChecks,
          requestTimeoutMs,
        },
      });

      if (completed.status === 'completed') {
        onScanCompleteNavigate();
      } else if (completed.errorMessage) {
        setFormError(completed.errorMessage);
      }
    } catch (error) {
      const normalized = normalizeError(error, 'API_ERROR');
      setFormError(normalized.userMessage);
      notify({
        title: 'Scan request rejected',
        description: normalized.userMessage,
        tone: 'error',
      });
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_320px]">
      <Card>
        <CardHeader>
          <CardTitle>Launch Security Assessment</CardTitle>
          <CardDescription>
            Enter an HTTP or HTTPS website URL to perform non-invasive header, TLS, server
            disclosure, and public exposure checks.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5" noValidate>
            <div className="space-y-1.5">
              <label
                htmlFor="scan-target-url"
                className="block text-xs font-semibold tracking-wide text-[#374151] uppercase dark:text-[#D1D5DB]"
              >
                Target Website URL
              </label>
              <input
                id="scan-target-url"
                type="url"
                value={targetUrl}
                disabled={isScanning}
                onChange={(event) => {
                  setTargetUrl(event.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="https://example.com"
                className="h-10 w-full rounded-[4px] border border-[#D0D5DD] bg-white px-3 font-mono text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB] focus:outline-none disabled:opacity-60 dark:border-[#2B303C] dark:bg-[#0F1117] dark:text-[#F1F3F5] dark:placeholder:text-[#6B7280] dark:focus:border-[#4F83F1] dark:focus:ring-[#4F83F1]"
              />
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                Only HTTP and HTTPS protocols are permitted.{' '}
                {allowPrivateTargets
                  ? 'Private targets are currently enabled by server environment configuration.'
                  : 'Localhost, private RFC 1918 networks, and metadata IPs are blocked.'}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="scan-timeout-ms"
                  className="block text-xs font-semibold tracking-wide text-[#374151] uppercase dark:text-[#D1D5DB]"
                >
                  Request Timeout (ms)
                </label>
                <input
                  id="scan-timeout-ms"
                  type="number"
                  min={2000}
                  max={15000}
                  step={500}
                  disabled={isScanning}
                  value={requestTimeoutMs}
                  onChange={(event) =>
                    setRequestTimeoutMs(Number.parseInt(event.target.value || '8000', 10))
                  }
                  className="h-10 w-full rounded-[4px] border border-[#D0D5DD] bg-white px-3 font-mono text-sm text-[#111827] focus:border-[#2563EB] focus:ring-1 focus:ring-[#2563EB] focus:outline-none dark:border-[#2B303C] dark:bg-[#0F1117] dark:text-[#F1F3F5] dark:focus:border-[#4F83F1] dark:focus:ring-[#4F83F1]"
                />
              </div>

              <div className="flex items-end pb-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[#374151] dark:text-[#D1D5DB]">
                  <input
                    type="checkbox"
                    checked={enableExposureChecks}
                    disabled={isScanning}
                    onChange={(event) => setEnableExposureChecks(event.target.checked)}
                    className="h-4 w-4 accent-[#2563EB] dark:accent-[#4F83F1]"
                  />
                  Include safe exposure path probes
                </label>
              </div>
            </div>

            <div className="rounded-[4px] border border-[#E4E7EC] bg-[#F9FAFB] p-3.5 dark:border-[#232733] dark:bg-[#0F1117]">
              <label className="flex cursor-pointer items-start gap-2.5 text-sm leading-relaxed text-[#374151] dark:text-[#D1D5DB]">
                <input
                  id="scan-authorization-checkbox"
                  type="checkbox"
                  checked={authorizationConfirmed}
                  disabled={isScanning}
                  onChange={(event) => {
                    setAuthorizationConfirmed(event.target.checked);
                    if (formError) setFormError(null);
                  }}
                  className="mt-1 h-4 w-4 shrink-0 accent-[#2563EB] dark:accent-[#4F83F1]"
                />
                <span>
                  I confirm that I own this website or have explicit authorization from its owner to
                  perform automated, non-invasive HTTP and TLS security checks.
                </span>
              </label>
            </div>

            {formError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-[4px] border border-[#FDA29B] bg-[#FEF3F2] px-3.5 py-2.5 text-sm text-[#B42318] dark:border-[#542225] dark:bg-[#281315] dark:text-[#FCA5A5]"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            ) : null}

            {isScanning && activeScan ? (
              <ProgressBar
                label={`Scanning ${activeScan.normalizedUrl}: ${activeScan.currentPhase}`}
                percentage={activeScan.progressPercent}
              />
            ) : null}

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" variant="primary" disabled={isScanning}>
                <Play className="h-4 w-4" aria-hidden="true" />
                {isScanning ? 'Assessment In Progress...' : 'Start Security Scan'}
              </Button>

              {activeScan && activeScan.status === 'completed' ? (
                <Button variant="secondary" onClick={onScanCompleteNavigate}>
                  View Latest Results
                </Button>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      <aside className="space-y-6">
        <Card className="p-0">
          <div className="border-b border-[#EAECF0] bg-[#F9FAFB] px-4 py-3 dark:border-[#232733] dark:bg-[#111318]">
            <h2 className="font-mono text-[11px] font-semibold tracking-wider text-[#374151] uppercase dark:text-[#E5E7EB]">
              Safeguards Enforced
            </h2>
          </div>
          <div className="space-y-3 p-4 text-xs leading-relaxed text-[#4B5563] dark:text-[#9CA3AF]">
            <div className="flex items-start gap-2.5">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A] dark:text-[#4ADE80]"
                aria-hidden="true"
              />
              <span>
                DNS resolution and IP validation run before socket connection to prevent SSRF and
                DNS rebinding.
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A] dark:text-[#4ADE80]"
                aria-hidden="true"
              />
              <span>Every HTTP redirect hop is revalidated before following.</span>
            </div>
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706] dark:text-[#FBBF24]"
                aria-hidden="true"
              />
              <span>
                Does not run brute-force, authentication bypass, exploit payloads, or
                denial-of-service tests.
              </span>
            </div>
          </div>
        </Card>
      </aside>
    </div>
  );
}
