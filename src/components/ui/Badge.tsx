import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type BadgeVariant = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

export interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral:
    'border-[#D0D5DD] bg-[#F2F4F7] text-[#344054] dark:border-[#2C313D] dark:bg-[#1E222C] dark:text-[#CBD5E1]',
  success:
    'border-[#A6F4C5] bg-[#ECFDF3] text-[#067647] dark:border-[#1E4631] dark:bg-[#10261B] dark:text-[#6CE9A6]',
  warning:
    'border-[#FEC84B]/60 bg-[#FFFAEB] text-[#B54708] dark:border-[#4A3818] dark:bg-[#241B0D] dark:text-[#FDB022]',
  danger:
    'border-[#FDA29B]/70 bg-[#FEF3F2] text-[#B42318] dark:border-[#542225] dark:bg-[#281315] dark:text-[#F97066]',
  info: 'border-[#B2DDFF] bg-[#EFF8FF] text-[#175CD3] dark:border-[#233B66] dark:bg-[#131E33] dark:text-[#84ADFF]',
};

export function Badge({ children, variant = 'neutral', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-[3px] border px-2 py-0.5 font-mono text-[11px] font-medium tracking-tight uppercase',
        VARIANT_CLASSES[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
