import { type ComponentType, type ReactNode, useEffect, useState } from 'react';
import { Menu, Moon, Shield, Sun, X } from 'lucide-react';
import { Button } from '@/components/ui';
import type { ThemeMode } from '@/lib/storage';
import { cn } from '@/lib/utils';

export interface AppNavItem<T extends string = string> {
  id: T;
  label: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
}

export interface AppShellProps<T extends string = string> {
  navItems: readonly AppNavItem<T>[];
  activeNavId: T;
  onSelectNav: (id: T) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  apiReachable: boolean;
  children: ReactNode;
}

export function AppShell<T extends string>({
  navItems,
  activeNavId,
  onSelectNav,
  theme,
  onToggleTheme,
  apiReachable,
  children,
}: AppShellProps<T>) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const activeItem = navItems.find((item) => item.id === activeNavId) ?? navItems[0];

  useEffect(() => {
    if (!mobileMenuOpen) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const handleSelect = (id: T) => {
    onSelectNav(id);
    setMobileMenuOpen(false);
  };

  const assessmentNav = navItems.slice(0, 4);
  const managementNav = navItems.slice(4);

  const renderGroup = (title: string, items: readonly AppNavItem<T>[]) => (
    <div className="space-y-0.5">
      <div className="px-3.5 pb-1.5 font-mono text-[10px] font-semibold tracking-wider text-[#6B7280] uppercase dark:text-[#6C7382]">
        {title}
      </div>
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = item.id === activeNavId;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => handleSelect(item.id)}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'flex w-full cursor-pointer items-center gap-2.5 rounded-[3px] border-l-2 px-3 py-2 text-left text-[13px] font-medium transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:outline-none',
              isActive
                ? 'border-l-[#2563EB] bg-[#EFF4FF] font-semibold text-[#111827] dark:border-l-[#4F83F1] dark:bg-[#1A1F2B] dark:text-white'
                : 'border-l-transparent text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:bg-[#171B24] dark:hover:text-[#F1F3F5]'
            )}
          >
            <Icon
              className={cn(
                'h-4 w-4 shrink-0',
                isActive
                  ? 'text-[#2563EB] dark:text-[#4F83F1]'
                  : 'text-[#6B7280] dark:text-[#6C7382]'
              )}
              aria-hidden="true"
            />
            <span className="truncate">{item.label}</span>
          </button>
        );
      })}
    </div>
  );

  const renderNavLinks = () => (
    <nav aria-label="Primary modules" className="flex-1 space-y-5 px-2.5 py-4">
      {renderGroup('Assessment', assessmentNav)}
      {managementNav.length > 0 ? renderGroup('Records & Policy', managementNav) : null}
    </nav>
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F6F8] text-[#111827] dark:bg-[#0C0D10] dark:text-[#F1F3F5]">
      {/* Slim Executive Top Header */}
      <header className="sticky top-0 z-30 flex h-13 items-center justify-between gap-4 border-b border-[#E4E7EC] bg-white px-4 sm:px-5 dark:border-[#232733] dark:bg-[#111318]">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            className="lg:hidden"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </Button>

          <button
            type="button"
            onClick={() => handleSelect(navItems[0]?.id ?? activeNavId)}
            className="flex cursor-pointer items-center gap-2.5 focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:outline-none"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-[4px] border border-[#232733] bg-[#151820] text-[#4F83F1]">
              <Shield className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="truncate text-sm font-semibold tracking-tight text-[#111827] dark:text-white">
              Cybersecurity Vulnerability Scanner
            </span>
          </button>

          <span className="hidden text-[#D0D5DD] md:inline dark:text-[#2B303C]">/</span>
          <span className="hidden font-mono text-xs text-[#6B7280] md:inline dark:text-[#9CA3AF]">
            {activeItem?.label}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <div className="hidden items-center gap-2 rounded-[3px] border border-[#E4E7EC] bg-[#F9FAFB] px-2.5 py-1 text-xs sm:inline-flex dark:border-[#232733] dark:bg-[#151820]">
            <span
              className={cn(
                'h-2 w-2 rounded-[1px]',
                apiReachable ? 'bg-[#16A34A] dark:bg-[#4ADE80]' : 'bg-[#DC2626] dark:bg-[#F87171]'
              )}
              aria-hidden="true"
            />
            <span className="font-mono text-[11px] font-medium text-[#374151] dark:text-[#D1D5DB]">
              {apiReachable ? 'Scanner API Ready' : 'API Unreachable'}
            </span>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5 text-[#FBBF24]" aria-hidden="true" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-[#374151]" aria-hidden="true" />
                <span className="hidden sm:inline">Dark</span>
              </>
            )}
          </Button>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Desktop Sidebar */}
        <aside className="hidden w-60 shrink-0 flex-col border-r border-[#E4E7EC] bg-white lg:flex dark:border-[#232733] dark:bg-[#111318]">
          {renderNavLinks()}

          <div className="m-3 rounded-[4px] border border-[#EAECF0] bg-[#F9FAFB] p-3 dark:border-[#232733] dark:bg-[#151820]">
            <p className="font-mono text-[10px] font-semibold tracking-wider text-[#6B7280] uppercase dark:text-[#9CA3AF]">
              Defensive Policy
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#4B5563] dark:text-[#9CA3AF]">
              Non-invasive HTTP/TLS checks only. Localhost &amp; private networks blocked by
              default.
            </p>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen ? (
          <div
            className="fixed inset-0 z-40 flex lg:hidden"
            role="presentation"
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                setMobileMenuOpen(false);
              }
            }}
          >
            <div className="fixed inset-0 bg-[#090B0F]/65" aria-hidden="true" />
            <aside
              aria-label="Mobile navigation"
              className="relative z-50 flex w-64 max-w-[85vw] flex-col border-r border-[#E4E7EC] bg-white shadow-lg dark:border-[#232733] dark:bg-[#111318]"
            >
              <div className="flex h-13 items-center justify-between border-b border-[#EAECF0] px-4 dark:border-[#232733]">
                <span className="text-sm font-semibold text-[#111827] dark:text-white">
                  Vulnerability Scanner
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
              {renderNavLinks()}
            </aside>
          </div>
        ) : null}

        {/* Workspace Content */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="border-b border-[#E4E7EC] bg-white/70 px-4 py-4 sm:px-6 dark:border-[#232733] dark:bg-[#111318]/60">
            <div className="mx-auto flex max-w-6xl items-baseline justify-between gap-4">
              <div>
                <h1 className="text-lg font-semibold tracking-tight text-[#111827] dark:text-white">
                  {activeItem?.label ?? 'Overview'}
                </h1>
                {activeItem?.description ? (
                  <p className="mt-0.5 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                    {activeItem.description}
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">{children}</main>

          <footer className="border-t border-[#E4E7EC] bg-white px-4 py-3 text-xs text-[#6B7280] sm:px-6 dark:border-[#232733] dark:bg-[#111318] dark:text-[#6C7382]">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
              <span>Cybersecurity Vulnerability Scanner • Authorized Assessment Console</span>
              <span className="font-mono text-[11px]">
                HTTP Headers • TLS/HTTPS • Server Disclosure • Exposure Checks
              </span>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
