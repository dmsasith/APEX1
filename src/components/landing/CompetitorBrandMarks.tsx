import React from 'react';

interface BrandMarkProps {
  compact?: boolean;
}

export const ExcelManualBrandMark: React.FC<BrandMarkProps> = ({ compact = false }) => {
  if (compact) {
    return (
      <span className="inline-flex items-center gap-1.5 bg-white text-slate-900 px-2 py-0.5 rounded-md shadow-xs">
        <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
          <rect x="6" y="2" width="16" height="20" rx="2" fill="#21A366" />
          <path d="M14 2H22V12H14V2Z" fill="#33C481" />
          <path d="M14 12H22V20C22 21.1 21.1 22 20 22H14V12Z" fill="#185C37" />
          <rect x="2" y="5" width="12" height="14" rx="2" fill="#107C41" />
          <path
            d="M5.4 8.5L8 12L10.6 8.5H12.2L8.9 12.8L12.3 17.5H10.6L8 13.7L5.4 17.5H3.7L7.1 12.8L3.8 8.5H5.4Z"
            fill="#FFFFFF"
          />
        </svg>
        <span className="text-[11px] font-black tracking-tight text-[#185C37]">Excel</span>
        <span className="text-[10px] font-bold text-slate-500">/ Slips</span>
      </span>
    );
  }

  return (
    <div className="bg-white rounded-xl px-2.5 py-2 border border-white/90 shadow-sm flex items-center justify-between gap-2 mt-1.5">
      <div className="flex items-center gap-2 min-w-0">
        {/* Stylized Excel Workbook Tile */}
        <svg viewBox="0 0 28 28" className="w-7 h-7 shrink-0" aria-hidden="true">
          <rect x="8" y="2" width="18" height="24" rx="2.5" fill="#21A366" />
          <rect x="17" y="2" width="9" height="8" rx="1" fill="#33C481" />
          <rect x="17" y="10" width="9" height="8" fill="#107C41" />
          <rect x="17" y="18" width="9" height="8" rx="1" fill="#185C37" />
          <rect x="2" y="6" width="14" height="16" rx="2.5" fill="#107C41" />
          <path
            d="M6 10L9 14L12 10H13.8L10 14.9L13.9 20H12L9 15.8L6 20H4.1L8 14.9L4.2 10H6Z"
            fill="#FFFFFF"
          />
        </svg>
        <div className="min-w-0 leading-tight">
          <div className="text-[14px] font-black tracking-tight text-[#185C37] flex items-center gap-1">
            <span>Excel</span>
            <span className="text-slate-400 font-bold text-xs">/</span>
            <span className="text-slate-700 text-xs font-extrabold">Paper</span>
          </div>
          <div className="text-[10px] font-bold text-[#128C7E] flex items-center gap-1 truncate">
            <span>+ WhatsApp &amp; Slips</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const SortlyBrandMark: React.FC<BrandMarkProps> = ({ compact = false }) => {
  if (compact) {
    return (
      <span className="inline-flex items-center bg-white px-2.5 py-0.5 rounded-md shadow-xs">
        <span
          className="text-[15px] leading-none text-[#EB2D3E] tracking-normal"
          style={{ fontFamily: "'Lobster', cursive" }}
        >
          Sortly
        </span>
      </span>
    );
  }

  return (
    <div className="bg-white rounded-xl px-3 py-2 border border-white/90 shadow-sm flex items-center justify-between gap-2 mt-1.5">
      <span
        className="text-[24px] leading-none text-[#EB2D3E] select-none"
        style={{ fontFamily: "'Lobster', cursive" }}
      >
        Sortly
      </span>
      <span className="text-[10px] font-extrabold text-slate-600 bg-rose-50 border border-rose-200/80 px-1.5 py-0.5 rounded shrink-0">
        Ultra / Ent.
      </span>
    </div>
  );
};

export const ZohoInventoryBrandMark: React.FC<BrandMarkProps> = ({ compact = false }) => {
  const tiles = [
    { letter: 'Z', bg: '#E42527', rotate: '-6deg' },
    { letter: 'O', bg: '#089949', rotate: '4deg' },
    { letter: 'H', bg: '#226DB4', rotate: '-4deg' },
    { letter: 'O', bg: '#F9B21D', rotate: '6deg' },
  ];

  if (compact) {
    return (
      <span className="inline-flex items-center gap-1.5 bg-white px-2 py-0.5 rounded-md shadow-xs">
        <span className="inline-flex items-center gap-0.5">
          {tiles.map((t, i) => (
            <span
              key={i}
              className="w-3.5 h-3.5 rounded-[2px] text-[8px] font-black text-white inline-flex items-center justify-center leading-none"
              style={{ backgroundColor: t.bg, transform: `rotate(${t.rotate})` }}
            >
              {t.letter}
            </span>
          ))}
        </span>
        <span className="text-[11px] font-extrabold text-slate-800 tracking-tight">Inventory</span>
      </span>
    );
  }

  return (
    <div className="bg-white rounded-xl px-2.5 py-2 border border-white/90 shadow-sm flex items-center gap-2 mt-1.5">
      <div className="inline-flex items-center gap-0.5 shrink-0">
        {tiles.map((t, i) => (
          <span
            key={i}
            className="w-5 h-5 rounded-[3.5px] text-[10px] font-black text-white inline-flex items-center justify-center leading-none shadow-2xs"
            style={{ backgroundColor: t.bg, transform: `rotate(${t.rotate})` }}
          >
            {t.letter}
          </span>
        ))}
      </div>
      <span className="text-[13.5px] font-extrabold text-slate-900 tracking-tight truncate">
        Inventory
      </span>
    </div>
  );
};

export const InFlowCin7BrandMark: React.FC<BrandMarkProps> = ({ compact = false }) => {
  if (compact) {
    return (
      <span className="inline-flex items-center gap-1.5 bg-white px-2 py-0.5 rounded-md shadow-xs">
        <span className="text-[11px] font-black tracking-tight">
          <span className="text-[#0284C7] font-semibold">in</span>
          <span className="text-[#0F172A]">Flow</span>
        </span>
        <span className="text-slate-300 text-[10px] font-bold">/</span>
        <span className="inline-flex items-center gap-0.5 text-[11px] font-black text-[#23479B]">
          <svg viewBox="0 0 16 16" className="w-3 h-3 shrink-0" aria-hidden="true">
            <polygon points="8,1 14,4 15,10 11,15 5,15 1,10 2,4" fill="#23479B" />
            <circle cx="8" cy="8.5" r="2.5" fill="#FFFFFF" />
          </svg>
          <span>cin7</span>
        </span>
      </span>
    );
  }

  return (
    <div className="bg-white rounded-xl px-2.5 py-1.5 border border-white/90 shadow-sm flex flex-col gap-1 mt-1.5">
      {/* inFlow Wordmark */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <svg viewBox="0 0 20 20" className="w-4 h-4 shrink-0" aria-hidden="true">
            <rect x="2" y="3" width="16" height="14" rx="4" fill="#EFF6FF" stroke="#0284C7" strokeWidth="1.8" />
            <path d="M5.5 10H13.5M11 7.2L14 10L11 12.8" stroke="#0284C7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </svg>
          <span className="text-[14px] leading-none tracking-tight" style={{ fontFamily: "'Outfit', sans-serif" }}>
            <span className="text-[#0284C7] font-semibold">in</span>
            <span className="text-[#0F172A] font-extrabold">Flow</span>
          </span>
        </div>
        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Inventory</span>
      </div>

      <div className="h-px bg-slate-200/80" />

      {/* Cin7 Core Wordmark */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <svg viewBox="0 0 20 20" className="w-4 h-4 shrink-0" aria-hidden="true">
            <polygon points="10,1.5 16.5,4.8 18,12 13.5,18 6.5,18 2,12 3.5,4.8" fill="#23479B" />
            <polygon points="10,5.5 13.5,7.5 14,11.5 11.5,14 8.5,14 6,11.5 6.5,7.5" fill="#FFFFFF" />
          </svg>
          <span className="text-[13.5px] leading-none font-extrabold text-[#23479B] tracking-tight" style={{ fontFamily: "'Outfit', sans-serif" }}>
            cin7
          </span>
        </div>
        <span className="text-[10px] font-extrabold text-slate-700 bg-blue-50 border border-blue-200/80 px-1.5 py-0.2 rounded">
          Core
        </span>
      </div>
    </div>
  );
};

export const LegacyErpBrandMark: React.FC<BrandMarkProps> = ({ compact = false }) => {
  if (compact) {
    return (
      <span className="inline-flex items-center gap-1.5 bg-white px-2 py-0.5 rounded-md shadow-xs">
        <span className="text-[10.5px] font-black tracking-tight text-[#0D0F12]">
          PRO<span className="text-[#F4581B]">C</span>ORE
        </span>
        <span className="text-slate-300 text-[10px] font-bold">/</span>
        <span className="text-[10.5px] font-black text-[#00529B]">SAP</span>
      </span>
    );
  }

  return (
    <div className="bg-white rounded-xl px-2.5 py-1.5 border border-white/90 shadow-sm flex flex-col gap-1.5 mt-1.5">
      {/* PROCORE Geometric Wordmark with Orange Hex Dot inside C */}
      <div className="flex items-center justify-center py-0.5">
        <svg viewBox="0 0 174 28" className="w-full max-w-[148px] h-[20px]" aria-label="PROCORE">
          {/* P */}
          <path
            fillRule="evenodd"
            d="M2 3 H19 L22 6 V13 L19 16 H6.5 V25 H2 Z M6.5 7 H17.5 V12 H6.5 Z"
            fill="#0D0F12"
          />
          {/* R */}
          <path
            fillRule="evenodd"
            d="M27 3 H44 L47 6 V12.5 L44 15.5 H31.5 V25 H27 Z M31.5 7 H42.5 V11.5 H31.5 Z"
            fill="#0D0F12"
          />
          <path d="M39 15 L47 25 H41.5 L34 15 Z" fill="#0D0F12" />
          {/* Hexagonal O */}
          <path
            fillRule="evenodd"
            d="M62 3 L72 8.5 V19.5 L62 25 L52 19.5 V8.5 Z M62 7.8 L67.5 10.8 V17.2 L62 20.2 L56.5 17.2 V10.8 Z"
            fill="#0D0F12"
          />
          {/* Hexagonal C + Procore Orange Center Dot */}
          <path
            d="M87 3 L97 8.5 L92.5 11 L87 7.8 L81.5 10.8 V17.2 L87 20.2 L92.5 17 L97 19.5 L87 25 L77 19.5 V8.5 Z"
            fill="#0D0F12"
          />
          <path
            d="M87 10.2 L90.4 12.1 V15.9 L87 17.8 L83.6 15.9 V12.1 Z"
            fill="#F4581B"
          />
          {/* Hexagonal O */}
          <path
            fillRule="evenodd"
            d="M112 3 L122 8.5 V19.5 L112 25 L102 19.5 V8.5 Z M112 7.8 L117.5 10.8 V17.2 L112 20.2 L106.5 17.2 V10.8 Z"
            fill="#0D0F12"
          />
          {/* R */}
          <path
            fillRule="evenodd"
            d="M127 3 H144 L147 6 V12.5 L144 15.5 H131.5 V25 H127 Z M131.5 7 H142.5 V11.5 H131.5 Z"
            fill="#0D0F12"
          />
          <path d="M139 15 L147 25 H141.5 L134 15 Z" fill="#0D0F12" />
          {/* E */}
          <path
            d="M152 3 H170 V7.2 H156.5 V11.8 H168 V16 H156.5 V20.8 H170 V25 H152 Z"
            fill="#0D0F12"
          />
        </svg>
      </div>

      <div className="h-px bg-slate-200/80" />

      {/* SAP Trapezoid & NetSuite Row */}
      <div className="flex items-center justify-between gap-1.5">
        {/* SAP Classic Royal-Blue Angled Ribbon */}
        <svg viewBox="0 0 54 22" className="w-[46px] h-[18px] shrink-0" aria-label="SAP">
          <defs>
            <linearGradient id="sapRibbonGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#009CE0" />
              <stop offset="100%" stopColor="#00529B" />
            </linearGradient>
          </defs>
          <polygon points="0,1 54,1 42,21 0,21" fill="url(#sapRibbonGrad)" />
          <text
            x="21"
            y="15.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="12.5"
            fontWeight="900"
            fontFamily="'Outfit', sans-serif"
            letterSpacing="0.5"
          >
            SAP
          </text>
        </svg>

        <span className="text-slate-300 text-xs font-light">/</span>

        {/* NetSuite Corporate Wordmark */}
        <div className="flex flex-col items-end leading-none">
          <span className="text-[7px] font-black tracking-wider text-[#C74634] uppercase">
            Oracle
          </span>
          <span
            className="text-[11px] font-extrabold tracking-tight text-[#1B365D]"
            style={{ fontFamily: "'Outfit', sans-serif" }}
          >
            NETSUITE
          </span>
        </div>
      </div>
    </div>
  );
};
