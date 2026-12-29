import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  primaryLabel: string;
  secondaryLabel?: string;
  tertiaryLabel?: string;
  dangerPrimary?: boolean;
  dangerSecondary?: boolean;
  onPrimary: () => void;
  onSecondary?: () => void;
  onClose: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  description,
  primaryLabel,
  secondaryLabel,
  tertiaryLabel = '取消',
  dangerPrimary = false,
  dangerSecondary = false,
  onPrimary,
  onSecondary,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl p-6 animate-pop border"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          boxShadow: '0 20px 45px rgba(0, 0, 0, 0.18)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <h3
            id="confirm-modal-title"
            className="text-lg font-semibold leading-snug font-display"
            style={{ color: 'var(--text-ink)' }}
          >
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="min-h-[36px] min-w-[36px] -mr-2 -mt-2 flex items-center justify-center rounded-lg transition-colors cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p
          className="mt-2.5 text-sm leading-relaxed"
          style={{ color: 'var(--text-muted)' }}
        >
          {description}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onPrimary}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: dangerPrimary ? 'var(--danger)' : 'var(--accent)',
              color: '#FFFFFF',
            }}
          >
            {primaryLabel}
          </button>

          {secondaryLabel && onSecondary && (
            <button
              type="button"
              onClick={onSecondary}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium border transition-colors cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: dangerSecondary ? 'var(--danger)' : 'var(--border-hairline)',
                color: dangerSecondary ? 'var(--danger)' : 'var(--text-ink)',
              }}
            >
              {secondaryLabel}
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[40px] px-4 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
            style={{ color: 'var(--text-muted)' }}
          >
            {tertiaryLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
