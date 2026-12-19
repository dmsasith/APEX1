import React, { useId } from 'react';
import { LucideIcon } from 'lucide-react';

export type RibbonTone =
  | 'theme'
  | 'emerald'
  | 'teal'
  | 'sky'
  | 'indigo'
  | 'amber'
  | 'orange'
  | 'rose'
  | 'purple'
  | 'slate';

export interface RibbonButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: RibbonTone;
  icon?: LucideIcon;
  active?: boolean;
  surface?: 'section' | 'header';
  size?: 'sm' | 'md';
  badge?: React.ReactNode;
  iconFill?: boolean;
  iconOnly?: boolean;
  asDiv?: boolean;
}

export const RibbonButton: React.FC<RibbonButtonProps> = ({
  tone = 'theme',
  icon: Icon,
  active = true,
  surface = 'section',
  size = 'md',
  badge,
  iconFill = false,
  iconOnly = false,
  asDiv = false,
  className = '',
  children,
  type = 'button',
  ...rest
}) => {
  const gradId = useId();
  const hasIcon = Boolean(Icon);

  const classes = [
    'no-glass-btn',
    'ribbon-tag-btn',
    `ribbon-tone-${tone}`,
    size === 'sm' ? 'ribbon-size-sm' : '',
    surface === 'header' ? 'ribbon-header' : '',
    !active ? 'ribbon-inactive' : '',
    iconOnly ? 'ribbon-icon-only' : '',
    !hasIcon ? 'ribbon-no-icon' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const iconSize = size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5';

  const content = (
    <>
      {Icon && (
        <span className="ribbon-tri-cap" aria-hidden="true">
          <svg className="ribbon-tri-svg" viewBox="0 0 46 38" fill="none">
            <defs>
              <linearGradient id={gradId} x1="6" y1="3" x2="36" y2="35" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="60%" stopColor="#f8fafc" />
                <stop offset="100%" stopColor="#dce3ee" />
              </linearGradient>
            </defs>
            <path
              d="M 10.5 4 L 35.5 4 Q 42.5 4 39.1 10.1 L 26.6 32.2 Q 23 38.2 19.4 32.2 L 6.9 10.1 Q 3.5 4 10.5 4 Z"
              fill={`url(#${gradId})`}
              stroke="#ffffff"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
          <span className="ribbon-tri-icon">
            <Icon
              className={`${iconSize} stroke-[2.4] shrink-0 ${
                iconFill ? 'fill-current' : ''
              }`.trim()}
            />
          </span>
        </span>
      )}
      {!iconOnly && (
        <span className="ribbon-pill-bar">
          {children !== undefined && children !== null && (
            <span className="ribbon-tag-label">{children}</span>
          )}
          {badge !== undefined && badge !== null && (
            <span className="ribbon-tag-badge">{badge}</span>
          )}
        </span>
      )}
    </>
  );

  if (asDiv) {
    return (
      <div
        className={`${classes} cursor-default`.trim()}
        title={rest.title}
        aria-label={rest['aria-label']}
      >
        {content}
      </div>
    );
  }

  return (
    <button
      type={type}
      aria-pressed={surface === 'section' ? active : undefined}
      className={classes}
      {...rest}
    >
      {content}
    </button>
  );
};
