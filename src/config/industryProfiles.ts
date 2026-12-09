import type {
  IndustryType,
  ProjectType,
  SectionIndustryPreset,
  SystemConfig,
  Tenant,
} from '../types';

export interface IndustryFeatureFlags {
  /** Enables Client Free-Issue Material (FOC) stock tracking workflows. */
  enableClientFoc: boolean;
  /** Reserved feature flag for upcoming Telecom Client Reconciliation Reports. */
  enableClientReconciliation: boolean;
  /** Shows subscriber / connection 6-core quick workflow options in Project Sections. */
  enableConnectionWorkflows: boolean;
}

export interface IndustryLetterheadStarterPreset {
  id: string;
  templateName: string;
  subtitle: string;
  designeePrepared: string;
  designeeApproved: string;
  departmentPrepared: string;
  departmentApproved: string;
}

export interface IndustryProfile {
  id: IndustryType;
  label: string;
  shortLabel: string;
  description: string;
  badgeClasses: string;
  /** Section presets permitted in the Project Section template library & modal picker. */
  allowedSectionPresets: SectionIndustryPreset[];
  defaultSectionPreset: SectionIndustryPreset;
  /** Primary industry item categories shown first in Material Item pickers. */
  primaryItemCategories: string[];
  /** Shared/universal material categories shown underneath primary categories. */
  generalItemCategories: string[];
  /** Client / Principal categories shown in Client Registry & Client FOC pickers. */
  allowedClientCategories: string[];
  /** Terminology labels tailored to the industry. */
  terminology: {
    sectionLibraryHeading: string;
    sectionLibrarySubtitle: string;
    projectUnitLabel: string;
    letterheadSubtitle: string;
  };
  /** Starter letterhead presets visible for this industry (universal ISO format is always included). */
  letterheadStarterPresets: IndustryLetterheadStarterPreset[];
  featureFlags: IndustryFeatureFlags;
}

export interface IndustrySelectOption {
  value: IndustryType;
  label: string;
  description: string;
  group: 'core_utility' | 'specialty_trades' | 'general_custom';
}

export const VALID_INDUSTRY_TYPES: readonly IndustryType[] = [
  'telecom',
  'electrical_mep',
  'solar',
  'water_pipeline',
  'construction',
  'ceiling_systems',
  'landscaping_irrigation',
  'aluminum_glazing',
  'hvac_refrigeration',
  'cctv_security',
  'pantry_joinery',
  'general_trading',
  'custom',
] as const;

export const INDUSTRY_OPTIONS: IndustrySelectOption[] = [
  // 1–5: Core Utility & Infrastructure (Matches Landing Page 01–05)
  {
    value: 'telecom',
    label: 'Telecom FTTH, OSP & Tower Projects',
    description: 'FTTH New Connections, OSP fiber rollouts, ONT serial tracking, and Client FOC stock.',
    group: 'core_utility',
  },
  {
    value: 'electrical_mep',
    label: 'Electrical & Power Distribution (MEP)',
    description: 'Electrical power installations, switchgear/cable tracking, and utility service connections.',
    group: 'core_utility',
  },
  {
    value: 'solar',
    label: 'Solar PV & Net-Metering Installations',
    description: 'Solar PV projects, panel/inverter/battery serial tracking, and net-metering workflows.',
    group: 'core_utility',
  },
  {
    value: 'water_pipeline',
    label: 'Water Supply, Pipeline & Utility Projects',
    description: 'HDPE/DI pipeline laying, brass valves, water meters, and municipal utility connections.',
    group: 'core_utility',
  },
  {
    value: 'construction',
    label: 'Civil, Road & Building Construction',
    description: 'Civil works, road/highway infrastructure, concrete/steel tracking, and multi-site yard stock.',
    group: 'core_utility',
  },
  // 6–11: Building, Interior & Specialty Contracting Trades (Matches Landing Page 06–11)
  {
    value: 'ceiling_systems',
    label: 'Ceiling Installation — Gypsum, PVC, T-Grid & Acoustic',
    description: 'Gypsum board, PVC panels, T-grid channels, acoustic tiles, and site wastage tracking.',
    group: 'specialty_trades',
  },
  {
    value: 'landscaping_irrigation',
    label: 'Landscaping, Hardscaping & Irrigation',
    description: 'Interlock paving, turfing, drip/sprinkler irrigation networks, and outdoor garden works.',
    group: 'specialty_trades',
  },
  {
    value: 'aluminum_glazing',
    label: 'Aluminum Fabrication & Curtain Wall Glazing',
    description: 'Aluminum extrusions, tempered glass, structural silicone, and curtain wall offcut tracking.',
    group: 'specialty_trades',
  },
  {
    value: 'hvac_refrigeration',
    label: 'HVAC, Air Conditioning & Chiller Systems',
    description: 'VRF/VRV units, copper piping, refrigerant cylinders, ducting, and compressor serial control.',
    group: 'specialty_trades',
  },
  {
    value: 'cctv_security',
    label: 'CCTV, Access Control & Fire Alarm Systems',
    description: 'IP cameras, NVR/DVR serials, fire detection panels, Cat6 cabling, and ELV commissioning.',
    group: 'specialty_trades',
  },
  {
    value: 'pantry_joinery',
    label: 'Pantry Cupboards & Interior Joinery',
    description: 'Plywood/MDF boards, quartz/granite tops, soft-close hardware, and custom kitchen cabinetry.',
    group: 'specialty_trades',
  },
  // General & Custom
  {
    value: 'general_trading',
    label: 'General Inventory / Retail / Wholesale',
    description: 'Clean universal inventory, warehouse transfers, supplier POs, and stock audits.',
    group: 'general_custom',
  },
  {
    value: 'custom',
    label: '+ Add Your Industry (Other)',
    description: 'Specify your own industry with clean universal templates and custom categories.',
    group: 'general_custom',
  },
];

export const INDUSTRY_OPTION_GROUPS: Array<{
  id: IndustrySelectOption['group'];
  label: string;
  options: IndustrySelectOption[];
}> = [
  {
    id: 'core_utility',
    label: 'Core Utility, Energy & Civil Infrastructure (5)',
    options: INDUSTRY_OPTIONS.filter((o) => o.group === 'core_utility'),
  },
  {
    id: 'specialty_trades',
    label: 'Building, Interior & Specialty Trades (6)',
    options: INDUSTRY_OPTIONS.filter((o) => o.group === 'specialty_trades'),
  },
  {
    id: 'general_custom',
    label: 'General Business & Custom Industry',
    options: INDUSTRY_OPTIONS.filter((o) => o.group === 'general_custom'),
  },
];

const UNIVERSAL_ISO_LETTERHEAD: IndustryLetterheadStarterPreset = {
  id: 'starter-iso-universal',
  templateName: 'ISO 9001:2015 Standard Controlled Format',
  subtitle:
    'ISO 9001:2015 Quality Management System — Official Inventory, Warehouse & Operations Controlled Document',
  designeePrepared: 'Storekeeper / Inventory Officer',
  designeeApproved: 'Authorized Manager / Head of Operations',
  departmentPrepared: 'Warehouse & Logistics',
  departmentApproved: 'Central Operations & Quality Control',
};

export const INDUSTRY_PROFILES: Record<IndustryType, IndustryProfile> = {
  telecom: {
    id: 'telecom',
    label: 'Telecom FTTH, OSP & Tower Projects',
    shortLabel: 'Telecom & FTTH',
    description:
      'Tailored for Telecom FTTH New Connections, OSP fiber projects, ONT/ONU serial control, and Client FOC material reconciliation.',
    badgeClasses: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    allowedSectionPresets: ['telecom_nc', 'standard'],
    defaultSectionPreset: 'telecom_nc',
    primaryItemCategories: ['Telecom, FTTH & Fiber', 'Telecom & Signal'],
    generalItemCategories: ['Safety & PPE', 'Hardware & Fasteners', 'Equipment & Tools'],
    allowedClientCategories: [
      'Telecom Operator & Network Owner',
      'Telecommunications & Fiber Network',
      'Main EPC Contractor / Developer',
      'Commercial Project Owner',
      'Government & Municipal Body',
    ],
    terminology: {
      sectionLibraryHeading: 'Telecom & FTTH Section Templates',
      sectionLibrarySubtitle:
        'Pre-configured for FTTH New Connections, OSP Fiber rollouts, ONT serial tracking, and Client FOC reconciliation.',
      projectUnitLabel: 'FTTH / OSP Project',
      letterheadSubtitle:
        'ISO 9001:2015 Quality Management System — Telecom, FTTH & OSP Operations Controlled Document',
    },
    letterheadStarterPresets: [
      UNIVERSAL_ISO_LETTERHEAD,
      {
        id: 'starter-telecom-osp',
        templateName: 'Telecom FTTH & OSP Controlled Voucher Format',
        subtitle:
          'ISO 9001:2015 Telecom Network Rollout — FTTH Subscriber Connection, OSP Fiber & Client FOC Controlled Document',
        designeePrepared: 'Telecom Storekeeper / OSP Coordinator',
        designeeApproved: 'Project Engineer / Telecom Operations Manager',
        departmentPrepared: 'FTTH & OSP Logistics Yard',
        departmentApproved: 'Telecom Network Engineering & QA',
      },
    ],
    featureFlags: {
      enableClientFoc: true,
      enableClientReconciliation: true,
      enableConnectionWorkflows: true,
    },
  },

  electrical_mep: {
    id: 'electrical_mep',
    label: 'Electrical & Power Distribution (MEP)',
    shortLabel: 'Electrical & MEP',
    description:
      'Tailored for electrical power contracting, distribution panels, cabling, earthing, and utility service installations.',
    badgeClasses: 'bg-indigo-100 text-indigo-900 border-indigo-300',
    allowedSectionPresets: ['electric_project', 'standard'],
    defaultSectionPreset: 'electric_project',
    primaryItemCategories: ['Electrical & Power'],
    generalItemCategories: ['Safety & PPE', 'Hardware & Fasteners', 'Equipment & Tools'],
    allowedClientCategories: [
      'Power & Energy Utility Board',
      'Main EPC Contractor / Developer',
      'Commercial Project Owner',
      'Government & Municipal Body',
    ],
    terminology: {
      sectionLibraryHeading: 'Electrical & Power Distribution Templates',
      sectionLibrarySubtitle:
        'Pre-configured for Electrical power distribution, service connections, panel installations, and IEC 60364 field workflows.',
      projectUnitLabel: 'Electrical Project / Service',
      letterheadSubtitle:
        'ISO 9001:2015 Quality Management System — Electrical & Power Distribution Operations Controlled Document',
    },
    letterheadStarterPresets: [
      UNIVERSAL_ISO_LETTERHEAD,
      {
        id: 'starter-electrical-mep',
        templateName: 'Electrical & Power Engineering Controlled Format',
        subtitle:
          'ISO 9001:2015 Electrical QMS — Power Distribution, Switchgear & Cable Material Dispatch Controlled Document',
        designeePrepared: 'Electrical Storekeeper / Site Coordinator',
        designeeApproved: 'Electrical Project Engineer / Technical Manager',
        departmentPrepared: 'Electrical Central Stores & Tools',
        departmentApproved: 'Electrical Engineering & Commissioning',
      },
    ],
    featureFlags: {
      enableClientFoc: true,
      enableClientReconciliation: false,
      enableConnectionWorkflows: true,
    },
  },

  solar: {
    id: 'solar',
    label: 'Solar PV & Net-Metering Installations',
    shortLabel: 'Solar PV & Energy',
    description:
      'Tailored for Solar PV installations, panel/inverter/battery serial tracking, mounting rails, and net-metering commissioning.',
    badgeClasses: 'bg-amber-100 text-amber-900 border-amber-300',
    allowedSectionPresets: ['solar_project', 'standard'],
    defaultSectionPreset: 'solar_project',
    primaryItemCategories: ['Solar PV & Net-Metering', 'Electrical & Power'],
    generalItemCategories: ['Safety & PPE', 'Hardware & Fasteners', 'Equipment & Tools'],
    allowedClientCategories: [
      'Renewable Energy & Solar EPC',
      'Power & Energy Utility Board',
      'Commercial Project Owner',
      'Main EPC Contractor / Developer',
      'Government & Municipal Body',
    ],
    terminology: {
      sectionLibraryHeading: 'Solar PV & Energy Section Templates',
      sectionLibrarySubtitle:
        'Pre-configured for Solar PV installations, Inverter/Battery serial tracking, and IEC 62446 net-metering workflows.',
      projectUnitLabel: 'Solar PV Project',
      letterheadSubtitle:
        'ISO 9001:2015 Quality Management System — Solar PV & Renewable Energy Operations Controlled Document',
    },
    letterheadStarterPresets: [
      UNIVERSAL_ISO_LETTERHEAD,
      {
        id: 'starter-solar-pv',
        templateName: 'Solar PV Installation & Commissioning Format',
        subtitle:
          'ISO 9001:2015 Renewable Energy QMS — Solar PV Array, Inverter & Battery Material Dispatch Controlled Document',
        designeePrepared: 'Solar Logistics Officer / Storekeeper',
        designeeApproved: 'Solar Electrical Engineer / Operations Head',
        departmentPrepared: 'Solar PV Warehouse & Dispatch',
        departmentApproved: 'Renewable Energy Engineering & QA',
      },
    ],
    featureFlags: {
      enableClientFoc: true,
      enableClientReconciliation: false,
      enableConnectionWorkflows: true,
    },
  },

  water_pipeline: {
    id: 'water_pipeline',
    label: 'Water Supply, Pipeline & Utility Projects',
    shortLabel: 'Water & Pipelines',
    description:
      'Tailored for water supply pipelines, HDPE/DI pipes, valves, water meter installations, and municipal utility connections.',
    badgeClasses: 'bg-blue-100 text-blue-900 border-blue-300',
    allowedSectionPresets: ['water_project', 'standard'],
    defaultSectionPreset: 'water_project',
    primaryItemCategories: ['Water Supply & Pipeline', 'Civil & Concrete'],
    generalItemCategories: ['Safety & PPE', 'Hardware & Fasteners', 'Equipment & Tools'],
    allowedClientCategories: [
      'Water & Sewage Utility',
      'Government & Municipal Body',
      'Civil Infrastructure Authority',
      'Main EPC Contractor / Developer',
      'Commercial Project Owner',
    ],
    terminology: {
      sectionLibraryHeading: 'Water Supply & Pipeline Templates',
      sectionLibrarySubtitle:
        'Pre-configured for ISO 4064 / AWWA water supply lines, pipeline laying, meter installations, and municipal utility works.',
      projectUnitLabel: 'Water Pipeline Project',
      letterheadSubtitle:
        'ISO 9001:2015 Quality Management System — Water Supply & Pipeline Utility Operations Controlled Document',
    },
    letterheadStarterPresets: [
      UNIVERSAL_ISO_LETTERHEAD,
      {
        id: 'starter-water-utility',
        templateName: 'Water Utility & Pipeline Control Format',
        subtitle:
          'ISO 9001:2015 Water Utility QMS — Pipeline Material Requisition, Valve & Meter Issue Controlled Document',
        designeePrepared: 'Water Yard Storekeeper / Utility Officer',
        designeeApproved: 'Water Supply Engineer / Project Manager',
        departmentPrepared: 'Pipeline Stores & Distribution Yard',
        departmentApproved: 'Water Utility Engineering & QA',
      },
    ],
    featureFlags: {
      enableClientFoc: true,
      enableClientReconciliation: false,
      enableConnectionWorkflows: true,
    },
  },

  construction: {
    id: 'construction',
    label: 'Civil, Road & Building Construction',
    shortLabel: 'Civil & Road Works',
    description:
      'Tailored for civil construction, road/highway works, structural steel, concrete, and multi-site yard stock management.',
    badgeClasses: 'bg-stone-100 text-stone-900 border-stone-300',
    allowedSectionPresets: ['civil_road', 'standard'],
    defaultSectionPreset: 'civil_road',
    primaryItemCategories: ['Civil, Road & Municipal', 'Structural Steel', 'Civil & Concrete'],
    generalItemCategories: ['Safety & PPE', 'Hardware & Fasteners', 'Equipment & Tools'],
    allowedClientCategories: [
      'Civil Infrastructure Authority',
      'Main EPC Contractor / Developer',
      'Commercial Project Owner',
      'Government & Municipal Body',
      'Transportation & Ports Authority',
    ],
    terminology: {
      sectionLibraryHeading: 'Civil, Road & Building Construction Templates',
      sectionLibrarySubtitle:
        'Pre-configured for Civil & Road works, structural concrete, municipal infrastructure, and multi-site construction yards.',
      projectUnitLabel: 'Construction Site / Work Package',
      letterheadSubtitle:
        'ISO 9001:2015 Quality Management System — Civil Construction & Road Infrastructure Controlled Document',
    },
    letterheadStarterPresets: [
      UNIVERSAL_ISO_LETTERHEAD,
      {
        id: 'starter-civil-site',
        templateName: 'Civil & Construction Site Material Control Format',
        subtitle:
          'ISO 9001:2015 Construction QMS — Site Material Requisition, Sub-Contractor Issue & Yard Control Document',
        designeePrepared: 'Site Storekeeper / Quantity Officer',
        designeeApproved: 'Resident Engineer / Project Manager',
        departmentPrepared: 'Site Yard & Material Control',
        departmentApproved: 'Civil Engineering & Project Management',
      },
    ],
    featureFlags: {
      enableClientFoc: true,
      enableClientReconciliation: false,
      enableConnectionWorkflows: true,
    },
  },

  ceiling_systems: {
    id: 'ceiling_systems',
    label: 'Ceiling Installation — Gypsum, PVC, T-Grid & Acoustic',
    shortLabel: 'Ceiling Systems',
    description:
      'Tailored for gypsum board ceilings, PVC panels, suspended T-grid systems, acoustic tiles, and site wastage tracking.',
    badgeClasses: 'bg-violet-100 text-violet-900 border-violet-300',
    allowedSectionPresets: ['ceiling_installation', 'standard'],
    defaultSectionPreset: 'ceiling_installation',
    primaryItemCategories: ['Ceiling Installation (Gypsum, PVC & T-Grid)'],
    generalItemCategories: ['Hardware & Fasteners', 'Safety & PPE', 'Equipment & Tools'],
    allowedClientCategories: [
      'Commercial Project Owner',
      'Main EPC Contractor / Developer',
      'Interior Design & Fit-Out Client',
      'Government & Municipal Body',
    ],
    terminology: {
      sectionLibraryHeading: 'Ceiling Systems & Interior Partition Templates',
      sectionLibrarySubtitle:
        'Pre-configured for Gypsum, PVC, T-Grid & Acoustic ceiling installations with board/channel wastage control.',
      projectUnitLabel: 'Ceiling Installation Job',
      letterheadSubtitle:
        'ISO 9001:2015 Quality Management System — Ceiling Installation & Interior Fit-Out Controlled Document',
    },
    letterheadStarterPresets: [
      UNIVERSAL_ISO_LETTERHEAD,
      {
        id: 'starter-ceiling-fitout',
        templateName: 'Ceiling & Interior Fit-Out Dispatch Format',
        subtitle:
          'ISO 9001:2015 Interior Contracting QMS — Gypsum, PVC & Acoustic Ceiling Material Control Document',
        designeePrepared: 'Fit-Out Storekeeper / Site Supervisor',
        designeeApproved: 'Interior Project Manager / Operations Head',
        departmentPrepared: 'Ceiling & Interior Stores',
        departmentApproved: 'Interior Fit-Out Engineering',
      },
    ],
    featureFlags: {
      enableClientFoc: true,
      enableClientReconciliation: false,
      enableConnectionWorkflows: false,
    },
  },

  landscaping_irrigation: {
    id: 'landscaping_irrigation',
    label: 'Landscaping, Hardscaping & Irrigation',
    shortLabel: 'Landscaping & Irrigation',
    description:
      'Tailored for landscaping, interlock hardscaping, turfing, drip/sprinkler irrigation networks, and garden lighting works.',
    badgeClasses: 'bg-lime-100 text-lime-900 border-lime-300',
    allowedSectionPresets: ['landscaping_irrigation', 'standard'],
    defaultSectionPreset: 'landscaping_irrigation',
    primaryItemCategories: ['Landscaping, Hardscaping & Irrigation', 'Water Supply & Pipeline'],
    generalItemCategories: ['Hardware & Fasteners', 'Safety & PPE', 'Equipment & Tools'],
    allowedClientCategories: [
      'Commercial Project Owner',
      'Main EPC Contractor / Developer',
      'Hospitality / Resort Developer',
      'Government & Municipal Body',
    ],
    terminology: {
      sectionLibraryHeading: 'Landscaping, Hardscaping & Irrigation Templates',
      sectionLibrarySubtitle:
        'Pre-configured for garden landscaping, hardscape paving, automated drip/sprinkler irrigation, and site maintenance.',
      projectUnitLabel: 'Landscaping Site / Zone',
      letterheadSubtitle:
        'ISO 9001:2015 Quality Management System — Landscaping, Hardscaping & Irrigation Operations Controlled Document',
    },
    letterheadStarterPresets: [
      UNIVERSAL_ISO_LETTERHEAD,
      {
        id: 'starter-landscaping',
        templateName: 'Landscaping & Irrigation Material Voucher Format',
        subtitle:
          'ISO 9001:2015 Landscaping QMS — Hardscaping, Irrigation Piping & Site Material Control Document',
        designeePrepared: 'Nursery & Yard Storekeeper',
        designeeApproved: 'Landscape Architect / Project Manager',
        departmentPrepared: 'Landscape Stores & Nursery Yard',
        departmentApproved: 'Landscaping & Irrigation Operations',
      },
    ],
    featureFlags: {
      enableClientFoc: true,
      enableClientReconciliation: false,
      enableConnectionWorkflows: false,
    },
  },

  aluminum_glazing: {
    id: 'aluminum_glazing',
    label: 'Aluminum Fabrication & Curtain Wall Glazing',
    shortLabel: 'Aluminum & Glazing',
    description:
      'Tailored for aluminum extrusions, curtain walls, tempered glass panels, structural silicone, and fabrication offcut control.',
    badgeClasses: 'bg-cyan-100 text-cyan-900 border-cyan-300',
    allowedSectionPresets: ['aluminum_glazing', 'standard'],
    defaultSectionPreset: 'aluminum_glazing',
    primaryItemCategories: ['Aluminum Fabrication & Glazing'],
    generalItemCategories: ['Hardware & Fasteners', 'Safety & PPE', 'Equipment & Tools'],
    allowedClientCategories: [
      'Commercial Project Owner',
      'Main EPC Contractor / Developer',
      'Facade & Architectural Client',
      'Government & Municipal Body',
    ],
    terminology: {
      sectionLibraryHeading: 'Aluminum Fabrication & Glazing Templates',
      sectionLibrarySubtitle:
        'Pre-configured for aluminum doors/windows, curtain wall glazing, tempered glass tracking, and profile offcut control.',
      projectUnitLabel: 'Fabrication / Facade Project',
      letterheadSubtitle:
        'ISO 9001:2015 Quality Management System — Aluminum Fabrication & Architectural Glazing Controlled Document',
    },
    letterheadStarterPresets: [
      UNIVERSAL_ISO_LETTERHEAD,
      {
        id: 'starter-aluminum-glazing',
        templateName: 'Aluminum & Glazing Fabrication Control Format',
        subtitle:
          'ISO 9001:2015 Facade QMS — Aluminum Extrusion, Tempered Glass & Hardware Dispatch Controlled Document',
        designeePrepared: 'Fabrication Storekeeper / Cutting Officer',
        designeeApproved: 'Facade Engineer / Production Manager',
        departmentPrepared: 'Aluminum & Glass Fabrication Yard',
        departmentApproved: 'Architectural Glazing & QA',
      },
    ],
    featureFlags: {
      enableClientFoc: true,
      enableClientReconciliation: false,
      enableConnectionWorkflows: false,
    },
  },

  hvac_refrigeration: {
    id: 'hvac_refrigeration',
    label: 'HVAC, Air Conditioning & Chiller Systems',
    shortLabel: 'HVAC & Refrigeration',
    description:
      'Tailored for HVAC installations, VRF/VRV air conditioning, chillers, copper piping, insulation, and refrigerant tracking.',
    badgeClasses: 'bg-teal-100 text-teal-900 border-teal-300',
    allowedSectionPresets: ['hvac_cooling', 'standard'],
    defaultSectionPreset: 'hvac_cooling',
    primaryItemCategories: ['HVAC, AC & Refrigeration', 'Electrical & Power'],
    generalItemCategories: ['Hardware & Fasteners', 'Safety & PPE', 'Equipment & Tools'],
    allowedClientCategories: [
      'Commercial Project Owner',
      'Main EPC Contractor / Developer',
      'Industrial / Cold-Chain Client',
      'Government & Municipal Body',
    ],
    terminology: {
      sectionLibraryHeading: 'HVAC, AC & Refrigeration Templates',
      sectionLibrarySubtitle:
        'Pre-configured for VRF/VRV AC systems, chiller installations, copper piping, ducting, and compressor serial tracking.',
      projectUnitLabel: 'HVAC Installation / Service Job',
      letterheadSubtitle:
        'ISO 9001:2015 Quality Management System — HVAC, Air Conditioning & Refrigeration Controlled Document',
    },
    letterheadStarterPresets: [
      UNIVERSAL_ISO_LETTERHEAD,
      {
        id: 'starter-hvac-cooling',
        templateName: 'HVAC & Refrigeration Commissioning Format',
        subtitle:
          'ISO 9001:2015 Mechanical QMS — Air Conditioning, Chiller Equipment & Refrigerant Control Document',
        designeePrepared: 'HVAC Storekeeper / Logistics Coordinator',
        designeeApproved: 'Mechanical / HVAC Project Engineer',
        departmentPrepared: 'HVAC Central Stores & Spares',
        departmentApproved: 'Mechanical Engineering & Commissioning',
      },
    ],
    featureFlags: {
      enableClientFoc: true,
      enableClientReconciliation: false,
      enableConnectionWorkflows: false,
    },
  },

  cctv_security: {
    id: 'cctv_security',
    label: 'CCTV, Access Control & Fire Alarm Systems',
    shortLabel: 'CCTV & Fire Systems',
    description:
      'Tailored for CCTV cameras, NVR/DVR serial tracking, biometric access control, fire alarm panels, and ELV security works.',
    badgeClasses: 'bg-rose-100 text-rose-900 border-rose-300',
    allowedSectionPresets: ['cctv_security', 'standard'],
    defaultSectionPreset: 'cctv_security',
    primaryItemCategories: ['CCTV, Security & Fire Alarm', 'Electrical & Power'],
    generalItemCategories: ['Hardware & Fasteners', 'Safety & PPE', 'Equipment & Tools'],
    allowedClientCategories: [
      'Commercial Project Owner',
      'Corporate / Banking Security Client',
      'Main EPC Contractor / Developer',
      'Government & Municipal Body',
    ],
    terminology: {
      sectionLibraryHeading: 'CCTV, Access Control & Fire Alarm Templates',
      sectionLibrarySubtitle:
        'Pre-configured for ELV security systems, IP camera & NVR serial tracking, fire detection, and commissioning handovers.',
      projectUnitLabel: 'ELV / Security Site',
      letterheadSubtitle:
        'ISO 9001:2015 Quality Management System — CCTV, Access Control & Fire Alarm Systems Controlled Document',
    },
    letterheadStarterPresets: [
      UNIVERSAL_ISO_LETTERHEAD,
      {
        id: 'starter-cctv-elv',
        templateName: 'ELV Security & Fire Systems Dispatch Format',
        subtitle:
          'ISO 9001:2015 ELV QMS — CCTV Camera, NVR Serialized Asset & Fire Detection Dispatch Document',
        designeePrepared: 'ELV Storekeeper / Asset Controller',
        designeeApproved: 'ELV Systems Engineer / Technical Manager',
        departmentPrepared: 'ELV Security Stores & Serial Vault',
        departmentApproved: 'Security & Fire Systems Engineering',
      },
    ],
    featureFlags: {
      enableClientFoc: true,
      enableClientReconciliation: false,
      enableConnectionWorkflows: false,
    },
  },

  pantry_joinery: {
    id: 'pantry_joinery',
    label: 'Pantry Cupboards & Interior Joinery',
    shortLabel: 'Pantry & Joinery',
    description:
      'Tailored for pantry cupboards, kitchen cabinetry, plywood/MDF boards, quartz/granite countertops, and joinery hardware.',
    badgeClasses: 'bg-orange-100 text-orange-900 border-orange-300',
    allowedSectionPresets: ['pantry_joinery', 'standard'],
    defaultSectionPreset: 'pantry_joinery',
    primaryItemCategories: ['Pantry Cupboards & Joinery'],
    generalItemCategories: ['Hardware & Fasteners', 'Safety & PPE', 'Equipment & Tools'],
    allowedClientCategories: [
      'Residential / Villa Client',
      'Interior Design & Fit-Out Client',
      'Commercial Project Owner',
      'Main EPC Contractor / Developer',
    ],
    terminology: {
      sectionLibraryHeading: 'Pantry Cupboards & Interior Joinery Templates',
      sectionLibrarySubtitle:
        'Pre-configured for custom pantry cupboards, wardrobes, board/laminate tracking, countertops, and cabinet hardware.',
      projectUnitLabel: 'Joinery / Kitchen Project',
      letterheadSubtitle:
        'ISO 9001:2015 Quality Management System — Pantry Cupboards & Interior Joinery Controlled Document',
    },
    letterheadStarterPresets: [
      UNIVERSAL_ISO_LETTERHEAD,
      {
        id: 'starter-pantry-joinery',
        templateName: 'Joinery & Pantry Workshop Material Format',
        subtitle:
          'ISO 9001:2015 Woodwork QMS — Board, Laminate, Countertop & Cabinet Hardware Control Document',
        designeePrepared: 'Workshop Storekeeper / Joinery Coordinator',
        designeeApproved: 'Production Manager / Design Head',
        departmentPrepared: 'Joinery Workshop & Board Stores',
        departmentApproved: 'Interior Woodwork & Quality Control',
      },
    ],
    featureFlags: {
      enableClientFoc: true,
      enableClientReconciliation: false,
      enableConnectionWorkflows: false,
    },
  },

  general_trading: {
    id: 'general_trading',
    label: 'General Inventory / Retail / Wholesale',
    shortLabel: 'General Trading',
    description:
      'Clean, clutter-free workspace for retail, wholesale, distribution, and general warehouse stock control.',
    badgeClasses: 'bg-slate-100 text-slate-800 border-slate-300',
    allowedSectionPresets: ['standard'],
    defaultSectionPreset: 'standard',
    primaryItemCategories: [
      'General Stock & Consumables',
      'Retail & Wholesale Goods',
      'Packaging & Supplies',
    ],
    generalItemCategories: ['Hardware & Fasteners', 'Safety & PPE', 'Equipment & Tools'],
    allowedClientCategories: [
      'Wholesale / Retail Partner',
      'Corporate Account',
      'Commercial Project Owner',
      'Government & Municipal Body',
    ],
    terminology: {
      sectionLibraryHeading: 'Universal Department & Project Sections',
      sectionLibrarySubtitle:
        'Clean universal templates for managing departments, warehouse cost centers, and distribution batches without contractor clutter.',
      projectUnitLabel: 'Department / Cost Center',
      letterheadSubtitle:
        'ISO 9001:2015 Quality Management System — Inventory, Warehouse & Wholesale Operations Controlled Document',
    },
    letterheadStarterPresets: [UNIVERSAL_ISO_LETTERHEAD],
    featureFlags: {
      enableClientFoc: false,
      enableClientReconciliation: false,
      enableConnectionWorkflows: false,
    },
  },

  custom: {
    id: 'custom',
    label: 'Custom Industry',
    shortLabel: 'Custom Industry',
    description:
      'Clean universal workspace tailored to your custom business industry with flexible categories and templates.',
    badgeClasses: 'bg-purple-100 text-purple-900 border-purple-300',
    allowedSectionPresets: ['standard'],
    defaultSectionPreset: 'standard',
    primaryItemCategories: ['General Materials & Supplies', 'Consumables & Spare Parts'],
    generalItemCategories: ['Hardware & Fasteners', 'Safety & PPE', 'Equipment & Tools'],
    allowedClientCategories: [
      'Corporate Account',
      'Commercial Project Owner',
      'Main Contractor / Partner',
      'Government & Municipal Body',
    ],
    terminology: {
      sectionLibraryHeading: 'Universal Project & Section Templates',
      sectionLibrarySubtitle:
        'Clean universal templates tailored to your business — create custom sections, fields, and categories freely.',
      projectUnitLabel: 'Project / Department',
      letterheadSubtitle:
        'ISO 9001:2015 Quality Management System — Official Inventory, Warehouse & Operations Controlled Document',
    },
    letterheadStarterPresets: [UNIVERSAL_ISO_LETTERHEAD],
    featureFlags: {
      enableClientFoc: false,
      enableClientReconciliation: false,
      enableConnectionWorkflows: false,
    },
  },
};

export function isValidIndustryType(value: unknown): value is IndustryType {
  return typeof value === 'string' && (VALID_INDUSTRY_TYPES as readonly string[]).includes(value);
}

export function getIndustryProfile(industryType?: IndustryType | string | null): IndustryProfile {
  if (isValidIndustryType(industryType)) {
    return INDUSTRY_PROFILES[industryType];
  }
  return INDUSTRY_PROFILES.general_trading;
}

export function validateIndustrySelection(
  industryType: IndustryType | '' | undefined,
  customLabel?: string
): { valid: boolean; error?: string; industryType?: IndustryType; industryLabel?: string } {
  if (!industryType || !isValidIndustryType(industryType)) {
    return {
      valid: false,
      error: 'Please select your business industry before continuing.',
    };
  }
  if (industryType === 'custom') {
    const trimmed = (customLabel || '').trim();
    if (trimmed.length < 2) {
      return {
        valid: false,
        error: 'Please enter your industry name (at least 2 characters).',
      };
    }
    if (trimmed.length > 60) {
      return {
        valid: false,
        error: 'Custom industry name must be 60 characters or fewer.',
      };
    }
    return {
      valid: true,
      industryType: 'custom',
      industryLabel: trimmed,
    };
  }
  return {
    valid: true,
    industryType,
    industryLabel: INDUSTRY_PROFILES[industryType].label,
  };
}

/**
 * Resolves the active tenant's industry with 100% backward compatibility for existing
 * legacy tenants that were created before `industryType` existed.
 */
export function resolveTenantIndustry(
  tenant?: Pick<Tenant, 'id' | 'companyName' | 'industryType' | 'industryLabel'> | null,
  config?: Pick<SystemConfig, 'companyName' | 'industryType' | 'industryLabel'> | null,
  existingProjectTypes?: Array<Pick<ProjectType, 'id' | 'name' | 'code' | 'industryPreset'>>
): {
  industryType: IndustryType;
  industryLabel: string;
  profile: IndustryProfile;
  isLegacyInferred: boolean;
} {
  // 1. Explicit industryType on workspace config takes priority (always writable & synced by both
  // Tenant Admin in System Settings and Master Owner in Master Portal), falling back to tenant record.
  const hasValidConfigType = isValidIndustryType(config?.industryType);
  const hasValidTenantType = isValidIndustryType(tenant?.industryType);
  const explicitType = hasValidConfigType
    ? config!.industryType!
    : hasValidTenantType
    ? tenant!.industryType!
    : null;

  if (explicitType) {
    const profile = INDUSTRY_PROFILES[explicitType];
    const explicitLabel = hasValidConfigType
      ? (config?.industryLabel || '').trim() ||
        (tenant?.industryType === explicitType ? (tenant?.industryLabel || '').trim() : '')
      : (tenant?.industryLabel || config?.industryLabel || '').trim();
    const resolvedLabel =
      explicitType === 'custom'
        ? explicitLabel || profile.label
        : explicitLabel || profile.label;
    return {
      industryType: explicitType,
      industryLabel: resolvedLabel,
      profile,
      isLegacyInferred: false,
    };
  }

  // 2. Graceful fallback inference for existing legacy tenants without industryType
  const nameHint = `${tenant?.companyName || ''} ${config?.companyName || ''}`.toLowerCase();
  const hasPreset = (preset: SectionIndustryPreset) =>
    Boolean(existingProjectTypes?.some((pt) => pt.industryPreset === preset));
  const hasTelecomSection = Boolean(
    existingProjectTypes?.some(
      (pt) =>
        pt.industryPreset === 'telecom_nc' ||
        pt.id === 'pt-tnc' ||
        (pt.code || '').toUpperCase() === 'TNC' ||
        (pt.name || '').toLowerCase().includes('telecom') ||
        (pt.name || '').toLowerCase().includes('ftth')
    )
  );

  let inferredType: IndustryType = 'general_trading';
  if (
    tenant?.id === 'tenant-apex-main' ||
    hasTelecomSection ||
    /\b(telecom|ftth|fiber|fibre|osp|slt|dialog)\b/i.test(nameHint)
  ) {
    inferredType = 'telecom';
  } else if (hasPreset('solar_project') || /\b(solar|pv|photovoltaic|renewable)\b/i.test(nameHint)) {
    inferredType = 'solar';
  } else if (hasPreset('water_project') || /\b(water|pipeline|plumbing|sewage)\b/i.test(nameHint)) {
    inferredType = 'water_pipeline';
  } else if (hasPreset('hvac_cooling') || /\b(hvac|air\s?con|chiller|refrigerat)\b/i.test(nameHint)) {
    inferredType = 'hvac_refrigeration';
  } else if (hasPreset('cctv_security') || /\b(cctv|security|fire\s?alarm|elv)\b/i.test(nameHint)) {
    inferredType = 'cctv_security';
  } else if (hasPreset('aluminum_glazing') || /\b(alumin|glazing|curtain\s?wall)\b/i.test(nameHint)) {
    inferredType = 'aluminum_glazing';
  } else if (hasPreset('ceiling_installation') || /\b(ceiling|gypsum|partition)\b/i.test(nameHint)) {
    inferredType = 'ceiling_systems';
  } else if (hasPreset('landscaping_irrigation') || /\b(landscap|irrigat|garden|hardscap)\b/i.test(nameHint)) {
    inferredType = 'landscaping_irrigation';
  } else if (hasPreset('pantry_joinery') || /\b(pantry|joinery|kitchen|cabinet|woodwork)\b/i.test(nameHint)) {
    inferredType = 'pantry_joinery';
  } else if (hasPreset('electric_project') || /\b(electrical|power|mep)\b/i.test(nameHint)) {
    inferredType = 'electrical_mep';
  } else if (hasPreset('civil_road') || /\b(civil|construct|builder|road|engineering|infra)\b/i.test(nameHint)) {
    inferredType = 'construction';
  } else if (existingProjectTypes && existingProjectTypes.length > 0) {
    // Existing contractor tenant with pre-existing sections defaults to telecom for full FOC/legacy parity
    inferredType = 'telecom';
  }

  const profile = INDUSTRY_PROFILES[inferredType];
  return {
    industryType: inferredType,
    industryLabel: profile.label,
    profile,
    isLegacyInferred: true,
  };
}

export function getAllowedSectionPresetsForIndustry(
  industryType?: IndustryType | null
): SectionIndustryPreset[] {
  return getIndustryProfile(industryType).allowedSectionPresets;
}

export function getAllowedItemCategoriesForIndustry(industryType?: IndustryType | null): {
  primary: string[];
  general: string[];
  all: string[];
} {
  const profile = getIndustryProfile(industryType);
  return {
    primary: profile.primaryItemCategories,
    general: profile.generalItemCategories,
    all: Array.from(new Set([...profile.primaryItemCategories, ...profile.generalItemCategories])),
  };
}

export function getAllowedClientCategoriesForIndustry(
  industryType?: IndustryType | null
): string[] {
  return getIndustryProfile(industryType).allowedClientCategories;
}

export function getAllowedLetterheadStarterPresetsForIndustry(
  industryType?: IndustryType | null
): IndustryLetterheadStarterPreset[] {
  return getIndustryProfile(industryType).letterheadStarterPresets;
}

export function getIndustryBadgeClasses(industryType?: IndustryType | null): string {
  return getIndustryProfile(industryType).badgeClasses;
}
