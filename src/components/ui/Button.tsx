import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'border border-[#1D4ED8] bg-[#2563EB] text-white hover:bg-[#1D4ED8] focus-visible:ring-[#2563EB] dark:border-[#3B6FD8] dark:bg-[#3B6FD8] dark:text-white dark:hover:bg-[#315EC0] font-medium',
  secondary:
    'border border-[#D0D5DD] bg-white text-[#111827] hover:bg-[#F9FAFB] focus-visible:ring-[#2563EB] dark:border-[#2B303C] dark:bg-[#1A1E28] dark:text-[#E5E7EB] dark:hover:bg-[#222734]',
  danger:
    'border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2] focus-visible:ring-[#DC2626] dark:border-[#5C2629] dark:bg-[#2A1416] dark:text-[#FCA5A5] dark:hover:bg-[#381A1D]',
  ghost:
    'border border-transparent text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827] focus-visible:ring-[#2563EB] dark:text-[#9CA3AF] dark:hover:bg-[#1E222D] dark:hover:text-[#F1F3F5]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-2.5 py-1.5 text-xs',
  md: 'px-3.5 py-2 text-sm',
};

export function Button({
  children,
  variant = 'secondary',
  size = 'md',
  type = 'button',
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[4px] font-medium transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F6F8] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:ring-offset-[#0C0D10]',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
