export interface ThemeConfig {
  id: string;
  name: string;
  tagline: string;
  accentHex: string;
  secondaryHex: string;
  swatchGradient: string;
  headerBg: string;
  headerSubBarBg: string;
  headerBorder: string;
  headerPillBg: string;
  headerInputBg: string;
  topRuleBg: string;
  logoBadgeBg: string;
  logoBadgeText: string;
  accentText: string;
  accentHoverText: string;
  subAccentText: string;
  accentBadge: string;
  primaryCtaBg: string;
  navContainerBg: string;
  navGlowPrimary: string;
  navGlowSecondary: string;
  navTitleBox: string;
  navSectionLabel: string;
  navIconInactive: string;
  navActiveBg: string;
  navActiveText: string;
  navActiveIcon: string;
  navActiveIconWell: string;
  navActiveBadge: string;
  mobileStripBg: string;
  mobileChipActive: string;
  mobileDockActive: string;
  mobileDrawerIcon: string;
  primaryBtn: string;
  pageBg: string;
  waterfallMenuTop: string;
  waterfallHeaderRow: string;
  waterfallSubBarRow: string;
  waterfallHeroBg: string;
  waterfallBands: [string, string, string, string, string];
  waterfallFooterBg: string;
}

export const APP_THEMES: Record<string, ThemeConfig> = {
  sapphire: {
    id: 'sapphire',
    name: 'Sapphire & Gold',
    tagline: 'Royal Navy Glass · Amber Crystal',
    accentHex: '#fbbf24',
    secondaryHex: '#38bdf8',
    swatchGradient: 'from-[#23cfc2] via-[#2e89c4] to-[#533c73]',
    headerBg: 'bg-gradient-to-r from-[#060c1d]/95 via-[#091533]/92 to-[#060c1d]/95 backdrop-blur-xs',
    headerSubBarBg: 'bg-[#050b1a]/88',
    headerBorder: 'border-white/12',
    headerPillBg: 'bg-[#0d1d42]/80 border-white/14',
    headerInputBg: 'bg-[#060c1d]',
    topRuleBg: 'bg-gradient-to-r from-transparent via-amber-400/85 to-transparent',
    logoBadgeBg:
      'bg-gradient-to-br from-amber-300 via-amber-400 to-amber-500 border-amber-200/70 shadow-[0_6px_18px_-4px_rgba(251,191,36,0.4),inset_0_1.5px_0_rgba(255,255,255,0.75)]',
    logoBadgeText: 'text-[#071026]',
    accentText: 'text-amber-300',
    accentHoverText: 'hover:text-amber-200',
    subAccentText: 'text-sky-200/70',
    accentBadge: 'bg-amber-400/20 border-amber-400/45 text-amber-200 backdrop-blur-xs',
    primaryCtaBg:
      'bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 hover:from-amber-200 hover:to-amber-400 text-[#071026] border-amber-200/70 shadow-[0_6px_16px_-4px_rgba(251,191,36,0.4)]',
    navContainerBg: 'bg-gradient-to-b from-[#071128] via-[#091634] to-[#050c1d]',
    navGlowPrimary: 'bg-sky-400/12',
    navGlowSecondary: 'bg-amber-400/10',
    navTitleBox: 'text-amber-300 bg-[#0d1d42]/80 border-white/15',
    navSectionLabel: 'text-sky-200/65',
    navIconInactive:
      'bg-white/[0.08] text-sky-300 border-white/10 group-hover:text-amber-300 group-hover:border-amber-400/30',
    navActiveBg:
      'bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 text-[#071026] font-extrabold border border-amber-200/80 shadow-[0_8px_20px_-6px_rgba(251,191,36,0.5),inset_0_1px_0_rgba(255,255,255,0.65)]',
    navActiveText: 'text-[#071026]',
    navActiveIcon: 'text-[#071026]',
    navActiveIconWell: 'bg-[#071026]/12 text-[#071026] border-[#071026]/15',
    navActiveBadge: 'bg-[#071026] text-amber-300',
    mobileStripBg: 'bg-[#071128]/95',
    mobileChipActive:
      'bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 text-[#071026] font-extrabold border-amber-200/80 shadow-xs',
    mobileDockActive:
      'bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 text-[#071026] shadow-[0_6px_16px_-3px_rgba(251,191,36,0.5),inset_0_1px_0_rgba(255,255,255,0.65)] scale-105',
    mobileDrawerIcon: 'text-amber-600',
    primaryBtn:
      'bg-amber-400 hover:bg-amber-300 text-[#071026] border border-amber-200/80 shadow-[0_6px_20px_-4px_rgba(251,191,36,0.4)]',
    pageBg: 'liquid-glass-canvas',
    waterfallMenuTop: 'bg-gradient-to-br from-[#23cfc2]/92 via-[#1abcc7]/92 to-[#17a4be]/94',
    waterfallHeaderRow: 'bg-gradient-to-r from-[#1fbcc4]/94 via-[#2e89c4]/95 to-[#3160a1]/95',
    waterfallSubBarRow: 'bg-gradient-to-r from-[#286fb2]/94 via-[#3c569c]/95 to-[#4f4188]/95',
    waterfallHeroBg: 'bg-gradient-to-r from-[#1fa7bc]/95 via-[#2c75ba]/95 to-[#4f4494]/96',
    waterfallBands: [
      'bg-gradient-to-br from-[#3fa0db]/92 via-[#2e89c4]/94 to-[#2674ab]/94',
      'bg-gradient-to-br from-[#3d73b8]/93 via-[#3160a1]/95 to-[#29518c]/95',
      'bg-gradient-to-br from-[#5c4f9e]/94 via-[#4b3f8a]/95 to-[#3f3475]/96',
      'bg-gradient-to-br from-[#533c73]/95 via-[#432f5e]/96 to-[#35244d]/96',
      'bg-gradient-to-br from-[#372c52]/96 via-[#2a2140]/97 to-[#201833]/97',
    ],
    waterfallFooterBg: 'bg-gradient-to-br from-[#1b1c33]/96 via-[#121426]/98 to-[#0a0c1a]/98',
  },
  emerald: {
    id: 'emerald',
    name: 'Liquid Emerald',
    tagline: 'Deep Pine Glass · Crisp Mint Glow',
    accentHex: '#10b981',
    secondaryHex: '#2dd4bf',
    swatchGradient: 'from-[#2dd4bf] via-[#10b981] to-[#065f46]',
    headerBg: 'bg-gradient-to-r from-[#041512]/95 via-[#072620]/92 to-[#041512]/95 backdrop-blur-xs',
    headerSubBarBg: 'bg-[#030f0d]/90',
    headerBorder: 'border-emerald-200/12',
    headerPillBg: 'bg-[#083028]/80 border-emerald-200/16',
    headerInputBg: 'bg-[#041512]',
    topRuleBg: 'bg-gradient-to-r from-transparent via-emerald-400/85 to-transparent',
    logoBadgeBg:
      'bg-gradient-to-br from-emerald-300 via-emerald-400 to-teal-400 border-emerald-200/70 shadow-[0_6px_18px_-4px_rgba(16,185,129,0.4),inset_0_1.5px_0_rgba(255,255,255,0.75)]',
    logoBadgeText: 'text-[#031c16]',
    accentText: 'text-emerald-300',
    accentHoverText: 'hover:text-emerald-200',
    subAccentText: 'text-teal-200/70',
    accentBadge: 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200 backdrop-blur-xs',
    primaryCtaBg:
      'bg-gradient-to-r from-emerald-300 via-emerald-400 to-teal-400 hover:from-emerald-200 hover:to-teal-300 text-[#031c16] border-emerald-200/70 shadow-[0_6px_16px_-4px_rgba(16,185,129,0.45)]',
    navContainerBg: 'bg-gradient-to-b from-[#051915] via-[#072620] to-[#03100d]',
    navGlowPrimary: 'bg-emerald-400/14',
    navGlowSecondary: 'bg-teal-400/12',
    navTitleBox: 'text-emerald-300 bg-[#083028]/80 border-emerald-200/16',
    navSectionLabel: 'text-teal-200/65',
    navIconInactive:
      'bg-white/[0.08] text-emerald-300 border-white/10 group-hover:text-teal-200 group-hover:border-emerald-400/35',
    navActiveBg:
      'bg-gradient-to-r from-emerald-300 via-emerald-400 to-teal-400 text-[#031c16] font-extrabold border border-emerald-200/80 shadow-[0_8px_20px_-6px_rgba(16,185,129,0.5),inset_0_1px_0_rgba(255,255,255,0.65)]',
    navActiveText: 'text-[#031c16]',
    navActiveIcon: 'text-[#031c16]',
    navActiveIconWell: 'bg-[#031c16]/12 text-[#031c16] border-[#031c16]/15',
    navActiveBadge: 'bg-[#031c16] text-emerald-300',
    mobileStripBg: 'bg-[#051915]/95',
    mobileChipActive:
      'bg-gradient-to-r from-emerald-300 via-emerald-400 to-teal-400 text-[#031c16] font-extrabold border-emerald-200/80 shadow-xs',
    mobileDockActive:
      'bg-emerald-500 text-white shadow-[0_6px_16px_-3px_rgba(16,185,129,0.5),inset_0_1px_0_rgba(255,255,255,0.6)] scale-105',
    mobileDrawerIcon: 'text-emerald-600',
    primaryBtn:
      'bg-emerald-600/90 hover:bg-emerald-500 text-white border border-white/30 shadow-[0_6px_20px_-4px_rgba(16,185,129,0.4)]',
    pageBg: 'liquid-glass-canvas',
    waterfallMenuTop: 'bg-gradient-to-br from-[#2dd4bf]/92 via-[#14b8a6]/92 to-[#0d9488]/94',
    waterfallHeaderRow: 'bg-gradient-to-r from-[#14b8a6]/94 via-[#10b981]/95 to-[#059669]/95',
    waterfallSubBarRow: 'bg-gradient-to-r from-[#0d9488]/94 via-[#047857]/95 to-[#065f46]/95',
    waterfallHeroBg: 'bg-gradient-to-r from-[#14b8a6]/94 via-[#059669]/95 to-[#065f46]/96',
    waterfallBands: [
      'bg-gradient-to-br from-[#22c55e]/92 via-[#16a34a]/94 to-[#15803d]/94',
      'bg-gradient-to-br from-[#10b981]/93 via-[#059669]/95 to-[#047857]/95',
      'bg-gradient-to-br from-[#0d9488]/94 via-[#0f766e]/95 to-[#115e59]/96',
      'bg-gradient-to-br from-[#065f46]/95 via-[#064e3b]/96 to-[#053b2c]/96',
      'bg-gradient-to-br from-[#134e4a]/96 via-[#0f3a37]/97 to-[#092926]/97',
    ],
    waterfallFooterBg: 'bg-gradient-to-br from-[#072922]/96 via-[#051d18]/98 to-[#03120f]/98',
  },
  teal: {
    id: 'teal',
    name: 'Oceanic Teal',
    tagline: 'Abyssal Cyan Glass · Seafoam Mint',
    accentHex: '#14b8a6',
    secondaryHex: '#06b6d4',
    swatchGradient: 'from-[#22d3ee] via-[#0d9488] to-[#155e75]',
    headerBg: 'bg-gradient-to-r from-[#04161a]/95 via-[#072930]/92 to-[#04161a]/95 backdrop-blur-xs',
    headerSubBarBg: 'bg-[#031014]/90',
    headerBorder: 'border-cyan-200/12',
    headerPillBg: 'bg-[#09323b]/80 border-cyan-200/16',
    headerInputBg: 'bg-[#04161a]',
    topRuleBg: 'bg-gradient-to-r from-transparent via-teal-400/85 to-transparent',
    logoBadgeBg:
      'bg-gradient-to-br from-teal-300 via-teal-400 to-cyan-400 border-teal-200/70 shadow-[0_6px_18px_-4px_rgba(45,212,191,0.4),inset_0_1.5px_0_rgba(255,255,255,0.75)]',
    logoBadgeText: 'text-[#041d22]',
    accentText: 'text-teal-300',
    accentHoverText: 'hover:text-teal-200',
    subAccentText: 'text-cyan-200/70',
    accentBadge: 'bg-teal-500/20 border-teal-400/40 text-teal-200 backdrop-blur-xs',
    primaryCtaBg:
      'bg-gradient-to-r from-teal-300 via-teal-400 to-cyan-400 hover:from-teal-200 hover:to-cyan-300 text-[#041d22] border-teal-200/70 shadow-[0_6px_16px_-4px_rgba(45,212,191,0.45)]',
    navContainerBg: 'bg-gradient-to-b from-[#04181d] via-[#072830] to-[#031115]',
    navGlowPrimary: 'bg-teal-400/14',
    navGlowSecondary: 'bg-cyan-400/12',
    navTitleBox: 'text-teal-300 bg-[#09323b]/80 border-cyan-200/16',
    navSectionLabel: 'text-cyan-200/65',
    navIconInactive:
      'bg-white/[0.08] text-cyan-300 border-white/10 group-hover:text-teal-200 group-hover:border-teal-400/35',
    navActiveBg:
      'bg-gradient-to-r from-teal-300 via-teal-400 to-cyan-400 text-[#041d22] font-extrabold border border-teal-200/80 shadow-[0_8px_20px_-6px_rgba(45,212,191,0.5),inset_0_1px_0_rgba(255,255,255,0.65)]',
    navActiveText: 'text-[#041d22]',
    navActiveIcon: 'text-[#041d22]',
    navActiveIconWell: 'bg-[#041d22]/12 text-[#041d22] border-[#041d22]/15',
    navActiveBadge: 'bg-[#041d22] text-teal-300',
    mobileStripBg: 'bg-[#04181d]/95',
    mobileChipActive:
      'bg-gradient-to-r from-teal-300 via-teal-400 to-cyan-400 text-[#041d22] font-extrabold border-teal-200/80 shadow-xs',
    mobileDockActive:
      'bg-teal-500 text-white shadow-[0_6px_16px_-3px_rgba(20,184,166,0.5),inset_0_1px_0_rgba(255,255,255,0.6)] scale-105',
    mobileDrawerIcon: 'text-teal-600',
    primaryBtn:
      'bg-teal-600/90 hover:bg-teal-500 text-white border border-white/30 shadow-[0_6px_20px_-4px_rgba(20,184,166,0.4)]',
    pageBg: 'liquid-glass-canvas',
    waterfallMenuTop: 'bg-gradient-to-br from-[#22d3ee]/92 via-[#06b6d4]/92 to-[#0891b2]/94',
    waterfallHeaderRow: 'bg-gradient-to-r from-[#06b6d4]/94 via-[#0d9488]/95 to-[#0e7490]/95',
    waterfallSubBarRow: 'bg-gradient-to-r from-[#0891b2]/94 via-[#0f766e]/95 to-[#155e75]/95',
    waterfallHeroBg: 'bg-gradient-to-r from-[#06b6d4]/94 via-[#0f766e]/95 to-[#164e63]/96',
    waterfallBands: [
      'bg-gradient-to-br from-[#2dd4bf]/92 via-[#14b8a6]/94 to-[#0d9488]/94',
      'bg-gradient-to-br from-[#0891b2]/93 via-[#0e7490]/95 to-[#155e75]/95',
      'bg-gradient-to-br from-[#0f766e]/94 via-[#115e59]/95 to-[#134e4a]/96',
      'bg-gradient-to-br from-[#164e63]/95 via-[#134052]/96 to-[#0e3240]/96',
      'bg-gradient-to-br from-[#0f3645]/96 via-[#0b2936]/97 to-[#071d26]/97',
    ],
    waterfallFooterBg: 'bg-gradient-to-br from-[#071f29]/96 via-[#05161d]/98 to-[#030e13]/98',
  },
  blue: {
    id: 'blue',
    name: 'Cobalt Azure',
    tagline: 'Marine Cobalt Glass · Ice Sky Frost',
    accentHex: '#38bdf8',
    secondaryHex: '#2563eb',
    swatchGradient: 'from-[#38bdf8] via-[#2563eb] to-[#1e3a8a]',
    headerBg: 'bg-gradient-to-r from-[#061129]/95 via-[#0b214d]/92 to-[#061129]/95 backdrop-blur-xs',
    headerSubBarBg: 'bg-[#040c1f]/90',
    headerBorder: 'border-sky-200/14',
    headerPillBg: 'bg-[#0e295c]/80 border-sky-200/18',
    headerInputBg: 'bg-[#061129]',
    topRuleBg: 'bg-gradient-to-r from-transparent via-sky-400/85 to-transparent',
    logoBadgeBg:
      'bg-gradient-to-br from-sky-300 via-sky-400 to-blue-400 border-sky-200/70 shadow-[0_6px_18px_-4px_rgba(56,189,248,0.42),inset_0_1.5px_0_rgba(255,255,255,0.75)]',
    logoBadgeText: 'text-[#06142e]',
    accentText: 'text-sky-300',
    accentHoverText: 'hover:text-sky-200',
    subAccentText: 'text-blue-200/75',
    accentBadge: 'bg-sky-500/20 border-sky-400/40 text-sky-200 backdrop-blur-xs',
    primaryCtaBg:
      'bg-gradient-to-r from-sky-300 via-sky-400 to-blue-400 hover:from-sky-200 hover:to-blue-300 text-[#06142e] border-sky-200/70 shadow-[0_6px_16px_-4px_rgba(56,189,248,0.45)]',
    navContainerBg: 'bg-gradient-to-b from-[#07132e] via-[#0b1f48] to-[#050d21]',
    navGlowPrimary: 'bg-sky-400/15',
    navGlowSecondary: 'bg-blue-400/14',
    navTitleBox: 'text-sky-300 bg-[#0e295c]/80 border-sky-200/18',
    navSectionLabel: 'text-sky-200/65',
    navIconInactive:
      'bg-white/[0.08] text-sky-300 border-white/10 group-hover:text-white group-hover:border-sky-400/35',
    navActiveBg:
      'bg-gradient-to-r from-sky-300 via-sky-400 to-blue-400 text-[#06142e] font-extrabold border border-sky-200/80 shadow-[0_8px_20px_-6px_rgba(56,189,248,0.5),inset_0_1px_0_rgba(255,255,255,0.65)]',
    navActiveText: 'text-[#06142e]',
    navActiveIcon: 'text-[#06142e]',
    navActiveIconWell: 'bg-[#06142e]/12 text-[#06142e] border-[#06142e]/15',
    navActiveBadge: 'bg-[#06142e] text-sky-300',
    mobileStripBg: 'bg-[#07132e]/95',
    mobileChipActive:
      'bg-gradient-to-r from-sky-300 via-sky-400 to-blue-400 text-[#06142e] font-extrabold border-sky-200/80 shadow-xs',
    mobileDockActive:
      'bg-blue-600 text-white shadow-[0_6px_16px_-3px_rgba(37,99,235,0.5),inset_0_1px_0_rgba(255,255,255,0.6)] scale-105',
    mobileDrawerIcon: 'text-blue-600',
    primaryBtn:
      'bg-blue-600/90 hover:bg-blue-500 text-white border border-white/30 shadow-[0_6px_20px_-4px_rgba(37,99,235,0.4)]',
    pageBg: 'liquid-glass-canvas',
    waterfallMenuTop: 'bg-gradient-to-br from-[#38bdf8]/92 via-[#0ea5e9]/92 to-[#0284c7]/94',
    waterfallHeaderRow: 'bg-gradient-to-r from-[#0ea5e9]/94 via-[#2563eb]/95 to-[#1d4ed8]/95',
    waterfallSubBarRow: 'bg-gradient-to-r from-[#0284c7]/94 via-[#1d4ed8]/95 to-[#1e3a8a]/95',
    waterfallHeroBg: 'bg-gradient-to-r from-[#0ea5e9]/94 via-[#2563eb]/95 to-[#1e3a8a]/96',
    waterfallBands: [
      'bg-gradient-to-br from-[#38bdf8]/92 via-[#0284c7]/94 to-[#0369a1]/94',
      'bg-gradient-to-br from-[#3b82f6]/93 via-[#2563eb]/95 to-[#1d4ed8]/95',
      'bg-gradient-to-br from-[#1d4ed8]/94 via-[#1e40af]/95 to-[#1e3a8a]/96',
      'bg-gradient-to-br from-[#1e3a8a]/95 via-[#172554]/96 to-[#131d45]/96',
      'bg-gradient-to-br from-[#162147]/96 via-[#111938]/97 to-[#0b1128]/97',
    ],
    waterfallFooterBg: 'bg-gradient-to-br from-[#0c132e]/96 via-[#080d21]/98 to-[#050816]/98',
  },
  indigo: {
    id: 'indigo',
    name: 'Liquid Indigo',
    tagline: 'Midnight Indigo · Electric Violet',
    accentHex: '#6366f1',
    secondaryHex: '#a5b4fc',
    swatchGradient: 'from-[#818cf8] via-[#4f46e5] to-[#312e81]',
    headerBg: 'bg-gradient-to-r from-[#0b0e26]/95 via-[#161b47]/92 to-[#0b0e26]/95 backdrop-blur-xs',
    headerSubBarBg: 'bg-[#07091c]/90',
    headerBorder: 'border-indigo-200/14',
    headerPillBg: 'bg-[#1c2259]/80 border-indigo-200/18',
    headerInputBg: 'bg-[#0b0e26]',
    topRuleBg: 'bg-gradient-to-r from-transparent via-indigo-400/85 to-transparent',
    logoBadgeBg:
      'bg-gradient-to-br from-indigo-300 via-indigo-400 to-violet-400 border-indigo-200/70 shadow-[0_6px_18px_-4px_rgba(99,102,241,0.45),inset_0_1.5px_0_rgba(255,255,255,0.75)]',
    logoBadgeText: 'text-[#0c0f2b]',
    accentText: 'text-indigo-300',
    accentHoverText: 'hover:text-indigo-200',
    subAccentText: 'text-violet-200/75',
    accentBadge: 'bg-indigo-500/20 border-indigo-400/40 text-indigo-200 backdrop-blur-xs',
    primaryCtaBg:
      'bg-gradient-to-r from-indigo-300 via-indigo-400 to-violet-400 hover:from-indigo-200 hover:to-violet-300 text-[#0c0f2b] border-indigo-200/70 shadow-[0_6px_16px_-4px_rgba(99,102,241,0.45)]',
    navContainerBg: 'bg-gradient-to-b from-[#0c0f2b] via-[#131842] to-[#080a1f]',
    navGlowPrimary: 'bg-indigo-400/15',
    navGlowSecondary: 'bg-violet-400/14',
    navTitleBox: 'text-indigo-300 bg-[#1c2259]/80 border-indigo-200/18',
    navSectionLabel: 'text-indigo-200/65',
    navIconInactive:
      'bg-white/[0.08] text-indigo-300 border-white/10 group-hover:text-violet-200 group-hover:border-indigo-400/35',
    navActiveBg:
      'bg-gradient-to-r from-indigo-500 via-indigo-600 to-violet-600 text-white font-extrabold border border-indigo-300/60 shadow-[0_8px_20px_-6px_rgba(99,102,241,0.55),inset_0_1px_0_rgba(255,255,255,0.5)]',
    navActiveText: 'text-white',
    navActiveIcon: 'text-white',
    navActiveIconWell: 'bg-white/20 text-white border-white/25',
    navActiveBadge: 'bg-white text-indigo-950',
    mobileStripBg: 'bg-[#0c0f2b]/95',
    mobileChipActive:
      'bg-gradient-to-r from-indigo-500 via-indigo-600 to-violet-600 text-white font-extrabold border-indigo-300/60 shadow-xs',
    mobileDockActive:
      'bg-indigo-600 text-white shadow-[0_6px_16px_-3px_rgba(99,102,241,0.5),inset_0_1px_0_rgba(255,255,255,0.6)] scale-105',
    mobileDrawerIcon: 'text-indigo-600',
    primaryBtn:
      'bg-indigo-600/90 hover:bg-indigo-500 text-white border border-white/30 shadow-[0_6px_20px_-4px_rgba(99,102,241,0.4)]',
    pageBg: 'liquid-glass-canvas',
    waterfallMenuTop: 'bg-gradient-to-br from-[#60a5fa]/92 via-[#6366f1]/92 to-[#4f46e5]/94',
    waterfallHeaderRow: 'bg-gradient-to-r from-[#6366f1]/94 via-[#4f46e5]/95 to-[#4338ca]/95',
    waterfallSubBarRow: 'bg-gradient-to-r from-[#4f46e5]/94 via-[#4338ca]/95 to-[#312e81]/95',
    waterfallHeroBg: 'bg-gradient-to-r from-[#6366f1]/94 via-[#4338ca]/95 to-[#3b0764]/96',
    waterfallBands: [
      'bg-gradient-to-br from-[#60a5fa]/92 via-[#4f46e5]/94 to-[#4338ca]/94',
      'bg-gradient-to-br from-[#6366f1]/93 via-[#4338ca]/95 to-[#3730a3]/95',
      'bg-gradient-to-br from-[#7c3aed]/94 via-[#6d28d9]/95 to-[#5b21b6]/96',
      'bg-gradient-to-br from-[#4c1d95]/95 via-[#3b0764]/96 to-[#2e054e]/96',
      'bg-gradient-to-br from-[#2e1065]/96 via-[#230c4d]/97 to-[#180736]/97',
    ],
    waterfallFooterBg: 'bg-gradient-to-br from-[#160b36]/96 via-[#0f0726]/98 to-[#09041a]/98',
  },
  purple: {
    id: 'purple',
    name: 'Liquid Amethyst',
    tagline: 'Royal Aubergine Glass · Orchid Crystal',
    accentHex: '#a855f7',
    secondaryHex: '#e879f9',
    swatchGradient: 'from-[#e879f9] via-[#9333ea] to-[#581c87]',
    headerBg: 'bg-gradient-to-r from-[#130824]/95 via-[#220e40]/92 to-[#130824]/95 backdrop-blur-xs',
    headerSubBarBg: 'bg-[#0d051a]/90',
    headerBorder: 'border-purple-200/14',
    headerPillBg: 'bg-[#2a124d]/80 border-purple-200/18',
    headerInputBg: 'bg-[#130824]',
    topRuleBg: 'bg-gradient-to-r from-transparent via-purple-400/85 to-transparent',
    logoBadgeBg:
      'bg-gradient-to-br from-purple-300 via-purple-400 to-fuchsia-400 border-purple-200/70 shadow-[0_6px_18px_-4px_rgba(168,85,247,0.45),inset_0_1.5px_0_rgba(255,255,255,0.75)]',
    logoBadgeText: 'text-[#19072e]',
    accentText: 'text-purple-300',
    accentHoverText: 'hover:text-purple-200',
    subAccentText: 'text-fuchsia-200/75',
    accentBadge: 'bg-purple-500/20 border-purple-400/40 text-purple-200 backdrop-blur-xs',
    primaryCtaBg:
      'bg-gradient-to-r from-purple-300 via-purple-400 to-fuchsia-400 hover:from-purple-200 hover:to-fuchsia-300 text-[#19072e] border-purple-200/70 shadow-[0_6px_16px_-4px_rgba(168,85,247,0.45)]',
    navContainerBg: 'bg-gradient-to-b from-[#140926] via-[#1f0e3a] to-[#0e061b]',
    navGlowPrimary: 'bg-purple-400/16',
    navGlowSecondary: 'bg-fuchsia-400/12',
    navTitleBox: 'text-purple-300 bg-[#2a124d]/80 border-purple-200/18',
    navSectionLabel: 'text-purple-200/65',
    navIconInactive:
      'bg-white/[0.08] text-purple-300 border-white/10 group-hover:text-fuchsia-200 group-hover:border-purple-400/35',
    navActiveBg:
      'bg-gradient-to-r from-purple-500 via-purple-600 to-fuchsia-600 text-white font-extrabold border border-purple-300/60 shadow-[0_8px_20px_-6px_rgba(168,85,247,0.55),inset_0_1px_0_rgba(255,255,255,0.5)]',
    navActiveText: 'text-white',
    navActiveIcon: 'text-white',
    navActiveIconWell: 'bg-white/20 text-white border-white/25',
    navActiveBadge: 'bg-white text-purple-950',
    mobileStripBg: 'bg-[#140926]/95',
    mobileChipActive:
      'bg-gradient-to-r from-purple-500 via-purple-600 to-fuchsia-600 text-white font-extrabold border-purple-300/60 shadow-xs',
    mobileDockActive:
      'bg-purple-600 text-white shadow-[0_6px_16px_-3px_rgba(147,51,234,0.5),inset_0_1px_0_rgba(255,255,255,0.6)] scale-105',
    mobileDrawerIcon: 'text-purple-600',
    primaryBtn:
      'bg-purple-600/90 hover:bg-purple-500 text-white border border-white/30 shadow-[0_6px_20px_-4px_rgba(147,51,234,0.4)]',
    pageBg: 'liquid-glass-canvas',
    waterfallMenuTop: 'bg-gradient-to-br from-[#e879f9]/92 via-[#c026d3]/92 to-[#a21caf]/94',
    waterfallHeaderRow: 'bg-gradient-to-r from-[#c026d3]/94 via-[#9333ea]/95 to-[#7e22ce]/95',
    waterfallSubBarRow: 'bg-gradient-to-r from-[#9333ea]/94 via-[#7e22ce]/95 to-[#581c87]/95',
    waterfallHeroBg: 'bg-gradient-to-r from-[#c026d3]/94 via-[#9333ea]/95 to-[#581c87]/96',
    waterfallBands: [
      'bg-gradient-to-br from-[#d946ef]/92 via-[#c026d3]/94 to-[#a21caf]/94',
      'bg-gradient-to-br from-[#a855f7]/93 via-[#9333ea]/95 to-[#7e22ce]/95',
      'bg-gradient-to-br from-[#7e22ce]/94 via-[#6b21a8]/95 to-[#581c87]/96',
      'bg-gradient-to-br from-[#581c87]/95 via-[#4a1472]/96 to-[#3b0d5c]/96',
      'bg-gradient-to-br from-[#3b0d5c]/96 via-[#2b0845]/97 to-[#1e0530]/97',
    ],
    waterfallFooterBg: 'bg-gradient-to-br from-[#1e0830]/96 via-[#140521]/98 to-[#0d0317]/98',
  },
  amber: {
    id: 'amber',
    name: 'Obsidian Amber',
    tagline: 'Smoked Charcoal Glass · Burnished Gold',
    accentHex: '#f59e0b',
    secondaryHex: '#fb923c',
    swatchGradient: 'from-[#fbbf24] via-[#d97706] to-[#78350f]',
    headerBg: 'bg-gradient-to-r from-[#140f08]/95 via-[#241a0c]/92 to-[#140f08]/95 backdrop-blur-xs',
    headerSubBarBg: 'bg-[#0e0a05]/90',
    headerBorder: 'border-amber-200/14',
    headerPillBg: 'bg-[#2c200e]/80 border-amber-200/18',
    headerInputBg: 'bg-[#140f08]',
    topRuleBg: 'bg-gradient-to-r from-transparent via-amber-400/90 to-transparent',
    logoBadgeBg:
      'bg-gradient-to-br from-amber-300 via-amber-400 to-orange-400 border-amber-200/70 shadow-[0_6px_18px_-4px_rgba(245,158,11,0.45),inset_0_1.5px_0_rgba(255,255,255,0.75)]',
    logoBadgeText: 'text-[#1a1004]',
    accentText: 'text-amber-300',
    accentHoverText: 'hover:text-amber-200',
    subAccentText: 'text-orange-200/75',
    accentBadge: 'bg-amber-500/20 border-amber-400/40 text-amber-200 backdrop-blur-xs',
    primaryCtaBg:
      'bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 hover:from-amber-200 hover:to-orange-300 text-[#1a1004] border-amber-200/70 shadow-[0_6px_16px_-4px_rgba(245,158,11,0.45)]',
    navContainerBg: 'bg-gradient-to-b from-[#151008] via-[#21180b] to-[#0e0b05]',
    navGlowPrimary: 'bg-amber-400/14',
    navGlowSecondary: 'bg-orange-400/12',
    navTitleBox: 'text-amber-300 bg-[#2c200e]/80 border-amber-200/18',
    navSectionLabel: 'text-amber-200/65',
    navIconInactive:
      'bg-white/[0.08] text-amber-300 border-white/10 group-hover:text-orange-200 group-hover:border-amber-400/35',
    navActiveBg:
      'bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 text-[#1a1004] font-extrabold border border-amber-200/80 shadow-[0_8px_20px_-6px_rgba(245,158,11,0.5),inset_0_1px_0_rgba(255,255,255,0.65)]',
    navActiveText: 'text-[#1a1004]',
    navActiveIcon: 'text-[#1a1004]',
    navActiveIconWell: 'bg-[#1a1004]/12 text-[#1a1004] border-[#1a1004]/15',
    navActiveBadge: 'bg-[#1a1004] text-amber-300',
    mobileStripBg: 'bg-[#151008]/95',
    mobileChipActive:
      'bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 text-[#1a1004] font-extrabold border-amber-200/80 shadow-xs',
    mobileDockActive:
      'bg-amber-500 text-[#1a1004] shadow-[0_6px_16px_-3px_rgba(245,158,11,0.5),inset_0_1px_0_rgba(255,255,255,0.6)] scale-105',
    mobileDrawerIcon: 'text-amber-600',
    primaryBtn:
      'bg-amber-600/90 hover:bg-amber-500 text-white border border-white/30 shadow-[0_6px_20px_-4px_rgba(217,119,6,0.4)]',
    pageBg: 'liquid-glass-canvas',
    waterfallMenuTop: 'bg-gradient-to-br from-[#f59e0b]/94 via-[#d97706]/94 to-[#b45309]/95',
    waterfallHeaderRow: 'bg-gradient-to-r from-[#d97706]/94 via-[#b45309]/95 to-[#92400e]/95',
    waterfallSubBarRow: 'bg-gradient-to-r from-[#92400e]/94 via-[#78350f]/95 to-[#451a03]/95',
    waterfallHeroBg: 'bg-gradient-to-r from-[#d97706]/94 via-[#b45309]/95 to-[#78350f]/96',
    waterfallBands: [
      'bg-gradient-to-br from-[#f59e0b]/92 via-[#d97706]/94 to-[#b45309]/94',
      'bg-gradient-to-br from-[#ea580c]/93 via-[#c2410c]/95 to-[#9a3412]/95',
      'bg-gradient-to-br from-[#b45309]/94 via-[#92400e]/95 to-[#78350f]/96',
      'bg-gradient-to-br from-[#78350f]/95 via-[#5c280a]/96 to-[#451a03]/96',
      'bg-gradient-to-br from-[#45220c]/96 via-[#331807]/97 to-[#241004]/97',
    ],
    waterfallFooterBg: 'bg-gradient-to-br from-[#241409]/96 via-[#170c05]/98 to-[#0f0803]/98',
  },
  rose: {
    id: 'rose',
    name: 'Liquid Crimson',
    tagline: 'Velvet Burgundy Glass · Ruby Rose',
    accentHex: '#e11d48',
    secondaryHex: '#fb7185',
    swatchGradient: 'from-[#fb7185] via-[#e11d48] to-[#881337]',
    headerBg: 'bg-gradient-to-r from-[#19070f]/95 via-[#2b0c19]/92 to-[#19070f]/95 backdrop-blur-xs',
    headerSubBarBg: 'bg-[#12040a]/90',
    headerBorder: 'border-rose-200/14',
    headerPillBg: 'bg-[#361020]/80 border-rose-200/18',
    headerInputBg: 'bg-[#19070f]',
    topRuleBg: 'bg-gradient-to-r from-transparent via-rose-400/85 to-transparent',
    logoBadgeBg:
      'bg-gradient-to-br from-rose-300 via-rose-400 to-pink-400 border-rose-200/70 shadow-[0_6px_18px_-4px_rgba(244,63,94,0.45),inset_0_1.5px_0_rgba(255,255,255,0.75)]',
    logoBadgeText: 'text-[#240611]',
    accentText: 'text-rose-300',
    accentHoverText: 'hover:text-rose-200',
    subAccentText: 'text-pink-200/75',
    accentBadge: 'bg-rose-500/20 border-rose-400/40 text-rose-200 backdrop-blur-xs',
    primaryCtaBg:
      'bg-gradient-to-r from-rose-300 via-rose-400 to-pink-400 hover:from-rose-200 hover:to-pink-300 text-[#240611] border-rose-200/70 shadow-[0_6px_16px_-4px_rgba(244,63,94,0.45)]',
    navContainerBg: 'bg-gradient-to-b from-[#1a0810] via-[#290c19] to-[#12050b]',
    navGlowPrimary: 'bg-rose-400/15',
    navGlowSecondary: 'bg-pink-400/12',
    navTitleBox: 'text-rose-300 bg-[#361020]/80 border-rose-200/18',
    navSectionLabel: 'text-rose-200/65',
    navIconInactive:
      'bg-white/[0.08] text-rose-300 border-white/10 group-hover:text-pink-200 group-hover:border-rose-400/35',
    navActiveBg:
      'bg-gradient-to-r from-rose-500 via-rose-600 to-pink-600 text-white font-extrabold border border-rose-300/60 shadow-[0_8px_20px_-6px_rgba(244,63,94,0.55),inset_0_1px_0_rgba(255,255,255,0.5)]',
    navActiveText: 'text-white',
    navActiveIcon: 'text-white',
    navActiveIconWell: 'bg-white/20 text-white border-white/25',
    navActiveBadge: 'bg-white text-rose-950',
    mobileStripBg: 'bg-[#1a0810]/95',
    mobileChipActive:
      'bg-gradient-to-r from-rose-500 via-rose-600 to-pink-600 text-white font-extrabold border-rose-300/60 shadow-xs',
    mobileDockActive:
      'bg-rose-600 text-white shadow-[0_6px_16px_-3px_rgba(225,29,72,0.5),inset_0_1px_0_rgba(255,255,255,0.6)] scale-105',
    mobileDrawerIcon: 'text-rose-600',
    primaryBtn:
      'bg-rose-600/90 hover:bg-rose-500 text-white border border-white/30 shadow-[0_6px_20px_-4px_rgba(225,29,72,0.4)]',
    pageBg: 'liquid-glass-canvas',
    waterfallMenuTop: 'bg-gradient-to-br from-[#fb7185]/92 via-[#f43f5e]/92 to-[#e11d48]/94',
    waterfallHeaderRow: 'bg-gradient-to-r from-[#f43f5e]/94 via-[#e11d48]/95 to-[#be123c]/95',
    waterfallSubBarRow: 'bg-gradient-to-r from-[#be123c]/94 via-[#9f1239]/95 to-[#881337]/95',
    waterfallHeroBg: 'bg-gradient-to-r from-[#f43f5e]/94 via-[#be123c]/95 to-[#881337]/96',
    waterfallBands: [
      'bg-gradient-to-br from-[#fb7185]/92 via-[#f43f5e]/94 to-[#e11d48]/94',
      'bg-gradient-to-br from-[#e11d48]/93 via-[#be123c]/95 to-[#9f1239]/95',
      'bg-gradient-to-br from-[#be185d]/94 via-[#9d174d]/95 to-[#831843]/96',
      'bg-gradient-to-br from-[#881337]/95 via-[#6b0f2b]/96 to-[#500724]/96',
      'bg-gradient-to-br from-[#4c0a21]/96 via-[#380718]/97 to-[#260410]/97',
    ],
    waterfallFooterBg: 'bg-gradient-to-br from-[#290714]/96 via-[#1a040c]/98 to-[#120208]/98',
  },
  slate: {
    id: 'slate',
    name: 'Liquid Titanium',
    tagline: 'Graphite Slate Glass · Platinum Chrome',
    accentHex: '#475569',
    secondaryHex: '#cbd5e1',
    swatchGradient: 'from-[#94a3b8] via-[#475569] to-[#1e293b]',
    headerBg: 'bg-gradient-to-r from-[#0b101b]/95 via-[#182235]/92 to-[#0b101b]/95 backdrop-blur-xs',
    headerSubBarBg: 'bg-[#070b14]/90',
    headerBorder: 'border-slate-200/14',
    headerPillBg: 'bg-[#1f2c42]/80 border-slate-200/18',
    headerInputBg: 'bg-[#0b101b]',
    topRuleBg: 'bg-gradient-to-r from-transparent via-slate-300/80 to-transparent',
    logoBadgeBg:
      'bg-gradient-to-br from-slate-100 via-slate-200 to-slate-300 border-white/80 shadow-[0_6px_18px_-4px_rgba(203,213,225,0.35),inset_0_1.5px_0_rgba(255,255,255,0.9)]',
    logoBadgeText: 'text-[#0f172a]',
    accentText: 'text-slate-200',
    accentHoverText: 'hover:text-white',
    subAccentText: 'text-slate-300/75',
    accentBadge: 'bg-slate-700/50 border-white/25 text-slate-200 backdrop-blur-xs',
    primaryCtaBg:
      'bg-gradient-to-r from-slate-100 via-white to-slate-200 hover:from-white hover:to-slate-100 text-[#0f172a] border-white/80 shadow-[0_6px_16px_-4px_rgba(226,232,240,0.35)]',
    navContainerBg: 'bg-gradient-to-b from-[#0d1320] via-[#151e30] to-[#080c15]',
    navGlowPrimary: 'bg-slate-300/12',
    navGlowSecondary: 'bg-sky-300/10',
    navTitleBox: 'text-slate-200 bg-[#1f2c42]/80 border-slate-200/18',
    navSectionLabel: 'text-slate-300/65',
    navIconInactive:
      'bg-white/[0.08] text-slate-300 border-white/10 group-hover:text-white group-hover:border-white/30',
    navActiveBg:
      'bg-gradient-to-r from-slate-100 via-white to-slate-200 text-[#0f172a] font-extrabold border border-white shadow-[0_8px_20px_-6px_rgba(226,232,240,0.35),inset_0_1px_0_rgba(255,255,255,0.9)]',
    navActiveText: 'text-[#0f172a]',
    navActiveIcon: 'text-[#0f172a]',
    navActiveIconWell: 'bg-[#0f172a]/12 text-[#0f172a] border-[#0f172a]/15',
    navActiveBadge: 'bg-[#0f172a] text-white',
    mobileStripBg: 'bg-[#0d1320]/95',
    mobileChipActive:
      'bg-gradient-to-r from-slate-100 via-white to-slate-200 text-[#0f172a] font-extrabold border-white shadow-xs',
    mobileDockActive:
      'bg-slate-800 text-white shadow-[0_6px_16px_-3px_rgba(15,23,42,0.45),inset_0_1px_0_rgba(255,255,255,0.5)] scale-105',
    mobileDrawerIcon: 'text-slate-700',
    primaryBtn:
      'bg-slate-800/90 hover:bg-slate-700 text-white border border-white/30 shadow-[0_6px_20px_-4px_rgba(15,23,42,0.35)]',
    pageBg: 'liquid-glass-canvas',
    waterfallMenuTop: 'bg-gradient-to-br from-[#64748b]/92 via-[#475569]/92 to-[#334155]/94',
    waterfallHeaderRow: 'bg-gradient-to-r from-[#64748b]/94 via-[#475569]/95 to-[#334155]/95',
    waterfallSubBarRow: 'bg-gradient-to-r from-[#475569]/94 via-[#334155]/95 to-[#1e293b]/95',
    waterfallHeroBg: 'bg-gradient-to-r from-[#64748b]/94 via-[#334155]/95 to-[#1e293b]/96',
    waterfallBands: [
      'bg-gradient-to-br from-[#64748b]/92 via-[#475569]/94 to-[#334155]/94',
      'bg-gradient-to-br from-[#475569]/93 via-[#334155]/95 to-[#1e293b]/95',
      'bg-gradient-to-br from-[#3f4d63]/94 via-[#2d384a]/95 to-[#1e293b]/96',
      'bg-gradient-to-br from-[#334155]/95 via-[#1e293b]/96 to-[#0f172a]/96',
      'bg-gradient-to-br from-[#1e293b]/96 via-[#151e2c]/97 to-[#0f172a]/97',
    ],
    waterfallFooterBg: 'bg-gradient-to-br from-[#141c2b]/96 via-[#0d131f]/98 to-[#070b14]/98',
  },
};

export function getThemeConfig(themeId?: string): ThemeConfig {
  const key = (themeId || 'sapphire').toLowerCase();
  return APP_THEMES[key] || APP_THEMES['sapphire'];
}
