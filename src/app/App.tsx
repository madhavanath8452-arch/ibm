import { useState } from 'react';
import { AppProviders, useAppErrorContext, useScanner, useTheme } from '@/app/providers';
import { APP_ROUTES, AppRouter, type AppRouteId, DEFAULT_ROUTE } from '@/app/routes';
import { AppShell } from '@/components/layout';
import { ErrorAlert } from '@/components/shared';

function ScannerWorkspace() {
  const [activeRoute, setActiveRoute] = useState<AppRouteId>(DEFAULT_ROUTE);
  const { error, clearError } = useAppErrorContext();
  const { theme, toggleTheme } = useTheme();
  const { apiReachable } = useScanner();

  return (
    <AppShell
      navItems={APP_ROUTES}
      activeNavId={activeRoute}
      onSelectNav={setActiveRoute}
      theme={theme}
      onToggleTheme={toggleTheme}
      apiReachable={apiReachable}
    >
      <div className="space-y-5">
        {error ? <ErrorAlert error={error} onDismiss={clearError} /> : null}
        <AppRouter activeRoute={activeRoute} onNavigate={setActiveRoute} />
      </div>
    </AppShell>
  );
}

export function App() {
  return (
    <AppProviders>
      <ScannerWorkspace />
    </AppProviders>
  );
}

export default App;
