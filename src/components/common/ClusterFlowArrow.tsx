import React, { useId } from 'react';

export type ClusterArrowColor =
  | 'emerald'
  | 'indigo'
  | 'violet'
  | 'amber'
  | 'sky'
  | 'rose';

const ARROW_GRADIENTS: Record<
  ClusterArrowColor,
  { from: string; via: string; to: string }
> = {
  emerald: { from: '#34d399', via: '#10b981', to: '#047857' },
  indigo: { from: '#818cf8', via: '#6366f1', to: '#3730a3' },
  violet: { from: '#c084fc', via: '#9333ea', to: '#6b21a8' },
  amber: { from: '#fbbf24', via: '#f59e0b', to: '#b45309' },
  sky: { from: '#38bdf8', via: '#0ea5e9', to: '#0369a1' },
  rose: { from: '#fb7185', via: '#f43f5e', to: '#be123c' },
};

interface ClusterFlowArrowProps {
  color: ClusterArrowColor;
  direction?: 'right' | 'down';
  className?: string;
}

export const ClusterFlowArrow: React.FC<ClusterFlowArrowProps> = ({
  color,
  direction = 'right',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `cluster-flow-grad-${color}-${uid}`;
  const stops = ARROW_GRADIENTS[color] || ARROW_GRADIENTS.emerald;

  return (
    <svg
      viewBox="0 0 64 48"
      fill="none"
      aria-hidden="true"
      className={`${
        direction === 'down' ? 'rotate-90' : ''
      } shrink-0 drop-shadow-[0_1px_2px_rgba(15,23,42,0.14)] ${className}`.trim()}
    >
      <defs>
        <linearGradient
          id={gradId}
          gradientUnits="userSpaceOnUse"
          x1="3"
          y1="24"
          x2="61"
          y2="24"
        >
          <stop offset="0%" stopColor={stops.from} />
          <stop offset="55%" stopColor={stops.via} />
          <stop offset="100%" stopColor={stops.to} />
        </linearGradient>
      </defs>

      {/* Left solid rounded triangle */}
      <path
        d="M 3 13.5 C 3 11.4 4.7 10.6 6.2 12.1 L 14.3 22.1 C 15.3 23.3 15.3 24.7 14.3 25.9 L 6.2 35.9 C 4.7 37.4 3 36.6 3 34.5 Z"
        fill={`url(#${gradId})`}
      />

      {/* 3 stacked rounded chevrons */}
      <path
        d="M 10.5 10.5 L 20.5 24 L 10.5 37.5"
        stroke={`url(#${gradId})`}
        strokeWidth="4.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 19.0 10.5 L 29.0 24 L 19.0 37.5"
        stroke={`url(#${gradId})`}
        strokeWidth="4.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 27.5 10.5 L 37.5 24 L 27.5 37.5"
        stroke={`url(#${gradId})`}
        strokeWidth="4.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Integrated chevron-notched rounded arrowhead */}
      <path
        d="M 36.0 10.5 L 46.0 24 L 36.0 37.5"
        stroke={`url(#${gradId})`}
        strokeWidth="4.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 40.5 6.0 C 40.5 3.6 42.6 2.8 44.4 4.4 L 60.4 22.1 C 61.6 23.3 61.6 24.7 60.4 25.9 L 44.4 43.6 C 42.6 45.2 40.5 44.4 40.5 42.0 L 40.5 31.5 L 46.0 24 L 40.5 16.5 Z"
        fill={`url(#${gradId})`}
      />
    </svg>
  );
};
