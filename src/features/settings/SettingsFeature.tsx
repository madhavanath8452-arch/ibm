import { type FormEvent, useEffect, useState } from 'react';
import { Save, ShieldCheck } from 'lucide-react';
import { useTheme, useToast } from '@/app/providers';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui';
import { fetchSettings, saveSettings } from '@/lib/api';
import type { ScannerPolicyInfo, ScannerSettings } from '@/types';

export function SettingsFeature() {
  const { theme, toggleTheme } = useTheme();
  const { notify } = useToast();

  const [settings, setSettings] = useState<ScannerSettings>({
    requestTimeoutMs: 8000,
    enableExposureChecks: true,
    maxRedirects: 5,
  });
  const [policy, setPolicy] = useState<ScannerPolicyInfo | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void fetchSettings()
      .then((payload) => {
        setSettings(payload.settings);
        setPolicy(payload.policy);
      })
      .catch(() => {
        // Keep safe defaults if API offline
      });
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await saveSettings(settings);
      setSettings(result.settings);
      notify({ title: 'Scanner settings saved', tone: 'success' });
    } catch {
      notify({ title: 'Failed to save scanner settings', tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_340px]">
      <Card>
        <CardHeader>
          <CardTitle>Scanner Configuration</CardTitle>
          <CardDescription>
            Configure default HTTP/TLS assessment behavior stored in the SQLite settings table.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="settings-timeout"
                  className="block text-xs font-semibold tracking-wide text-[#374151] uppercase dark:text-[#D1D5DB]"
                >
                  Default Request Timeout (ms)
                </label>
                <input
                  id="settings-timeout"
                  type="number"
                  min={2000}
                  max={15000}
                  step={500}
                  value={settings.requestTimeoutMs}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      requestTimeoutMs: Number.parseInt(e.target.value || '8000', 10),
                    }))
                  }
                  className="h-10 w-full rounded-[4px] border border-[#D0D5DD] bg-white px-3 font-mono text-sm text-[#111827] dark:border-[#2B303C] dark:bg-[#0F1117] dark:text-[#F1F3F5]"
                />
                <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                  Bounded between 2,000 ms and 15,000 ms.
                </p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="settings-redirects"
                  className="block text-xs font-semibold tracking-wide text-[#374151] uppercase dark:text-[#D1D5DB]"
                >
                  Maximum Redirect Hops
                </label>
                <input
                  id="settings-redirects"
                  type="number"
                  min={0}
                  max={10}
                  value={settings.maxRedirects}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      maxRedirects: Number.parseInt(e.target.value || '5', 10),
                    }))
                  }
                  className="h-10 w-full rounded-[4px] border border-[#D0D5DD] bg-white px-3 font-mono text-sm text-[#111827] dark:border-[#2B303C] dark:bg-[#0F1117] dark:text-[#F1F3F5]"
                />
                <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                  Every redirect is revalidated against SSRF rules (0–10).
                </p>
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[#374151] dark:text-[#D1D5DB]">
              <input
                type="checkbox"
                checked={settings.enableExposureChecks}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, enableExposureChecks: e.target.checked }))
                }
                className="h-4 w-4 accent-[#2563EB] dark:accent-[#4F83F1]"
              />
              Enable non-invasive public exposure path probes (/.git/HEAD, /.env, /security.txt,
              etc.)
            </label>

            <div className="flex items-center justify-between border-t border-[#EAECF0] pt-4 dark:border-[#232733]">
              <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                Interface Theme: <strong className="uppercase">{theme}</strong>
              </div>
              <Button variant="secondary" size="sm" onClick={toggleTheme}>
                Toggle Light / Dark Mode
              </Button>
            </div>

            <Button type="submit" variant="primary" disabled={saving}>
              <Save className="h-4 w-4" aria-hidden="true" />
              {saving ? 'Saving...' : 'Save Settings'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="p-0">
        <div className="border-b border-[#EAECF0] bg-[#F9FAFB] px-4 py-3 dark:border-[#232733] dark:bg-[#111318]">
          <h2 className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-wider text-[#374151] uppercase dark:text-[#E5E7EB]">
            <ShieldCheck
              className="h-4 w-4 text-[#2563EB] dark:text-[#4F83F1]"
              aria-hidden="true"
            />
            Server Security Policy
          </h2>
        </div>
        <div className="divide-y divide-[#EAECF0] px-4 text-xs dark:divide-[#232733]">
          <div className="flex items-center justify-between py-3">
            <span className="text-[#4B5563] dark:text-[#9CA3AF]">Private/Localhost Targets</span>
            <Badge variant={policy?.allowPrivateTargets ? 'warning' : 'success'}>
              {policy?.allowPrivateTargets ? 'Allowed (Env)' : 'Blocked'}
            </Badge>
          </div>
          <div className="flex items-center justify-between py-3">
            <span className="text-[#4B5563] dark:text-[#9CA3AF]">Scan Rate Limit</span>
            <span className="font-mono tabular-nums">
              {policy
                ? `${policy.rateLimitMaxScans} / ${Math.round(policy.rateLimitWindowMs / 1000)}s`
                : '12 / 60s'}
            </span>
          </div>
          <div className="flex items-center justify-between py-3">
            <span className="text-[#4B5563] dark:text-[#9CA3AF]">Max Concurrent Scans</span>
            <span className="font-mono tabular-nums">{policy?.maxConcurrentScans ?? 3}</span>
          </div>
          <div className="flex items-center justify-between py-3">
            <span className="text-[#4B5563] dark:text-[#9CA3AF]">Response Size Cap</span>
            <span className="font-mono tabular-nums">
              {policy ? `${Math.round(policy.maxResponseBytes / 1024)} KiB` : '512 KiB'}
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
}
