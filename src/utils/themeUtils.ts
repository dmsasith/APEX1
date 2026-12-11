export interface ThemeConfig {
  id: string;
  name: string;
  tagline: string;
  isDark?: boolean;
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
    swatchGradient: 'from-[#22a8aa] via-[#2b7db8] to-[#4b3870]',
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
    waterfallMenuTop: 'bg-gradient-to-br from-[#24a8aa]/94 via-[#1f98ad]/94 to-[#1d85a6]/95',
    waterfallHeaderRow: 'bg-gradient-to-r from-[#229ca8]/95 via-[#2c7bb5]/95 to-[#315999]/95',
    waterfallSubBarRow: 'bg-gradient-to-r from-[#2766a3]/95 via-[#385094]/95 to-[#4a3e82]/95',
    waterfallHeroBg: 'bg-gradient-to-r from-[#2192a8]/95 via-[#2c6eae]/95 to-[#49418c]/96',
    waterfallBands: [
      'bg-gradient-to-br from-[#348bc4]/93 via-[#2c79b3]/94 to-[#26689c]/95',
      'bg-gradient-to-br from-[#376aad]/94 via-[#2f5a99]/95 to-[#274c85]/95',
      'bg-gradient-to-br from-[#544894]/94 via-[#463b82]/95 to-[#3b316e]/96',
      'bg-gradient-to-br from-[#4f396e]/95 via-[#402d59]/96 to-[#33234a]/96',
      'bg-gradient-to-br from-[#352a4f]/96 via-[#28203d]/97 to-[#1f1730]/97',
    ],
    waterfallFooterBg: 'bg-gradient-to-br from-[#1b1c33]/96 via-[#121426]/98 to-[#0a0c1a]/98',
  },
  emerald: {
    id: 'emerald',
    name: 'Deep Emerald',
    tagline: 'Rich Jewel Pine · Calm Seafoam',
    accentHex: '#10b981',
    secondaryHex: '#2dd4bf',
    swatchGradient: 'from-[#0d9488] via-[#047857] to-[#064e3b]',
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
    waterfallMenuTop: 'bg-gradient-to-br from-[#0f766e]/95 via-[#0d6b63]/95 to-[#0b5c55]/96',
    waterfallHeaderRow: 'bg-gradient-to-r from-[#0d7c6e]/95 via-[#066e54]/96 to-[#065f46]/96',
    waterfallSubBarRow: 'bg-gradient-to-r from-[#065f46]/96 via-[#064e3b]/96 to-[#053b2c]/96',
    waterfallHeroBg: 'bg-gradient-to-r from-[#0d6b63]/95 via-[#065f46]/96 to-[#043b2d]/97',
    waterfallBands: [
      'bg-gradient-to-br from-[#0d9488]/94 via-[#0f766e]/95 to-[#115e59]/95',
      'bg-gradient-to-br from-[#059669]/94 via-[#047857]/95 to-[#065f46]/96',
      'bg-gradient-to-br from-[#065f46]/95 via-[#064e3b]/96 to-[#053b2c]/96',
      'bg-gradient-to-br from-[#0f4539]/96 via-[#0a362c]/97 to-[#062921]/97',
      'bg-gradient-to-br from-[#0b2e28]/97 via-[#07211d]/98 to-[#041714]/98',
    ],
    waterfallFooterBg: 'bg-gradient-to-br from-[#051a16]/98 via-[#03120f]/98 to-[#020a08]/99',
  },
  teal: {
    id: 'teal',
    name: 'Abyssal Teal',
    tagline: 'Deep Lagoon Glass · Muted Cyan',
    accentHex: '#14b8a6',
    secondaryHex: '#06b6d4',
    swatchGradient: 'from-[#0891b2] via-[#0f766e] to-[#083344]',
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
    waterfallMenuTop: 'bg-gradient-to-br from-[#0e7490]/95 via-[#0f766e]/95 to-[#155e75]/96',
    waterfallHeaderRow: 'bg-gradient-to-r from-[#0e7490]/95 via-[#0f766e]/96 to-[#164e63]/96',
    waterfallSubBarRow: 'bg-gradient-to-r from-[#155e75]/96 via-[#115e59]/96 to-[#083344]/96',
    waterfallHeroBg: 'bg-gradient-to-r from-[#0e7490]/95 via-[#115e59]/96 to-[#083344]/97',
    waterfallBands: [
      'bg-gradient-to-br from-[#0f766e]/94 via-[#115e59]/95 to-[#134e4a]/95',
      'bg-gradient-to-br from-[#0e7490]/95 via-[#155e75]/96 to-[#164e63]/96',
      'bg-gradient-to-br from-[#164e63]/96 via-[#134052]/96 to-[#0e3240]/96',
      'bg-gradient-to-br from-[#0f3645]/96 via-[#0b2936]/97 to-[#071d26]/97',
      'bg-gradient-to-br from-[#09222e]/97 via-[#071a24]/98 to-[#041118]/98',
    ],
    waterfallFooterBg: 'bg-gradient-to-br from-[#05161f]/98 via-[#030f14]/98 to-[#02090d]/99',
  },
  indigo: {
    id: 'indigo',
    name: 'Deep Indigo',
    tagline: 'Midnight Indigo · Smoked Violet',
    accentHex: '#818cf8',
    secondaryHex: '#6366f1',
    swatchGradient: 'from-[#4f46e5] via-[#3730a3] to-[#1e1b4b]',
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
    waterfallMenuTop: 'bg-gradient-to-br from-[#4338ca]/95 via-[#3730a3]/95 to-[#312e81]/96',
    waterfallHeaderRow: 'bg-gradient-to-r from-[#4338ca]/95 via-[#3730a3]/96 to-[#2e1065]/96',
    waterfallSubBarRow: 'bg-gradient-to-r from-[#312e81]/96 via-[#282468]/96 to-[#1e1b4b]/96',
    waterfallHeroBg: 'bg-gradient-to-r from-[#3730a3]/96 via-[#2e1065]/96 to-[#1e1b4b]/97',
    waterfallBands: [
      'bg-gradient-to-br from-[#4338ca]/94 via-[#3730a3]/95 to-[#312e81]/95',
      'bg-gradient-to-br from-[#3730a3]/95 via-[#312e81]/96 to-[#262366]/96',
      'bg-gradient-to-br from-[#4c1d95]/95 via-[#3b0764]/96 to-[#2e054e]/96',
      'bg-gradient-to-br from-[#2e1065]/96 via-[#230c4d]/97 to-[#180736]/97',
      'bg-gradient-to-br from-[#1e1b4b]/97 via-[#161438]/98 to-[#0e0c24]/98',
    ],
    waterfallFooterBg: 'bg-gradient-to-br from-[#120d2e]/98 via-[#0b081f]/98 to-[#070514]/99',
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight Obsidian',
    tagline: 'Deep Abyssal Navy · Eye-Calm Matte Glass',
    accentHex: '#38bdf8',
    secondaryHex: '#60a5fa',
    swatchGradient: 'from-[#1e3a5f] via-[#14223d] to-[#090d1a]',
    headerBg: 'bg-gradient-to-r from-[#070d1c]/96 via-[#0d1930]/94 to-[#070d1c]/96',
    headerSubBarBg: 'bg-[#050914]/92',
    headerBorder: 'border-sky-200/14',
    headerPillBg: 'bg-[#101e38]/85 border-sky-200/18',
    headerInputBg: 'bg-[#070d1c]',
    topRuleBg: 'bg-gradient-to-r from-transparent via-sky-400/70 to-transparent',
    logoBadgeBg:
      'bg-gradient-to-br from-sky-300 via-sky-400 to-blue-500 border-sky-200/65 shadow-[0_6px_18px_-4px_rgba(56,189,248,0.35),inset_0_1.5px_0_rgba(255,255,255,0.7)]',
    logoBadgeText: 'text-[#050e1f]',
    accentText: 'text-sky-300',
    accentHoverText: 'hover:text-sky-200',
    subAccentText: 'text-slate-300/75',
    accentBadge: 'bg-sky-500/18 border-sky-400/35 text-sky-200',
    primaryCtaBg:
      'bg-gradient-to-r from-sky-300 via-sky-400 to-blue-400 hover:from-sky-200 hover:to-blue-300 text-[#050e1f] border-sky-200/70 shadow-[0_6px_16px_-4px_rgba(56,189,248,0.38)]',
    navContainerBg: 'bg-gradient-to-b from-[#081020] via-[#0b162b] to-[#050914]',
    navGlowPrimary: 'bg-sky-400/10',
    navGlowSecondary: 'bg-indigo-400/10',
    navTitleBox: 'text-sky-300 bg-[#101e38]/85 border-sky-200/18',
    navSectionLabel: 'text-slate-300/65',
    navIconInactive:
      'bg-white/[0.08] text-sky-300 border-white/10 group-hover:text-white group-hover:border-sky-400/35',
    navActiveBg:
      'bg-gradient-to-r from-sky-300 via-sky-400 to-blue-400 text-[#050e1f] font-extrabold border border-sky-200/80 shadow-[0_8px_20px_-6px_rgba(56,189,248,0.45),inset_0_1px_0_rgba(255,255,255,0.65)]',
    navActiveText: 'text-[#050e1f]',
    navActiveIcon: 'text-[#050e1f]',
    navActiveIconWell: 'bg-[#050e1f]/12 text-[#050e1f] border-[#050e1f]/15',
    navActiveBadge: 'bg-[#050e1f] text-sky-300',
    mobileStripBg: 'bg-[#081020]/96',
    mobileChipActive:
      'bg-gradient-to-r from-sky-300 via-sky-400 to-blue-400 text-[#050e1f] font-extrabold border-sky-200/80 shadow-xs',
    mobileDockActive:
      'bg-slate-800 text-sky-300 shadow-[0_6px_16px_-3px_rgba(15,23,42,0.5),inset_0_1px_0_rgba(255,255,255,0.5)] scale-105',
    mobileDrawerIcon: 'text-sky-700',
    primaryBtn:
      'bg-slate-800/95 hover:bg-slate-700 text-white border border-white/25 shadow-[0_6px_20px_-4px_rgba(15,23,42,0.4)]',
    pageBg: 'liquid-glass-canvas',
    waterfallMenuTop: 'bg-gradient-to-br from-[#1b3654]/96 via-[#162b45]/96 to-[#112138]/97',
    waterfallHeaderRow: 'bg-gradient-to-r from-[#19304d]/96 via-[#14253e]/97 to-[#0f1c33]/97',
    waterfallSubBarRow: 'bg-gradient-to-r from-[#122038]/97 via-[#0e192e]/97 to-[#0a1324]/97',
    waterfallHeroBg: 'bg-gradient-to-r from-[#162c47]/96 via-[#112138]/97 to-[#0a1224]/98',
    waterfallBands: [
      'bg-gradient-to-br from-[#1a3350]/95 via-[#152942]/96 to-[#112136]/96',
      'bg-gradient-to-br from-[#162742]/96 via-[#121f36]/97 to-[#0e192b]/97',
      'bg-gradient-to-br from-[#16203b]/96 via-[#111930]/97 to-[#0c1224]/97',
      'bg-gradient-to-br from-[#13182e]/97 via-[#0e1224]/98 to-[#090c1a]/98',
      'bg-gradient-to-br from-[#0d1121]/98 via-[#090c17]/98 to-[#060810]/99',
    ],
    waterfallFooterBg: 'bg-gradient-to-br from-[#080b14]/98 via-[#05070e]/99 to-[#030408]/99',
  },
  forest: {
    id: 'forest',
    name: 'Deep Forest Moss',
    tagline: 'Dark Spruce & Jade · Zero-Glare Green',
    accentHex: '#34d399',
    secondaryHex: '#2dd4bf',
    swatchGradient: 'from-[#184a40] via-[#10332b] to-[#061713]',
    headerBg: 'bg-gradient-to-r from-[#061411]/96 via-[#0c241e]/94 to-[#061411]/96',
    headerSubBarBg: 'bg-[#040d0b]/92',
    headerBorder: 'border-emerald-200/14',
    headerPillBg: 'bg-[#102e27]/85 border-emerald-200/18',
    headerInputBg: 'bg-[#061411]',
    topRuleBg: 'bg-gradient-to-r from-transparent via-emerald-400/70 to-transparent',
    logoBadgeBg:
      'bg-gradient-to-br from-emerald-300 via-emerald-400 to-teal-500 border-emerald-200/65 shadow-[0_6px_18px_-4px_rgba(16,185,129,0.35),inset_0_1.5px_0_rgba(255,255,255,0.7)]',
    logoBadgeText: 'text-[#041712]',
    accentText: 'text-emerald-300',
    accentHoverText: 'hover:text-emerald-200',
    subAccentText: 'text-emerald-200/70',
    accentBadge: 'bg-emerald-500/18 border-emerald-400/35 text-emerald-200',
    primaryCtaBg:
      'bg-gradient-to-r from-emerald-300 via-emerald-400 to-teal-400 hover:from-emerald-200 hover:to-teal-300 text-[#041712] border-emerald-200/70 shadow-[0_6px_16px_-4px_rgba(16,185,129,0.38)]',
    navContainerBg: 'bg-gradient-to-b from-[#071713] via-[#0b221c] to-[#040f0c]',
    navGlowPrimary: 'bg-emerald-400/10',
    navGlowSecondary: 'bg-teal-400/10',
    navTitleBox: 'text-emerald-300 bg-[#102e27]/85 border-emerald-200/18',
    navSectionLabel: 'text-emerald-200/60',
    navIconInactive:
      'bg-white/[0.08] text-emerald-300 border-white/10 group-hover:text-emerald-200 group-hover:border-emerald-400/35',
    navActiveBg:
      'bg-gradient-to-r from-emerald-300 via-emerald-400 to-teal-400 text-[#041712] font-extrabold border border-emerald-200/80 shadow-[0_8px_20px_-6px_rgba(16,185,129,0.45),inset_0_1px_0_rgba(255,255,255,0.65)]',
    navActiveText: 'text-[#041712]',
    navActiveIcon: 'text-[#041712]',
    navActiveIconWell: 'bg-[#041712]/12 text-[#041712] border-[#041712]/15',
    navActiveBadge: 'bg-[#041712] text-emerald-300',
    mobileStripBg: 'bg-[#071713]/96',
    mobileChipActive:
      'bg-gradient-to-r from-emerald-300 via-emerald-400 to-teal-400 text-[#041712] font-extrabold border-emerald-200/80 shadow-xs',
    mobileDockActive:
      'bg-emerald-800 text-emerald-200 shadow-[0_6px_16px_-3px_rgba(6,78,59,0.55),inset_0_1px_0_rgba(255,255,255,0.5)] scale-105',
    mobileDrawerIcon: 'text-emerald-700',
    primaryBtn:
      'bg-emerald-800/95 hover:bg-emerald-700 text-white border border-white/25 shadow-[0_6px_20px_-4px_rgba(6,78,59,0.45)]',
    pageBg: 'liquid-glass-canvas',
    waterfallMenuTop: 'bg-gradient-to-br from-[#194d42]/96 via-[#144036]/96 to-[#0f332b]/97',
    waterfallHeaderRow: 'bg-gradient-to-r from-[#17473c]/96 via-[#11382f]/97 to-[#0c2922]/97',
    waterfallSubBarRow: 'bg-gradient-to-r from-[#103028]/97 via-[#0c261f]/97 to-[#081c17]/97',
    waterfallHeroBg: 'bg-gradient-to-r from-[#144036]/96 via-[#0d2e26]/97 to-[#071c17]/98',
    waterfallBands: [
      'bg-gradient-to-br from-[#17453b]/95 via-[#133830]/96 to-[#0e2b25]/96',
      'bg-gradient-to-br from-[#12382e]/96 via-[#0e2e26]/97 to-[#0a241d]/97',
      'bg-gradient-to-br from-[#0e2e24]/96 via-[#0a241c]/97 to-[#071b15]/97',
      'bg-gradient-to-br from-[#0b211b]/97 via-[#081a15]/98 to-[#05120e]/98',
      'bg-gradient-to-br from-[#071713]/98 via-[#05100d]/98 to-[#030a08]/99',
    ],
    waterfallFooterBg: 'bg-gradient-to-br from-[#040f0c]/98 via-[#030a08]/99 to-[#020605]/99',
  },
  velvet: {
    id: 'velvet',
    name: 'Deep Velvet Plum',
    tagline: 'Dark Burgundy-Plum · Soft Mulberry Glass',
    accentHex: '#c084fc',
    secondaryHex: '#f0abfc',
    swatchGradient: 'from-[#4c234d] via-[#311638] to-[#17091c]',
    headerBg: 'bg-gradient-to-r from-[#140819]/96 via-[#230e2c]/94 to-[#140819]/96',
    headerSubBarBg: 'bg-[#0d0511]/92',
    headerBorder: 'border-purple-200/14',
    headerPillBg: 'bg-[#2b1236]/85 border-purple-200/18',
    headerInputBg: 'bg-[#140819]',
    topRuleBg: 'bg-gradient-to-r from-transparent via-purple-400/70 to-transparent',
    logoBadgeBg:
      'bg-gradient-to-br from-purple-300 via-fuchsia-300 to-purple-400 border-purple-200/65 shadow-[0_6px_18px_-4px_rgba(192,132,252,0.35),inset_0_1.5px_0_rgba(255,255,255,0.7)]',
    logoBadgeText: 'text-[#1c0824]',
    accentText: 'text-purple-300',
    accentHoverText: 'hover:text-purple-200',
    subAccentText: 'text-fuchsia-200/70',
    accentBadge: 'bg-purple-500/18 border-purple-400/35 text-purple-200',
    primaryCtaBg:
      'bg-gradient-to-r from-purple-300 via-fuchsia-300 to-purple-400 hover:from-purple-200 hover:to-fuchsia-200 text-[#1c0824] border-purple-200/70 shadow-[0_6px_16px_-4px_rgba(192,132,252,0.38)]',
    navContainerBg: 'bg-gradient-to-b from-[#16091c] via-[#220d2b] to-[#0d0511]',
    navGlowPrimary: 'bg-purple-400/10',
    navGlowSecondary: 'bg-fuchsia-400/10',
    navTitleBox: 'text-purple-300 bg-[#2b1236]/85 border-purple-200/18',
    navSectionLabel: 'text-purple-200/60',
    navIconInactive:
      'bg-white/[0.08] text-purple-300 border-white/10 group-hover:text-purple-200 group-hover:border-purple-400/35',
    navActiveBg:
      'bg-gradient-to-r from-purple-300 via-fuchsia-300 to-purple-400 text-[#1c0824] font-extrabold border border-purple-200/80 shadow-[0_8px_20px_-6px_rgba(192,132,252,0.45),inset_0_1px_0_rgba(255,255,255,0.65)]',
    navActiveText: 'text-[#1c0824]',
    navActiveIcon: 'text-[#1c0824]',
    navActiveIconWell: 'bg-[#1c0824]/12 text-[#1c0824] border-[#1c0824]/15',
    navActiveBadge: 'bg-[#1c0824] text-purple-300',
    mobileStripBg: 'bg-[#16091c]/96',
    mobileChipActive:
      'bg-gradient-to-r from-purple-300 via-fuchsia-300 to-purple-400 text-[#1c0824] font-extrabold border-purple-200/80 shadow-xs',
    mobileDockActive:
      'bg-purple-900 text-purple-200 shadow-[0_6px_16px_-3px_rgba(88,28,135,0.55),inset_0_1px_0_rgba(255,255,255,0.5)] scale-105',
    mobileDrawerIcon: 'text-purple-800',
    primaryBtn:
      'bg-purple-900/95 hover:bg-purple-800 text-white border border-white/25 shadow-[0_6px_20px_-4px_rgba(88,28,135,0.45)]',
    pageBg: 'liquid-glass-canvas',
    waterfallMenuTop: 'bg-gradient-to-br from-[#4b234d]/96 via-[#3d1b42]/96 to-[#311438]/97',
    waterfallHeaderRow: 'bg-gradient-to-r from-[#451f48]/96 via-[#37183d]/97 to-[#2b1133]/97',
    waterfallSubBarRow: 'bg-gradient-to-r from-[#311536]/97 via-[#260f2b]/97 to-[#1c0a21]/97',
    waterfallHeroBg: 'bg-gradient-to-r from-[#3f1c44]/96 via-[#2e1336]/97 to-[#1c0a21]/98',
    waterfallBands: [
      'bg-gradient-to-br from-[#47204a]/95 via-[#39183e]/96 to-[#2e1233]/96',
      'bg-gradient-to-br from-[#3b1940]/96 via-[#2f1236]/97 to-[#240d2b]/97',
      'bg-gradient-to-br from-[#2f1336]/96 via-[#250e2b]/97 to-[#1c0921]/97',
      'bg-gradient-to-br from-[#240d29]/97 via-[#1b0920]/98 to-[#130617]/98',
      'bg-gradient-to-br from-[#19081d]/98 via-[#120514]/98 to-[#0b030d]/99',
    ],
    waterfallFooterBg: 'bg-gradient-to-br from-[#110514]/98 via-[#0a030d]/99 to-[#060108]/99',
  },
  espresso: {
    id: 'espresso',
    name: 'Dark Espresso Bronze',
    tagline: 'Roasted Umber & Gold · Smoked Matte Glass',
    accentHex: '#fbbf24',
    secondaryHex: '#d97706',
    swatchGradient: 'from-[#523422] via-[#362115] to-[#170d07]',
    headerBg: 'bg-gradient-to-r from-[#140c07]/96 via-[#21140c]/94 to-[#140c07]/96',
    headerSubBarBg: 'bg-[#0d0805]/92',
    headerBorder: 'border-amber-200/14',
    headerPillBg: 'bg-[#291910]/85 border-amber-200/18',
    headerInputBg: 'bg-[#140c07]',
    topRuleBg: 'bg-gradient-to-r from-transparent via-amber-400/70 to-transparent',
    logoBadgeBg:
      'bg-gradient-to-br from-amber-300 via-amber-400 to-amber-500 border-amber-200/65 shadow-[0_6px_18px_-4px_rgba(245,158,11,0.35),inset_0_1.5px_0_rgba(255,255,255,0.7)]',
    logoBadgeText: 'text-[#1c1006]',
    accentText: 'text-amber-300',
    accentHoverText: 'hover:text-amber-200',
    subAccentText: 'text-amber-200/70',
    accentBadge: 'bg-amber-500/18 border-amber-400/35 text-amber-200',
    primaryCtaBg:
      'bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 hover:from-amber-200 hover:to-orange-300 text-[#1c1006] border-amber-200/70 shadow-[0_6px_16px_-4px_rgba(245,158,11,0.38)]',
    navContainerBg: 'bg-gradient-to-b from-[#160e08] via-[#21150c] to-[#0d0805]',
    navGlowPrimary: 'bg-amber-400/10',
    navGlowSecondary: 'bg-orange-400/10',
    navTitleBox: 'text-amber-300 bg-[#291910]/85 border-amber-200/18',
    navSectionLabel: 'text-amber-200/60',
    navIconInactive:
      'bg-white/[0.08] text-amber-300 border-white/10 group-hover:text-amber-200 group-hover:border-amber-400/35',
    navActiveBg:
      'bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 text-[#1c1006] font-extrabold border border-amber-200/80 shadow-[0_8px_20px_-6px_rgba(245,158,11,0.45),inset_0_1px_0_rgba(255,255,255,0.65)]',
    navActiveText: 'text-[#1c1006]',
    navActiveIcon: 'text-[#1c1006]',
    navActiveIconWell: 'bg-[#1c1006]/12 text-[#1c1006] border-[#1c1006]/15',
    navActiveBadge: 'bg-[#1c1006] text-amber-300',
    mobileStripBg: 'bg-[#160e08]/96',
    mobileChipActive:
      'bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 text-[#1c1006] font-extrabold border-amber-200/80 shadow-xs',
    mobileDockActive:
      'bg-amber-900 text-amber-200 shadow-[0_6px_16px_-3px_rgba(120,53,15,0.55),inset_0_1px_0_rgba(255,255,255,0.5)] scale-105',
    mobileDrawerIcon: 'text-amber-800',
    primaryBtn:
      'bg-amber-900/95 hover:bg-amber-800 text-white border border-white/25 shadow-[0_6px_20px_-4px_rgba(120,53,15,0.45)]',
    pageBg: 'liquid-glass-canvas',
    waterfallMenuTop: 'bg-gradient-to-br from-[#543522]/96 via-[#452b1b]/96 to-[#382215]/97',
    waterfallHeaderRow: 'bg-gradient-to-r from-[#4d301e]/96 via-[#3d2517]/97 to-[#301d11]/97',
    waterfallSubBarRow: 'bg-gradient-to-r from-[#382215]/97 via-[#2c1a10]/97 to-[#21130b]/97',
    waterfallHeroBg: 'bg-gradient-to-r from-[#452b1b]/96 via-[#331e12]/97 to-[#1f120a]/98',
    waterfallBands: [
      'bg-gradient-to-br from-[#4f3220]/95 via-[#402819]/96 to-[#331f13]/96',
      'bg-gradient-to-br from-[#402819]/96 via-[#331f13]/97 to-[#26170e]/97',
      'bg-gradient-to-br from-[#331f13]/96 via-[#27170e]/97 to-[#1c1009]/97',
      'bg-gradient-to-br from-[#26160d]/97 via-[#1c1009]/98 to-[#140b06]/98',
      'bg-gradient-to-br from-[#1a0f08]/98 via-[#120a05]/98 to-[#0b0603]/99',
    ],
    waterfallFooterBg: 'bg-gradient-to-br from-[#100905]/98 via-[#0a0503]/99 to-[#060302]/99',
  },
  rose: {
    id: 'rose',
    name: 'Deep Burgundy',
    tagline: 'Velvet Garnet Glass · Muted Wine',
    accentHex: '#fb7185',
    secondaryHex: '#e11d48',
    swatchGradient: 'from-[#9f1239] via-[#6b0f2b] to-[#380718]',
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
    waterfallMenuTop: 'bg-gradient-to-br from-[#881337]/96 via-[#751030]/96 to-[#610d27]/97',
    waterfallHeaderRow: 'bg-gradient-to-r from-[#881337]/96 via-[#6e0f2d]/97 to-[#570b23]/97',
    waterfallSubBarRow: 'bg-gradient-to-r from-[#6b0f2b]/97 via-[#520b21]/97 to-[#3d0718]/97',
    waterfallHeroBg: 'bg-gradient-to-r from-[#781131]/96 via-[#590c24]/97 to-[#380718]/98',
    waterfallBands: [
      'bg-gradient-to-br from-[#881337]/95 via-[#73102f]/96 to-[#5e0c26]/96',
      'bg-gradient-to-br from-[#700f2d]/96 via-[#5c0c25]/97 to-[#4a091d]/97',
      'bg-gradient-to-br from-[#590c24]/96 via-[#47091c]/97 to-[#380716]/97',
      'bg-gradient-to-br from-[#42081a]/97 via-[#330614]/98 to-[#24040e]/98',
      'bg-gradient-to-br from-[#2e0512]/98 via-[#21030c]/98 to-[#140207]/99',
    ],
    waterfallFooterBg: 'bg-gradient-to-br from-[#1a030a]/98 via-[#100206]/99 to-[#080103]/99',
  },
  slate: {
    id: 'slate',
    name: 'Liquid Titanium',
    tagline: 'Graphite Slate Glass · Chrome Smoke',
    accentHex: '#94a3b8',
    secondaryHex: '#cbd5e1',
    swatchGradient: 'from-[#475569] via-[#334155] to-[#0f172a]',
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
    waterfallMenuTop: 'bg-gradient-to-br from-[#475569]/96 via-[#334155]/96 to-[#1e293b]/97',
    waterfallHeaderRow: 'bg-gradient-to-r from-[#475569]/96 via-[#334155]/97 to-[#1e293b]/97',
    waterfallSubBarRow: 'bg-gradient-to-r from-[#334155]/97 via-[#1e293b]/97 to-[#0f172a]/97',
    waterfallHeroBg: 'bg-gradient-to-r from-[#3b4759]/96 via-[#1e293b]/97 to-[#0f172a]/98',
    waterfallBands: [
      'bg-gradient-to-br from-[#475569]/95 via-[#334155]/96 to-[#243042]/96',
      'bg-gradient-to-br from-[#334155]/96 via-[#263245]/97 to-[#1a2433]/97',
      'bg-gradient-to-br from-[#273245]/96 via-[#1e293b]/97 to-[#141c29]/97',
      'bg-gradient-to-br from-[#1b2433]/97 via-[#141c29]/98 to-[#0d131d]/98',
      'bg-gradient-to-br from-[#121824]/98 via-[#0d121c]/98 to-[#070a12]/99',
    ],
    waterfallFooterBg: 'bg-gradient-to-br from-[#090d14]/98 via-[#06090e]/99 to-[#030508]/99',
  },
  dark: {
    id: 'dark',
    name: 'Dark Mode',
    tagline: 'Midnight Slate Dark · Vivid Material Accents',
    isDark: true,
    accentHex: '#ab47bc',
    secondaryHex: '#26c6da',
    swatchGradient: 'from-[#ab47bc] via-[#202940] to-[#1a2035]',
    headerBg: 'bg-gradient-to-r from-[#171d30]/98 via-[#1e263d]/96 to-[#171d30]/98 backdrop-blur-xs',
    headerSubBarBg: 'bg-[#131829]/95',
    headerBorder: 'border-[#2b3553]',
    headerPillBg: 'bg-[#202940]/90 border-[#334063]',
    headerInputBg: 'bg-[#141a2b]',
    topRuleBg: 'bg-gradient-to-r from-transparent via-[#ab47bc]/85 to-transparent',
    logoBadgeBg:
      'bg-gradient-to-br from-[#ab47bc] via-[#9c27b0] to-[#7b1fa2] border-purple-300/40 shadow-[0_6px_18px_-4px_rgba(171,71,188,0.5),inset_0_1.5px_0_rgba(255,255,255,0.35)]',
    logoBadgeText: 'text-white',
    accentText: 'text-purple-300',
    accentHoverText: 'hover:text-purple-200',
    subAccentText: 'text-slate-300/80',
    accentBadge: 'bg-purple-500/20 border-purple-400/40 text-purple-200 backdrop-blur-xs',
    primaryCtaBg:
      'bg-gradient-to-r from-[#ab47bc] via-[#9c27b0] to-[#8e24aa] hover:from-[#ba68c8] hover:to-[#9c27b0] text-white border-purple-300/40 shadow-[0_6px_16px_-4px_rgba(156,39,176,0.55)]',
    navContainerBg: 'bg-gradient-to-b from-[#1a2035] via-[#171d30] to-[#121728]',
    navGlowPrimary: 'bg-purple-500/15',
    navGlowSecondary: 'bg-cyan-400/10',
    navTitleBox: 'text-purple-200 bg-[#202940]/90 border-[#2f3b5c]',
    navSectionLabel: 'text-slate-400',
    navIconInactive:
      'bg-white/[0.06] text-slate-300 border-white/10 group-hover:text-white group-hover:border-purple-400/35',
    navActiveBg:
      'bg-gradient-to-r from-[#ab47bc] via-[#9c27b0] to-[#8e24aa] text-white font-semibold border border-purple-300/40 shadow-[0_8px_20px_-6px_rgba(156,39,176,0.6),inset_0_1px_0_rgba(255,255,255,0.28)]',
    navActiveText: 'text-white',
    navActiveIcon: 'text-white',
    navActiveIconWell: 'bg-white/15 text-white border-white/25',
    navActiveBadge: 'bg-white text-[#1a2035]',
    mobileStripBg: 'bg-[#171d30]/96',
    mobileChipActive:
      'bg-gradient-to-r from-[#ab47bc] via-[#9c27b0] to-[#8e24aa] text-white font-extrabold border-purple-300/50 shadow-xs',
    mobileDockActive:
      'bg-gradient-to-r from-[#ab47bc] via-[#9c27b0] to-[#8e24aa] text-white shadow-[0_6px_16px_-3px_rgba(156,39,176,0.6),inset_0_1px_0_rgba(255,255,255,0.35)] scale-105',
    mobileDrawerIcon: 'text-purple-400',
    primaryBtn:
      'bg-gradient-to-r from-[#ab47bc] to-[#8e24aa] hover:from-[#ba68c8] hover:to-[#9c27b0] text-white border border-purple-300/35 shadow-[0_6px_20px_-4px_rgba(156,39,176,0.48)]',
    pageBg: 'liquid-glass-canvas',
    waterfallMenuTop: 'bg-gradient-to-br from-[#232d47]/98 via-[#1d253b]/98 to-[#181f33]/99',
    waterfallHeaderRow: 'bg-gradient-to-r from-[#1b2236]/98 via-[#202940]/98 to-[#181f33]/98',
    waterfallSubBarRow: 'bg-gradient-to-r from-[#151b2c]/98 via-[#1a2236]/98 to-[#141a2b]/98',
    waterfallHeroBg: 'bg-gradient-to-r from-[#242e4a]/98 via-[#202940]/98 to-[#181f33]/99',
    waterfallBands: [
      'bg-gradient-to-br from-[#202940]/98 via-[#1c243a]/98 to-[#182034]/99',
      'bg-gradient-to-br from-[#1d253b]/98 via-[#1a2136]/98 to-[#161c30]/99',
      'bg-gradient-to-br from-[#1b2236]/98 via-[#181e31]/98 to-[#141a2b]/99',
      'bg-gradient-to-br from-[#181e31]/98 via-[#151b2c]/98 to-[#121726]/99',
      'bg-gradient-to-br from-[#151b2c]/98 via-[#121726]/98 to-[#0f1320]/99',
    ],
    waterfallFooterBg: 'bg-gradient-to-br from-[#121726]/99 via-[#0f1422]/99 to-[#0c101c]/99',
  },
  'matt-black': {
    id: 'matt-black',
    name: 'Matt Black',
    tagline: 'Pure Flat Matte Black · Zero Gradients',
    isDark: true,
    accentHex: '#e4e4e7',
    secondaryHex: '#a1a1aa',
    swatchGradient: 'from-[#111113] via-[#111113] to-[#111113]',
    headerBg: 'bg-[#111113]',
    headerSubBarBg: 'bg-[#0d0d0f]',
    headerBorder: 'border-[#26262a]',
    headerPillBg: 'bg-[#18181b] border-[#2c2c31]',
    headerInputBg: 'bg-[#0d0d0f]',
    topRuleBg: 'bg-[#2c2c31]',
    logoBadgeBg: 'bg-[#242428] border-[#3f3f46]',
    logoBadgeText: 'text-white',
    accentText: 'text-zinc-200',
    accentHoverText: 'hover:text-white',
    subAccentText: 'text-zinc-400',
    accentBadge: 'bg-[#1e1e22] border-[#34343a] text-zinc-200',
    primaryCtaBg: 'bg-[#e4e4e7] hover:bg-white text-[#09090b] border-[#d4d4d8]',
    navContainerBg: 'bg-[#111113]',
    navGlowPrimary: 'bg-transparent',
    navGlowSecondary: 'bg-transparent',
    navTitleBox: 'text-zinc-200 bg-[#18181b] border-[#2a2a2f]',
    navSectionLabel: 'text-zinc-400',
    navIconInactive:
      'bg-[#18181b] text-zinc-300 border-[#26262a] group-hover:text-white group-hover:border-[#3f3f46]',
    navActiveBg: 'bg-[#27272a] text-white font-semibold border border-[#3f3f46]',
    navActiveText: 'text-white',
    navActiveIcon: 'text-white',
    navActiveIconWell: 'bg-[#323238] text-white border-[#44444d]',
    navActiveBadge: 'bg-[#e4e4e7] text-[#09090b]',
    mobileStripBg: 'bg-[#111113]',
    mobileChipActive: 'bg-[#27272a] text-white font-bold border-[#3f3f46]',
    mobileDockActive: 'bg-[#27272a] text-white border border-[#3f3f46] scale-105',
    mobileDrawerIcon: 'text-zinc-200',
    primaryBtn: 'bg-[#27272a] hover:bg-[#323238] text-white border border-[#3f3f46]',
    pageBg: 'liquid-glass-canvas',
    waterfallMenuTop: 'bg-[#151518]',
    waterfallHeaderRow: 'bg-[#131316]',
    waterfallSubBarRow: 'bg-[#0e0e10]',
    waterfallHeroBg: 'bg-[#141416]',
    waterfallBands: [
      'bg-[#131316]',
      'bg-[#111114]',
      'bg-[#101012]',
      'bg-[#0e0e10]',
      'bg-[#0c0c0e]',
    ],
    waterfallFooterBg: 'bg-[#0a0a0c]',
  },
};

const LEGACY_THEME_MAP: Record<string, string> = {
  blue: 'midnight',
  purple: 'velvet',
  amber: 'espresso',
};

export function getThemeConfig(themeId?: string): ThemeConfig {
  const rawKey = (themeId || 'sapphire').toLowerCase();
  const key = LEGACY_THEME_MAP[rawKey] || rawKey;
  return APP_THEMES[key] || APP_THEMES['sapphire'];
}
