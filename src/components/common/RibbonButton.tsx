import React from 'react';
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
  const classes = [
    'no-glass-btn',
    'ribbon-tag-btn',
    `ribbon-tone-${tone}`,
    size === 'sm' ? 'ribbon-size-sm' : '',
    surface === 'header' ? 'ribbon-header' : '',
    !active ? 'ribbon-inactive' : '',
    iconOnly ? 'ribbon-icon-only' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const iconSize = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';

  const content = (
    <>
      {!iconOnly && (
        <span className="ribbon-diag-body">
          {!active && (
            <span className="ribbon-diag-grip" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          )}
          {children !== undefined && children !== null && (
            <span className="ribbon-tag-label">{children}</span>
          )}
          {badge !== undefined && badge !== null && (
            <span className="ribbon-tag-badge">{badge}</span>
          )}
        </span>
      )}
      {Icon && (
        <span className="ribbon-diag-wing" aria-hidden="true">
          <Icon
            className={`${iconSize} stroke-[2.35] shrink-0 ${
              iconFill ? 'fill-current' : ''
            }`.trim()}
          />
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
