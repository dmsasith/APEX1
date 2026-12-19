import React, { useState, useEffect } from 'react';
import {
  Boxes,
  ShieldCheck,
  Building2,
  Users2,
  Send,
  Truck,
  CheckCircle2,
  ArrowRight,
  Database,
  FileSpreadsheet,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  LogIn,
  Check,
  QrCode,
  Zap,
  Layers,
  CheckCheck,
  Crown,
  CreditCard,
  Gift,
  FolderKanban,
  Radio,
  HardHat,
  Droplets,
  Warehouse,
  BookOpen,
  Play,
  ArrowUp,
  Infinity as InfinityIcon,
  Video,
  AlertTriangle,
  Sun,
  Hammer,
  LayoutGrid,
  Trees,
  Ruler,
  Wind,
  Camera,
  Printer,
  RotateCcw,
  ClipboardCheck,
  ShieldAlert,
  X,
  Maximize2,
} from 'lucide-react';
import { TenantSignupModal, LandingSelectedPlan } from './TenantSignupModal';
import { SystemUserGuideView } from './SystemUserGuideView';
import { LegalPoliciesView } from './LegalPoliciesView';
import { LandingTestimonialsSection } from './LandingTestimonialsSection';
import { LegalDocId } from './legalPoliciesData';
import { useStock } from '../../context/StockContext';
import { useDeviceType } from '../../context/DeviceContext';
import {
  SubscriptionPaymentCurrency,
  computePlatformPricingMetrics,
  LandingVideoTab,
  normalizeLandingVideos,
  extractYouTubeVideoInfo,
} from '../../types';
import { CurrencyRateSelector } from '../subscription/CurrencyRateSelector';
import { SplitActionButton } from '../common/SplitActionButton';
import { PWAInstallButton } from '../common/PWAInstallButton';
import {
  ExcelManualBrandMark,
  SortlyBrandMark,
  ZohoInventoryBrandMark,
  InFlowCin7BrandMark,
  LegacyErpBrandMark,
} from './CompetitorBrandMarks';
import {
  type FxRatesMap,
  convertUsdToCurrency,
  fetchLiveMultiCurrencyRates,
  formatConvertedCurrency,
  getCurrencyMeta,
  readCachedFxSnapshot,
} from '../../utils/subscriptionCurrencyUtils';
import indTelecomFtthFiberImg from '../../assets/images/ind_telecom_ftth_fiber_1796362926752.webp';
import heroWarehouseBlueprintImg from '../../assets/images/hero_warehouse_blueprint_planning_1796323471852.webp';
import heroCivilCraneImg from '../../assets/images/hero_civil_crane_construction_1796323472748.webp';
import builtForSapphireImg from '../../assets/images/built_for_sapphire_1796657983468.webp';
import indElectricalPowerMepImg from '../../assets/images/ind_electrical_power_mep_1796325895865.webp';
import indWaterPipelineUtilityImg from '../../assets/images/ind_water_pipeline_utility_1796325898254.webp';
import indSolarPvEnergyImg from '../../assets/images/ind_solar_pv_energy_1796325897935.webp';
import indInteriorJoineryCeilingImg from '../../assets/images/ind_interior_joinery_ceiling_1796325897623.webp';
import indCeilingGypsumGridImg from '../../assets/images/ind_ceiling_gypsum_grid_1796349675198.webp';
import indLandscapingIrrigationImg from '../../assets/images/ind_landscaping_irrigation_works_1796349674719.webp';
import indAluminumGlazingFacadeImg from '../../assets/images/ind_aluminum_glazing_facade_1796349677311.webp';
import indAluminumHvacMepImg from '../../assets/images/ind_aluminum_hvac_mep_1796325899060.webp';
import indLandscapingCctvSecurityImg from '../../assets/images/ind_landscaping_cctv_security_1796325901087.webp';

interface LandingPageProps {
  onOpenLogin: () => void;
  onOpenSignup?: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenLogin, onOpenSignup }) => {
  const { platformPricing } = useStock();
  const { isMobileDevice } = useDeviceType();
  const pricingMetrics = computePlatformPricingMetrics(platformPricing);

  const [isSignupOpen, setIsSignupOpen] = useState(false);
  const [selectedSignupPlan, setSelectedSignupPlan] = useState<LandingSelectedPlan>('trial');
  const [activeOverviewSection, setActiveOverviewSection] = useState<string>('');
  const [videoThumbFailedId, setVideoThumbFailedId] = useState<string | null>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [displayCurrency, setDisplayCurrency] = useState<SubscriptionPaymentCurrency>('USD');
  const [fxRates, setFxRates] = useState<FxRatesMap>(() => readCachedFxSnapshot().rates);
  const [isLiveFx, setIsLiveFx] = useState<boolean>(() => readCachedFxSnapshot().isLive);
  const [isRefreshingFx, setIsRefreshingFx] = useState<boolean>(false);

  const openSignupWithPlan = (plan: LandingSelectedPlan = 'trial') => {
    setSelectedSignupPlan(plan);
    if (onOpenSignup) {
      onOpenSignup();
      return;
    }
    setIsSignupOpen(true);
  };

  useEffect(() => {
    let mounted = true;
    fetchLiveMultiCurrencyRates({ forceRefresh: true }).then((snap) => {
      if (!mounted) return;
      setFxRates(snap.rates);
      setIsLiveFx(snap.isLive);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleRefreshLandingFx = async () => {
    setIsRefreshingFx(true);
    try {
      const snap = await fetchLiveMultiCurrencyRates({ forceRefresh: true });
      setFxRates(snap.rates);
      setIsLiveFx(snap.isLive);
    } finally {
      setIsRefreshingFx(false);
    }
  };

  const displayCurrencyMeta = getCurrencyMeta(displayCurrency);
  const displayMonthlyPrice = formatConvertedCurrency(
    convertUsdToCurrency(pricingMetrics.monthlyPrice, displayCurrency, fxRates),
    displayCurrency
  );
  const displayAnnualPrice = formatConvertedCurrency(
    convertUsdToCurrency(pricingMetrics.annualPrice, displayCurrency, fxRates),
    displayCurrency
  );
  const displayAnnualMonthlyEqv = formatConvertedCurrency(
    convertUsdToCurrency(pricingMetrics.annualMonthlyEquivalent, displayCurrency, fxRates),
    displayCurrency
  );
  const displayAnnualSavings = formatConvertedCurrency(
    convertUsdToCurrency(pricingMetrics.annualSavingsAmount, displayCurrency, fxRates),
    displayCurrency
  );
  const displayZeroPrice = displayCurrency === 'LKR' ? 'Rs. 0' : `${displayCurrencyMeta.symbol}0`;
  const displayExtraSiteMonthly = formatConvertedCurrency(
    convertUsdToCurrency(pricingMetrics.extraSiteMonthlyPrice, displayCurrency, fxRates),
    displayCurrency
  );

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 400) {
        setShowBackToTop(true);
      } else {
        setShowBackToTop(false);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const [activeLandingTab, setActiveLandingTab] = useState<
    'overview' | 'guide' | 'privacy' | 'refund' | 'terms'
  >(() => {
    if (typeof window !== 'undefined') {
      const pageParam = new URLSearchParams(window.location.search).get('page')?.trim().toLowerCase();
      const hashParam = window.location.hash.replace('#', '').trim().toLowerCase();
      const target = pageParam || hashParam;
      if (target === 'privacy' || target === 'privacy-policy') return 'privacy';
      if (target === 'refund' || target === 'refund-policy') return 'refund';
      if (target === 'terms' || target === 'terms-and-conditions') return 'terms';
      if (target === 'guide' || target === 'user-guide') return 'guide';
    }
    return 'overview';
  });
  const [activeFaq, setActiveFaq] = useState<number | null>(0);
  const [selectedIndustryIdx, setSelectedIndustryIdx] = useState<number>(0);
  const [isIntroVideoPlaying, setIsIntroVideoPlaying] = useState<boolean>(false);
  const landingVideos: LandingVideoTab[] = normalizeLandingVideos(platformPricing.landingVideos);
  const [selectedVideoTabId, setSelectedVideoTabId] = useState<string>(
    () => normalizeLandingVideos(platformPricing.landingVideos)[0]?.id || 'vid-introduction'
  );
  const activeVideoTab =
    landingVideos.find((v) => v.id === selectedVideoTabId) || landingVideos[0];
  const activeYoutubeInfo = extractYouTubeVideoInfo(activeVideoTab?.youtubeUrl);
  const [comparisonCategory, setComparisonCategory] = useState<
    'all' | 'pricing' | 'warehouse' | 'field' | 'projects' | 'security'
  >('all');
  const [showComparisonModal, setShowComparisonModal] = useState<boolean>(false);
  const [selectedWorkflowStep, setSelectedWorkflowStep] = useState<number>(0);

  useEffect(() => {
    if (!showComparisonModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowComparisonModal(false);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showComparisonModal]);

  const syncPageParamInUrl = (slug: string | null) => {
    if (typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      if (slug) {
        url.searchParams.set('page', slug);
      } else {
        url.searchParams.delete('page');
      }
      window.history.replaceState({}, document.title, url.toString());
    } catch {
      // ignore history errors
    }
  };

  const handleOpenGuideTab = () => {
    setActiveLandingTab('guide');
    setActiveOverviewSection('');
    syncPageParamInUrl('user-guide');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPolicyTab = (policy: LegalDocId) => {
    const slugMap: Record<LegalDocId, string> = {
      privacy: 'privacy-policy',
      refund: 'refund-policy',
      terms: 'terms-and-conditions',
    };
    setActiveLandingTab(policy);
    setActiveOverviewSection('');
    syncPageParamInUrl(slugMap[policy]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSwitchToOverviewSection = (sectionId?: string) => {
    setActiveLandingTab('overview');
    setActiveOverviewSection(sectionId || '');
    syncPageParamInUrl(null);
    if (sectionId) {
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 40);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Pain-to-Solution Challenges ("Sound Familiar?")
  const painToSolutionItems = [
    {
      icon: ShieldAlert,
      painTitle: 'Unexplained Material & Stock Loss',
      painDesc:
        'Materials disappearing between central store, site yards, and field crews with no clear custody trail.',
      solutionLabel: '2-Tier / 3-Tier Custody Ledger',
      solutionDesc:
        'Track every unit in real time across Central HQ, Regional & Sub-Sites, and Crew In-Hand balances with signed transfer notes.',
    },
    {
      icon: AlertTriangle,
      painTitle: 'Hidden Wastage & Offcut Costs',
      painDesc:
        'No separation between actual installed quantities and wastage/scrap, eating into project profit margins.',
      solutionLabel: 'Installed Qty + Wastage Qty',
      solutionDesc:
        'Log Installed Qty separately from Wastage/Offcuts per item with live Team In-Hand validation and per-project wastage reports.',
    },
    {
      icon: Gift,
      painTitle: 'Client Free-Issue (FOC) & Audit Headaches',
      painDesc:
        'Struggling to reconcile client-supplied materials and returnable balances during final billing or audits.',
      solutionLabel: '5-Stage Client FOC Reconciliation',
      solutionDesc:
        'Follows Receipt -> Site -> Team -> Usage & Wastage -> Returnable Client Balance with "ALL AREAS" tracking & 1-click A4 PDF audits.',
    },
    {
      icon: FileSpreadsheet,
      painTitle: 'Chaotic Excel, WhatsApp & Paper Slips',
      painDesc:
        'Lost handwritten vouchers, duplicate entries, and zero real-time visibility across multiple active sites.',
      solutionLabel: 'ISO 9001:2015 Digital Control',
      solutionDesc:
        'Auto-numbered RN, IN, PU, RV, BRM & GRN vouchers, single-shot barcode scanning, and Admin Password delete locks.',
    },
  ];

  const [industryTouchStartX, setIndustryTouchStartX] = useState<number | null>(null);

  // Complete 11 Utility, Infrastructure & Finishing Contracting Trades for 3D Book-Flip Coverflow Showcase
  const allElevenIndustries = [
    {
      num: '01',
      shortName: 'Telecom & FTTH',
      tierLabel: 'Core Utility & Telecom',
      icon: Radio,
      badge: '01 · Core Utility & Telecom',
      title: 'Telecom FTTH, OSP & Tower Projects',
      fitLabel: 'Client FOC tracking · Exchange/LEA fields · Cable usage + wastage',
      desc: 'Track fiber cable drums, splice closures, drop wires, poles, and active network hardware across regional and sub-site yards with strict Client FOC section filtering.',
      features: [
        'Main Project -> New Connections & FOC Pool',
        'Installed Qty + Cable/Drop Wastage Tracking',
        'Team In-Hand Ledger & Upstream Returns',
      ],
      image: indTelecomFtthFiberImg,
      imgPos: 'center 32%',
      stockHighlight: 'Fiber Drums · Closures · Drop Wire · Poles',
    },
    {
      num: '02',
      shortName: 'Electrical & MEP',
      tierLabel: 'Core Utility & MEP',
      icon: Zap,
      badge: '02 · Core Utility & MEP',
      title: 'Electrical & Power Distribution (MEP)',
      fitLabel: 'HV/LV cable & switchgear issue · Crew custody · Tool returns',
      desc: 'Control transformers, HV/LV switchgear panels, armored cable drums, and calibrated testing tools issued to field crews with real-time branch balances and IEC section templates.',
      features: [
        'Material Consumables + Testing Tool Custody',
        '2-Tier or 3-Tier Branch-Locked Stock Flow',
        'Supplier PO, GRN & Outward Gate Passes',
      ],
      image: indElectricalPowerMepImg,
      imgPos: 'center 30%',
      stockHighlight: 'Switchgear · Armored Cables · Transformers · Meters',
    },
    {
      num: '03',
      shortName: 'Solar PV & Energy',
      tierLabel: 'Clean Energy EPC',
      icon: Sun,
      badge: '03 · Clean Energy EPC',
      title: 'Solar PV & Net-Metering Installations',
      fitLabel: 'Panels/inverters dispatch · Site/sub-site flow · Net-metering logs',
      desc: 'Manage monocrystalline solar panels, string inverters, DC cables, and aluminum mounting rails across multi-site installation crews with serialized notes and completion audits.',
      features: [
        'Solar PV Section Fields & BOM Auto-Fill',
        'Crew-Wise Usage, Offcuts & Balance Audits',
        'Printable ISO 9001:2015 A4 PDF Vouchers',
      ],
      image: indSolarPvEnergyImg,
      imgPos: 'center 35%',
      stockHighlight: 'PV Modules · String Inverters · Aluminum Rails · DC Cable',
    },
    {
      num: '04',
      shortName: 'Water & Pipelines',
      tierLabel: 'Municipal Infrastructure',
      icon: Droplets,
      badge: '04 · Municipal Infrastructure',
      title: 'Water Supply, Pipeline & Utility Projects',
      fitLabel: 'HDPE/DI pipe issue · Installed vs. wastage · Surplus BRM returns',
      desc: 'Reconcile HDPE and ductile iron pipes, gate valves, water meters, and jointing kits from depot to trench teams, separating installed lengths from wastage and returning surplus upstream.',
      features: [
        'Pipeline & New Connection Section Templates',
        'Multi-Item Upstream Returns (RV & BRM)',
        'Client FOC vs. Company Stock Separation',
      ],
      image: indWaterPipelineUtilityImg,
      imgPos: 'center 40%',
      stockHighlight: 'HDPE/DI Pipes · Brass Gate Valves · Flanges · Water Meters',
    },
    {
      num: '05',
      shortName: 'Civil & Road Works',
      tierLabel: 'Civil & Infrastructure',
      icon: HardHat,
      badge: '05 · Civil & Infrastructure',
      title: 'Civil, Road & Building Construction',
      fitLabel: 'Depot-to-site aggregates, rebar, formwork, heavy fleet & daily usage',
      desc: 'Control cement, reinforcement steel, scaffolding, shuttering props, road base materials, and heavy earthmoving machinery across central yards, regional depots, and active construction zones.',
      features: [
        '3-Tier Central -> Regional -> Sub-Site Transfers',
        'Heavy Machinery, Excavator & Generator Fleet Logs',
        'BOQ Project Usage vs. Site Balance Audits',
      ],
      image: heroCivilCraneImg,
      imgPos: 'center 35%',
      stockHighlight: 'Rebar & Cement · Formwork & Scaffolding · Heavy Fleet',
    },
    {
      num: '06',
      shortName: 'Ceiling Systems',
      tierLabel: 'Ceiling & Finishing',
      icon: LayoutGrid,
      badge: '06 · Ceiling & Finishing',
      title: 'Ceiling Installation — Gypsum, PVC, T-Grid & Acoustic',
      fitLabel: 'Boards, galvanized framing, perimeter trims, wastage & returns',
      desc: 'Control gypsum boards, acoustic mineral fiber tiles, main tees, cross tees, wall angles, and suspension rods across commercial floors with exact installed vs. cut-wastage tracking.',
      features: [
        'Grid Framing & Tile Batch Issue Notes (IN)',
        'Floor-by-Floor Installed vs. Cut-Scrap Logs',
        'Unused Tile & Coil Upstream Returns (RV)',
      ],
      image: indCeilingGypsumGridImg,
      imgPos: 'center 35%',
      stockHighlight: 'Gypsum Sheets · T-Grid Channels · Acoustic Tiles · Hangers',
    },
    {
      num: '07',
      shortName: 'Landscaping & Irrigation',
      tierLabel: 'Outdoor & Garden Works',
      icon: Trees,
      badge: '07 · Outdoor & Garden Works',
      title: 'Landscaping, Hardscaping & Irrigation',
      fitLabel: 'Paving blocks, plants, drip/sprinkler pipes, site stock & wastage',
      desc: 'Track architectural paving stones, turf, nursery plants, PVC irrigation lines, solenoid valves, and outdoor lighting across multiple active project sites and maintenance teams.',
      features: [
        'Hardscape Stone & Nursery Batch Tracking',
        'Irrigation Pipe, Valve & Sprinkler Reconciliation',
        'Machinery, Compactor & Mower Custody Logs',
      ],
      image: indLandscapingIrrigationImg,
      imgPos: 'center 42%',
      stockHighlight: 'Paving Blocks · Sprinkler Valves · Drip Lines · Turf & Plants',
    },
    {
      num: '08',
      shortName: 'Aluminum & Glazing',
      tierLabel: 'Metal & Glass Works',
      icon: Ruler,
      badge: '08 · Metal & Glass Works',
      title: 'Aluminum Fabrication & Curtain Wall Glazing',
      fitLabel: 'Extrusion profiles, tempered glass panels, sealants & bar offcuts',
      desc: 'Issue aluminum extrusion bars, tempered double-glazed units, EPDM gaskets, structural silicone, and window hardware to fabrication and façade hoisting teams with scrap auditing.',
      features: [
        'Profile Bar Length & Offcut Scrap Auditing',
        'Glass Panel & Curtain Wall Site Delivery Logs',
        'Silicone, Fastener & Accessory Consumable Control',
      ],
      image: indAluminumGlazingFacadeImg,
      imgPos: 'center 35%',
      stockHighlight: 'Aluminum Extrusions · Tempered Glass · Structural Silicone',
    },
    {
      num: '09',
      shortName: 'HVAC & Refrigeration',
      tierLabel: 'AC & Ventilation',
      icon: Wind,
      badge: '09 · AC & Ventilation',
      title: 'HVAC, Air Conditioning & Chiller Systems',
      fitLabel: 'VRF/split units, copper coils, nitrile insulation & crew dispatch',
      desc: 'Track indoor/outdoor VRF & split units, copper refrigerant coils, elastomeric insulation, galvanized spiral ducts, and refrigerant gas cylinders issued to MEP ducting and commissioning crews.',
      features: [
        'Indoor/Outdoor AC Unit & Chiller Dispatch',
        'Copper Pipe, Insulation & Refrigerant Gas Logs',
        'Vacuum Pump, Gauge & Brazing Kit Custody',
      ],
      image: indAluminumHvacMepImg,
      imgPos: 'left 25%',
      stockHighlight: 'VRF/Split Units · Copper Coils · Spiral Ducts · Refrigerant',
    },
    {
      num: '10',
      shortName: 'CCTV & Fire Systems',
      tierLabel: 'Security & ELV Alarms',
      icon: Camera,
      badge: '10 · Security & ELV Alarms',
      title: 'CCTV, Access Control & Fire Alarm Systems',
      fitLabel: 'IP cameras, NVRs, fire detectors, CAT6/fiber & multi-site installs',
      desc: 'Maintain complete accountability over IP cameras, NVR servers, biometric readers, addressable smoke detectors, fire-rated cables, and conduits dispatched across multi-branch rollouts.',
      features: [
        'High-Value Camera, NVR & Sensor Custody',
        'CAT6, Fiber & Fire-Rated Cable Drum Tracking',
        'Client FOC vs. Contractor Device Reconciliation',
      ],
      image: indLandscapingCctvSecurityImg,
      imgPos: 'right 30%',
      stockHighlight: 'IP Cameras & NVRs · Fire Detectors · CAT6 & Fire Cable',
    },
    {
      num: '11',
      shortName: 'Pantry & Joinery',
      tierLabel: 'Interior & Woodwork',
      icon: Hammer,
      badge: '11 · Interior & Woodwork',
      title: 'Pantry Cupboards & Interior Joinery',
      fitLabel: 'Boards, soft-close hardware, sheet offcuts & unit-by-unit installs',
      desc: 'Dispatch MDF/HDF boards, laminates, hinges, drawer runners, and quartz tops from factory store to site fitting teams while accounting for usable board offcuts and wastage.',
      features: [
        'Sheet & Board Offcut vs. Scrap Separation',
        'Unit / Apartment-Wise Material Allocation',
        'Power Tool & Laser Level Crew Custody',
      ],
      image: indInteriorJoineryCeilingImg,
      imgPos: 'center 45%',
      stockHighlight: 'MDF/Plywood Boards · Soft-Close Hardware · Laminates',
    },
  ];

  const totalIndustriesCount = allElevenIndustries.length;
  const handlePrevIndustry = () => {
    setSelectedIndustryIdx((prev) => (prev - 1 + totalIndustriesCount) % totalIndustriesCount);
  };
  const handleNextIndustry = () => {
    setSelectedIndustryIdx((prev) => (prev + 1) % totalIndustriesCount);
  };


  const faqs = [
    {
      q: `How does the ${pricingMetrics.trialDays}-Day Free Trial work?`,
      a: `You can register your company workspace in under 60 seconds with zero commitment. No credit card is required to sign up. You get 100% full access to all enterprise modules—including 1 Central HQ Warehouse + ${pricingMetrics.includedSiteBranches} Site Branches, Unlimited Users, Unlimited Field Teams, client-supplied stock tracking, supplier purchase orders, and PDF voucher printing for a full ${pricingMetrics.trialDays} days.`,
    },
    {
      q: `What happens after the ${pricingMetrics.trialDays}-day free trial?`,
      a: `After ${pricingMetrics.trialDays} days, you can choose between our Pro Monthly plan (${displayMonthlyPrice}/mo) or our cost-saving Pro Annual VIP plan (${displayAnnualPrice}/yr — Save ${pricingMetrics.annualSavingsPercent}%). Every plan includes Unlimited Users, Unlimited Field Teams, 1 Central HQ + ${pricingMetrics.includedSiteBranches} Site Branches, and you can add extra Site Branches anytime for +${displayExtraSiteMonthly}/mo per site.`,
    },
    {
      q: 'How does Client-Supplied Free Stock (FOC) & 5-Stage Reconciliation work?',
      a: 'Register the client in the Master Client Register and log their FOC Receipt against a Project (assigned to a single Site Branch OR "🌐 ALL AREAS (All Site Branches)" for island-wide contracts). Both Central Stock and Site Branch Stock highlight these goods with a "Central FOC" badge and follow the clear 5-Stage Reconciliation Flow: 1. Central FOC Receipt -> 2. Site Issue -> 3. Team Issue -> 4. Usage & Wastage -> 5. Returnable Client Balance on Project Completion—complete with color-coded Main Project cards, per-Sub-Project breakdowns, and 1-click A4/PDF individual & consolidated project reports.',
    },
    {
      q: 'How does the "Main Project -> Under New Connections" & "ALL AREAS" structure work?',
      a: 'Across Telecom, Water, Electrical, and Solar sections, you can register a Main Project and nest New Connections underneath it. When recording Daily Progress, only FOC stock allocated to that active section appears in the FOC dropdown—zero cross-section confusion. Plus, selecting "🌐 ALL AREAS (All Site Branches)" on a Project lets any site branch request and consume that project’s FOC stock with consolidated cross-branch reporting.',
    },
    {
      q: 'How does the 3-Tier Hierarchy (Central HQ -> Regional Site -> Optional Sub-Site -> Teams) work?',
      a: 'Under your Central Main Warehouse, you can register Regional Site Branches and optionally nest Sub-Site Branches underneath any Regional Site. Field Teams can be created and managed inside BOTH Regional Site Branches and Sub-Site Branches normally. Parent Regional Branches supply child Sub-Sites either directly via "Issue Stock to Sub-Site" in Site Branch Stock or by approving Stock Requisitions routed upstream from the Sub-Site ("Parent Avl:" live balances), and Sub-Site Branch Returns (BRM) route upstream back to the Parent Regional Site.',
    },
    {
      q: 'How does Super Admin First-Name Accountability Login work?',
      a: 'During workspace registration, entering the Super Admin’s real Personal Full Name is mandatory (generic labels like "Admin" or "Super Admin" are rejected). Whenever someone logs in using the Super Admin password, they enter their personal name—the system verifies their First Name against the registered Super Admin profile and stamps every Audit Trail entry and Voucher as "[Name] (as Super Admin)" for clear individual accountability.',
    },
    {
      q: 'How is our company data kept separate from other clients (Multi-Tenant Security)?',
      a: 'ApexStox runs on a strict multi-tenant cloud architecture on Secure Cloud. Each registered company receives an isolated cryptographic tenant partition (tenantId). Company A can never view, search, or access Company B records.',
    },
    {
      q: 'Can site branch supervisors view or issue materials from other branches?',
      a: 'No. When you create a user account assigned to a specific Regional or Sub-Site Branch, their workspace locks to that branch (and Parent Regional Branch Admins hold oversight to supply and approve requisitions for their own nested Sub-Site Branches only).',
    },
    {
      q: 'Can we import our existing inventory catalog from Excel and back up our data?',
      a: 'Yes! You can bulk-import thousands of material items and machinery assets from Excel/CSV in seconds, and export a 1-Click Full System JSON Backup (or Excel spreadsheets) anytime from your header toolbar.',
    },
  ];

  const comparisonRows: Array<{
    category: 'pricing' | 'warehouse' | 'field' | 'projects' | 'security';
    categoryLabel: string;
    feature: string;
    detail: string;
    isSpecialHighlight?: boolean;
    apex: string;
    manual: string;
    sortly: string;
    zoho: string;
    inflowCin7: string;
    legacyErp: string;
  }> = [
    // 1. PRICING, USERS & SCALABILITY
    {
      category: 'pricing',
      categoryLabel: 'Pricing & Scale',
      feature: 'Monthly Subscription Price (All Modules Unlocked)',
      detail: 'Complete multi-site warehouse, project, procurement & field crew ERP with zero hidden add-on fees.',
      isSpecialHighlight: true,
      apex: `${displayMonthlyPrice} / mo (${displayAnnualMonthlyEqv}/mo Annual)`,
      manual: '✕ Hidden stock loss, rework & admin hours',
      sortly: '$149 – $299+ / mo',
      zoho: '$99 – $249+ / mo',
      inflowCin7: '$149 – $399+ / mo',
      legacyErp: '$800 – $2,500+ / mo',
    },
    {
      category: 'pricing',
      categoryLabel: 'Pricing & Scale',
      feature: `Annual Total Cost (Unlimited Users, Unlimited Teams & ${pricingMetrics.includedSiteBranches} Site Branches)`,
      detail: `Flat yearly rate for your entire company with Unlimited Users, Unlimited Field Teams & 1 Central HQ + ${pricingMetrics.includedSiteBranches} Regional Site Branches (expandable at +${displayExtraSiteMonthly}/mo per extra site) — vs. spreadsheet errors & competitor user/branch caps.`,
      isSpecialHighlight: true,
      apex: `✓ ${displayAnnualPrice} / year Flat (Unlimited Users & Teams · ${pricingMetrics.includedSiteBranches} Sites Included)`,
      manual: '✕ Lost stock, unbilled wastage & hours of manual reconciliation',
      sortly: '✕ $1,788 – $3,588+ / year (Capped at 5–8 users; +$240/yr per extra user)',
      zoho: '✕ $1,188 – $2,988+ / year (Capped at 2–5 users & limited warehouses)',
      inflowCin7: '✕ $1,788 – $4,788+ / year (Capped at 2–5 users; paid per-location add-ons)',
      legacyErp: '✕ $10,000+ / year (+$900–$1,800/yr per user + paid branch licenses)',
    },
    {
      category: 'pricing',
      categoryLabel: 'Pricing & Scale',
      feature: 'Unlimited System Users & Staff Logins',
      detail: 'Create accounts for all HQ Storekeepers, Branch Admins, and Site Supervisors without paying per-seat fees.',
      apex: `✓ Unlimited Users (${displayZeroPrice} extra)`,
      manual: '✕ Broken Excel file copies & WhatsApp chats',
      sortly: '✕ 5–8 Users max (Extra seats $20+/mo each)',
      zoho: '✕ 2–5 Users max (Extra seats charged per user)',
      inflowCin7: '✕ 2–5 Users max (Extra seats $39+/mo each)',
      legacyErp: '✕ $75 – $150+ per user/month',
    },
    {
      category: 'pricing',
      categoryLabel: 'Pricing & Scale',
      feature: `2-Tier or 3-Tier Branches (${pricingMetrics.includedSiteBranches} Sites + HQ Included + ${displayExtraSiteMonthly}/mo Extra)`,
      detail: `Choose 2-Tier (Store -> Site/Crew) or 3-Tier (Central HQ -> Regional -> Sub-Site -> Crew) with 1 HQ + ${pricingMetrics.includedSiteBranches} Sites included and expandable at +${displayExtraSiteMonthly}/mo per extra site.`,
      isSpecialHighlight: true,
      apex: `✓ 2-Tier & 3-Tier (${pricingMetrics.includedSiteBranches} Sites + HQ · +${displayExtraSiteMonthly}/mo extra)`,
      manual: '✕ Separate confusing tabs per site & zero custody chain',
      sortly: '✕ Folder-based only (No branch RBAC)',
      zoho: '✕ Limited warehouses per tier (Extra locations paid)',
      inflowCin7: '✕ Paid per-location add-on fee ($99+/mo)',
      legacyErp: '✕ Paid multi-location licensing',
    },
    {
      category: 'pricing',
      categoryLabel: 'Pricing & Scale',
      feature: 'Unlimited Items, Barcodes, Orders & Monthly Transactions',
      detail: 'Zero artificial caps on SKU count, monthly purchase orders, dispatches, or barcode scans.',
      apex: '✓ 100% Unlimited',
      manual: '✕ Slow spreadsheets & formula crashes',
      sortly: '✕ Capped by item/entry tier',
      zoho: '✕ Capped by monthly order volume',
      inflowCin7: '◐ Capped on lower plans',
      legacyErp: '✓ Unlimited (High contract cost)',
    },

    // 2. CENTRAL WAREHOUSE, PO/GRN/RTV & ITEM LIFECYCLE TRACEABILITY
    {
      category: 'warehouse',
      categoryLabel: 'Warehouse, PO & FOC',
      feature: '1-Click Central Stock End-to-End & Project A4/PDF Reports (Individual + Consolidated)',
      detail: 'Select any item in Central Stock to trace every PO/Manual/FOC receipt, site splits, team issues, usage/wastage, and print both Per-Item A4/PDF reports and Consolidated All-Items Project Reports.',
      isSpecialHighlight: true,
      apex: '✓ Per-Item + Consolidated Project A4/PDF',
      manual: '✕ Hours of manual VLOOKUP & copy-paste',
      sortly: '✕ Not Available',
      zoho: '✕ Basic stock card only (No team/site chain)',
      inflowCin7: '✕ Warehouse level only',
      legacyErp: '◐ Requires custom BI report coding',
    },
    {
      category: 'warehouse',
      categoryLabel: 'Warehouse, PO & FOC',
      feature: 'Site Branch "Central FOC" Badge & Forward 5-Stage Traceability (Printable A4/PDF)',
      detail: 'Site Branch Stock visually highlights Central-received free stock with a distinct "Central FOC" badge/row accent and tracks Inbound -> Site Issue -> Team Issue -> Usage & Wastage -> Balance.',
      isSpecialHighlight: true,
      apex: '✓ "Central FOC" Highlight + 5-Stage Print',
      manual: '✕ Mixes client free stock with purchased stock',
      sortly: '✕ Not Available',
      zoho: '✕ Not Available',
      inflowCin7: '✕ Not Available',
      legacyErp: '✕ Not Available',
    },
    {
      category: 'warehouse',
      categoryLabel: 'Warehouse, PO & FOC',
      feature: '5-Stage Client FOC Reconciliation (Auto Branch Lock + "🌐 ALL AREAS" Multi-Site)',
      detail: 'Standard 5-Stage FOC Flow (Central Receipt -> Site Issue -> Team Issue -> Usage & Wastage -> Client Returnable Balance) with color-coded Main Project cards, per-Sub-Project flows, and "ALL AREAS" island-wide contract support.',
      isSpecialHighlight: true,
      apex: '✓ 5-Stage FOC Flow + "ALL AREAS" Multi-Site',
      manual: '✕ Billing disputes & missing client return balances',
      sortly: '✕ No Client FOC concept',
      zoho: '✕ Built for retail sales, not Client FOC',
      inflowCin7: '✕ No Client FOC accounting',
      legacyErp: '◐ Complex manual workaround',
    },
    {
      category: 'warehouse',
      categoryLabel: 'Warehouse, PO & FOC',
      feature: 'Admin FOC Voucher Reassignment (1-Click Project Correction)',
      detail: 'If a client FOC shipment was mistakenly logged under the wrong project, Admins can edit and reassign the voucher to the right project with full Audit Trail.',
      apex: '✓ 1-Click Admin Reassignment',
      manual: '✕ Manual cell edits with no audit history',
      sortly: '✕ Not Available',
      zoho: '✕ Not Available',
      inflowCin7: '✕ Not Available',
      legacyErp: '✕ Requires reversal journal entries',
    },
    {
      category: 'warehouse',
      categoryLabel: 'Warehouse, PO & FOC',
      feature: 'Official Supplier Purchase Orders (PO) & Multi-Item Atomic GRN',
      detail: 'Generate sequential 0001-numbered POs with tax/discount/commercial terms and receive full or partial multi-item batch deliveries with printable GRN vouchers.',
      apex: '✓ Included (PO + Full/Partial GRN)',
      manual: '✕ Separate Word/Excel POs & paper GRNs',
      sortly: '◐ Basic PO only on higher tiers',
      zoho: '✓ Included',
      inflowCin7: '✓ Included',
      legacyErp: '✓ Included',
    },
    {
      category: 'warehouse',
      categoryLabel: 'Warehouse, PO & FOC',
      feature: 'Return to Vendor (RTV), Official Debit Notes & Outward Gate Passes',
      detail: 'Dispatch defective supplier goods with vehicle/driver Gate Pass, print official commercial Debit Notes, and track vendor settlements (Replacement, Credit, Refund).',
      apex: '✓ Full RTV + Debit Note + Gate Pass',
      manual: '✕ Paper gate passes easily misplaced',
      sortly: '✕ Not Available',
      zoho: '◐ Vendor credits only (No Gate Pass)',
      inflowCin7: '◐ Basic vendor return',
      legacyErp: '✓ Included',
    },
    {
      category: 'warehouse',
      categoryLabel: 'Warehouse, PO & FOC',
      feature: 'Damaged Stock Ledger & 1-Click Repair Restoration to Main Stock',
      detail: 'Quarantine damaged items returned from teams/sites and restore repaired equipment back into usable Main Stock with DSR vouchers.',
      apex: '✓ Dedicated Damaged & Restoration Ledger',
      manual: '✕ Forgotten broken tools & unrecorded scrap',
      sortly: '✕ Manual folder move only',
      zoho: '✕ Manual adjustment only',
      inflowCin7: '✕ Manual adjustment only',
      legacyErp: '◐ Complex scrap module',
    },
    {
      category: 'warehouse',
      categoryLabel: 'Warehouse, PO & FOC',
      feature: 'Item Photos (<200KB), PO/Return Dropdown Thumbnails & "Print with Image"',
      detail: 'Auto-compress item photos under 200KB, see item thumbnails directly inside Purchase Order (PO), Team/Branch Return (RV/BRM) & Requisition dropdowns, and toggle "Print with Image" on vouchers/reports.',
      isSpecialHighlight: true,
      apex: '✓ PO/Return Thumbnails + "Print with Image"',
      manual: '✕ Text-only rows or broken spreadsheet images',
      sortly: '◐ Photos supported (No PO/Return print toggle)',
      zoho: '◐ Basic item image',
      inflowCin7: '◐ Basic item image',
      legacyErp: '✕ Text-only item masters',
    },

    // 3. SITE TRANSFERS, FIELD CREW CUSTODY & BARCODE SCANNING
    {
      category: 'field',
      categoryLabel: 'Site & Field Crews',
      feature: '2-Tab Site Stock Requisitions (Normal Stock vs. Branch-Exclusive FOC)',
      detail: 'Separate requisition tabs for regular warehouse stock and branch-assigned Client FOC projects so supervisors never request another site’s project materials.',
      isSpecialHighlight: true,
      apex: '✓ 2-Tab Normal vs. Branch-Locked FOC',
      manual: '✕ WhatsApp voice notes & paper request chits',
      sortly: '✕ No requisition approval workflow',
      zoho: '✕ Inter-warehouse transfer only',
      inflowCin7: '✕ Standard stock transfer only',
      legacyErp: '◐ Generic internal requisition',
    },
    {
      category: 'field',
      categoryLabel: 'Site & Field Crews',
      feature: 'Auto Low-Stock Priority Top Sorting & Live "Site Avl:" + "Main:" Balances',
      detail: 'When a site creates a requisition, items low at that site automatically appear at the very top with a "⚠️ Site Low" badge and live Site vs. HQ stock numbers.',
      isSpecialHighlight: true,
      apex: '✓ Auto Priority Sort + Dual Live Balances',
      manual: '✕ Stockouts discovered only when crews stop work',
      sortly: '✕ Not Available',
      zoho: '✕ Not Available',
      inflowCin7: '✕ Not Available',
      legacyErp: '✕ Not Available',
    },
    {
      category: 'field',
      categoryLabel: 'Site & Field Crews',
      feature: 'HQ "Send Available Only" 1-Click Shortage Adjustment',
      detail: 'If a branch requests 100 units when Central HQ only holds 60, HQ can adjust to the available 60 units in one click during dispatch approval.',
      apex: '✓ 1-Click Shortage Adjustment',
      manual: '✕ Phone calls & scribbled quantity edits',
      sortly: '✕ Not Available',
      zoho: '✕ Manual edit required',
      inflowCin7: '✕ Manual edit required',
      legacyErp: '✕ Manual edit required',
    },
    {
      category: 'field',
      categoryLabel: 'Site & Field Crews',
      feature: 'Live Field Crew In-Hand Stock Custody Ledger (TSR Audit Reports)',
      detail: 'Eliminates unexplained stock loss: track exact balances held by every Field Crew right now (Issued - Installed - Wastage - Returned) with printable TSR custody reports.',
      isSpecialHighlight: true,
      apex: '✓ Real-Time Crew In-Hand Ledger',
      manual: '✕ Zero visibility into what crews hold on site',
      sortly: '✕ No field crew custody tracking',
      zoho: '✕ Designed for customers, not field crews',
      inflowCin7: '✕ No crew custody balance',
      legacyErp: '✕ Requires custom sub-warehouse per crew',
    },
    {
      category: 'field',
      categoryLabel: 'Site & Field Crews',
      feature: 'Upstream Returns Routing: Field Crew -> Sub-Site -> Parent Regional -> Central HQ',
      detail: 'Nest Sub-Site Branches under any Regional Site; supply via direct "Issue Stock to Sub-Site" or parent-routed Requisitions, and route unused or damaged returns cleanly upstream tier-by-tier.',
      isSpecialHighlight: true,
      apex: '✓ Full Upstream BRM & RV Return Routing',
      manual: '✕ Returned materials vanish or get double-counted',
      sortly: '✕ Basic folders (No dispatch/return chain)',
      zoho: '✕ Flat warehouses only',
      inflowCin7: '✕ Flat locations only (No team tier)',
      legacyErp: '◐ Requires complex ERP sub-org config',
    },
    {
      category: 'field',
      categoryLabel: 'Site & Field Crews',
      feature: 'Field Team Site Transfer Workflow ("Temporary Assigned" -> Permanent "Ref: Old Site")',
      detail: 'Transferring a team to a new site marks them "Temporary Assigned to - [New Site]" until old-site stock is cleared (or Admin-confirmed), then promotes to Permanent "[Team Name] (Ref: [Old Site])" with full Assigned Sites History.',
      isSpecialHighlight: true,
      apex: '✓ Temp -> Permanent + "Ref: Old Site" History',
      manual: '✕ Untracked crew moves leave old stock lost',
      sortly: '✕ Not Available',
      zoho: '✕ Not Available',
      inflowCin7: '✕ Not Available',
      legacyErp: '✕ Not Available',
    },
    {
      category: 'field',
      categoryLabel: 'Site & Field Crews',
      feature: 'Site-Separated Team In-Hand Stock ("Stock to Return - [Old Site]" vs. Active Site)',
      detail: 'Never mixes a transferred team’s stock across sites: unreturned old-site items appear under "Stock to Return - [Previous Site]" (blocked from new-site usage), while new-site stock is listed under the new site name.',
      isSpecialHighlight: true,
      apex: '✓ Strict Site-Wise Stock Isolation',
      manual: '✕ Cross-site material mixing & wrong job costing',
      sortly: '✕ Not Available',
      zoho: '✕ Not Available',
      inflowCin7: '✕ Not Available',
      legacyErp: '✕ Not Available',
    },
    {
      category: 'field',
      categoryLabel: 'Site & Field Crews',
      feature: 'Multi-Item Batch Returns in Both Team Returns (RV) & Branch Returns (BRM)',
      detail: 'Add multiple items at once ("+ Add Item" / "+ Add All Held or Available"), set Good or Damaged condition per row, and return the entire batch on a single shared Return Voucher.',
      isSpecialHighlight: true,
      apex: '✓ Multi-Item Batch RV & BRM Vouchers',
      manual: '✕ Loose paper return chits & slow entry',
      sortly: '✕ Single item move only',
      zoho: '✕ Customer sales returns only',
      inflowCin7: '✕ Customer sales returns only',
      legacyErp: '◐ Complex movement journal',
    },
    {
      category: 'field',
      categoryLabel: 'Site & Field Crews',
      feature: 'Consumable Materials vs. Returnable Heavy Machinery & Tools Fleet',
      detail: 'Dedicated Plant & Equipment Fleet view to track excavators, generators, fusion splicers, drills, and testing meters separately from consumable materials.',
      apex: '✓ Materials + Plant/Machinery Fleet',
      manual: '✕ Missing power tools & untracked site machinery',
      sortly: '◐ Basic asset tags only',
      zoho: '✕ E-commerce SKU focus only',
      inflowCin7: '✕ Inventory parts only',
      legacyErp: '◐ Paid Fixed Assets add-on module',
    },
    {
      category: 'field',
      categoryLabel: 'Site & Field Crews',
      feature: 'Auto Crew Size (1 Leader + N NIC Members) & Team Name Lock After Stock Issue',
      detail: 'Crew size auto-calculates as NIC-verified members are added; locks Team Name against renaming once stock has been issued to protect historical vouchers, and supports Admin Password team deletion.',
      apex: '✓ Auto Crew Size + Name Lock after Issue',
      manual: '✕ Duplicate crew names across sheets',
      sortly: '✕ No crew directory',
      zoho: '✕ No crew directory',
      inflowCin7: '✕ No crew directory',
      legacyErp: '✕ Requires separate HR module',
    },
    {
      category: 'field',
      categoryLabel: 'Site & Field Crews',
      feature: 'Single-Shot Camera & USB Barcode Scanner with Auto-Hide & "Scan Now"',
      detail: 'Mobile camera and USB gun scanner detects once, immediately stops/hides the camera to prevent duplicate rapid scans, and gives a 1-click "Scan Now" button + sticker printing.',
      isSpecialHighlight: true,
      apex: '✓ Single-Shot Anti-Duplicate Scan + Stickers',
      manual: '✕ Manual typing errors & SKU mix-ups',
      sortly: '◐ Camera scan (No single-shot auto-hide)',
      zoho: '◐ Barcode support',
      inflowCin7: '◐ Barcode support',
      legacyErp: '◐ Requires paid mobile scanner license',
    },

    // 4. PROJECTS, ALL 11 INDUSTRY TEMPLATES & WASTAGE / OFFCUT ACCOUNTING
    {
      category: 'projects',
      categoryLabel: 'Projects & All 11 Industries',
      feature: 'All 11 Utility & Specialty Contracting Workflows (Core Utility + Finishing Industries)',
      detail: 'Ready for Telecom, Electrical, Solar & Water utilities PLUS Pantry Joinery, Ceilings, Landscaping, Aluminum Fabrication, HVAC, CCTV/Security & Civil/Road Maintenance.',
      isSpecialHighlight: true,
      apex: '✓ Utility + Specialty Contractor Workflows',
      manual: '✕ One-off messy sheets per project type',
      sortly: '✕ Generic retail folders only',
      zoho: '✕ E-commerce/retail workflow only',
      inflowCin7: '✕ Wholesale/manufacturing only',
      legacyErp: '◐ Heavy custom consulting required',
    },
    {
      category: 'projects',
      categoryLabel: 'Projects & All 11 Industries',
      feature: '3-Tier Project Hierarchy + "Main Project -> Under New Connections" & Section-Filtered FOC',
      detail: 'Receive bulk Client FOC under a Main Project and nest Sub-Projects OR New Connections (Telecom, Water, Electric, Solar) beneath it. Usage dropdowns show only FOC stock allocated to that active section—zero cross-section clutter.',
      isSpecialHighlight: true,
      apex: '✓ Main/Sub + New Connection Section FOC',
      manual: '✕ Cannot link sub-jobs to bulk client FOC pools',
      sortly: '✕ Flat folders only',
      zoho: '✕ No Main/Sub-Project FOC pool sharing',
      inflowCin7: '✕ Single job reference only',
      legacyErp: '✓ WBS Hierarchy (Complex setup)',
    },
    {
      category: 'projects',
      categoryLabel: 'Projects & All 11 Industries',
      feature: 'International Industry Section Templates (Telecom, Water, Electric & Solar PV)',
      detail: '1-click auto-load of international standard fields for Telecom New Connection (ITU-T G.984), Water Supply (ISO 4064 / AWWA), Electrical Power (IEC 60364), Solar PV & Net-Metering (IEC 62446) & Standard EPC.',
      isSpecialHighlight: true,
      apex: '✓ Telecom, Water, Electric & Solar Presets',
      manual: '✕ Manual inconsistent columns per supervisor',
      sortly: '✕ Not Available',
      zoho: '✕ Not Available',
      inflowCin7: '✕ Not Available',
      legacyErp: '✕ Requires expensive custom development',
    },
    {
      category: 'projects',
      categoryLabel: 'Projects & All 11 Industries',
      feature: '"+ Add Field" Dynamic Custom Section Field Builder & Core Label Customizer',
      detail: 'Adapt labels for any industry (e.g., Exchange/LEA, Unit/Apartment, Zone, Feeder) and click "+ Add Field" when creating/editing a section to add unlimited custom technical fields.',
      isSpecialHighlight: true,
      apex: '✓ Unlimited "+ Add Field" Custom Builder',
      manual: '✕ Breaks spreadsheet formulas when columns change',
      sortly: '◐ Limited custom fields on higher plans',
      zoho: '◐ Generic SKU fields only',
      inflowCin7: '◐ Generic custom fields',
      legacyErp: '✕ Requires database schema consultant',
    },
    {
      category: 'projects',
      categoryLabel: 'Projects & All 11 Industries',
      feature: '3-Step Connection Daily Progress with Session-Locked Team & Area',
      detail: 'Step 1 (Team & Area) sits at the top and LOCKS until page refresh so supervisors across Telecom, Solar, Joinery, Ceiling & MEP jobs can log 20+ daily installs back-to-back.',
      isSpecialHighlight: true,
      apex: '✓ 1-2-3 Progress Flow + Team/Area Lock',
      manual: '✕ Repeated typing for every daily job card',
      sortly: '✕ Not Available',
      zoho: '✕ Not Available',
      inflowCin7: '✕ Not Available',
      legacyErp: '✕ Not Available',
    },
    {
      category: 'projects',
      categoryLabel: 'Projects & All 11 Industries',
      feature: 'Custom Project Section Registry, BOM Templates & 1-Click Template Restore',
      detail: 'Create custom sections for any contracting industry, attach Default Material Templates (BOM) that auto-fill daily progress, and quick-load standard templates in 1 click.',
      apex: '✓ Custom Sections + Auto BOM + 1-Click Load',
      manual: '✕ Copy-pasting templates across sheets',
      sortly: '✕ Not Available',
      zoho: '✕ Manufacturing BOM only (Not field sections)',
      inflowCin7: '✕ Assembly BOM only',
      legacyErp: '◐ Complex engineering BOM',
    },
    {
      category: 'projects',
      categoryLabel: 'Projects & All 11 Industries',
      feature: 'Installed Qty + "Wastage / Offcuts Qty" Dual Tracking & Live In-Hand Validation',
      detail: 'Enter both Installed Qty and Wastage/Offcut Qty per item (cables, pipes, gypsum sheets, aluminum profiles, boards); validates live (Used + Wastage <= Team In-Hand) across ledgers and PU vouchers.',
      isSpecialHighlight: true,
      apex: '✓ Installed + Wastage/Offcuts Dual Ledger',
      manual: '✕ Wastage hidden inside "used" totals—kills margins',
      sortly: '✕ Simple quantity reduction only',
      zoho: '✕ No field crew wastage breakdown',
      inflowCin7: '✕ No field wastage tracking',
      legacyErp: '◐ Separate scrap transaction required',
    },
    {
      category: 'projects',
      categoryLabel: 'Projects & All 11 Industries',
      feature: 'User-Site Branch Lock & Project-Reserved Item Override Workflow',
      detail: 'Automatically locks usage entry if a project belongs to another branch, and protects project-reserved items with an Admin Cross-Project Override approval flow.',
      apex: '✓ Auto Branch Lock + Override Approval',
      manual: '✕ Anyone can overwrite any site’s numbers',
      sortly: '✕ Not Available',
      zoho: '✕ Not Available',
      inflowCin7: '✕ Not Available',
      legacyErp: '◐ Custom permission rules required',
    },
    {
      category: 'projects',
      categoryLabel: 'Projects & All 11 Industries',
      feature: '"Full Report for This Site (Project)" — Team Subtotals + Site Grand Total',
      detail: '1-click A4 PDF & Excel report showing Part 1 (Every Team’s individual consumption, wastage & Team Subtotal) and Part 2 (Full Site Consolidated Grand Total).',
      isSpecialHighlight: true,
      apex: '✓ 1-Click Team Subtotals + Grand Total Report',
      manual: '✕ Days spent building end-of-month pivot tables',
      sortly: '✕ Not Available',
      zoho: '✕ Not Available',
      inflowCin7: '✕ Not Available',
      legacyErp: '◐ Custom Crystal/BI report needed',
    },

    // 5. ISO 9001:2015 FORMAT STUDIO, DIGITAL SIGNATURES & ENTERPRISE SECURITY
    {
      category: 'security',
      categoryLabel: 'ISO Formats & Security',
      feature: 'ISO 9001:2015 Controlled Formats (FORMAT-01 to 04) + Auto Tenant Header',
      detail: 'Every RN, IN, PU, TSR, GRN, FOC, RV, BRM, PO & RTV prints in official ISO 9001:2015 A4/PDF layout with your registered Company Name, Logo, Address & Contact auto-synced.',
      isSpecialHighlight: true,
      apex: '✓ Built-In ISO 9001:2015 A4/PDF Formats',
      manual: '✕ Unformatted Word/Excel printouts fail QA audits',
      sortly: '✕ Basic generic PDF list',
      zoho: '◐ Retail invoice templates only',
      inflowCin7: '◐ Standard commercial invoices',
      legacyErp: '◐ Requires paid form designer',
    },
    {
      category: 'security',
      categoryLabel: 'ISO Formats & Security',
      feature: 'Upload Your Own Company PDF / Image Format (Max 1MB) + Live A4 Studio',
      detail: 'Upload your official company letterhead/stationery as PDF or Image, adjust header crop %, rename table columns, or unify Format-01 & 02 in 1 click.',
      isSpecialHighlight: true,
      apex: '✓ PDF/Image Upload + Live A4 Studio',
      manual: '✕ Pre-printed carbon books or manual formatting',
      sortly: '✕ Cannot upload PDF stationery',
      zoho: '✕ HTML/CSS coding required',
      inflowCin7: '✕ Word template mail-merge required',
      legacyErp: '✕ Developer consultant required',
    },
    {
      category: 'security',
      categoryLabel: 'ISO Formats & Security',
      feature: 'ISO Signer Matrix: Digital Signatures OR "Off Digital Signature" Wet-Ink Sign Blocks',
      detail: 'Configure Prepared By, Approved By & Reviewed By names/designations; draw signatures on screen, upload PNG/JPG, or toggle "Off Digital Signature" for clean wet-ink pen signing & stamping.',
      isSpecialHighlight: true,
      apex: '✓ Digital Signatures OR Wet-Ink Sign Blocks',
      manual: '✕ Chasing physical signatures on paper slips',
      sortly: '◐ Simple sign-on-glass only',
      zoho: '◐ Requires paid Zoho Sign integration',
      inflowCin7: '✕ Not built-in',
      legacyErp: '✕ Requires 3rd-party e-sign plugin',
    },
    {
      category: 'security',
      categoryLabel: 'ISO Formats & Security',
      feature: 'Isolated Single-Click A4 Print Preview & Genuine Vector PDF Download',
      detail: 'Clicking Print on any voucher or report opens an isolated, clean A4 print window of ONLY that document (never prints the messy browser screen).',
      apex: '✓ Isolated A4 Print + Direct Vector PDF',
      manual: '✕ Awkward page breaks & cut-off columns',
      sortly: '✕ Basic browser print',
      zoho: '✓ PDF print',
      inflowCin7: '✓ PDF print',
      legacyErp: '✓ PDF print',
    },
    {
      category: 'security',
      categoryLabel: 'ISO Formats & Security',
      feature: 'Mandatory Admin Password Verification for Any Deletion + Safe Recycle Bin',
      detail: 'Zero accidental deletions: deleting any item, project, section, or transaction across the system requires entering the Admin Password, backed by Recycle Bin restore.',
      isSpecialHighlight: true,
      apex: '✓ Admin Password Gate on Every Delete',
      manual: '✕ Anyone can delete rows with zero trace',
      sortly: '✕ Simple click confirmation',
      zoho: '✕ Simple click confirmation',
      inflowCin7: '✕ Simple click confirmation',
      legacyErp: '◐ Role-based only (No password prompt)',
    },
    {
      category: 'security',
      categoryLabel: 'ISO Formats & Security',
      feature: 'Sequential 0001 Auto-Numbering & Country-Aware Phone Digit Validation',
      detail: 'All codes (ITM-0001, PO-2026-0001, PU-2026-0001) increment cleanly from 0001, and phone fields automatically enforce exact digit rules for your country.',
      apex: '✓ 0001 Sequential IDs + Country Phone Guard',
      manual: '✕ Duplicate voucher numbers & typos',
      sortly: '✕ Random/manual IDs',
      zoho: '◐ Basic numbering (No phone digit guard)',
      inflowCin7: '◐ Basic numbering',
      legacyErp: '◐ Manual number series setup',
    },
    {
      category: 'security',
      categoryLabel: 'ISO Formats & Security',
      feature: 'Super Admin Mandatory Full Name, First-Name Login Check & "(as Super Admin)" Audit',
      detail: 'Requires real Personal Full Name on workspace registration and verifies First Name on every Super Admin password login, stamping all Audit Trail logs & Vouchers as "[Name] (as Super Admin)".',
      isSpecialHighlight: true,
      apex: '✓ First-Name Verified Personal Audit',
      manual: '✕ No audit log of who changed numbers',
      sortly: '✕ Shared generic admin login',
      zoho: '✕ Generic admin account only',
      inflowCin7: '✕ Generic admin login',
      legacyErp: '◐ Paid SSO/IAM audit add-on',
    },
    {
      category: 'security',
      categoryLabel: 'ISO Formats & Security',
      feature: '1-Click JSON Offline Backup Viewer, Admin View-As Mode & Bilingual (EN/SI) Help',
      detail: 'Export/inspect full JSON backups offline, preview the workspace as any staff user (View-As Mode), and access built-in English & Sinhala User Guides + Tutorial Videos.',
      isSpecialHighlight: true,
      apex: '✓ Offline Backup Viewer + EN/SI Guides',
      manual: '✕ Corrupted files lost on one laptop crash',
      sortly: '✕ CSV export only (English only)',
      zoho: '✕ Paid backup add-on (English only)',
      inflowCin7: '✕ CSV export only (English only)',
      legacyErp: '✕ DBA required for backups',
    },
  ];

  const filteredComparisonRows =
    comparisonCategory === 'all'
      ? comparisonRows
      : comparisonRows.filter((r) => r.category === comparisonCategory);

  const microFeaturesSpotlight = [
    {
      title: '3-Tier Branches: Central HQ -> Regional -> Optional Sub-Site',
      desc: 'Nest Sub-Site Branches under Regional Sites with Field Teams in both tiers, direct "Issue Stock to Sub-Site" dispatch, parent-routed Requisitions ("Parent Avl:") & upstream Sub-Site returns.',
    },
    {
      title: 'Super Admin First-Name Verified Login & Personal Audit',
      desc: 'Mandatory real Full Name on signup and First-Name verification on every Super Admin password login—stamping vouchers & audit trails as "[Name] (as Super Admin)".',
    },
    {
      title: '5-Stage Client FOC Reconciliation & Color-Coded Project Cards',
      desc: 'Tracks 1. Central Receipt -> 2. Site Issue -> 3. Team Issue -> 4. Usage & Wastage -> 5. Client Returnable Balance with distinct Main Project cards & per-Sub-Project flows.',
    },
    {
      title: '"🌐 ALL AREAS (All Site Branches)" Universal Contracts',
      desc: 'Assign an island-wide Project or FOC voucher to "ALL AREAS" so any Site Branch can request, issue, and consume FOC stock under one consolidated audit trail.',
    },
    {
      title: '"Main Project -> Under New Connections" & Section-Filtered FOC',
      desc: 'Nest Telecom, Water, Electric, or Solar New Connections under a Main Project; material usage only shows FOC dropdowns when FOC exists for that exact section.',
    },
    {
      title: 'Site Branch "Central FOC" Badge & Consolidated Project Reports',
      desc: 'Site Branch Stock highlights HQ-supplied FOC items with a "Central FOC" badge, and Central Stock exports both Individual-Item and Consolidated All-Items Project PDFs.',
    },
    {
      title: 'Telecom, Water, Electric & Solar Templates + "+ Add Field"',
      desc: '1-click load International Industry Section Templates (ITU-T, ISO 4064, IEC 60364, IEC 62446) and add unlimited custom fields via "+ Add Field".',
    },
    {
      title: 'Team Site Transfer ("Temp" -> Permanent "Ref: Old Site")',
      desc: 'Transfers start as "Temporary Assigned to - [New Site]" and promote to Permanent "[Team] (Ref: [Old Site])" once prior-site stock is cleared.',
    },
    {
      title: 'Site-Separated In-Hand ("Stock to Return - [Site]")',
      desc: 'Never sums transferred team stock across sites—old-site items stay under "Stock to Return - [Old Site]" and cannot be consumed on new-site projects.',
    },
    {
      title: 'Multi-Item Batch RV/BRM Returns & Item Dropdown Photos',
      desc: 'Add multiple items at once ("+ Add Item" / "+ Add All"), view <200KB item thumbnails inside PO & Return dropdowns, and toggle "Print with Image".',
    },
    {
      title: 'Auto Low-Stock Priority Requisitions & Team-Locked 1-2-3 Usage',
      desc: 'Low-stock items float to the top of requisitions with live "Site Avl:" / "Parent Avl:" / "Main:" balances, while 1-2-3 Usage locks Team & Area until refresh.',
    },
    {
      title: '"Off Digital Signature" Hand-Sign Mode & 10 Glass Tone Themes',
      desc: 'Switch live across 10 eye-calm Liquid Glass Waterfall themes ("Sapphire & Gold" default + dark matte Midnight Obsidian, Forest Moss, Velvet Plum & Espresso), synced Item Summaries, and "Off Digital Signature" wet-ink print mode.',
    },
  ];

  const isPolicyTabActive =
    activeLandingTab === 'privacy' || activeLandingTab === 'refund' || activeLandingTab === 'terms';

  return (
    <div className="min-h-screen construction-blueprint-canvas landing-clean-headings text-white flex flex-col font-sans selection:bg-amber-400 selection:text-[#071026] overflow-x-hidden relative">
      {/* Crisp Luminous Sapphire & Soft Gold Glass Refraction Glows (Zero Dusty Haze) */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0 no-print">
        <div className="absolute -top-32 -left-24 w-[560px] h-[560px] rounded-full bg-gradient-to-br from-sky-400/16 via-blue-500/8 to-transparent blur-[130px]" />
        <div className="absolute top-1/5 -right-28 w-[520px] h-[520px] rounded-full bg-gradient-to-bl from-amber-400/12 via-yellow-400/6 to-transparent blur-[130px]" />
        <div className="absolute bottom-1/6 left-1/4 w-[540px] h-[540px] rounded-full bg-gradient-to-tr from-blue-600/16 via-sky-400/8 to-transparent blur-[135px]" />
      </div>

      {/* Top Specular Gold Crystal Rule */}
      <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-amber-400/85 to-transparent relative z-50 no-print" />

      {/* Pre-Launch Preview & Trial Testing Notice Strip */}
      <div
        role="note"
        className="relative z-40 bg-gradient-to-r from-[#1a1405] via-[#261c07] to-[#1a1405] border-b border-amber-400/35 px-3 sm:px-6 py-2 text-center no-print"
      >
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] sm:text-xs font-medium text-amber-100">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="font-extrabold text-amber-300">Pre-Launch Preview (Trial Testing Only):</span>
          <span>
            Explore &amp; test with sample data — please <strong className="text-white">do not enter real production stock yet</strong>. Official launch begins <strong className="text-amber-300">next year</strong>.
          </span>
        </div>
      </div>

      {/* Sticky Translucent Frosted Sapphire Glass Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#060c1d]/78 backdrop-blur-2xl border-b border-white/12 shadow-[0_14px_38px_-12px_rgba(2,6,18,0.72)] no-print">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 min-h-14 sm:min-h-16 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleSwitchToOverviewSection()}
            className="group flex items-center gap-2.5 sm:gap-3 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-amber-300 via-amber-400 to-amber-500 flex items-center justify-center shadow-lg shadow-amber-500/25 ring-1 ring-white/45 transition-transform duration-200 group-hover:scale-105">
              <Boxes className="w-4 h-4 sm:w-5 sm:h-5 text-[#071026] stroke-[2.25]" />
            </div>
            <span
              className="text-xl sm:text-[23px] font-extrabold tracking-[-0.03em] leading-none select-none flex items-baseline"
              style={{ fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif" }}
            >
              <span className="text-white">Apex</span>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-300">
                Stox
              </span>
            </span>
          </button>

          {/* Zone 2: Primary Top Tabs & Section Links (Always visible on Desktop PC/Laptop) */}
          {!isMobileDevice && (
          <nav className="flex flex-wrap items-center gap-3 xl:gap-6 text-xs font-bold text-slate-200">
            <button
              type="button"
              onClick={() => handleSwitchToOverviewSection()}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-1 ${
                activeLandingTab === 'overview' && !activeOverviewSection
                  ? 'text-amber-300 border-b-2 border-amber-400 font-extrabold'
                  : 'hover:text-amber-300'
              }`}
            >
              Overview
            </button>

            <button
              type="button"
              onClick={handleOpenGuideTab}
              className={`flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-1 ${
                activeLandingTab === 'guide'
                  ? 'text-amber-300 border-b-2 border-amber-400 font-extrabold'
                  : 'text-slate-200 hover:text-amber-300'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-400" />
              <span>User Guide</span>
            </button>

            <button
              type="button"
              onClick={() => handleSwitchToOverviewSection('intro-video')}
              className={`flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-1 ${
                activeLandingTab === 'overview' && activeOverviewSection === 'intro-video'
                  ? 'text-amber-300 border-b-2 border-amber-400 font-extrabold'
                  : 'hover:text-amber-300'
              }`}
            >
              <Play className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
              <span>Intro Video</span>
            </button>

            <button
              type="button"
              onClick={() => handleSwitchToOverviewSection('industries')}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-1 ${
                activeLandingTab === 'overview' && activeOverviewSection === 'industries'
                  ? 'text-amber-300 border-b-2 border-amber-400 font-extrabold'
                  : 'hover:text-amber-300'
              }`}
            >
              Industries
            </button>

            <button
              type="button"
              onClick={() => handleSwitchToOverviewSection('features')}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-1 ${
                activeLandingTab === 'overview' && activeOverviewSection === 'features'
                  ? 'text-amber-300 border-b-2 border-amber-400 font-extrabold'
                  : 'hover:text-amber-300'
              }`}
            >
              Capabilities
            </button>

            <button
              type="button"
              onClick={() => handleSwitchToOverviewSection('pricing')}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-1 ${
                activeLandingTab === 'overview' && activeOverviewSection === 'pricing'
                  ? 'text-amber-300 border-b-2 border-amber-400 font-extrabold'
                  : 'hover:text-amber-300'
              }`}
            >
              Pricing
            </button>

            <button
              type="button"
              onClick={() => handleSwitchToOverviewSection('testimonials')}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-1 ${
                activeLandingTab === 'overview' && activeOverviewSection === 'testimonials'
                  ? 'text-amber-300 border-b-2 border-amber-400 font-extrabold'
                  : 'hover:text-amber-300'
              }`}
            >
              Reviews
            </button>

            <button
              type="button"
              onClick={() => handleOpenPolicyTab('privacy')}
              className={`flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-1 ${
                isPolicyTabActive
                  ? 'text-amber-300 border-b-2 border-amber-400 font-extrabold'
                  : 'text-slate-200 hover:text-amber-300'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
              <span>Our Policies</span>
            </button>
          </nav>
          )}

          {/* Zone 3: Workspace Access & Trial Action */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenLogin}
              className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs font-bold text-white bg-white/[0.08] hover:bg-white/[0.15] backdrop-blur-xl border border-white/20 rounded-xl transition flex items-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
              title="Client Login"
            >
              <LogIn className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Client </span>
              <span>Login</span>
            </button>

            <button
              type="button"
              onClick={() => openSignupWithPlan('trial')}
              className="px-2.5 sm:px-4 py-1.5 sm:py-2 bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 hover:from-amber-200 hover:to-amber-400 text-[#071026] font-black rounded-xl text-xs flex items-center gap-1 sm:gap-1.5 shadow-lg shadow-amber-500/25 ring-1 ring-white/45 transition-all cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
            >
              <span className="hidden sm:inline">Start {pricingMetrics.trialDays}-Day </span>
              <span>Free Trial</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#071026] stroke-[2.5]" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Quick Top Tab Switcher + Section Jump Strip (Actual Mobile Hardware Only) */}
      {isMobileDevice && (
      <div className="relative z-30 max-w-7xl w-full mx-auto px-3 sm:px-4 pt-2 sm:pt-3 space-y-2 no-print">
        <div className="grid grid-cols-3 gap-1.5 p-1 sm:p-1.5 rounded-2xl bg-[#08122b]/75 backdrop-blur-2xl border border-white/15 shadow-lg">
          <button
            type="button"
            onClick={() => handleSwitchToOverviewSection()}
            className={`py-1.5 sm:py-2 px-2 sm:px-3 rounded-xl text-[11px] sm:text-xs font-extrabold transition cursor-pointer whitespace-nowrap text-center ${
              activeLandingTab === 'overview'
                ? 'bg-gradient-to-r from-amber-300 to-amber-400 text-[#071026] shadow-sm'
                : 'text-slate-200 hover:text-white'
            }`}
          >
            Overview
          </button>
          <button
            type="button"
            onClick={handleOpenGuideTab}
            className={`py-1.5 sm:py-2 px-2 sm:px-3 rounded-xl text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-1 sm:gap-1.5 transition cursor-pointer whitespace-nowrap ${
              activeLandingTab === 'guide'
                ? 'bg-gradient-to-r from-amber-300 to-amber-400 text-[#071026] shadow-sm'
                : 'text-slate-200 hover:text-white'
            }`}
          >
            <BookOpen className={`w-3.5 h-3.5 shrink-0 ${activeLandingTab === 'guide' ? 'text-[#071026]' : 'text-amber-400'}`} />
            <span>User Guide</span>
          </button>
          <button
            type="button"
            onClick={() => handleOpenPolicyTab('privacy')}
            className={`py-1.5 sm:py-2 px-2 sm:px-3 rounded-xl text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-1 sm:gap-1.5 transition cursor-pointer whitespace-nowrap ${
              isPolicyTabActive
                ? 'bg-gradient-to-r from-amber-300 to-amber-400 text-[#071026] shadow-sm'
                : 'text-slate-200 hover:text-white'
            }`}
          >
            <ShieldCheck className={`w-3.5 h-3.5 shrink-0 ${isPolicyTabActive ? 'text-[#071026]' : 'text-amber-400'}`} />
            <span>Our Policies</span>
          </button>
        </div>

        {activeLandingTab === 'overview' && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-thin">
            {[
              { id: 'intro-video', label: 'Intro Video' },
              { id: 'industries', label: 'Industries' },
              { id: 'features', label: 'Capabilities' },
              { id: 'pricing', label: 'Pricing' },
              { id: 'global-comparison', label: 'Compare' },
              { id: 'testimonials', label: 'Reviews' },
              { id: 'faq', label: 'FAQ' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSwitchToOverviewSection(item.id)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap shrink-0 border transition cursor-pointer ${
                  activeOverviewSection === item.id
                    ? 'bg-amber-400/20 border-amber-300/60 text-amber-200'
                    : 'bg-[#08122b]/65 border-white/12 text-slate-200 hover:border-amber-300/40 hover:text-amber-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>
      )}

      {/* ==================== CONDITIONAL VIEW: LEGAL POLICIES, USER GUIDE TAB OR MAIN OVERVIEW ==================== */}
      {isPolicyTabActive ? (
        <LegalPoliciesView
          activePolicy={activeLandingTab}
          onSelectPolicy={handleOpenPolicyTab}
          onBackToOverview={() => handleSwitchToOverviewSection()}
          onOpenSignup={() => openSignupWithPlan('trial')}
        />
      ) : activeLandingTab === 'guide' ? (
        <SystemUserGuideView
          onBackToOverview={() => handleSwitchToOverviewSection()}
          onOpenSignup={() => openSignupWithPlan('trial')}
          onOpenLogin={onOpenLogin}
        />
      ) : (
        <>
          {/* ==================== TOP HERO STAGE: COMPLETE INVENTORY CONTROL ==================== */}
          <section className="relative pt-5 pb-8 sm:pt-8 sm:pb-12 z-10">
            <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
              {/* Smoked Royal Sapphire Frosted Glass Stage */}
              <div className="relative rounded-2xl sm:rounded-[32px] landing-glass-card overflow-hidden text-center">
                {/* Specular Top Gold-Sapphire Prism Highlight */}
                <div className="absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-amber-300/85 to-transparent z-20" />

                {/* Upper Hero Stage — Blended Industrial Photo Canvas strictly contained above the video */}
                <div className="relative px-4 pt-6 pb-9 sm:px-10 sm:pt-10 sm:pb-12 lg:px-14 lg:pt-14 lg:pb-14 overflow-hidden">
                  {/* Full-Bleed Blended Mix Industrial Hero Canvas */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none select-none absolute inset-0 z-0 overflow-hidden"
                  >
                  {/* 3 High-Resolution Scenes Seamlessly Feathered Together via Overlapping Alpha Masks */}
                  <div className="relative w-full h-full">
                    {/* Left Blended Wing: Telecom & Underground Cable Drum Field Crew */}
                    <div
                      className="absolute inset-y-0 left-0 w-full md:w-[44%] h-full"
                      style={{
                        WebkitMaskImage:
                          'linear-gradient(to right, rgba(0,0,0,1) 0%, rgba(0,0,0,0.95) 56%, rgba(0,0,0,0) 100%)',
                        maskImage:
                          'linear-gradient(to right, rgba(0,0,0,1) 0%, rgba(0,0,0,0.95) 56%, rgba(0,0,0,0) 100%)',
                      }}
                    >
                      <img
                        src={indTelecomFtthFiberImg}
                        alt=""
                        width={1376}
                        height={768}
                        loading="eager"
                        decoding="async"
                        fetchPriority="high"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-center opacity-[0.84] brightness-[1.10] contrast-105 saturate-110 scale-[1.03]"
                      />
                    </div>

                    {/* Center Blended Core: Central HQ Warehouse & Engineering Blueprints */}
                    <div
                      className="hidden md:block absolute inset-y-0 left-[26%] w-[48%] h-full"
                      style={{
                        WebkitMaskImage:
                          'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,0.94) 24%, rgba(0,0,0,0.94) 76%, rgba(0,0,0,0) 100%)',
                        maskImage:
                          'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,0.94) 24%, rgba(0,0,0,0.94) 76%, rgba(0,0,0,0) 100%)',
                      }}
                    >
                      <img
                        src={heroWarehouseBlueprintImg}
                        alt=""
                        width={1376}
                        height={768}
                        loading="eager"
                        decoding="async"
                        fetchPriority="high"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-center opacity-[0.78] brightness-[1.06] contrast-105 saturate-110 scale-[1.03]"
                      />
                    </div>

                    {/* Right Blended Wing: Civil Construction, Tower Cranes & Site Engineers */}
                    <div
                      className="hidden md:block absolute inset-y-0 right-0 w-[44%] h-full"
                      style={{
                        WebkitMaskImage:
                          'linear-gradient(to left, rgba(0,0,0,1) 0%, rgba(0,0,0,0.95) 56%, rgba(0,0,0,0) 100%)',
                        maskImage:
                          'linear-gradient(to left, rgba(0,0,0,1) 0%, rgba(0,0,0,0.95) 56%, rgba(0,0,0,0) 100%)',
                      }}
                    >
                      <img
                        src={heroCivilCraneImg}
                        alt=""
                        width={1376}
                        height={768}
                        loading="eager"
                        decoding="async"
                        fetchPriority="high"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-center opacity-[0.86] brightness-[1.10] contrast-105 saturate-110 scale-[1.03]"
                      />
                    </div>
                  </div>

                  {/* Editorial Dim & Warm-Sapphire Cinematic Color Grade (Brighter visible background + crisp white/gold headline contrast) */}
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'radial-gradient(ellipse 54% 44% at 50% 36%, rgba(5, 14, 38, 0.50) 0%, rgba(5, 14, 38, 0.24) 58%, rgba(4, 11, 29, 0.08) 100%)',
                    }}
                  />
                  {/* Top, side, and bottom smooth transition into the Royal Sapphire card */}
                  <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#050f29]/55 via-[#050f29]/15 to-transparent" />
                  <div className="absolute inset-y-0 left-0 w-10 sm:w-16 bg-gradient-to-r from-[#050f29]/48 to-transparent" />
                  <div className="absolute inset-y-0 right-0 w-10 sm:w-16 bg-gradient-to-l from-[#050f29]/48 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#06122e] via-[#06122e]/78 to-transparent" />
                </div>

                <div className="absolute -top-24 left-1/5 w-96 h-96 rounded-full bg-gradient-to-br from-sky-400/14 via-blue-400/6 to-transparent blur-3xl pointer-events-none z-0" />
                <div className="absolute -bottom-24 right-1/5 w-96 h-96 rounded-full bg-gradient-to-tl from-amber-400/14 via-yellow-300/6 to-transparent blur-3xl pointer-events-none z-0" />

                {/* Platform Overview Display Headline */}
                <h1 className="landing-hero-h1 relative z-10 text-2xl sm:text-5xl lg:text-[54px] font-black text-white tracking-tight leading-[1.18] sm:leading-[1.13] max-w-4xl mx-auto text-balance drop-shadow-[0_4px_24px_rgba(2,6,23,0.9)]">
                  Complete Inventory Control Across All Your{' '}
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-200">
                    Warehouses, Project Sites & Field Teams
                  </span>
                </h1>

                {/* Clear Subtitle */}
                <p className="relative z-10 mt-3.5 sm:mt-5 text-xs sm:text-base lg:text-lg text-slate-100 max-w-3xl mx-auto leading-relaxed font-medium drop-shadow-[0_2px_14px_rgba(2,6,23,0.95)]">
                  Stop losing track of construction materials, tools, and site stock across spreadsheets. Manage your{' '}
                  <strong className="text-white font-bold">Central Warehouse</strong>,{' '}
                  <strong className="text-white font-bold">Regional &amp; Sub-Site Branches</strong>,{' '}
                  <strong className="text-amber-300 font-bold">Client-Supplied Free Materials</strong>,{' '}
                  <strong className="text-white font-bold">Heavy Machinery Fleets</strong>, and{' '}
                  <strong className="text-white font-bold">Daily Crew Dispatches</strong> in one real-time cloud workspace.
                </p>

                {/* Eye-Catching Unlimited Capacity Showcase Dock (Users · Sites · Teams) */}
                <div className="relative z-10 mt-7 sm:mt-8 max-w-4xl mx-auto rounded-2xl bg-gradient-to-r from-[#07132f]/90 via-[#0d2252]/88 to-[#07132f]/90 backdrop-blur-md border border-amber-300/40 shadow-[0_18px_40px_-14px_rgba(251,191,36,0.28),inset_0_1px_0_rgba(255,255,255,0.2)] overflow-hidden">
                  {/* Top Gold Specular Hairline */}
                  <div className="h-[1.5px] w-full bg-gradient-to-r from-transparent via-amber-300/90 to-transparent" />
                  <div className="px-4 py-2 border-b border-white/10 bg-white/[0.03] flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] font-bold text-amber-200 tracking-wide">
                    <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>Zero Per-Seat Fees — Unlimited Users &amp; Teams + {pricingMetrics.includedSiteBranches} Site Branches &amp; HQ Included</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-white/12 text-left">
                    {/* Pillar 1: Unlimited Users */}
                    <div className="px-4 sm:px-5 py-3.5 sm:py-4 flex items-center gap-3.5 hover:bg-white/[0.03] transition-colors">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-300/20 to-amber-500/10 border border-amber-300/40 flex items-center justify-center text-amber-300 shrink-0 shadow-inner">
                        <Users2 className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <InfinityIcon className="w-4 h-4 text-amber-300 stroke-[2.5] shrink-0" />
                          <span className="text-sm sm:text-[15px] font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-300 to-yellow-200 tracking-tight whitespace-nowrap">
                            Unlimited Users
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 font-medium mt-0.5 leading-snug">
                          Storekeepers, admins &amp; supervisors at {displayZeroPrice} extra
                        </p>
                      </div>
                    </div>

                    {/* Pillar 2: 20 Site Branches + HQ */}
                    <div className="px-4 sm:px-5 py-3.5 sm:py-4 flex items-center gap-3.5 hover:bg-white/[0.03] transition-colors">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-300/20 to-blue-500/10 border border-sky-300/40 flex items-center justify-center text-sky-300 shrink-0 shadow-inner">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded-md bg-sky-400/20 border border-sky-300/40 text-[11px] font-black font-mono text-sky-200 leading-none shrink-0">
                            {pricingMetrics.includedSiteBranches}
                          </span>
                          <span className="text-sm sm:text-[15px] font-extrabold text-sky-100 tracking-tight whitespace-nowrap">
                            Site Branches + HQ
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 font-medium mt-0.5 leading-snug">
                          Regional &amp; Sub-Site hierarchy (+{displayExtraSiteMonthly}/mo extra)
                        </p>
                      </div>
                    </div>

                    {/* Pillar 3: Unlimited Teams */}
                    <div className="px-4 sm:px-5 py-3.5 sm:py-4 flex items-center gap-3.5 hover:bg-white/[0.03] transition-colors">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-300/20 to-teal-500/10 border border-emerald-300/40 flex items-center justify-center text-emerald-300 shrink-0 shadow-inner">
                        <HardHat className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <InfinityIcon className="w-4 h-4 text-emerald-300 stroke-[2.5] shrink-0" />
                          <span className="text-sm sm:text-[15px] font-extrabold text-emerald-200 tracking-tight whitespace-nowrap">
                            Unlimited Teams
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 font-medium mt-0.5 leading-snug">
                          Field crews, tool custody &amp; daily issue logs
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4 Core Operational Pillars (Balanced Single Row on Desktop, 2x2 on Tablet) */}
                <div className="relative z-10 mt-5 sm:mt-6 pt-4 sm:pt-5 border-t border-white/12 max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:flex lg:items-center lg:justify-center gap-y-2.5 gap-x-4 xl:gap-x-6 text-[11px] sm:text-xs font-bold text-slate-200">
                  <span className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                    <Warehouse className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0" />
                    <span>Central &amp; Branch Warehouses</span>
                  </span>
                  <span aria-hidden="true" className="hidden lg:block h-3.5 w-px bg-white/20 shrink-0" />
                  <span className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                    <Gift className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-300 shrink-0" />
                    <span>Client-Supplied Free Materials</span>
                  </span>
                  <span aria-hidden="true" className="hidden lg:block h-3.5 w-px bg-white/20 shrink-0" />
                  <span className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                    <Users2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0" />
                    <span>Field Crew In-Hand Tracking</span>
                  </span>
                  <span aria-hidden="true" className="hidden lg:block h-3.5 w-px bg-white/20 shrink-0" />
                  <span className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                    <FolderKanban className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-300 shrink-0" />
                    <span>Project Usage Reconciliation</span>
                  </span>
                </div>

                {/* Hero CTAs (Clear Primary Focal CTA + Sleek Glass Secondary Actions) */}
                <div className="relative z-10 mt-6 sm:mt-8 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-3 sm:gap-3.5 max-w-md sm:max-w-none mx-auto">
                  <SplitActionButton
                    tone="amber"
                    size="lg"
                    icon={ArrowRight}
                    onClick={() => openSignupWithPlan('trial')}
                    className="w-full sm:w-auto"
                  >
                    Start {pricingMetrics.trialDays}-Day Free Trial ({displayZeroPrice} Today)
                  </SplitActionButton>

                  <button
                    type="button"
                    onClick={onOpenLogin}
                    className="w-full sm:w-auto px-5 py-3 rounded-full bg-white/[0.10] hover:bg-white/[0.18] text-white font-bold text-xs sm:text-[13px] border border-white/25 backdrop-blur-xl flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]"
                  >
                    <LogIn className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>Client Sign In</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleOpenGuideTab}
                    className="w-full sm:w-auto px-5 py-3 rounded-full bg-white/[0.06] hover:bg-white/[0.14] text-slate-100 font-bold text-xs sm:text-[13px] border border-white/18 backdrop-blur-xl flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap"
                  >
                    <BookOpen className="w-4 h-4 text-sky-300 shrink-0" />
                    <span>User Guide &amp; PDF</span>
                  </button>

                  <PWAInstallButton variant="landing-chip" />
                </div>
                </div>

                {/* Lower Stage — Video Showcase & Operations Preview cleanly separated below hero canvas */}
                <div className="relative z-10 px-4 pt-6 pb-6 sm:px-10 sm:pt-8 sm:pb-10 lg:px-14 lg:pt-8 lg:pb-14 bg-[#06122e] border-t border-white/10">
                {/* Official Landscape Video Showcase with Master-Managed Tabs */}
                <div
                  id="intro-video"
                  className="relative z-10 w-full max-w-4xl mx-auto rounded-2xl sm:rounded-[26px] bg-white/[0.06] backdrop-blur-xl p-2 sm:p-3 border border-white/20 shadow-[0_24px_60px_-14px_rgba(2,6,18,0.8),inset_0_1px_0_rgba(255,255,255,0.22)] scroll-mt-24"
                >
                  {/* Video Selector Tabs Above Video Frame (Center Aligned) */}
                  <div className="px-1 pb-2.5 flex flex-wrap items-center justify-center gap-2">
                    {landingVideos.map((vTab, vIdx) => {
                      const isTabActive = activeVideoTab?.id === vTab.id;
                      const hasValidYt = Boolean(extractYouTubeVideoInfo(vTab.youtubeUrl));
                      return (
                        <button
                          key={vTab.id}
                          type="button"
                          onClick={() => {
                            const switchingTab = activeVideoTab?.id !== vTab.id;
                            setSelectedVideoTabId(vTab.id);
                            if (switchingTab) {
                              setIsIntroVideoPlaying(hasValidYt);
                            }
                          }}
                          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                            isTabActive
                              ? 'bg-gradient-to-r from-amber-300 via-amber-400 to-amber-300 text-[#071026] shadow-[0_6px_18px_-4px_rgba(251,191,36,0.55)]'
                              : 'bg-white/[0.07] hover:bg-white/[0.14] text-slate-200 border border-white/12'
                          }`}
                        >
                          <Play
                            className={`w-3 h-3 shrink-0 ${
                              isTabActive ? 'fill-[#071026] text-[#071026]' : 'text-amber-300'
                            }`}
                          />
                          <span>
                            {vIdx + 1}. {vTab.tabName}
                          </span>
                          {!hasValidYt && (
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                                isTabActive
                                  ? 'bg-[#071026]/15 text-[#071026]'
                                  : 'bg-white/10 text-slate-300'
                              }`}
                            >
                              Soon
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="bg-[#060c1d]/95 rounded-xl sm:rounded-[20px] border border-white/12 overflow-hidden">
                    {/* Video Frame Top Header Bar */}
                    <div className="px-3.5 sm:px-5 py-2.5 sm:py-3 bg-white/[0.04] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-left">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-gradient-to-br from-amber-300 to-amber-500 text-[#071026] shrink-0">
                          <Play className="w-3.5 h-3.5 fill-[#071026]" />
                        </span>
                        <div className="min-w-0">
                          <span className="text-xs sm:text-sm font-extrabold text-white tracking-tight">
                            {activeVideoTab?.tabName || 'Introduction'}
                          </span>
                          {activeVideoTab?.subtitle && (
                            <span className="hidden sm:inline text-xs text-slate-300 ml-2">
                              · {activeVideoTab.subtitle}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-amber-300 shrink-0">
                        {activeYoutubeInfo ? 'YouTube HD · 16:9' : 'Walkthrough Coming Soon'}
                      </span>
                    </div>

                    {/* 16:9 Landscape Video Container */}
                    <div className="relative aspect-video w-full bg-[#040814] overflow-hidden">
                      {!activeYoutubeInfo ? (
                        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#071026] via-[#0b1838] to-[#050a18]">
                          <div className="w-16 h-16 rounded-2xl bg-white/[0.08] border border-amber-300/30 text-amber-300 flex items-center justify-center mb-3 shadow-lg">
                            <Video className="w-8 h-8" />
                          </div>
                          <h3 className="text-base sm:text-lg font-semibold text-white">
                            {activeVideoTab?.tabName} Walkthrough Coming Soon
                          </h3>
                          <p className="text-xs sm:text-sm text-slate-300 mt-1.5 max-w-md leading-relaxed">
                            {activeVideoTab?.subtitle ||
                              'Our narrated walkthrough for this module is being prepared. Explore the interactive User Guide or launch your free trial to test it live.'}
                          </p>
                          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                            <button
                              type="button"
                              onClick={handleOpenGuideTab}
                              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#071026] font-extrabold text-xs flex items-center gap-1.5 transition cursor-pointer"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              <span>Open User Guide</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openSignupWithPlan('trial')}
                              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                            >
                              <span>Start Free Trial</span>
                              <ArrowRight className="w-3.5 h-3.5 text-amber-300" />
                            </button>
                          </div>
                        </div>
                      ) : !isIntroVideoPlaying ? (
                        <button
                          type="button"
                          onClick={() => setIsIntroVideoPlaying(true)}
                          className="group relative w-full h-full block cursor-pointer text-left focus:outline-none"
                          aria-label={`Play ${activeVideoTab?.tabName || 'System'} Video`}
                        >
                          {videoThumbFailedId === activeYoutubeInfo.videoId ? (
                            <div className="w-full h-full bg-gradient-to-br from-[#071433] via-[#0e2252] to-[#060d22] flex items-center justify-center" />
                          ) : (
                            <img
                              src={activeYoutubeInfo.thumbnailUrl}
                              loading="lazy"
                              decoding="async"
                              fetchPriority="low"
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                const target = e.currentTarget;
                                if (!target.src.includes('hqdefault.jpg')) {
                                  target.src = activeYoutubeInfo.fallbackThumbnailUrl;
                                } else {
                                  setVideoThumbFailedId(activeYoutubeInfo.videoId);
                                }
                              }}
                              alt={`ApexStox ${activeVideoTab?.tabName || 'Introduction'} Video`}
                              className="w-full h-full object-cover opacity-85 group-hover:scale-[1.02] group-hover:opacity-95 transition-all duration-300"
                            />
                          )}

                          <div className="absolute inset-0 bg-gradient-to-t from-[#040814]/85 via-[#09132c]/35 to-[#040814]/40 transition-opacity group-hover:opacity-75" />

                          <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-br from-amber-300 via-amber-400 to-amber-500 group-hover:from-amber-200 group-hover:to-amber-400 text-[#071026] flex items-center justify-center shadow-[0_0_45px_rgba(251,191,36,0.5)] ring-4 ring-white/35 group-hover:scale-110 transition-all duration-200">
                              <Play className="w-7 h-7 sm:w-9 sm:h-9 fill-[#071026] text-[#071026] ml-1" />
                            </div>
                            <span className="mt-3 sm:mt-4 px-4 py-1.5 rounded-full bg-[#060c1d]/80 backdrop-blur-xl border border-amber-300/40 text-white text-xs sm:text-sm font-extrabold tracking-wide shadow-lg">
                              Click to Play {activeVideoTab?.tabName || 'Introduction'} Video
                            </span>
                          </div>
                        </button>
                      ) : (
                        <iframe
                          key={`${activeVideoTab.id}-${activeYoutubeInfo.videoId}`}
                          className="w-full h-full border-0"
                          src={activeYoutubeInfo.embedUrl}
                          title={`ApexStox ${activeVideoTab?.tabName || 'Introduction'} Video`}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          referrerPolicy="strict-origin-when-cross-origin"
                          allowFullScreen
                        />
                      )}
                    </div>
                  </div>
                </div>

                {/* Executive Site Operations Preview Console (Frosted Royal Sapphire Glass) */}
                <div className="relative z-10 mt-6 sm:mt-8 rounded-2xl sm:rounded-[24px] bg-white/[0.06] backdrop-blur-xl p-2 sm:p-3 border border-white/18 shadow-[0_24px_56px_-14px_rgba(2,6,18,0.75),inset_0_1px_0_rgba(255,255,255,0.2)] max-w-5xl mx-auto">
                  <div className="bg-gradient-to-br from-[#071026]/95 via-[#0b1838]/95 to-[#060d20]/95 rounded-xl sm:rounded-[18px] border border-white/10 p-3.5 sm:p-6 text-left relative overflow-hidden">
                    <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-amber-400/10 blur-3xl pointer-events-none" />
                    {/* Top window bar */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 sm:pb-4 border-b border-white/10 mb-4 sm:mb-5 relative z-10">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full bg-white/25" />
                        <div className="w-2.5 h-2.5 rounded-full bg-sky-300/60" />
                        <div className="w-2.5 h-2.5 rounded-full bg-amber-400/85" />
                        <span className="text-[11px] sm:text-xs text-slate-300 font-mono ml-1.5 sm:ml-2 truncate max-w-[200px] sm:max-w-none">
                          apexstox-cloud / site-operations-control
                        </span>
                      </div>
                      <div className="flex items-center gap-2 sm:gap-3 text-[10px] sm:text-[11px] font-semibold text-slate-300">
                        <span>Client Stock Synced</span>
                        <span aria-hidden="true" className="text-slate-500">·</span>
                        <span className="text-amber-300">Multi-Site Active</span>
                      </div>
                    </div>

                    {/* Live Preview KPIs */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3 mb-3.5 sm:mb-4 relative z-10">
                      <div className="bg-white/[0.06] border border-white/12 rounded-xl p-3 sm:p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
                        <div className="text-[11px] text-slate-300 font-semibold">Central Warehouse Stock</div>
                        <div className="text-lg sm:text-xl font-black text-white mt-0.5 font-mono tabular-nums">
                          24,580 <span className="text-xs font-normal text-slate-300">units</span>
                        </div>
                        <div className="text-[10px] text-amber-300 font-semibold mt-1">Materials & Machinery Fleet</div>
                      </div>
                      <div className="bg-white/[0.06] border border-white/12 rounded-xl p-3 sm:p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
                        <div className="text-[11px] text-slate-300 font-semibold">Client-Supplied Stock</div>
                        <div className="text-lg sm:text-xl font-black text-amber-300 mt-0.5 font-mono tabular-nums">12,400 m</div>
                        <div className="text-[10px] text-slate-300 mt-1">Free-Issue Project Materials</div>
                      </div>
                      <div className="bg-white/[0.06] border border-white/12 rounded-xl p-3 sm:p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
                        <div className="text-[11px] text-slate-300 font-semibold">Active Sites & Crews</div>
                        <div className="text-lg sm:text-xl font-black text-white mt-0.5 font-mono tabular-nums">6 Sites · 18 Crews</div>
                        <div className="text-[10px] text-sky-300 font-semibold mt-1">Live In-Hand Custody</div>
                      </div>
                      <div className="bg-white/[0.06] border border-white/12 rounded-xl p-3 sm:p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
                        <div className="text-[11px] text-slate-300 font-semibold">Project Reconciliations</div>
                        <div className="text-lg sm:text-xl font-black text-amber-300 mt-0.5 font-mono tabular-nums">100% Audited</div>
                        <div className="text-[10px] text-slate-300 mt-1">Multi-Crew BOQ & WBS</div>
                      </div>
                    </div>

                    {/* Smart Priority Strip */}
                    <div className="bg-white/[0.045] border border-amber-400/25 rounded-xl p-2.5 sm:p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 text-xs relative z-10">
                      <div className="flex items-start sm:items-center gap-2">
                        <span className="text-[11px] font-extrabold text-amber-300 shrink-0">
                          Smart Stock Deduction:
                        </span>
                        <span className="text-slate-200 text-[11px]">
                          Project <strong>HIGHWAY-SEC-04</strong> consumes Client-Supplied Free Materials first
                        </span>
                      </div>
                      <span className="text-[11px] font-mono font-bold text-emerald-400 shrink-0">
                        Zero Discrepancy ✓
                      </span>
                    </div>
                  </div>
                </div>
                </div>
              </div>
            </div>
          </section>

          {/* ==================== "BUILT FOR" EXECUTIVE SPOTLIGHT BANNER ==================== */}
          <section className="relative pt-2 pb-10 sm:pt-4 sm:pb-14 z-10">
            <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
              {/* High-Contrast Dark Royal Sapphire & Gold Split Showcase */}
              <div className="relative rounded-2xl sm:rounded-[30px] bg-gradient-to-br from-[#040918] via-[#07122b] to-[#0a1b42] border border-white/15 shadow-[0_28px_70px_-18px_rgba(2,6,23,0.85)] overflow-hidden text-left">
                {/* Refined Top Specular Highlight */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-sky-300/75 to-amber-300/80 z-20"
                />

                {/* Harmonized Sapphire-Sky-Amber Studio Illumination Behind Right Visual Frame */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 -right-20 w-[440px] h-[440px] rounded-full bg-gradient-to-bl from-sky-400/35 via-blue-600/28 to-transparent blur-3xl z-0"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-28 right-1/4 w-[360px] h-[360px] rounded-full bg-gradient-to-tr from-amber-400/20 via-sky-500/15 to-transparent blur-3xl z-0"
                />

                {/* Minimal Architectural Dot-Grid Accent (Top-Center & Right Rim) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none hidden lg:grid grid-cols-3 gap-2.5 absolute top-8 left-[46%] opacity-35 z-10"
                >
                  {Array.from({ length: 9 }).map((_, idx) => (
                    <span key={idx} className="w-1 h-1 rounded-full bg-sky-200/80" />
                  ))}
                </div>
                <div
                  aria-hidden="true"
                  className="pointer-events-none hidden lg:grid grid-cols-4 gap-2.5 absolute top-14 right-6 opacity-35 z-20"
                >
                  {Array.from({ length: 12 }).map((_, idx) => (
                    <span key={idx} className="w-1 h-1 rounded-full bg-white/80" />
                  ))}
                </div>

                <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-stretch gap-7 lg:gap-8 p-6 sm:p-9 lg:p-12">
                  {/* Left Column: Bold Gradient Display Typography + Clear Operational Detail + Primary Action */}
                  <div className="lg:col-span-7 flex flex-col justify-center space-y-4 sm:space-y-5">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold tracking-wide text-sky-300/95">
                      <span>Enterprise Field &amp; Warehouse Platform</span>
                      <span aria-hidden="true" className="text-white/35">·</span>
                      <span className="text-amber-300/95">11 Industries Supported</span>
                    </div>

                    <h2 className="text-[30px] sm:text-[42px] lg:text-[48px] font-black tracking-tight leading-[1.08] text-balance bg-gradient-to-r from-amber-300 via-sky-300 to-blue-400 bg-clip-text text-transparent">
                      Built for Construction, EPC, Telecom &amp; Multi-Site Contractors
                    </h2>

                    <p className="text-base sm:text-lg font-bold text-white leading-snug max-w-xl">
                      One unified command workspace from Central Warehouse to every regional site and field crew.
                    </p>

                    <p className="text-xs sm:text-[14px] text-slate-300 leading-relaxed max-w-xl font-medium">
                      Purpose-built for civil construction, telecom FTTH, electrical MEP, solar PV, water pipeline, HVAC, and finishing teams. Track regional &amp; sub-site transfers, client-supplied free materials (FOC), serialized machinery repairs, installed vs. wastage logs, and daily crew custody in real time.
                    </p>

                    {/* Primary CTA + Secondary Industries Link */}
                    <div className="pt-1 flex flex-wrap items-center gap-4 sm:gap-5">
                      <button
                        type="button"
                        onClick={() => openSignupWithPlan('trial')}
                        className="no-glass-btn group inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-gradient-to-r from-amber-400 via-amber-400 to-yellow-300 hover:from-amber-300 hover:to-yellow-200 text-slate-950 font-extrabold text-xs sm:text-sm shadow-[0_12px_28px_-8px_rgba(251,191,36,0.55)] transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <span>Start {pricingMetrics.trialDays}-Day Free Trial</span>
                        <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSwitchToOverviewSection('industries')}
                        className="no-glass-btn group inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-sky-300 hover:text-white transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <span>Explore All 11 Industries</span>
                        <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                      </button>
                    </div>

                    {/* Clean Unboxed Trade & Guarantee Strip (Zero Pills) */}
                    <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11.5px] sm:text-xs font-medium text-slate-300">
                      <span className="text-white font-semibold">No Credit Card Required</span>
                      <span aria-hidden="true" className="text-sky-400/60">◆</span>
                      <span>Unlimited Users &amp; Field Teams</span>
                      <span aria-hidden="true" className="text-sky-400/60">◆</span>
                      <span>{pricingMetrics.includedSiteBranches} Site Branches + HQ Included</span>
                      <span aria-hidden="true" className="text-sky-400/60">◆</span>
                      <span>60-Second Cloud Setup</span>
                    </div>
                  </div>

                  {/* Right Column: Color-Blended Sapphire & Amber Sculpted Contractor Visual */}
                  <div className="lg:col-span-5 flex items-center justify-center lg:justify-end">
                    <div className="relative w-full max-w-[440px] lg:max-w-none lg:h-full min-h-[260px] sm:min-h-[315px] rounded-tl-[64px] rounded-tr-[22px] rounded-br-[64px] rounded-bl-[22px] border-2 border-sky-200/75 bg-[#050d24] shadow-[0_24px_60px_-14px_rgba(56,189,248,0.42),0_0_34px_-12px_rgba(251,191,36,0.24)] overflow-hidden">
                      <img
                        src={builtForSapphireImg}
                        alt="Infrastructure operations director overseeing illuminated construction cranes and warehouse logistics at twilight with ApexStox"
                        width={900}
                        height={672}
                        loading="eager"
                        decoding="async"
                        fetchPriority="high"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-[72%_20%] brightness-[1.04] contrast-[1.04] saturate-[1.08]"
                      />
                      {/* Seamless Sapphire Left-Edge Blend & Atmospheric Tint */}
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#050d24]/72 via-[#071536]/15 to-transparent" />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#040918]/85 via-transparent to-sky-400/12" />
                      {/* Measured Bottom Scrim for High-Contrast Editorial Caption */}
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#040918]/94 via-[#040918]/32 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 space-y-1">
                        <div className="text-[11px] font-semibold text-amber-300 tracking-wide">
                          Central HQ · Regional Yards · Sub-Sites · Field Crews
                        </div>
                        <div className="text-xs sm:text-sm font-bold text-white leading-snug">
                          Civil · Telecom FTTH · Electrical MEP · Solar · Water · Interiors
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ==================== SECTION 1: 11 INDUSTRIES 3D BOOK-FLIP / COVERFLOW SHOWCASE (#industries) ==================== */}
          <section
            id="industries"
            className="min-h-[860px] sm:min-h-[930px] py-14 sm:py-20 relative z-10 industries-blueprint-grid text-slate-900 border-y border-slate-200/90 scroll-mt-20 overflow-hidden flex flex-col justify-between"
          >
            <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 w-full">
              {/* Section Header */}
              <div className="text-center max-w-4xl mx-auto mb-6 sm:mb-8">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#081024] text-amber-300 text-[11px] sm:text-xs font-extrabold tracking-wide shadow-sm mb-3">
                  <Building2 className="w-3.5 h-3.5 text-amber-400" />
                  <span>11 UTILITY, INFRASTRUCTURE &amp; FINISHING INDUSTRIES</span>
                </div>
                <h2 className="text-2xl sm:text-4xl lg:text-[42px] font-black text-[#081024] tracking-tight text-balance leading-tight">
                  See How ApexStox Fits Your Exact Field Workflow
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-2.5 font-semibold max-w-2xl mx-auto">
                  Flip through all 11 specialized industry cards below—or click any industry tab—to inspect how your materials, Client FOC stock, offcuts, tools, and site teams are controlled.
                </p>
              </div>

              {/* Quick-Jump Industry Selector Bar (All 11 Industries) */}
              <div className="flex flex-nowrap sm:flex-wrap items-center justify-start sm:justify-center gap-1.5 sm:gap-2 overflow-x-auto sm:overflow-visible px-1 pb-2 mb-4 sm:mb-6 no-scrollbar">
                {allElevenIndustries.map((ind, idx) => {
                  const TabIcon = ind.icon;
                  const isCurrent = selectedIndustryIdx === idx;
                  return (
                    <button
                      key={ind.num}
                      type="button"
                      onClick={() => setSelectedIndustryIdx(idx)}
                      className={`no-glass-btn shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold transition-all duration-200 cursor-pointer border ${
                        isCurrent
                          ? 'bg-[#081024] text-amber-300 border-amber-400/80 shadow-[0_8px_20px_-6px_rgba(8,16,36,0.45)] -translate-y-0.5'
                          : 'bg-white/90 hover:bg-white text-slate-700 hover:text-[#081024] border-slate-300/80 hover:border-amber-400/70 shadow-2xs'
                      }`}
                    >
                      <span
                        className={`font-mono text-[10px] px-1.5 py-0.5 rounded-md ${
                          isCurrent
                            ? 'bg-amber-400 text-[#081024] font-black'
                            : 'bg-slate-100 text-slate-600 font-bold'
                        }`}
                      >
                        {ind.num}
                      </span>
                      <TabIcon className={`w-3.5 h-3.5 ${isCurrent ? 'text-amber-300' : 'text-amber-600'}`} />
                      <span className="whitespace-nowrap">{ind.shortName}</span>
                    </button>
                  );
                })}
              </div>

              {/* 3D Book-Flip / Coverflow Stacked Card Stage */}
              <div
                className="relative w-full max-w-6xl mx-auto pt-2 pb-12 sm:pb-14 select-none"
                onTouchStart={(e) => {
                  if (e.touches && e.touches[0]) {
                    setIndustryTouchStartX(e.touches[0].clientX);
                  }
                }}
                onTouchEnd={(e) => {
                  if (industryTouchStartX === null || !e.changedTouches || !e.changedTouches[0]) return;
                  const deltaX = e.changedTouches[0].clientX - industryTouchStartX;
                  if (deltaX > 42) {
                    handlePrevIndustry();
                  } else if (deltaX < -42) {
                    handleNextIndustry();
                  }
                  setIndustryTouchStartX(null);
                }}
              >
                {/* Left & Right Floating Page-Turn Arrow Buttons */}
                <button
                  type="button"
                  onClick={handlePrevIndustry}
                  aria-label="Previous Industry Card"
                  className="no-glass-btn absolute left-1 sm:left-3 lg:left-0 top-1/2 -translate-y-1/2 z-40 w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-[#081024]/90 hover:bg-[#081024] text-amber-300 border border-amber-400/50 shadow-[0_14px_30px_-6px_rgba(8,16,36,0.55)] flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>

                <button
                  type="button"
                  onClick={handleNextIndustry}
                  aria-label="Next Industry Card"
                  className="no-glass-btn absolute right-1 sm:right-3 lg:right-0 top-1/2 -translate-y-1/2 z-40 w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-[#081024]/90 hover:bg-[#081024] text-amber-300 border border-amber-400/50 shadow-[0_14px_30px_-6px_rgba(8,16,36,0.55)] flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>

                {/* 3D Perspective Container Holding All 11 Cards */}
                <div className="coverflow-stage-3d relative w-full h-[565px] sm:h-[605px] flex items-center justify-center">
                  {allElevenIndustries.map((ind, idx) => {
                    const IconComponent = ind.icon;
                    let rawDiff = idx - selectedIndustryIdx;
                    if (rawDiff > Math.floor(totalIndustriesCount / 2)) {
                      rawDiff -= totalIndustriesCount;
                    } else if (rawDiff < -Math.floor(totalIndustriesCount / 2)) {
                      rawDiff += totalIndustriesCount;
                    }

                    const isCenter = rawDiff === 0;
                    const posClass =
                      rawDiff === 0
                        ? 'coverflow-pos-0'
                        : rawDiff === -1
                        ? 'coverflow-pos-left-1'
                        : rawDiff === 1
                        ? 'coverflow-pos-right-1'
                        : rawDiff === -2
                        ? 'coverflow-pos-left-2'
                        : rawDiff === 2
                        ? 'coverflow-pos-right-2'
                        : rawDiff < -2
                        ? 'coverflow-pos-hidden-left'
                        : 'coverflow-pos-hidden-right';

                    const imgPosClass =
                      ind.num === '09'
                        ? 'object-left'
                        : ind.num === '10'
                        ? 'object-right'
                        : 'object-center';

                    return (
                      <div
                        key={ind.num}
                        onClick={() => {
                          if (!isCenter) {
                            setSelectedIndustryIdx(idx);
                          }
                        }}
                        className={`coverflow-card-3d absolute w-[92%] sm:w-[580px] md:w-[660px] h-[545px] sm:h-[580px] rounded-[24px] overflow-hidden flex flex-col justify-between select-none ${posClass} ${
                          isCenter
                            ? 'bg-[#071026] text-white border-2 border-amber-400/80 shadow-[0_32px_70px_-14px_rgba(8,16,36,0.62),0_0_32px_-8px_rgba(245,158,11,0.32)] cursor-default'
                            : 'bg-[#0b1733] text-white border border-slate-300/70 shadow-[0_24px_48px_-12px_rgba(15,23,42,0.42)] cursor-pointer hover:border-amber-400/60'
                        }`}
                      >
                        {/* Top Frame Header Bar (Inspired by Reference Window Frame) */}
                        <div className="relative z-20 flex items-center justify-between px-4 py-2.5 bg-gradient-to-r from-[#eef2f9] via-[#ffffff] to-[#e9eff8] text-[#081024] border-b border-slate-300/90 shrink-0">
                          <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-rose-400 border border-rose-500/40" />
                              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 border border-amber-500/40" />
                              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 border border-emerald-500/40" />
                            </div>
                            <span className="ml-1.5 px-2.5 py-0.5 rounded-md bg-[#081024] text-amber-300 font-mono text-[11px] font-bold tracking-wider">
                              INDUSTRY {ind.num} / 11
                            </span>
                            <span className="hidden sm:inline-block text-xs font-bold text-slate-700 truncate">
                              {ind.tierLabel}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-bold text-amber-900 bg-amber-100 border border-amber-300/90 px-2.5 py-0.5 rounded-full">
                              {isCenter ? 'Active Field Blueprint' : 'Click to Flip Page'}
                            </span>
                          </div>
                        </div>

                        {/* Shaded High-Resolution Industry Photography Hero Zone */}
                        <div className="relative w-full h-52 sm:h-60 shrink-0 overflow-hidden bg-[#071026]">
                          <img
                            src={ind.image}
                            alt={ind.title}
                            width={900}
                            height={502}
                            loading="lazy"
                            decoding="async"
                            fetchPriority="low"
                            className={`w-full h-full object-cover ${imgPosClass} brightness-[1.02] contrast-[1.04] saturate-[1.06] transition-transform duration-700 ${
                              isCenter ? 'scale-100' : 'scale-105'
                            }`}
                          />
                          {/* Smooth Multi-Stop Dark Sapphire Gradient Shade Blending Image into Card Details */}
                          <div className="absolute inset-0 bg-gradient-to-t from-[#071026] via-[#071026]/55 to-transparent" />
                          <div className="absolute inset-0 bg-gradient-to-r from-[#071026]/70 via-transparent to-[#071026]/35" />

                          {/* Floating Sector Icon & Title Inside Shaded Image Bottom */}
                          <div className="absolute bottom-3 inset-x-4 sm:inset-x-6 z-10 flex items-end justify-between gap-3">
                            <div className="flex items-center gap-3.5">
                              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-amber-300 via-amber-400 to-amber-500 text-[#071026] flex items-center justify-center shadow-[0_10px_25px_-5px_rgba(245,158,11,0.55)] border border-white/50 shrink-0">
                                <IconComponent className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.2]" />
                              </div>
                              <div>
                                <div className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-amber-300">
                                  {ind.badge}
                                </div>
                                <h3 className="text-lg sm:text-[22px] font-extrabold text-white leading-snug tracking-tight">
                                  {ind.title}
                                </h3>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Detailed Workflow Body (Razor-Sharp Typography on Deep Sapphire Backdrop) */}
                        <div className="relative z-10 flex-1 px-4 sm:px-6 pt-2.5 pb-4 sm:pb-5 bg-gradient-to-b from-[#071026] via-[#0a1633] to-[#060d20] flex flex-col justify-between antialiased">
                          <div>
                            {/* Tracked Materials Strip & "Why It Fits" Callout */}
                            <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
                              <span className="text-[11px] font-semibold tracking-wide px-2.5 py-1 rounded-lg bg-white/[0.09] text-amber-200 border border-white/15">
                                <span className="text-amber-300 font-bold uppercase mr-1">Tracked Stock:</span>
                                {ind.stockHighlight}
                              </span>
                            </div>

                            <div className="px-3.5 py-2.5 rounded-xl bg-amber-400/14 border border-amber-300/45 text-amber-100 text-xs sm:text-[13px] font-semibold leading-snug">
                              <span className="text-amber-300 font-extrabold uppercase tracking-wide mr-1.5">Why it fits:</span>
                              {ind.fitLabel}
                            </div>

                            <p className="text-[13px] sm:text-[14px] text-slate-100 mt-3 leading-relaxed font-normal tracking-[0.005em]">
                              {ind.desc}
                            </p>
                          </div>

                          {/* 3 Checkmarked Workflow Capabilities */}
                          <div className="mt-3.5 pt-3.5 border-t border-white/15 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            {ind.features.map((feat) => (
                              <div
                                key={feat}
                                className="flex items-start gap-2 rounded-xl bg-white/[0.07] border border-white/15 px-3 py-2.5 text-xs font-semibold text-white leading-snug"
                              >
                                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                                <span>{feat}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Glossy Floor Reflection Shadow Under the 3D Card Stack */}
                <div className="pointer-events-none mx-auto -mt-3 w-[82%] max-w-3xl h-7 rounded-full bg-gradient-to-r from-slate-400/20 via-[#081024]/30 to-slate-400/20 blur-xl" />

                {/* Reference-Matched Raised White Pagination Control Dock (< 1 2 3 4 5 6 7 8 9 10 11 >) */}
                <div className="relative z-40 -mt-5 flex flex-col items-center justify-center">
                  <div className="inline-flex items-center gap-1 sm:gap-1.5 px-3 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-gradient-to-b from-white to-[#f1f5f9] border border-slate-300/90 shadow-[0_14px_32px_-8px_rgba(15,23,42,0.28),inset_0_1px_0_rgba(255,255,255,0.95)]">
                    <button
                      type="button"
                      onClick={handlePrevIndustry}
                      aria-label="Previous Page"
                      className="no-glass-btn w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-[#081024] hover:bg-slate-200/70 transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
                    </button>

                    <div className="flex items-center gap-0.5 sm:gap-1 px-1">
                      {allElevenIndustries.map((ind, idx) => {
                        const isPageActive = selectedIndustryIdx === idx;
                        return (
                          <button
                            key={ind.num}
                            type="button"
                            onClick={() => setSelectedIndustryIdx(idx)}
                            title={`${ind.num}. ${ind.title}`}
                            className={`no-glass-btn min-w-[26px] sm:min-w-[30px] h-7 sm:h-8 px-1.5 rounded-lg text-xs sm:text-sm font-black transition-all cursor-pointer ${
                              isPageActive
                                ? 'bg-[#081024] text-amber-300 shadow-sm scale-105'
                                : 'text-slate-500 hover:text-[#081024] hover:bg-slate-200/60'
                            }`}
                          >
                            {idx + 1}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={handleNextIndustry}
                      aria-label="Next Page"
                      className="no-glass-btn w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-[#081024] hover:bg-slate-200/70 transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4 stroke-[2.5]" />
                    </button>
                  </div>

                  <div className="mt-2.5 flex items-center gap-2 text-[11px] font-extrabold text-slate-600">
                    <span>
                      Showing Page <strong className="text-[#081024]">{selectedIndustryIdx + 1}</strong> of{' '}
                      <strong className="text-[#081024]">{totalIndustriesCount}</strong>:
                    </span>
                    <span className="text-amber-700 font-black">
                      {allElevenIndustries[selectedIndustryIdx]?.title}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ==================== PAIN POINTS WE SOLVE ("SOUND FAMILIAR?") — FROSTED SAPPHIRE & GOLD ==================== */}
          <section id="challenges" className="py-10 sm:py-16 relative z-10 scroll-mt-20">
            <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
              <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-10">
                <div className="inline-flex items-center gap-2 text-xs font-extrabold text-amber-300 tracking-wide mb-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  <span>Sound Familiar? · Operational Challenges We Solve</span>
                </div>
                <h2 className="text-2xl sm:text-4xl font-bold text-white text-balance">
                  Why Contractors Switch From Paper &amp; Excel to{' '}
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-200">
                    ApexStox
                  </span>
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 mt-2.5 font-medium">
                  Every daily headache across stores, site yards, and field crews—solved in one structured control system.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                {painToSolutionItems.map((item) => {
                  const IconComp = item.icon;
                  return (
                    <div
                      key={item.painTitle}
                      className="landing-glass-card rounded-2xl sm:rounded-[24px] p-4 sm:p-6 border border-white/15 hover:border-amber-400/50 transition-all flex flex-col justify-between gap-4 relative overflow-hidden"
                    >
                      <div className="absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-amber-400/60 to-transparent" />
                      {/* Top: Daily Pain Point */}
                      <div className="flex items-start gap-3.5">
                        <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-400/35 text-rose-300 flex items-center justify-center shrink-0 mt-0.5">
                          <IconComp className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10px] font-extrabold uppercase tracking-wider text-rose-300 mb-0.5">
                            Daily Contractor Headache
                          </div>
                          <h3 className="text-sm sm:text-base font-semibold text-white leading-snug">
                            {item.painTitle}
                          </h3>
                          <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                            {item.painDesc}
                          </p>
                        </div>
                      </div>

                      {/* Bottom: Direct ApexStox Solution */}
                      <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/30 p-3 sm:p-3.5 flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-[11px] font-extrabold text-amber-300">
                            ApexStox Solution: {item.solutionLabel}
                          </div>
                          <p className="text-xs text-slate-100 mt-0.5 leading-relaxed font-medium">
                            {item.solutionDesc}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* ==================== SECTION 2: HOW APEXSTOX WORKS (CLEAR 4-STEP FLOW + ASYMMETRIC BENTO) ==================== */}
          <section
            id="features"
            className="py-14 sm:py-24 relative z-10 scroll-mt-20"
          >
            <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
              {/* Section Heading */}
              <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14">
                <div className="text-xs sm:text-sm font-bold text-amber-300 tracking-wide mb-2.5">
                  Simple Daily Workflow
                </div>
                <h2 className="text-2xl sm:text-4xl font-bold text-white text-balance leading-tight">
                  How ApexStox Tracks Every Item From Store to Site
                </h2>
                <p className="text-sm sm:text-base text-slate-300 mt-3 leading-relaxed">
                  No complicated ERP menus. Follow 4 clear steps so you always know what came in, where it went, who holds it, and what is left.
                </p>
              </div>

              {/* Part 1: Interactive 4-Step Connected Stock Journey */}
              {(() => {
                const workflowSteps = [
                  {
                    num: '01',
                    shortLabel: 'Stock Comes In',
                    location: 'Central Warehouse',
                    summary:
                      'Receive purchased items from suppliers or log free materials given by your client into Central Store.',
                    exampleTitle: 'Example: New Cable Delivery Arrives',
                    exampleFlow: [
                      { label: 'Supplier Delivery (GRN)', value: '+1,000 m' },
                      { label: 'Client Free-Issue (FOC)', value: '+500 m' },
                      { label: 'Central Store Balance', value: '1,500 m' },
                    ],
                    resultNote: 'Official Goods Received Note (GRN) generated automatically.',
                  },
                  {
                    num: '02',
                    shortLabel: 'Send to Sites',
                    location: 'Regional & Sub-Sites',
                    summary:
                      'Transfer stock from Main Store to Regional Site Yards—and from Regional Sites down to Sub-Sites when needed.',
                    exampleTitle: 'Example: Site Branch Requests Stock',
                    exampleFlow: [
                      { label: 'Central HQ Dispatches', value: '400 m' },
                      { label: 'Regional Site Yard', value: '250 m' },
                      { label: 'Sub-Site Branch', value: '150 m' },
                    ],
                    resultNote: 'Site manager confirms receipt; balances update across all branches live.',
                  },
                  {
                    num: '03',
                    shortLabel: 'Issue to Field Teams',
                    location: 'Crew Custody Ledger',
                    summary:
                      'Hand over daily materials and returnable tools to field teams with a clear custody record for every crew leader.',
                    exampleTitle: 'Example: Morning Crew Dispatch',
                    exampleFlow: [
                      { label: 'Issued to Team A', value: '200 m Cable' },
                      { label: 'Tools Issued', value: '1 Splicer' },
                      { label: 'Signed Issue Voucher', value: 'IN-0482' },
                    ],
                    resultNote: 'Every tool and material stays under the team leader’s name until accounted for.',
                  },
                  {
                    num: '04',
                    shortLabel: 'Usage, Wastage & Returns',
                    location: 'Project Audit & Balance',
                    summary:
                      'Log actual installed work and wastage separately, then return unused items or tools back to store.',
                    exampleTitle: 'Example: End-of-Day Reconciliation',
                    exampleFlow: [
                      { label: 'Installed on Project', value: '165 m' },
                      { label: 'Recorded Wastage', value: '10 m' },
                      { label: 'Returned to Site Store', value: '25 m + Splicer' },
                    ],
                    resultNote: 'Zero unexplained loss—ready for final client billing and A4 PDF reports.',
                  },
                ];

                const activeStep = workflowSteps[selectedWorkflowStep] || workflowSteps[0];

                return (
                  <div className="mb-12 sm:mb-16">
                    {/* Connected 4-Step Selector Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 relative">
                      {workflowSteps.map((step, idx) => {
                        const isSelected = selectedWorkflowStep === idx;
                        return (
                          <div key={step.num} className="relative flex items-stretch">
                            <button
                              type="button"
                              onClick={() => setSelectedWorkflowStep(idx)}
                              aria-pressed={isSelected}
                              className={`w-full text-left rounded-2xl p-5 transition duration-200 cursor-pointer flex flex-col justify-between border ${
                                isSelected
                                  ? 'bg-[#0e1d3d] border-amber-400/80 shadow-[0_12px_32px_rgba(251,191,36,0.16)]'
                                  : 'landing-glass-card border-white/12 hover:bg-white/[0.07] hover:border-white/25'
                              }`}
                            >
                              <div>
                                <div className="flex items-center justify-between gap-2 mb-3">
                                  <span
                                    className={`text-lg font-mono font-black tabular-nums ${
                                      isSelected ? 'text-amber-300' : 'text-slate-400'
                                    }`}
                                  >
                                    {step.num}
                                  </span>
                                  <span className="text-[11px] font-semibold text-slate-300">
                                    {step.location}
                                  </span>
                                </div>
                                <h3 className="text-base font-bold text-white leading-snug">
                                  {step.shortLabel}
                                </h3>
                                <p className="text-xs sm:text-[13px] text-slate-300 mt-2 leading-relaxed">
                                  {step.summary}
                                </p>
                              </div>
                              <div
                                className={`mt-4 pt-3 border-t border-white/10 text-[11px] font-bold flex items-center justify-between ${
                                  isSelected ? 'text-amber-300' : 'text-slate-400'
                                }`}
                              >
                                <span>{isSelected ? 'Viewing example below' : 'See example'}</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </div>
                            </button>

                            {/* Step connector arrow on desktop */}
                            {idx < workflowSteps.length - 1 && (
                              <div
                                aria-hidden="true"
                                className="hidden lg:flex items-center justify-center absolute -right-3 top-1/2 -translate-y-1/2 z-20 w-6 h-6 rounded-full bg-[#071026] border border-amber-400/45 text-amber-300"
                              >
                                <ChevronRight className="w-3.5 h-3.5" />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Clear Real-World Example Strip for Selected Step */}
                    <div className="mt-4 rounded-2xl bg-[#060f24]/95 border border-white/14 p-5 sm:p-6">
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                        <div className="lg:max-w-sm">
                          <div className="text-xs font-bold text-amber-300 mb-1">
                            Step {activeStep.num} in Action · {activeStep.location}
                          </div>
                          <h4 className="text-sm sm:text-base font-bold text-white">
                            {activeStep.exampleTitle}
                          </h4>
                          <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                            {activeStep.resultNote}
                          </p>
                        </div>

                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 lg:border-l lg:border-white/10 lg:pl-6">
                          {activeStep.exampleFlow.map((metric) => (
                            <div
                              key={metric.label}
                              className="py-2 sm:py-1 border-b sm:border-b-0 sm:border-r last:border-0 border-white/10 sm:pr-4"
                            >
                              <div className="text-[11px] font-medium text-slate-400">
                                {metric.label}
                              </div>
                              <div className="text-base sm:text-lg font-mono font-bold text-white tabular-nums mt-0.5">
                                {metric.value}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Part 2: 4 Plain-English Core Capabilities (Asymmetric 7/5 + 5/7 Bento Grid) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
                {/* Card 1 (Wide — 7 cols): Client Free-Issue (FOC) Reconciliation */}
                <div className="lg:col-span-7 landing-glass-card rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 rounded-xl bg-amber-400 text-[#071026] flex items-center justify-center shrink-0">
                        <Gift className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-amber-300">
                          Client-Supplied Materials (FOC)
                        </div>
                        <h3 className="text-lg sm:text-xl font-bold text-white leading-snug">
                          Never Lose Count of Client Free-Issue Stock
                        </h3>
                      </div>
                    </div>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      When a client gives you free materials for a contract, ApexStox keeps them completely separate from your own stock—so final handover and billing audits take minutes instead of days.
                    </p>

                    <ul className="mt-5 space-y-2.5 text-xs sm:text-sm text-slate-200">
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                        <span>Track every unit from Client Receipt → Site Yard → Field Crew → Installed &amp; Wastage</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                        <span>Always see the exact remaining balance to return to your client</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                        <span>Print ready-to-submit A4 PDF Client Balance &amp; Reconciliation Sheets</span>
                      </li>
                    </ul>
                  </div>

                  {/* Clean horizontal stage flow footer (hairline divider, no nested card) */}
                  <div className="mt-6 pt-5 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
                    {[
                      { stage: '1. Received', desc: 'Logged at HQ' },
                      { stage: '2. At Sites', desc: 'Branch stock' },
                      { stage: '3. Used & Scrap', desc: 'Project tally' },
                      { stage: '4. Returnable', desc: 'Client balance' },
                    ].map((s) => (
                      <div key={s.stage}>
                        <div className="text-xs font-bold text-white">{s.stage}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{s.desc}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Card 2 (5 cols): Materials + Heavy Tools & Machinery */}
                <div className="lg:col-span-5 landing-glass-card rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 rounded-xl bg-white/[0.08] border border-sky-400/35 text-sky-300 flex items-center justify-center shrink-0">
                        <Truck className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-sky-300">
                          Inventory &amp; Fleet Control
                        </div>
                        <h3 className="text-lg sm:text-xl font-bold text-white leading-snug">
                          Materials &amp; Tools in One Place
                        </h3>
                      </div>
                    </div>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      Manage daily project consumables alongside expensive returnable tools and machinery like generators, drills, compactors, and splicers.
                    </p>

                    <ul className="mt-5 space-y-2.5 text-xs sm:text-sm text-slate-200">
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                        <span>Know instantly which site or crew holds every tool or machine</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                        <span>Track serial numbers, service repairs, and damaged item returns</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                        <span>Scan barcodes from phone or handheld scanner for zero typing errors</span>
                      </li>
                    </ul>
                  </div>
                </div>

                {/* Card 3 (5 cols): Multi-Site & Sub-Site Control */}
                <div className="lg:col-span-5 landing-glass-card rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 rounded-xl bg-white/[0.08] border border-amber-400/35 text-amber-300 flex items-center justify-center shrink-0">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-amber-300">
                          HQ · Regional Sites · Sub-Sites
                        </div>
                        <h3 className="text-lg sm:text-xl font-bold text-white leading-snug">
                          Built for Multi-Branch Companies
                        </h3>
                      </div>
                    </div>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      Whether you operate 2 sites or 20+ regional yards and sub-sites, every branch gets its own live stock balance and approval chain.
                    </p>

                    <ul className="mt-5 space-y-2.5 text-xs sm:text-sm text-slate-200">
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                        <span>Site managers send stock requests; HQ or Parent Site approves &amp; dispatches</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                        <span>Sub-sites return unused stock cleanly back to their Parent Branch</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                        <span>Each storekeeper sees only their assigned branch—full admin privacy</span>
                      </li>
                    </ul>
                  </div>
                </div>

                {/* Card 4 (Wide — 7 cols): Instant Documents, Excel & Backups */}
                <div className="lg:col-span-7 landing-glass-card rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 rounded-xl bg-amber-400 text-[#071026] flex items-center justify-center shrink-0">
                        <FileSpreadsheet className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-amber-300">
                          Paperwork, Reports &amp; Data Safety
                        </div>
                        <h3 className="text-lg sm:text-xl font-bold text-white leading-snug">
                          Automatic Printable Vouchers, Excel Import &amp; Backups
                        </h3>
                      </div>
                    </div>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      Replace messy paper books and broken spreadsheets. Every movement creates an official numbered document on your own company letterhead.
                    </p>
                  </div>

                  <div className="mt-6 pt-5 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="text-sm font-bold text-white">Official A4 PDF Vouchers</div>
                      <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                        Auto-numbered Purchase Orders, GRNs, Gate Passes, Issue Notes, and Return Notes with digital signatures.
                      </p>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">Project &amp; Wastage Reports</div>
                      <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                        Group sub-jobs under Main Projects and export clean Installed vs. Wastage summaries in Excel or PDF.
                      </p>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">Fast Excel / CSV Setup</div>
                      <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                        Upload your existing material catalog and opening stock balances in minutes—no manual re-typing.
                      </p>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">1-Click Cloud Backup</div>
                      <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                        Download or restore full company snapshots anytime, with Admin Password protection on deletions.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Luminous Gold Callout Banner to Interactive User Guide */}
              <div className="mt-10 sm:mt-12 rounded-2xl bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-300 text-[#071026] p-5 sm:p-7 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-2xl border border-white/60">
                <div className="flex items-start sm:items-center gap-3.5 text-left">
                  <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#071026] text-amber-300 flex items-center justify-center shrink-0 shadow-md">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm sm:text-base font-bold text-[#071026]">
                      Want to see step-by-step how every module works in practice?
                    </h4>
                    <p className="text-xs text-[#071026]/85 font-semibold mt-0.5">
                      Explore our complete client-friendly System User Guide &amp; Feature Handbook—or download it as an A4 PDF for your team.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleOpenGuideTab}
                  className="w-full sm:w-auto px-5 py-3.5 rounded-xl bg-[#071026] hover:bg-[#0d1b3e] text-amber-300 font-black text-xs flex items-center justify-center gap-2 cursor-pointer transition whitespace-nowrap shrink-0 shadow-md"
                >
                  <span>Open Full User Guide &amp; PDF</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>

          {/* ==================== SECTION 3: MULTI-TENANT CLOUD ARCHITECTURE (#architecture) ==================== */}
          <section id="architecture" className="py-12 sm:py-20 relative z-10 scroll-mt-20">
            <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
              <div className="landing-glass-card rounded-2xl sm:rounded-[28px] p-4 sm:p-10 lg:p-12 text-white relative overflow-hidden">
                <div className="absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-amber-400/75 to-transparent" />
                <div className="absolute top-0 right-0 w-96 h-96 bg-sky-400/10 rounded-full blur-3xl pointer-events-none" />

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center relative z-10">
                  <div>
                    <div className="flex items-center gap-2 text-amber-300 text-xs font-bold mb-3">
                      <Database className="w-4 h-4" />
                      <span>Enterprise Multi-Tenancy & Data Security</span>
                    </div>
                    <h2 className="text-2xl sm:text-4xl font-bold text-white leading-tight text-balance">
                      100% Isolated Cloud Workspace for Every Registered Company
                    </h2>
                    <p className="text-slate-300 text-xs sm:text-sm mt-3.5 leading-relaxed">
                      Each contractor operates in its own dedicated tenant partition on Realtime Cloud. Your stock balances, supplier rates, Client Register, and field team logs are strictly isolated and protected.
                    </p>

                    <div className="mt-7 space-y-4">
                      <div className="flex items-start gap-3">
                        <div className="w-6 h-6 rounded-lg bg-amber-400/15 border border-amber-400/35 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                          <CheckCheck className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="text-xs sm:text-sm font-semibold text-white">Zero Cross-Tenant Data Leakage</h4>
                          <p className="text-[11px] sm:text-xs text-slate-300">
                            Strict tenantId isolation guarantees Company A can never see or modify Company B records.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3">
                        <div className="w-6 h-6 rounded-lg bg-amber-400/15 border border-amber-400/35 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                          <CheckCheck className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="text-xs sm:text-sm font-semibold text-white">3-Tier Regional &amp; Sub-Site Branch Locks</h4>
                          <p className="text-[11px] sm:text-xs text-slate-300">
                            Supervisors stay locked to their assigned Regional or Sub-Site branch, while Parent Regional Admins can dispatch to and approve requests from their own nested Sub-Sites.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3">
                        <div className="w-6 h-6 rounded-lg bg-amber-400/15 border border-amber-400/35 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                          <CheckCheck className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="text-xs sm:text-sm font-semibold text-white">First-Name Super Admin Accountability &amp; 1-Click Backups</h4>
                          <p className="text-[11px] sm:text-xs text-slate-300">
                            Enforces mandatory Super Admin Full Name + First-Name login checks (&ldquo;as Super Admin&rdquo; audit stamps), Admin-password deletion gates, and instant JSON offline backups.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Architecture Diagram Card */}
                  <div className="bg-white/[0.05] backdrop-blur-xl border border-white/15 rounded-2xl p-6 shadow-xl">
                    <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-5">
                      <span className="text-xs font-mono text-amber-300 font-bold flex items-center gap-2">
                        <Layers className="w-4 h-4" />
                        <span>Tenant Data Isolation Model</span>
                      </span>
                      <span className="text-[11px] font-mono text-slate-300">Secure Cloud RTDB</span>
                    </div>

                    <div className="space-y-3.5">
                      <div className="p-4 rounded-xl bg-[#050a18]/80 border border-amber-400/45">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-white">Your Company Tenant Partition</span>
                          <span className="text-[10px] font-mono text-emerald-400 font-bold">
                            ISOLATED
                          </span>
                        </div>
                        <div className="mt-3 grid grid-cols-4 gap-2 text-[10px] text-slate-200 font-mono">
                          <div className="bg-white/[0.07] border border-white/10 p-2 rounded text-center">/items</div>
                          <div className="bg-white/[0.07] border border-white/10 p-2 rounded text-center">/sites</div>
                          <div className="bg-white/[0.07] border border-white/10 p-2 rounded text-center">/clients</div>
                          <div className="bg-white/[0.07] border border-white/10 p-2 rounded text-center">/users</div>
                        </div>
                      </div>

                      <div className="p-4 rounded-xl bg-[#050a18]/45 border border-white/10 opacity-75">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-300">Other Enterprise Client Partition</span>
                          <span className="text-[10px] font-mono text-slate-300">
                            ENCRYPTED
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between text-xs text-slate-300">
                      <span className="flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-amber-400" />
                        <span>Role-Based Access Control (RBAC)</span>
                      </span>
                      <span className="text-emerald-400 font-bold">100% Protected</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ==================== SECTION 3.5: HOW APEXSTOX WORKS IN 3 SIMPLE STEPS (BEFORE PRICING) ==================== */}
          <section id="how-it-works" className="py-10 sm:py-16 relative z-10 scroll-mt-20">
            <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
              <div className="rounded-2xl sm:rounded-[26px] bg-gradient-to-br from-[#071026] via-[#0c1a3d] to-[#060d20] text-white border border-amber-300/35 shadow-[0_24px_60px_-18px_rgba(3,7,18,0.65)] p-5 sm:p-8 relative overflow-hidden">
                <div className="absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-amber-400/85 to-transparent" />
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6 pb-4 border-b border-white/12">
                  <div>
                    <div className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                      How ApexStox Works in 3 Simple Steps
                    </div>
                    <h2 className="text-xl sm:text-3xl font-bold text-white mt-1">
                      From Central Store Setup to ISO 9001:2015 Site Reconciliation
                    </h2>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-200 whitespace-nowrap self-start sm:self-center">
                    <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>1 HQ + {pricingMetrics.includedSiteBranches} Sites + Unlimited Users &amp; Teams</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 relative">
                  {/* Step 1 */}
                  <div className="rounded-2xl bg-white/[0.06] border border-white/14 p-4 sm:p-5 flex flex-col justify-between relative">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="inline-flex items-center gap-2 text-xs font-black text-amber-300">
                          <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-300 to-amber-500 text-[#071026] font-mono text-xs font-black flex items-center justify-center shadow-sm">
                            01
                          </span>
                          <span>Setup &amp; Hierarchy</span>
                        </span>
                        <Building2 className="w-4 h-4 text-sky-300 shrink-0" />
                      </div>
                      <h3 className="text-sm sm:text-base font-semibold text-white leading-snug">
                        Central Store + 2-Tier or 3-Tier Sites
                      </h3>
                      <p className="text-xs text-slate-200 mt-1.5 leading-relaxed">
                        Run <strong className="text-white">2-Tier</strong> (Store &rarr; Site/Crew) or <strong className="text-white">3-Tier</strong> (Central HQ &rarr; Regional Site &rarr; Sub-Site &rarr; Crew) — includes <strong className="text-amber-300">1 HQ + {pricingMetrics.includedSiteBranches} Sites + Unlimited Users/Teams</strong>.
                      </p>
                    </div>
                    <div className="hidden lg:flex items-center justify-center absolute -right-3 top-1/2 -translate-y-1/2 z-10 w-6 h-6 rounded-full bg-[#08122b] border border-amber-300/60 text-amber-300 shadow">
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  {/* Step 2 */}
                  <div className="rounded-2xl bg-white/[0.06] border border-white/14 p-4 sm:p-5 flex flex-col justify-between relative">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="inline-flex items-center gap-2 text-xs font-bold text-amber-300">
                          <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-300 to-amber-500 text-[#071026] font-mono text-xs font-bold flex items-center justify-center shadow-sm">
                            02
                          </span>
                          <span>Issue &amp; Daily Usage</span>
                        </span>
                        <ClipboardCheck className="w-4 h-4 text-emerald-300 shrink-0" />
                      </div>
                      <h3 className="text-sm sm:text-base font-semibold text-white leading-snug">
                        Issue Stock &amp; Log Daily Progress
                      </h3>
                      <p className="text-xs text-slate-200 mt-1.5 leading-relaxed">
                        Dispatch to sites &amp; crews and record <strong className="text-white">Installed Qty + Wastage Qty</strong> separately alongside <strong className="text-amber-300">Client FOC tracking</strong>.
                      </p>
                    </div>
                    <div className="hidden lg:flex items-center justify-center absolute -right-3 top-1/2 -translate-y-1/2 z-10 w-6 h-6 rounded-full bg-[#08122b] border border-amber-300/60 text-amber-300 shadow">
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  {/* Step 3 */}
                  <div className="rounded-2xl bg-white/[0.06] border border-white/14 p-4 sm:p-5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="inline-flex items-center gap-2 text-xs font-bold text-amber-300">
                          <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-300 to-amber-500 text-[#071026] font-mono text-xs font-bold flex items-center justify-center shadow-sm">
                            03
                          </span>
                          <span>Returns &amp; ISO Reports</span>
                        </span>
                        <div className="flex items-center gap-1.5 text-amber-300 shrink-0">
                          <RotateCcw className="w-3.5 h-3.5" />
                          <Printer className="w-4 h-4" />
                        </div>
                      </div>
                      <h3 className="text-sm sm:text-base font-semibold text-white leading-snug">
                        Upstream Returns &amp; ISO 9001:2015 PDFs
                      </h3>
                      <p className="text-xs text-slate-200 mt-1.5 leading-relaxed">
                        Reconcile <strong className="text-white">upstream returns</strong> (Crew &rarr; Sub-Site &rarr; Regional &rarr; HQ) and print <strong className="text-amber-300">ISO 9001:2015 Vouchers &amp; Reports</strong> with Digital or Wet-Ink Signature blocks.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ==================== SECTION 4: PRICING PLANS (#pricing — CRISP PEARL PORCELAIN GLASS BAND + SAPPHIRE VIP CARD) ==================== */}
          <section
            id="pricing"
            className="py-12 sm:py-24 relative z-10 bg-gradient-to-b from-[#f3f6fc] via-[#ffffff] to-[#eff4fb] text-slate-900 border-y border-white/80 scroll-mt-20"
          >
            <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 relative z-10">
              <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-10">
                <div className="text-xs font-extrabold text-amber-700 tracking-wide mb-2">
                  Clear & Transparent Enterprise Pricing
                </div>
                <h2 className="text-2xl sm:text-5xl font-bold text-[#081024] text-balance">
                  Choose the Plan That Fits Your Operations
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-2.5 sm:mt-3 max-w-xl mx-auto font-semibold">
                  Start with our unrestricted {pricingMetrics.trialDays}-day free trial ({displayZeroPrice} today). Continue seamlessly with flexible monthly billing or our discounted annual VIP plan.
                </p>
              </div>

              {/* 3-Step Onboarding Strip */}
              <div className="max-w-4xl mx-auto mb-10 sm:mb-12 grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 landing-glass-card-light rounded-2xl p-3 sm:p-4">
                <div className="flex items-center gap-3 px-3 py-2">
                  <span className="w-7 h-7 rounded-lg bg-[#081024] text-amber-300 font-mono text-xs font-black flex items-center justify-center shrink-0 tabular-nums">
                    01
                  </span>
                  <div className="text-xs">
                    <div className="font-extrabold text-[#081024]">Sign Up in 60 Seconds</div>
                    <div className="text-[11px] text-slate-600">No credit card required</div>
                  </div>
                </div>
                <div className="flex items-center gap-3 px-3 py-2 sm:border-x sm:border-slate-200/90">
                  <span className="w-7 h-7 rounded-lg bg-[#081024] text-amber-300 font-mono text-xs font-black flex items-center justify-center shrink-0 tabular-nums">
                    02
                  </span>
                  <div className="text-xs">
                    <div className="font-extrabold text-[#081024]">Test Everything for {pricingMetrics.trialDays} Days</div>
                    <div className="text-[11px] text-slate-600">100% full modules unlocked</div>
                  </div>
                </div>
                <div className="flex items-center gap-3 px-3 py-2">
                  <span className="w-7 h-7 rounded-lg bg-[#081024] text-amber-300 font-mono text-xs font-black flex items-center justify-center shrink-0 tabular-nums">
                    03
                  </span>
                  <div className="text-xs">
                    <div className="font-extrabold text-[#081024]">Easy QR / Wire Activation</div>
                    <div className="text-[11px] text-slate-600">All trial data stays intact</div>
                  </div>
                </div>
              </div>

              {/* Live Currency Preview Switcher (LKR + 5 Major Global Currencies) */}
              <div className="max-w-3xl mx-auto mb-6">
                <CurrencyRateSelector
                  selectedCurrency={displayCurrency}
                  onSelectCurrency={setDisplayCurrency}
                  fxRates={fxRates}
                  isLive={isLiveFx}
                  isRefreshing={isRefreshingFx}
                  onRefreshRates={handleRefreshLandingFx}
                  title="Preview Plans in Your Local Currency (Live FX)"
                />
              </div>

              {/* 3 Pricing Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 max-w-6xl mx-auto items-stretch pt-2 sm:pt-4">
                {/* Card 1: Free Trial */}
                <div className="landing-glass-card-light hover:bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-8 flex flex-col relative transition-all duration-200">
                  <div className="mb-5 sm:mb-6">
                    <div className="text-xs font-bold text-slate-500">Risk-Free Evaluation</div>
                    <h3 className="text-xl sm:text-2xl font-bold text-[#081024] mt-1.5 sm:mt-2">
                      {pricingMetrics.trialDays}-Day Free Trial
                    </h3>
                    <p className="text-xs text-slate-600 mt-2 leading-relaxed font-medium">
                      Full unrestricted access to evaluate our multi-site inventory & dispatch platform with your team.
                    </p>
                  </div>

                  <div className="mb-6 sm:mb-8">
                    <div className="flex items-baseline gap-1">
                      <span className="text-4xl sm:text-5xl font-black text-[#081024] tabular-nums">
                        {displayCurrency === 'LKR' ? 'Rs. 0' : `${displayCurrencyMeta.symbol}0`}
                      </span>
                      <span className="text-xs font-bold text-slate-500">/ {pricingMetrics.trialDays} days free</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-amber-700 font-extrabold mt-2">
                      <CreditCard className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>No credit card required to start</span>
                    </div>
                  </div>

                  <div className="space-y-3 sm:space-y-3.5 mb-6 sm:mb-8 flex-1 text-xs text-slate-800 font-semibold">
                    <div className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-amber-600 shrink-0 stroke-[2.5]" />
                      <span>Full access to all Enterprise modules</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-amber-600 shrink-0 stroke-[2.5]" />
                      <span>1 Central HQ + {pricingMetrics.includedSiteBranches} Site Branches · Unlimited Teams &amp; Users</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-amber-600 shrink-0 stroke-[2.5]" />
                      <span>Client-Supplied Free Stock &amp; Client Register</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-amber-600 shrink-0 stroke-[2.5]" />
                      <span>Excel & CSV bulk catalog import</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-amber-600 shrink-0 stroke-[2.5]" />
                      <span>Official PDF Issue, DN & Requisition Notes</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-amber-600 shrink-0 stroke-[2.5]" />
                      <span>Isolated private tenant database</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openSignupWithPlan('trial')}
                    className="w-full py-3.5 bg-[#081024] hover:bg-[#0f1d3d] text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition cursor-pointer active:scale-95 shadow-sm whitespace-nowrap"
                  >
                    <span>Start {pricingMetrics.trialDays}-Day Free Trial</span>
                    <ArrowRight className="w-4 h-4 text-amber-400" />
                  </button>
                </div>

                {/* Card 2: Pro Monthly Plan */}
                <div className="landing-glass-card-light hover:bg-white border-2 border-[#081024]/20 rounded-2xl sm:rounded-3xl p-5 sm:p-8 flex flex-col relative transition-all duration-200 shadow-[0_20px_48px_-14px_rgba(8,16,36,0.16)]">
                  <div className="mb-5 sm:mb-6">
                    <div className="text-xs font-extrabold text-sky-700">Standard Monthly Plan</div>
                    <h3 className="text-xl sm:text-2xl font-bold text-[#081024] mt-1.5 sm:mt-2">Pro Monthly</h3>
                    <p className="text-xs text-slate-600 mt-2 leading-relaxed font-medium">
                      Ideal for growing contractors requiring monthly flexibility and continuous multi-site control.
                    </p>
                  </div>

                  <div className="mb-6 sm:mb-8">
                    <div className="flex items-baseline gap-1">
                      <span className="text-4xl sm:text-5xl font-black text-[#081024] tabular-nums">
                        {displayMonthlyPrice}
                      </span>
                      <span className="text-xs font-bold text-slate-500">/ month</span>
                    </div>
                    <div className="text-[11px] text-slate-500 font-semibold mt-2 tabular-nums">
                      Includes {pricingMetrics.includedSiteBranches} Sites + HQ · Extra site +{displayExtraSiteMonthly}/mo
                      {displayCurrency !== 'USD' ? ` ($${pricingMetrics.monthlyPriceFormatted} USD)` : ''}
                    </div>
                  </div>

                  <div className="space-y-3 sm:space-y-3.5 mb-6 sm:mb-8 flex-1 text-xs text-slate-800 font-semibold">
                    <div className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-amber-600 shrink-0 stroke-[2.5]" />
                      <span className="font-extrabold text-[#081024]">All Free Trial features included</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-amber-600 shrink-0 stroke-[2.5]" />
                      <span>{pricingMetrics.includedSiteBranches} Regional Sites (+{displayExtraSiteMonthly}/mo extra site)</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-amber-600 shrink-0 stroke-[2.5]" />
                      <span>Multi-Team Project Usage & Templates</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-amber-600 shrink-0 stroke-[2.5]" />
                      <span>Supplier Purchase Orders & GRN Receipts</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-amber-600 shrink-0 stroke-[2.5]" />
                      <span>Priority technical email support</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-amber-600 shrink-0 stroke-[2.5]" />
                      <span>Cancel or upgrade subscription anytime</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openSignupWithPlan('monthly')}
                    className="w-full py-3.5 bg-[#081024] hover:bg-[#0f1d3d] text-amber-300 font-black rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-[#081024]/15 transition cursor-pointer active:scale-95 whitespace-nowrap"
                  >
                    <span>Select Pro Monthly ({displayMonthlyPrice}/mo)</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Card 3: Pro Annual Plan (FROSTED ROYAL SAPPHIRE & GOLD VIP CARD) */}
                <div className="relative group flex flex-col transition-all duration-200">
                  <div className="absolute -inset-0.5 bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-300 rounded-2xl sm:rounded-[28px] blur-xs opacity-85 group-hover:opacity-100 transition duration-300" />

                  <div className="relative h-full bg-gradient-to-b from-[#071026]/98 via-[#0c1a3a]/98 to-[#060c1d]/98 backdrop-blur-2xl rounded-2xl sm:rounded-[26px] p-5 sm:p-8 flex flex-col border border-amber-300/45 shadow-[0_28px_64px_-16px_rgba(3,7,18,0.65),inset_0_1px_0_rgba(255,255,255,0.22)]">
                    <div className="mb-5 sm:mb-6 relative z-10">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-amber-300 flex items-center gap-1.5">
                          <Crown className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                          <span>Flagship Enterprise VIP</span>
                        </span>
                        <span className="text-xs font-black text-amber-200">
                          Save {pricingMetrics.annualSavingsPercent}%
                        </span>
                      </div>
                      <h3 className="text-2xl sm:text-3xl font-bold text-white mt-1.5 sm:mt-2">
                        Pro Annual
                      </h3>
                      <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                        Built for established contractors. Pay once for 12 months with maximum cost savings & VIP engineering onboarding.
                      </p>
                    </div>

                    <div className="mb-6 sm:mb-8 relative z-10">
                      <div className="flex items-baseline gap-2">
                        <span className="text-4xl sm:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-300 to-yellow-200 tabular-nums">
                          {displayAnnualPrice}
                        </span>
                        <span className="text-xs font-bold text-slate-300">/ year</span>
                      </div>
                      <div className="mt-2 flex items-center gap-1.5 text-amber-200 text-[11px] font-bold tabular-nums">
                        <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                        <span>
                          Only ~{displayAnnualMonthlyEqv}/month · Save {displayAnnualSavings} every year
                          {displayCurrency !== 'USD' ? ` ($${pricingMetrics.annualPriceClean} USD)` : ''}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-3.5 mb-8 flex-1 text-xs text-slate-200 relative z-10">
                      <div className="flex items-center gap-2.5">
                        <Check className="w-4 h-4 text-amber-400 shrink-0 stroke-[2.5]" />
                        <span className="font-bold text-white">All Pro Monthly features included</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <Check className="w-4 h-4 text-amber-400 shrink-0 stroke-[2.5]" />
                        <span className="text-amber-200 font-semibold">
                          Save {pricingMetrics.annualSavingsPercent}% compared to monthly billing
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <Check className="w-4 h-4 text-amber-400 shrink-0 stroke-[2.5]" />
                        <span>VIP Dedicated Engineering & Priority Setup</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <Check className="w-4 h-4 text-amber-400 shrink-0 stroke-[2.5]" />
                        <span>Free white-glove Excel/CSV catalog migration</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <Check className="w-4 h-4 text-amber-400 shrink-0 stroke-[2.5]" />
                        <span>Bank QR / Wire Transfer Slip instant approval</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <Check className="w-4 h-4 text-amber-400 shrink-0 stroke-[2.5]" />
                        <span>Custom corporate branding & locked-in renewal rate</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openSignupWithPlan('annual')}
                      className="w-full py-4 bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 hover:from-amber-200 hover:to-amber-400 text-[#071026] font-black rounded-xl text-xs flex items-center justify-center gap-2 shadow-xl shadow-amber-500/25 ring-1 ring-white/45 transition-all duration-200 cursor-pointer active:scale-95 relative z-10 whitespace-nowrap"
                    >
                      <Crown className="w-4 h-4 fill-[#071026]" />
                      <span>Select Pro Annual (Save {pricingMetrics.annualSavingsPercent}%)</span>
                      <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                    </button>
                  </div>
                </div>
              </div>

              {/* ==================== GLOBAL COMPETITOR & ALL-FEATURES COMPARISON MATRIX ==================== */}
              <div
                id="global-comparison"
                className="mt-14 sm:mt-18 rounded-2xl sm:rounded-[30px] bg-gradient-to-br from-[#060c1d] via-[#0b1736] to-[#071026] text-white border border-white/18 shadow-[0_32px_80px_-20px_rgba(3,7,18,0.8)] p-5 sm:p-8 lg:p-10 relative overflow-hidden scroll-mt-20"
              >
                <div className="absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-amber-400/80 to-transparent" />

                {/* Executive Header */}
                <div className="text-center max-w-4xl mx-auto mb-8 sm:mb-10">
                  <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-extrabold text-amber-300 tracking-wide mb-3">
                    <Crown className="w-4 h-4 text-amber-400 fill-amber-400" />
                    <span>Spreadsheets / Manual Tracking &amp; Global Apps vs. ApexStox ({comparisonRows.length} Capabilities)</span>
                  </div>
                  <h3 className="text-3xl sm:text-5xl font-bold text-white leading-[1.12] text-balance">
                    Why Pay{' '}
                    <span className="text-rose-400 line-through decoration-rose-400/80 decoration-[3px] font-mono tabular-nums">
                      $150–$400+/mo
                    </span>{' '}
                    When{' '}
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-200">
                      ApexStox Is Only{' '}
                      <span className="font-mono tabular-nums">{displayMonthlyPrice}/mo</span>
                    </span>
                    ?
                  </h3>
                  <p className="text-sm sm:text-base text-slate-200 mt-4 leading-relaxed max-w-3xl mx-auto font-medium">
                    Spreadsheets, WhatsApp &amp; paper slips leak field stock—and retail apps like{' '}
                    <strong className="text-white">Sortly, Zoho, inFlow, or Cin7</strong> lock out 2-tier/3-tier sites, Installed vs. Wastage tracking, Client FOC pools, upstream returns &amp; ISO 9001:2015 A4/PDF vouchers across all 11 contracting industries.
                  </p>
                  <div className="mt-4 inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 rounded-2xl bg-amber-400/15 border border-amber-400/40 px-4 sm:px-6 py-2.5 text-xs sm:text-base font-extrabold text-amber-300 shadow-sm">
                    <span>
                      ApexStox VIP: <span className="text-white font-mono tabular-nums">{displayMonthlyPrice}/mo</span>{' '}
                      <span className="text-amber-200 font-mono tabular-nums">({displayAnnualPrice}/yr)</span>
                    </span>
                    <span className="text-amber-400/60" aria-hidden="true">·</span>
                    <span>
                      {pricingMetrics.includedSiteBranches} Sites + HQ{' '}
                      <span className="text-amber-200 font-semibold">(+{displayExtraSiteMonthly}/mo extra site)</span>
                    </span>
                    <span className="text-amber-400/60" aria-hidden="true">·</span>
                    <span className="text-emerald-300">Unlimited Users &amp; Field Teams</span>
                  </div>
                </div>

                {/* Visual Annual Cost Comparison Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-3.5 mb-8 sm:mb-10">
                  {/* ApexStox Winner Card */}
                  <div className="rounded-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 text-[#071026] p-4 shadow-xl border border-white/60 flex flex-col justify-between">
                    <div>
                      <div className="text-[11px] font-black uppercase tracking-wider text-[#071026]/85">
                        ★ Best Value Worldwide
                      </div>
                      <div className="text-base font-black text-[#071026] mt-1">ApexStox VIP</div>
                      <div className="text-2xl font-black font-mono tabular-nums text-[#071026] mt-2">
                        {displayAnnualPrice}<span className="text-xs font-extrabold">/yr</span>
                      </div>
                      <div className="text-xs font-extrabold text-[#071026]/90 font-mono tabular-nums mt-0.5">
                        (~{displayAnnualMonthlyEqv}/mo · {displayMonthlyPrice}/mo)
                      </div>
                    </div>
                    <div className="mt-3 pt-3 border-t border-[#071026]/20 text-[11.5px] font-bold text-[#071026] space-y-1 leading-snug">
                      <div>✓ Unlimited Users &amp; Teams</div>
                      <div>✓ {pricingMetrics.includedSiteBranches} Sites + HQ (+{displayExtraSiteMonthly}/mo extra)</div>
                      <div>✓ ISO 9001:2015 PDF · {pricingMetrics.trialDays}-Day Free Trial</div>
                    </div>
                  </div>

                  {/* Spreadsheets / Manual Tracking */}
                  <div className="rounded-2xl bg-rose-500/[0.08] border border-rose-400/30 p-4 flex flex-col justify-between">
                    <div>
                      <div className="text-[11px] font-bold text-rose-300">Manual Baseline</div>
                      <ExcelManualBrandMark />
                      <div className="text-xl font-black font-mono tabular-nums text-rose-300 mt-2.5 leading-tight">
                        High Hidden Loss
                      </div>
                      <div className="text-[11.5px] text-slate-200 font-medium mt-0.5">(Lost stock &amp; rework hours)</div>
                    </div>
                    <div className="mt-3 pt-3 border-t border-white/10 text-[11.5px] text-slate-200 space-y-1 leading-snug">
                      <div className="flex items-start gap-1.5"><span className="text-rose-400 font-black">✗</span><span>Unexplained crew stock loss</span></div>
                      <div className="flex items-start gap-1.5"><span className="text-rose-400 font-black">✗</span><span>Zero Installed vs. Wastage split</span></div>
                      <div className="flex items-start gap-1.5"><span className="text-rose-400 font-black">✗</span><span>Fails Client FOC &amp; QA audits</span></div>
                    </div>
                  </div>

                  {/* Sortly */}
                  <div className="rounded-2xl bg-white/[0.05] border border-white/14 p-4 flex flex-col justify-between">
                    <div>
                      <div className="text-[11px] font-bold text-slate-300">Visual Asset Tracker</div>
                      <SortlyBrandMark />
                      <div className="text-xl font-black font-mono tabular-nums text-rose-400 mt-2.5">
                        ~$1,788+<span className="text-xs font-semibold text-slate-300">/yr</span>
                      </div>
                      <div className="text-[11.5px] text-slate-200 font-mono tabular-nums mt-0.5">($149 – $299+ / month)</div>
                    </div>
                    <div className="mt-3 pt-3 border-t border-white/10 text-[11.5px] text-slate-200 space-y-1 leading-snug">
                      <div className="flex items-start gap-1.5"><span className="text-rose-400 font-black">✗</span><span>Capped at 5–8 users (+$20/mo/seat)</span></div>
                      <div className="flex items-start gap-1.5"><span className="text-rose-400 font-black">✗</span><span>No Crew In-Hand or Client FOC</span></div>
                      <div className="flex items-start gap-1.5"><span className="text-rose-400 font-black">✗</span><span>No Industry Presets or Wastage</span></div>
                    </div>
                  </div>

                  {/* Zoho Inventory */}
                  <div className="rounded-2xl bg-white/[0.05] border border-white/14 p-4 flex flex-col justify-between">
                    <div>
                      <div className="text-[11px] font-bold text-slate-300">Retail / E-Commerce App</div>
                      <ZohoInventoryBrandMark />
                      <div className="text-xl font-black font-mono tabular-nums text-rose-400 mt-2.5">
                        ~$1,188+<span className="text-xs font-semibold text-slate-300">/yr</span>
                      </div>
                      <div className="text-[11.5px] text-slate-200 font-mono tabular-nums mt-0.5">($99 – $249+ / month)</div>
                    </div>
                    <div className="mt-3 pt-3 border-t border-white/10 text-[11.5px] text-slate-200 space-y-1 leading-snug">
                      <div className="flex items-start gap-1.5"><span className="text-rose-400 font-black">✗</span><span>Capped at 2–5 users &amp; branches</span></div>
                      <div className="flex items-start gap-1.5"><span className="text-rose-400 font-black">✗</span><span>Built for online shops, not sites</span></div>
                      <div className="flex items-start gap-1.5"><span className="text-rose-400 font-black">✗</span><span>No FOC pools or Team custody</span></div>
                    </div>
                  </div>

                  {/* inFlow / Cin7 Core */}
                  <div className="rounded-2xl bg-white/[0.05] border border-white/14 p-4 flex flex-col justify-between">
                    <div>
                      <div className="text-[11px] font-bold text-slate-300">Wholesale Warehouse</div>
                      <InFlowCin7BrandMark />
                      <div className="text-xl font-black font-mono tabular-nums text-rose-400 mt-2">
                        ~$1,788+<span className="text-xs font-semibold text-slate-300">/yr</span>
                      </div>
                      <div className="text-[11.5px] text-slate-200 font-mono tabular-nums mt-0.5">($149 – $399+ / month)</div>
                    </div>
                    <div className="mt-3 pt-3 border-t border-white/10 text-[11.5px] text-slate-200 space-y-1 leading-snug">
                      <div className="flex items-start gap-1.5"><span className="text-rose-400 font-black">✗</span><span>2–5 user cap (+$39/mo/user &amp; site)</span></div>
                      <div className="flex items-start gap-1.5"><span className="text-rose-400 font-black">✗</span><span>No Field Crew issue/return loop</span></div>
                      <div className="flex items-start gap-1.5"><span className="text-rose-400 font-black">✗</span><span>No Custom PDF stationery upload</span></div>
                    </div>
                  </div>

                  {/* Legacy Construction ERP */}
                  <div className="rounded-2xl bg-white/[0.05] border border-white/14 p-4 flex flex-col justify-between">
                    <div>
                      <div className="text-[11px] font-bold text-slate-300">Heavy Legacy ERP</div>
                      <LegacyErpBrandMark />
                      <div className="text-xl font-black font-mono tabular-nums text-rose-400 mt-2">
                        $10,000+<span className="text-xs font-semibold text-slate-300">/yr</span>
                      </div>
                      <div className="text-[11.5px] text-slate-200 font-mono tabular-nums mt-0.5">(+ $5,000+ Consultant Setup)</div>
                    </div>
                    <div className="mt-3 pt-3 border-t border-white/10 text-[11.5px] text-slate-200 space-y-1 leading-snug">
                      <div className="flex items-start gap-1.5"><span className="text-rose-400 font-black">✗</span><span>$75–$150+/mo per user &amp; site</span></div>
                      <div className="flex items-start gap-1.5"><span className="text-rose-400 font-black">✗</span><span>Paid consultants for changes</span></div>
                      <div className="flex items-start gap-1.5"><span className="text-rose-400 font-black">✗</span><span>Locked into multi-year contracts</span></div>
                    </div>
                  </div>
                </div>

                {/* Compact CTA to open the full 41-Capability Comparison Matrix in a dedicated window */}
                <div className="mt-6 rounded-2xl border border-amber-400/30 bg-gradient-to-r from-white/[0.06] via-amber-400/[0.08] to-white/[0.06] p-5 sm:p-6 flex flex-col md:flex-row items-center justify-between gap-4 shadow-lg">
                  <div className="text-center md:text-left">
                    <h4 className="text-base sm:text-lg font-bold text-white">
                      Spreadsheets / Manual Tracking vs. ApexStox &amp; Global Apps ({comparisonRows.length} Capabilities)
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-200 mt-1">
                      Want the complete feature-by-feature breakdown across Pricing, Warehouse, Field Crews, Projects, Client FOC &amp; ISO 9001:2015 PDFs?
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowComparisonModal(true)}
                    className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-300 hover:from-amber-200 hover:to-amber-300 text-[#071026] font-black text-xs sm:text-sm shadow-[0_10px_28px_rgba(251,191,36,0.32)] hover:scale-[1.02] active:scale-[0.98] transition cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Maximize2 className="w-4 h-4 shrink-0" />
                    <span>View Full Comparison ({comparisonRows.length} Features)</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </div>

                {/* 12 Small-Yet-Special Micro-Features Spotlight Grid */}
                <div className="mt-8 sm:mt-10 pt-7 border-t border-white/15">
                  <div className="text-center max-w-3xl mx-auto mb-6">
                    <div className="text-xs sm:text-sm font-extrabold text-amber-300 mb-1.5">
                      Thoughtful Field-Engineered Details You Won&apos;t Find Anywhere Else
                    </div>
                    <h4 className="text-xl sm:text-2xl font-bold text-white">
                      12 Small-Yet-Special Features Built for Real Daily Site Challenges
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-200 mt-1.5">
                      Every micro-feature in ApexStox was designed around real warehouse storekeepers, site supervisors, and field crew leaders:
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                    {microFeaturesSpotlight.map((mf, i) => (
                      <div
                        key={mf.title}
                        className="rounded-xl bg-white/[0.05] border border-white/14 p-4 text-left hover:border-amber-400/50 hover:bg-white/[0.08] transition"
                      >
                        <div className="flex items-start gap-2.5 mb-1.5">
                          <span className="text-xs font-mono font-semibold text-amber-400 tabular-nums shrink-0 mt-0.5">
                            {String(i + 1).padStart(2, '0')}.
                          </span>
                          <h5 className="text-sm font-semibold text-white leading-snug">
                            {mf.title}
                          </h5>
                        </div>
                        <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                          {mf.desc}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Bottom Decision Banner inside Comparison */}
                <div className="mt-8 rounded-2xl bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-300 text-[#071026] p-5 sm:p-6 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xl">
                  <div className="text-center md:text-left">
                    <div className="landing-heading-font text-base sm:text-xl font-bold text-[#071026]">
                      Get Every Single Feature Above for {displayZeroPrice} Today ({pricingMetrics.trialDays}-Day Unrestricted Free Trial)
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-[#071026]/90 mt-1">
                      Then just <span className="underline font-black">{displayMonthlyPrice}/month</span> or <span className="underline font-black">{displayAnnualPrice}/year</span> — Unlimited Users &amp; Teams, {pricingMetrics.includedSiteBranches} Site Branches + HQ included (+{displayExtraSiteMonthly}/mo extra site).
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openSignupWithPlan('trial')}
                      className="px-5 py-3 rounded-xl bg-[#071026] hover:bg-[#0d1b3e] text-amber-300 font-black text-xs sm:text-sm flex items-center gap-2 shadow-md transition cursor-pointer whitespace-nowrap"
                    >
                      <span>Start Your {pricingMetrics.trialDays}-Day Free Trial Now</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenGuideTab}
                      className="px-4 py-3 rounded-xl bg-white/95 hover:bg-white text-[#071026] font-extrabold text-xs sm:text-sm flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                    >
                      <BookOpen className="w-4 h-4" />
                      <span>View Full User Guide</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Payment Method Notice */}
              <div className="mt-10 max-w-2xl mx-auto landing-glass-card-light rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-700 text-center sm:text-left">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#081024] flex items-center justify-center text-amber-400 shrink-0">
                    <QrCode className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="font-extrabold text-[#081024] block">Easy Bank Payments & QR Wire Transfer</span>
                    <span className="font-medium">Instant activation via Bank QR or direct wire transfer slip upload.</span>
                  </div>
                </div>
                <SplitActionButton
                  tone="amber"
                  icon={ArrowRight}
                  onClick={() => openSignupWithPlan('trial')}
                  className="shrink-0"
                >
                  Start Free Trial First
                </SplitActionButton>
              </div>
            </div>
          </section>

          {/* ==================== SECTION 4.5: VERIFIED TENANT TESTIMONIALS (#testimonials) ==================== */}
          <LandingTestimonialsSection />

          {/* ==================== SECTION 5: FAQ (#faq — FROSTED ROYAL SAPPHIRE GLASS) ==================== */}
          <section
            id="faq"
            className="py-12 sm:py-22 relative z-10 scroll-mt-20"
          >
            <div className="max-w-4xl mx-auto px-3 sm:px-6 lg:px-8">
              <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-12">
                <div className="text-xs font-extrabold text-amber-300 tracking-wide mb-2">
                  Frequently Asked Questions
                </div>
                <h2 className="text-2xl sm:text-4xl font-bold text-white">
                  Everything You Need to Know
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 mt-2 font-medium">
                  Answers to common questions about the {pricingMetrics.trialDays}-day free trial, Client-Supplied Free Stock, multi-tenancy, and billing.
                </p>
              </div>

              <div className="space-y-3">
                {faqs.map((faq, idx) => (
                  <div
                    key={idx}
                    className="landing-glass-card hover:bg-white/[0.08] rounded-2xl overflow-hidden transition"
                  >
                    <button
                      type="button"
                      aria-expanded={activeFaq === idx}
                      onClick={() => setActiveFaq(activeFaq === idx ? null : idx)}
                      className="landing-heading-font w-full px-4 sm:px-6 py-3.5 sm:py-4 text-left font-semibold text-xs sm:text-sm text-white flex justify-between items-center gap-3 sm:gap-4 cursor-pointer hover:text-amber-300 transition"
                    >
                      <span className="leading-snug">{faq.q}</span>
                      <div className="w-7 h-7 rounded-xl bg-white/[0.08] border border-white/15 flex items-center justify-center shrink-0">
                        {activeFaq === idx ? (
                          <ChevronUp className="w-4 h-4 text-amber-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-300" />
                        )}
                      </div>
                    </button>
                    {activeFaq === idx && (
                      <div className="px-4 sm:px-6 pb-4 sm:pb-5 text-xs text-slate-200 leading-relaxed border-t border-white/10 pt-3 font-medium">
                        {faq.a}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Quick Help Box */}
              <div className="mt-8 sm:mt-10 text-center p-4 sm:p-6 landing-glass-card rounded-2xl">
                <h4 className="text-sm font-semibold text-white mb-1">
                  Still have questions or want to read the complete User Guide?
                </h4>
                <p className="text-xs text-slate-300 mb-4 font-medium">
                  Browse our step-by-step client documentation or contact our engineering support team anytime.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
                  <button
                    type="button"
                    onClick={handleOpenGuideTab}
                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-300 to-amber-400 hover:from-amber-200 hover:to-amber-300 text-[#071026] text-xs font-black flex items-center gap-1.5 cursor-pointer transition shadow-md shadow-amber-500/20"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Open User Guide & PDF</span>
                  </button>
                  <a
                    href="mailto:support@apexstox.com"
                    className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-100 hover:text-amber-300 transition-colors"
                  >
                    <span>Contact Support: support@apexstox.com</span>
                    <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
                  </a>
                </div>
              </div>
            </div>
          </section>

          {/* ==================== FINAL CLOSING CONVERSION CTA BAND (BEFORE FOOTER) ==================== */}
          <section className="py-12 sm:py-16 relative z-10">
            <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8">
              <div className="relative rounded-2xl sm:rounded-[28px] overflow-hidden bg-gradient-to-br from-[#07132f] via-[#0c2150] to-[#050c1f] border border-amber-300/35 shadow-[0_28px_70px_-18px_rgba(2,6,23,0.85)] px-6 py-9 sm:px-12 sm:py-12 text-center">
                <div className="absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-amber-300/90 to-transparent" />
                <div className="pointer-events-none absolute -top-24 -right-20 w-72 h-72 rounded-full bg-amber-400/15 blur-[95px]" />
                <div className="pointer-events-none absolute -bottom-24 -left-20 w-72 h-72 rounded-full bg-sky-400/18 blur-[95px]" />

                <div className="relative z-10 max-w-2xl mx-auto space-y-4">
                  <div className="text-xs font-extrabold tracking-wide text-amber-300">
                    Launch Your Isolated Cloud Workspace in 60 Seconds
                  </div>
                  <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight leading-tight text-balance">
                    Ready to Control Every Warehouse, Project Site &amp; Field Crew?
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-medium">
                    Test every ApexStox module — regional &amp; sub-site transfers, Client FOC reconciliation, serialized machinery repairs, daily wastage logs, and ISO 9001:2015 PDF vouchers — free for {pricingMetrics.trialDays} days.
                  </p>

                  <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => openSignupWithPlan('trial')}
                      className="no-glass-btn group inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-300 hover:from-amber-200 hover:to-yellow-200 text-[#071026] font-black text-xs sm:text-sm shadow-[0_14px_32px_-8px_rgba(251,191,36,0.55)] transition-all cursor-pointer whitespace-nowrap"
                    >
                      <span>Start {pricingMetrics.trialDays}-Day Free Trial ({displayZeroPrice} Today)</span>
                      <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                    </button>

                    <button
                      type="button"
                      onClick={onOpenLogin}
                      className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/22 text-white font-bold text-xs sm:text-sm transition cursor-pointer whitespace-nowrap"
                    >
                      <LogIn className="w-4 h-4 text-amber-300" />
                      <span>Client Sign In</span>
                    </button>
                  </div>

                  <div className="pt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11.5px] font-medium text-slate-300">
                    <span className="text-white font-semibold">No Credit Card Required</span>
                    <span aria-hidden="true" className="text-sky-400/60">◆</span>
                    <span>Unlimited Users &amp; Field Teams</span>
                    <span aria-hidden="true" className="text-sky-400/60">◆</span>
                    <span>{pricingMetrics.includedSiteBranches} Site Branches + HQ</span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </>
      )}

      {/* ==================== FOOTER (FROSTED ROYAL SAPPHIRE GLASS) ==================== */}
      <footer className="mt-auto border-t border-white/12 bg-[#050a18]/85 backdrop-blur-2xl py-8 sm:py-10 px-3 sm:px-6 lg:px-8 relative z-10 no-print">
        <div className="max-w-7xl mx-auto flex flex-col gap-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-300 via-amber-400 to-amber-500 flex items-center justify-center shadow-sm shrink-0">
                <Boxes className="w-4 h-4 text-[#071026] stroke-[2.25]" />
              </div>
              <div>
                <span
                  className="font-extrabold text-base tracking-[-0.02em] inline-flex items-baseline"
                  style={{ fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif" }}
                >
                  <span className="text-white">Apex</span>
                  <span className="text-amber-300">Stox</span>
                  <span className="text-slate-300 font-semibold text-xs ml-1.5">Enterprise SaaS</span>
                </span>
                <span className="text-[11px] text-slate-300 block font-medium">
                  Centralized Multi-Site Inventory, Project Materials &amp; Field Crew Dispatch
                </span>
              </div>
            </div>

            {/* Standard Legal & Documentation Links */}
            <nav
              aria-label="Footer Legal & Documentation Links"
              className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-slate-200"
            >
              <button
                type="button"
                onClick={handleOpenGuideTab}
                className="hover:text-amber-300 hover:underline underline-offset-4 transition cursor-pointer whitespace-nowrap"
              >
                User Guide
              </button>
              <button
                type="button"
                onClick={() => handleOpenPolicyTab('privacy')}
                className={`hover:text-amber-300 hover:underline underline-offset-4 transition cursor-pointer whitespace-nowrap ${
                  activeLandingTab === 'privacy' ? 'text-amber-300 underline' : ''
                }`}
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => handleOpenPolicyTab('refund')}
                className={`hover:text-amber-300 hover:underline underline-offset-4 transition cursor-pointer whitespace-nowrap ${
                  activeLandingTab === 'refund' ? 'text-amber-300 underline' : ''
                }`}
              >
                Refund Policy
              </button>
              <button
                type="button"
                onClick={() => handleOpenPolicyTab('terms')}
                className={`hover:text-amber-300 hover:underline underline-offset-4 transition cursor-pointer whitespace-nowrap ${
                  activeLandingTab === 'terms' ? 'text-amber-300 underline' : ''
                }`}
              >
                Terms &amp; Conditions
              </button>
              <a
                href="mailto:support@apexstox.com"
                className="hover:text-amber-300 hover:underline underline-offset-4 transition whitespace-nowrap"
              >
                support@apexstox.com
              </a>
            </nav>
          </div>

          <div className="pt-5 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
            <div className="font-semibold text-slate-300">
              ApexStox SaaS © {new Date().getFullYear()} · All Rights Reserved
            </div>
            <div className="text-[11px] text-amber-300 font-extrabold">
              Apex Developer | Registration No:
            </div>
          </div>
        </div>
      </footer>

      {/* Floating Back to Top Button */}
      {showBackToTop && (
        <button
          type="button"
          onClick={scrollToTop}
          className="fixed bottom-6 right-6 z-50 px-3.5 py-3 bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 text-slate-950 rounded-2xl shadow-[0_10px_25px_rgba(251,191,36,0.4)] border border-amber-200/80 flex items-center gap-2 font-black text-xs hover:scale-105 active:scale-95 transition-all cursor-pointer group"
          title="Back to Top"
        >
          <ArrowUp className="w-4 h-4 stroke-[2.5] group-hover:-translate-y-0.5 transition-transform" />
          <span className="hidden sm:inline tracking-wide">Back to Top</span>
        </button>
      )}

      {/* Full 41-Capability System Comparison Modal Window */}
      {showComparisonModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Full System Comparison Matrix"
          onClick={() => setShowComparisonModal(false)}
        >
          <div
            className="w-full max-w-[1400px] max-h-[92vh] rounded-3xl bg-[#071026] border border-white/15 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header + Category Filters */}
            <div className="p-4 sm:p-6 border-b border-white/15 bg-[#050b1c] shrink-0 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="text-left">
                  <h3 className="text-base sm:text-xl font-bold text-white">
                    Spreadsheets / Manual Tracking vs. ApexStox &amp; Global Apps ({comparisonRows.length} Capabilities)
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                    Compare 2-tier/3-tier sites, Installed vs. Wastage tracking, Client FOC, upstream returns, {pricingMetrics.includedSiteBranches}-site scale &amp; ISO 9001:2015 PDFs:
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowComparisonModal(false)}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] text-slate-100 border border-white/15 transition cursor-pointer shrink-0"
                  aria-label="Close Comparison Window"
                  title="Close (Esc)"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'all', label: `All Features (${comparisonRows.length})` },
                  { id: 'pricing', label: 'Pricing & Scale' },
                  { id: 'warehouse', label: 'Warehouse, PO & FOC' },
                  { id: 'field', label: 'Site & Field Crews' },
                  { id: 'projects', label: 'Projects & All 11 Industries' },
                  { id: 'security', label: 'ISO Formats & Security' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() =>
                      setComparisonCategory(
                        tab.id as 'all' | 'pricing' | 'warehouse' | 'field' | 'projects' | 'security'
                      )
                    }
                    className={`px-3.5 py-2 rounded-xl text-xs sm:text-[13px] font-extrabold transition cursor-pointer whitespace-nowrap shrink-0 ${
                      comparisonCategory === tab.id
                        ? 'bg-gradient-to-r from-amber-300 to-amber-400 text-[#071026] shadow-sm'
                        : 'bg-white/[0.06] hover:bg-white/[0.12] text-slate-100 border border-white/12'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Scrollable Comparison Table Body */}
            <div className="flex-1 overflow-auto p-4 sm:p-6">
              <div className="overflow-x-auto rounded-2xl border border-white/15 bg-[#040917]/95 shadow-inner">
                <table className="w-full text-left border-collapse min-w-[1220px]">
                  <thead className="sticky top-0 z-10">
                    <tr className="bg-[#0d1730] border-b border-white/15 text-xs sm:text-[13px] font-black text-slate-100">
                      <th className="py-4 px-4 w-[25%]">
                        System Capability / Operational Challenge ({filteredComparisonRows.length})
                      </th>
                      <th className="py-4 px-4 w-[15%] bg-gradient-to-r from-amber-300 to-amber-400 text-[#071026] font-black">
                        <div className="flex items-center gap-1.5">
                          <Crown className="w-4 h-4 fill-[#071026] shrink-0" />
                          <span>ApexStox ({displayMonthlyPrice}/mo)</span>
                        </div>
                      </th>
                      <th className="py-3.5 px-4 w-[12%] bg-[#241326] text-rose-200 border-r border-white/10">
                        <div className="flex flex-col items-start gap-1">
                          <ExcelManualBrandMark compact />
                          <span className="text-[10.5px] font-bold text-rose-200/90">Spreadsheets / Slips</span>
                        </div>
                      </th>
                      <th className="py-3.5 px-4 w-[12%] text-slate-100">
                        <div className="flex flex-col items-start gap-1">
                          <SortlyBrandMark compact />
                          <span className="text-[11px] font-bold text-slate-300 font-mono tabular-nums">($149+/mo)</span>
                        </div>
                      </th>
                      <th className="py-3.5 px-4 w-[12%] text-slate-100">
                        <div className="flex flex-col items-start gap-1">
                          <ZohoInventoryBrandMark compact />
                          <span className="text-[11px] font-bold text-slate-300 font-mono tabular-nums">($99+/mo)</span>
                        </div>
                      </th>
                      <th className="py-3.5 px-4 w-[12%] text-slate-100">
                        <div className="flex flex-col items-start gap-1">
                          <InFlowCin7BrandMark compact />
                          <span className="text-[11px] font-bold text-slate-300 font-mono tabular-nums">($149+/mo)</span>
                        </div>
                      </th>
                      <th className="py-3.5 px-4 w-[12%] text-slate-100">
                        <div className="flex flex-col items-start gap-1">
                          <LegacyErpBrandMark compact />
                          <span className="text-[11px] font-bold text-slate-300 font-mono tabular-nums">($800+/mo)</span>
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 text-xs sm:text-[13px]">
                    {filteredComparisonRows.map((row, idx) => {
                      const renderCompetitorCell = (val: string) => {
                        const trimmed = val.trim();
                        if (trimmed.startsWith('✕') || trimmed.startsWith('✗') || trimmed.startsWith('❌')) {
                          const textPart = trimmed.replace(/^[✕✗❌]\s*/, '');
                          return (
                            <div className="flex items-start gap-2">
                              <span
                                className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-rose-500/20 border border-rose-500/45 text-rose-400 font-black text-xs leading-none shrink-0 mt-0.5"
                                aria-label="Missing or Capped Feature"
                              >
                                ✗
                              </span>
                              <span className="text-slate-100 font-semibold leading-relaxed">{textPart}</span>
                            </div>
                          );
                        }
                        if (trimmed.startsWith('◐')) {
                          const textPart = trimmed.replace(/^◐\s*/, '');
                          return (
                            <div className="flex items-start gap-2">
                              <span
                                className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-amber-500/20 border border-amber-400/50 text-amber-300 font-black text-xs leading-none shrink-0 mt-0.5"
                                aria-label="Partial Support"
                              >
                                ◐
                              </span>
                              <span className="text-slate-200 font-medium leading-relaxed">{textPart}</span>
                            </div>
                          );
                        }
                        if (trimmed.startsWith('✓')) {
                          const textPart = trimmed.replace(/^✓\s*/, '');
                          return (
                            <div className="flex items-start gap-2">
                              <span
                                className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-emerald-500/20 border border-emerald-400/50 text-emerald-400 font-black text-xs leading-none shrink-0 mt-0.5"
                                aria-label="Included"
                              >
                                ✓
                              </span>
                              <span className="text-slate-100 font-medium leading-relaxed">{textPart}</span>
                            </div>
                          );
                        }
                        return <span className="text-slate-100 font-semibold leading-relaxed">{val}</span>;
                      };

                      return (
                        <tr
                          key={row.feature}
                          className={`transition-colors ${
                            row.isSpecialHighlight
                              ? 'bg-white/[0.045] hover:bg-white/[0.08]'
                              : idx % 2 === 0
                              ? 'bg-transparent hover:bg-white/[0.05]'
                              : 'bg-white/[0.02] hover:bg-white/[0.06]'
                          }`}
                        >
                          <td className="py-3.5 px-4 align-top">
                            <div className="flex items-center gap-2 text-xs font-bold text-sky-300 mb-1">
                              <span>{row.categoryLabel}</span>
                              {row.isSpecialHighlight && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-amber-300 font-extrabold">★ Exclusive Advantage</span>
                                </>
                              )}
                            </div>
                            <div className="landing-heading-font font-semibold text-white text-sm sm:text-[15px] leading-snug">
                              {row.feature}
                            </div>
                            <div className="text-xs sm:text-[13px] text-slate-200/90 mt-1.5 leading-relaxed">
                              {row.detail}
                            </div>
                          </td>

                          {/* Apex Stock Highlighted Column */}
                          <td className="py-3.5 px-4 align-middle bg-emerald-500/10 border-x border-emerald-500/30 font-bold text-emerald-300 text-xs sm:text-sm leading-relaxed">
                            {(() => {
                              const rawApex = row.apex.trim();
                              if (rawApex.startsWith('✓')) {
                                const rest = rawApex.replace(/^✓\s*/, '');
                                return (
                                  <div className="flex items-start gap-2">
                                    <span
                                      className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-emerald-500/25 border border-emerald-400/60 text-emerald-300 font-black text-xs leading-none shrink-0 mt-0.5"
                                      aria-label="Included"
                                    >
                                      ✓
                                    </span>
                                    <span className="text-emerald-200 font-bold leading-relaxed">{rest}</span>
                                  </div>
                                );
                              }
                              return <span className="text-emerald-200 font-bold leading-relaxed">{row.apex}</span>;
                            })()}
                          </td>

                          {/* Excel / Manual Tracking Highlighted Pain Column */}
                          <td className="py-3.5 px-4 align-middle bg-rose-500/[0.05] border-r border-white/10 text-slate-200 font-medium text-xs sm:text-[13px]">
                            {renderCompetitorCell(row.manual)}
                          </td>

                          {/* Sortly */}
                          <td className="py-3.5 px-4 align-middle text-slate-200 font-medium text-xs sm:text-[13px]">
                            {renderCompetitorCell(row.sortly)}
                          </td>

                          {/* Zoho */}
                          <td className="py-3.5 px-4 align-middle text-slate-200 font-medium text-xs sm:text-[13px]">
                            {renderCompetitorCell(row.zoho)}
                          </td>

                          {/* inFlow / Cin7 */}
                          <td className="py-3.5 px-4 align-middle text-slate-200 font-medium text-xs sm:text-[13px]">
                            {renderCompetitorCell(row.inflowCin7)}
                          </td>

                          {/* Legacy ERP */}
                          <td className="py-3.5 px-4 align-middle text-slate-200 font-medium text-xs sm:text-[13px]">
                            {renderCompetitorCell(row.legacyErp)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-[11px] text-slate-400 text-center leading-relaxed">
                All third-party product names, brand styles, and comparative references belong to their respective owners and are shown solely for factual feature and pricing comparison based on publicly available tier details.
              </p>
            </div>

            {/* Modal Footer */}
            <div className="px-4 sm:px-6 py-3.5 border-t border-white/15 bg-[#050b1c] shrink-0 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-300 font-medium">
                Showing <strong className="text-amber-300">{filteredComparisonRows.length}</strong> of {comparisonRows.length} capabilities
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowComparisonModal(false);
                    openSignupWithPlan('trial');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-300 to-amber-400 hover:from-amber-200 hover:to-amber-300 text-[#071026] font-black text-xs transition cursor-pointer"
                >
                  <span>Start {pricingMetrics.trialDays}-Day Free Trial</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowComparisonModal(false)}
                  className="px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] text-slate-100 border border-white/15 font-bold text-xs transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tenant Registration Modal */}
      <TenantSignupModal
        isOpen={isSignupOpen}
        onClose={() => setIsSignupOpen(false)}
        onSuccessLogin={onOpenLogin}
        selectedPlan={selectedSignupPlan}
        previewCurrency={displayCurrency}
      />
    </div>
  );
};
