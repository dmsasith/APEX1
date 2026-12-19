import React, { useId } from 'react';
import { LucideIcon } from 'lucide-react';

export type SplitButtonTone =
  | 'amber'
  | 'emerald'
  | 'purple'
  | 'lime'
  | 'indigo'
  | 'coral'
  | 'sky'
  | 'magenta'
  | 'slate'
  | 'ice';

interface SplitActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: SplitButtonTone;
  icon: LucideIcon;
  size?: 'md' | 'lg';
  iconClassName?: string;
}

export const SplitActionButton: React.FC<SplitActionButtonProps> = ({
  tone = 'emerald',
  icon: Icon,
  size = 'md',
  iconClassName = '',
  className = '',
  children,
  type = 'button',
  ...rest
}) => {
  const gradId = useId();
  const sizeClass = size === 'lg' ? 'split-pill-lg' : '';
  const iconDim = size === 'lg' ? 'w-3.5 h-3.5' : 'w-3 h-3';
  const isIce = tone === 'ice';

  return (
    <button
      type={type}
      className={`no-glass-btn split-pill-btn split-pill-${tone} ${sizeClass} ${className}`.trim()}
      {...rest}
    >
      <span className="split-pill-tri" aria-hidden="true">
        <svg className="split-pill-tri-svg" viewBox="0 0 44 40" fill="none">
          <defs>
            {isIce ? (
              <linearGradient id={gradId} x1="4" y1="3" x2="38" y2="37" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#34d399" />
                <stop offset="55%" stopColor="#10b981" />
                <stop offset="100%" stopColor="#059669" />
              </linearGradient>
            ) : (
              <linearGradient id={gradId} x1="4" y1="3" x2="38" y2="37" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="58%" stopColor="#f8fafc" />
                <stop offset="100%" stopColor="#dce3ee" />
              </linearGradient>
            )}
          </defs>
          <path
            d="M 5 9.8 Q 5 2.8 11.3 5.7 L 36.4 17.2 Q 42 20 36.4 22.8 L 11.3 34.3 Q 5 37.2 5 30.2 Z"
            fill={`url(#${gradId})`}
            stroke={isIce ? 'rgba(255,255,255,0.65)' : '#ffffff'}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
        <span className="split-pill-tri-icon">
          <Icon className={`${iconDim} stroke-[2.45] ${iconClassName}`.trim()} />
        </span>
      </span>
      <span className="split-pill-bar">
        <span className="split-pill-label">{children}</span>
      </span>
    </button>
  );
};
