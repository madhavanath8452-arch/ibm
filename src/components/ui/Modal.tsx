import { type ReactNode, useEffect, useId } from 'react';
import { X } from 'lucide-react';
import { Button } from './Button';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function Modal({ isOpen, onClose, title, description, children, footer }: ModalProps) {
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090B0F]/70 p-4"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className="w-full max-w-md rounded-[4px] border border-[#D0D5DD] bg-white p-5 shadow-lg dark:border-[#2C313D] dark:bg-[#151820]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#EAECF0] pb-3.5 dark:border-[#232733]">
          <div>
            <h3 id={titleId} className="text-base font-semibold text-[#111827] dark:text-[#F1F3F5]">
              {title}
            </h3>
            {description ? (
              <p
                id={descriptionId}
                className="mt-1 text-xs leading-relaxed text-[#6B7280] dark:text-[#9CA3AF]"
              >
                {description}
              </p>
            ) : null}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label="Close dialog"
            className="h-7 w-7 p-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="mt-4 text-sm text-[#374151] dark:text-[#D1D5DB]">{children}</div>

        {footer ? (
          <div className="mt-5 flex justify-end gap-2 border-t border-[#EAECF0] pt-3.5 dark:border-[#232733]">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
