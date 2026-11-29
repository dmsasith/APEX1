import React from 'react';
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
  const sizeClass = size === 'lg' ? 'split-pill-lg' : '';
  const iconDim = size === 'lg' ? 'w-3.5 h-3.5' : 'w-3 h-3';

  return (
    <button
      type={type}
      className={`split-pill-btn split-pill-${tone} ${sizeClass} ${className}`.trim()}
      {...rest}
    >
      <span className="split-pill-label">{children}</span>
      <span className="split-pill-cap" aria-hidden="true">
        <span className="split-pill-ring">
          <Icon className={`${iconDim} stroke-[2.5] ${iconClassName}`.trim()} />
        </span>
      </span>
    </button>
  );
};
