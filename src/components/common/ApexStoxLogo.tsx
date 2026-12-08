import React, { useEffect, useId, useRef, useState } from 'react';

interface ApexStoxLogoProps {
  /** Interval between automatic laser-trace reveals in milliseconds (default: 60,000ms = once per minute) */
  intervalMs?: number;
  /** Initial delay before the first trace plays on mount (default: 1,200ms) */
  initialDelayMs?: number;
  className?: string;
}

const TRACE_DURATION_MS = 3400;

/**
 * Theme-blended animated ApexStox brand wordmark featuring a Stroke-Path Trace
 * with Leading Glow Tip (Laser / Fuse Trace Reveal) that runs once every 60 seconds.
 */
export const ApexStoxLogo: React.FC<ApexStoxLogoProps> = React.memo(
  ({ intervalMs = 60_000, initialDelayMs = 1200, className = '' }) => {
    const uid = useId().replace(/:/g, '');
    const [traceCycle, setTraceCycle] = useState(0);
    const [isTracing, setIsTracing] = useState(false);
    const endTimerRef = useRef<number | null>(null);

    const triggerTrace = () => {
      if (
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ) {
        return;
      }
      if (endTimerRef.current !== null) {
        window.clearTimeout(endTimerRef.current);
      }
      setTraceCycle((c) => c + 1);
      setIsTracing(true);
      endTimerRef.current = window.setTimeout(() => {
        setIsTracing(false);
        endTimerRef.current = null;
      }, TRACE_DURATION_MS);
    };

    useEffect(() => {
      const initialTimer = window.setTimeout(() => {
        triggerTrace();
      }, initialDelayMs);

      const minuteTimer = window.setInterval(() => {
        triggerTrace();
      }, intervalMs);

      return () => {
        window.clearTimeout(initialTimer);
        window.clearInterval(minuteTimer);
        if (endTimerRef.current !== null) {
          window.clearTimeout(endTimerRef.current);
        }
      };
    }, [intervalMs, initialDelayMs]);

    const goldFillId = `apexstox-gold-fill-${uid}`;
    const apexStrokeId = `apexstox-apex-stroke-${uid}`;
    const stoxStrokeId = `apexstox-stox-stroke-${uid}`;
    const laserGlowId = `apexstox-laser-glow-${uid}`;
    const sparkRadialId = `apexstox-spark-radial-${uid}`;
    const revealClipId = `apexstox-reveal-clip-${uid}`;
    const underlineGradId = `apexstox-underline-grad-${uid}`;

    const textStyle: React.CSSProperties = {
      fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif",
      fontSize: '23.5px',
      fontWeight: 800,
      letterSpacing: '-0.65px',
    };

    return (
      <button
        type="button"
        onClick={triggerTrace}
        title="ApexStox — Click to replay laser trace"
        aria-label="ApexStox"
        className={`group relative inline-flex items-center p-0 bg-transparent border-0 shrink-0 select-none cursor-pointer focus:outline-none ${className}`}
      >
        <svg
          key={isTracing ? `trace-${traceCycle}` : 'idle'}
          viewBox="0 0 116 28"
          className={`w-[104px] sm:w-[114px] h-[25px] sm:h-[27px] overflow-visible drop-shadow-[0_1.5px_3px_rgba(6,18,42,0.42)] ${
            isTracing ? 'apexstox-is-tracing' : ''
          }`}
          role="img"
          aria-hidden="true"
        >
          <defs>
            {/* Solid Radiant Gold Fill for "Stox" */}
            <linearGradient id={goldFillId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="52%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>

            {/* Laser Trace Stroke for "Apex" */}
            <linearGradient id={apexStrokeId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#E0F2FE" />
              <stop offset="50%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#BAE6FD" />
            </linearGradient>

            {/* Laser Trace Stroke for "Stox" */}
            <linearGradient id={stoxStrokeId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="50%" stopColor="#FDE047" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>

            {/* Subtle Laser Underline Accent */}
            <linearGradient id={underlineGradId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.2" />
              <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#FDE047" stopOpacity="0.95" />
            </linearGradient>

            {/* Multi-Stage Burning Laser / Fuse Glow Filter */}
            <filter
              id={laserGlowId}
              x="-35%"
              y="-65%"
              width="170%"
              height="230%"
              colorInterpolationFilters="sRGB"
            >
              <feGaussianBlur in="SourceGraphic" stdDeviation="1.35" result="blurTight" />
              <feGaussianBlur in="SourceGraphic" stdDeviation="3.1" result="blurWide" />
              <feMerge>
                <feMergeNode in="blurWide" />
                <feMergeNode in="blurTight" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            {/* Plasma Leading Spark Halo */}
            <radialGradient id={sparkRadialId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
              <stop offset="30%" stopColor="#FEF08A" stopOpacity="0.96" />
              <stop offset="62%" stopColor="#F59E0B" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </radialGradient>

            {/* Progressive Left-to-Right Fill Reveal Clip */}
            <clipPath id={revealClipId}>
              <rect
                className="apexstox-reveal-rect"
                x="0"
                y="0"
                width="116"
                height="28"
              />
            </clipPath>
          </defs>

          {/* Layer 1: Resting Crisp Wordmark (dims to faint ghost outline while laser traces) */}
          <text
            x="1"
            y="21"
            textAnchor="start"
            style={textStyle}
            className={isTracing ? 'apexstox-base-ghost' : ''}
          >
            <tspan fill="#FFFFFF">Apex</tspan>
            <tspan fill={`url(#${goldFillId})`}>Stox</tspan>
          </text>

          {/* Layers 2–4: Active Stroke-Path Trace + Leading Glow Tip + Fill Reveal */}
          {isTracing && (
            <>
              {/* Layer 2: Solid Fill Materializing Behind the Laser Tip */}
              <g clipPath={`url(#${revealClipId})`}>
                <text
                  x="1"
                  y="21"
                  textAnchor="start"
                  style={textStyle}
                  className="apexstox-revealed-fill"
                >
                  <tspan fill="#FFFFFF">Apex</tspan>
                  <tspan fill={`url(#${goldFillId})`}>Stox</tspan>
                </text>
              </g>

              {/* Layer 3: Precision Vector Stroke-Path Trace */}
              <text
                x="1"
                y="21"
                textAnchor="start"
                fill="none"
                strokeWidth="1.45"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={textStyle}
                className="apexstox-stroke-trace"
              >
                <tspan stroke={`url(#${apexStrokeId})`}>Apex</tspan>
                <tspan stroke={`url(#${stoxStrokeId})`}>Stox</tspan>
              </text>

              {/* Layer 4a: Leading Glow Tip Comet Riding Directly Along Each Letter's Stroke Path */}
              <text
                x="1"
                y="21"
                textAnchor="start"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2.35"
                strokeLinecap="round"
                strokeLinejoin="round"
                filter={`url(#${laserGlowId})`}
                style={textStyle}
                className="apexstox-fuse-tip"
              >
                <tspan>Apex</tspan>
                <tspan>Stox</tspan>
              </text>

              {/* Layer 4b: Sleek Laser Fuse Underline Sweeping Beneath the Wordmark */}
              <line
                x1="1"
                y1="26"
                x2="108"
                y2="26"
                stroke={`url(#${underlineGradId})`}
                strokeWidth="1.4"
                strokeLinecap="round"
                filter={`url(#${laserGlowId})`}
                className="apexstox-rim-trace"
              />

              {/* Layer 4c: Synchronized Plasma Laser Spark Head Sweeping Left-to-Right */}
              <g className="apexstox-laser-head" pointerEvents="none">
                <circle cx="0" cy="14" r="9.5" fill={`url(#${sparkRadialId})`} />
                <line
                  x1="-8"
                  y1="14"
                  x2="8"
                  y2="14"
                  stroke="#FFFFFF"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  opacity="0.94"
                />
                <line
                  x1="0"
                  y1="7.5"
                  x2="0"
                  y2="20.5"
                  stroke="#FEF08A"
                  strokeWidth="1"
                  strokeLinecap="round"
                  opacity="0.88"
                />
                <circle cx="0" cy="14" r="2.1" fill="#FFFFFF" />
              </g>
            </>
          )}
        </svg>
      </button>
    );
  }
);

ApexStoxLogo.displayName = 'ApexStoxLogo';
