import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className }: CardProps) {
  return (
    <section
      className={cn(
        'rounded-[4px] border border-[#E4E7EC] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition-colors dark:border-[#232733] dark:bg-[#151820] dark:shadow-none',
        className
      )}
    >
      {children}
    </section>
  );
}

export function CardHeader({ children, className }: CardProps) {
  return (
    <header
      className={cn(
        'mb-4 flex flex-col gap-1 border-b border-[#EAECF0] pb-3.5 dark:border-[#232733]',
        className
      )}
    >
      {children}
    </header>
  );
}

export function CardTitle({ children, className }: CardProps) {
  return (
    <h2
      className={cn(
        'text-[15px] font-semibold tracking-tight text-[#111827] dark:text-[#F1F3F5]',
        className
      )}
    >
      {children}
    </h2>
  );
}

export function CardDescription({ children, className }: CardProps) {
  return (
    <p className={cn('text-xs leading-relaxed text-[#6B7280] dark:text-[#9CA3AF]', className)}>
      {children}
    </p>
  );
}

export function CardContent({ children, className }: CardProps) {
  return <div className={cn('space-y-4', className)}>{children}</div>;
}
