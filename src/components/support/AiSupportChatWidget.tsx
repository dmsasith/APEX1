import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  MessageSquareText,
  Send,
  RotateCcw,
  ArrowRight,
  HelpCircle,
  CheckCircle2,
  Loader2,
  Minimize2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useStock } from '../../context/StockContext';
import {
  resolveSmartSystemSupportAnswer,
  SupportWorkspaceContext,
} from '../../utils/supportKnowledgeEngine';
import { getApiSessionToken } from '../../utils/securityUtils';
import { getCurrentFirebaseIdToken } from '../../firebase';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  suggestedTab?: string;
}

interface QuickPrompt {
  id: string;
  labelEn: string;
  labelSi: string;
  promptEn: string;
  promptSi: string;
  targetTab?: string;
}

const ESSENTIAL_QUICK_PROMPTS: QuickPrompt[] = [
  {
    id: 'slt-foc-balance-4step-stages',
    labelEn: '📋 SLT Reconciliation Format (Annex 1) & 4-Step FOC Stages',
    labelSi: '📋 SLT Reconciliation Format (Annex 1) & පියවර 4 FOC අදියර',
    promptEn: 'How do Client FOC Balance, SLT Reconciliation Format (5-Sheet Annex 1), the automatic 4-Step FOC Stage Stepper, Pre-Export Review Gate, 4-Day Overdue Reminders, and Strict Non-FOC Project Isolation work?',
    promptSi: 'Client FOC Balance, SLT Reconciliation Format (පිටු 5 Annex 1), ස්වයංක්‍රීය පියවර 4 FOC අදියර (Stage Stepper), Pre-Export පරීක්ෂාව, දින 4+ මතක් කිරීම් සහ FOC නොමැති Projects වෙන්ව පැවතීම වැඩ කරන්නේ කොහොමද?',
    targetTab: 'client-foc-balance',
  },
  {
    id: 'serialized-machinery-grn',
    labelEn: '🚜 Machinery/Tools & Serial GRN',
    labelSi: '🚜 Machinery/Tools & Serial GRN',
    promptEn: 'How do I register Machinery, Tools & Vehicles in the Item Catalog (isSerialized, NO serials in catalog), order bulk POs, and enter 1-by-1 Serial Numbers at GRN receiving (Scan, Manual, Auto-Generate)?',
    promptSi: 'Machinery, Tools සහ Vehicles Item Register කරන පිළිවෙළ සහ GRN වලදී 1-by-1 Serial Numbers ඇතුළත් කරන විදිය පියවරෙන් පියවර කියන්න.',
    targetTab: 'main-stock',
  },
  {
    id: 'service-repair-lifecycle',
    labelEn: '🔧 5-Stage Service / Repair & Sign-Off',
    labelSi: '🔧 පියවර 5 Service / Repair & අනුමැතිය',
    promptEn: 'How do the 5-Stage Service / Repair lifecycle, Team Return "Need to be Repaired" prerequisite, Dashboard Priority Queue, Head Office/Region "Repair Done & Ready to Release Back", and "Receive to Stock" (Site Stock only) work?',
    promptSi: 'පියවර 5 Service / Repair ක්‍රියාවලිය, Team Return "Need to be Repaired" නීතිය, Dashboard Priority Queue, Head Office/Region "Repair Done & Ready" සහ Site Stock වෙත "Receive to Stock" කරන ආකාරය කියන්න.',
    targetTab: 'service-repairs',
  },
  {
    id: 'grn',
    labelEn: '📦 Add Main Stock (GRN)',
    labelSi: '📦 Main Stock (GRN) දැමීම',
    promptEn: 'How do I add new stock (GRN) to the Central Main Warehouse step by step?',
    promptSi: 'Main Stock එකට අලුතින් බඩු (GRN) ඇතුළත් කරන්නේ කොහොමද? පියවරෙන් පියවර කියන්න.',
    targetTab: 'main-stock',
  },
  {
    id: 'site-transfer',
    labelEn: '📥 Request Branch Stock',
    labelSi: '📥 Branch Stock Request',
    promptEn: 'How do the default "-- Select Request Branch --" guard and 2-Tab Stock Requisitions (Normal Stock vs. Assigned/ALL AREAS Client FOC) work when requesting stock for a Regional or Sub-Site branch?',
    promptSi: 'Stock Requisitions දාද්දී Default "-- Select Request Branch --" තේරීම සහ Normal / Assigned FOC ටැබ් 2න් බඩු Request කරන්නේ කොහොමද?',
    targetTab: 'requests',
  },
  {
    id: 'team-issue',
    labelEn: '👷 Issue to Field Team',
    labelSi: '👷 Team එකට බඩු Issue',
    promptEn: 'How do I issue materials from a Branch Yard to a Field Team?',
    promptSi: 'Branch එකේ තියෙන බඩු වැඩ කරන Field Team එකකට Issue කරන්නේ කොහොමද?',
    targetTab: 'dispatch',
  },
  {
    id: 'returns',
    labelEn: '🔄 Team Returns ("Need to be Repaired" / Good / Damaged)',
    labelSi: '🔄 Team Returns ("Need to be Repaired" / Good / Damaged)',
    promptEn: 'How do Team Returns (Good, "Need to be Repaired" to release team custody into Site Needs Repair queue, and Damaged/Scrap) and Branch Returns (BRM) work?',
    promptSi: 'Team Returns වල Good, "Need to be Repaired" (Team වගකීම ඉවත් කර Site Needs Repair පෝලිමට ගැනීම) සහ Damaged/Scrap Return කරන ආකාරය කියන්න.',
    targetTab: 'returns',
  },
];

const MORE_HELP_TOPICS: QuickPrompt[] = [
  {
    id: 'usage-item-remark-pole-no',
    labelEn: '📍 Daily Material Usage, Wastage & Pole No. / Remarks',
    labelSi: '📍 දෛනික Usage, Wastage සහ Pole No. / Remarks දැමීම',
    promptEn: 'How do I enter per-item Pole Numbers, Span IDs, or Remarks ("Item Remark / Pole No. / Serial") and Wastage Qty in Material Usage / Daily Progress Entry and view or export them in Vouchers, Full Site Reports & Excel?',
    promptSi: 'Material Usage දාද්දී සෑම භාණ්ඩයකටම Pole Numbers / Item Remarks සහ Wastage දාන්නේ කොහොමද? ඒවා Print Vouchers, Full Site Reports සහ Excel වල පෙන්වනවාද?',
    targetTab: 'project-usage',
  },
  {
    id: 'item-lifecycle-summary',
    labelEn: '📊 3-Tier Item Lifecycle Summary & Material/Machinery Filter',
    labelSi: '📊 3-Tier Item Summary & Materials/Machinery Filter',
    promptEn: 'How does the adaptive 3-tier Item Lifecycle Summary flow (Main Central -> Regional -> [Sub-Site ->] Team -> Usage -> Total Balance) work in Central Stock & Site Branch Stock?',
    promptSi: 'Central Stock හා Site Branch Stock හි 3-tier Item Summary flow පිළිවෙළ (Main Central -> Regional -> [Sub-Site ->] Team -> Usage -> Total Balance) බලලා Print කරන්නේ කොහොමද?',
    targetTab: 'main-stock',
  },
  {
    id: 'issue-to-sub-sites-tab',
    labelEn: '🌿 Dedicated "Issue to Sub-Sites" Tab & Direct Redirect',
    labelSi: '🌿 වෙනම "Issue to Sub-Sites" ටැබ් එක සහ Direct Redirect',
    promptEn: 'How do the dedicated "Issue to Sub-Sites" sidebar tab (under Site Branch Stock) and clicking "Issue Stock to Sub-Site" inside Site Branch Stock to redirect straight there work?',
    promptSi: 'Site Branch Stock ට යටින් ඇති වෙනම "Issue to Sub-Sites" ටැබ් එකෙන් Regional සිට Sub-Site වලට බඩු නිකුත් කරන්නේ සහ Site Branch Stock එකෙන් කෙලින්ම එතැනට Redirect වෙන්නේ කොහොමද?',
    targetTab: 'issue-sub-sites',
  },
  {
    id: 'sub-site-hierarchy',
    labelEn: '🏢 Sub-Site Locks & "Damaged Returns" Quarantine Tab',
    labelSi: '🏢 Sub-Site Lock සහ "Damaged Returns" ටැබ් එක',
    promptEn: 'How do the 3-tier Sub-Site Stock/FOC deletion & parent-switch lock, upstream BRM routing, and the "Damaged Returns" quarantine tab inside Site Branch Stock work?',
    promptSi: 'Sub-Site එකකට බඩු/FOC දුන් පසු Delete හා Parent මාරු කිරීම Lock වීම සහ Site Branch Stock ඇතුළත "Damaged Returns" ටැබ් එකෙන් Damaged බඩු ආපසු යවන්නේ කොහොමද?',
    targetTab: 'site-stock',
  },
  {
    id: 'main-sub-projects-foc',
    labelEn: '🎁 5-Stage Client Free Stock (FOC) Reconciliation & ALL AREAS',
    labelSi: '🎁 පියවර 5 Client Free Stock (FOC) සහ ALL AREAS',
    promptEn: 'How do the 5-Stage Client FOC Reconciliation Flow (Central -> Site -> Team -> Usage/Wastage -> Completion Returnable Balance), Sub-Project & Full Project Reports, Central FOC tags in Site Stock, and ALL AREAS branch projects work?',
    promptSi: 'පියවර 5 Client Free Stock (FOC) Reconciliation Flow (Central -> Site -> Team -> Usage/Wastage -> Returnable Balance), Main/Sub-Project Reports, Site Stock හි Central FOC Badge සහ ALL AREAS විකල්පය වැඩ කරන්නේ කොහොමද?',
    targetTab: 'client-free-stock',
  },
  {
    id: 'new-connection-foc-hierarchy',
    labelEn: '🔌 Main Project -> Under New Connections FOC Flow',
    labelSi: '🔌 Main Project -> Under New Connections FOC ක්‍රමය',
    promptEn: 'How does the Main Project -> Under New Connections structure work across Telecom, Water, Electrical, and Solar sections, and why does the FOC dropdown filter by active section?',
    promptSi: 'Telecom, Water, Electrical, Solar New Connections සඳහා Main Project -> Under New Connections ක්‍රමය සහ අදාළ Section එකට FOC ලැබුණු Main Projects පමණක් Filter වී පෙන්වන ආකාරය කියන්න.',
    targetTab: 'project-usage',
  },
  {
    id: 'wastage-full-site-report',
    labelEn: '📑 Full Report for This Site (Project) & Wastage Totals',
    labelSi: '📑 Full Site (Project) Report සහ Wastage එකතුව',
    promptEn: 'How do I enter Wastage Qty & Pole No. / Item Remarks and print or export the Full Report for This Site (Project) showing Team-by-Team Totals and the Full Grand Total?',
    promptSi: 'Wastage Qty සහ Pole No. / Remark ඇතුළත් කරලා Usage Vouchers History වලින් Teams වෙන වෙනම සහ Full Grand Total පෙන්වන Full Report for This Site (Project) ගන්නේ කොහොමද?',
    targetTab: 'project-usage',
  },
  {
    id: 'team-project-section-isolation',
    labelEn: '🧰 Team Project Section Assignment & 0 In-Hand Balance Lock',
    labelSi: '🧰 Team Project Section අනිවාර්ය කිරීම සහ 0 Balance Lock',
    promptEn: 'How do mandatory Project Section assignment on Field Teams, registering separate multi-section names ("Alex NC Team 1" / "Alex Civil Team 1"), the 0 In-Hand Stock lock on changing sections, and strict Usage team filtering work?',
    promptSi: 'Team register කරද්දී Project Section අනිවාර්ය කිරීම, "Alex NC Team 1" / "Alex Civil Team 1" ලෙස වෙනම නම් දැමීම, In-Hand 0 කළ පසු Section මාරු කිරීම සහ Material Usage හි Teams Filter වීම වැඩ කරන්නේ කොහොමද?',
    targetTab: 'teams',
  },
  {
    id: 'team-site-transfer-stock-to-return',
    labelEn: '🔁 Team Site Transfers, View-Only Access & Stock to Return',
    labelSi: '🔁 Team Site Transfers, View-Only සහ Stock to Return',
    promptEn: 'How do View-Only Teams access for non-Main-Admin staff, Own-Site Team Transfers with officer responsibility in Team History, and Site-Separated Team In-Hand Stock ("Stock to Return") work?',
    promptSi: 'Main Admin හැර අනිත් Users ලට Teams View-Only වීම, තම Site එකේ Team Transfer පමණක් කර Team History හි වගකීම සටහන් වීම සහ "Stock to Return - [Site Name]" වැඩ කරන්නේ කොහොමද?',
    targetTab: 'team-stock',
  },
  {
    id: 'setup',
    labelEn: '⚙️ Master Registrations (Sites, Custom Supervisor Auto-User, Items)',
    labelSi: '⚙️ Master Registrations (Sites, Custom Supervisor User & Items)',
    promptEn: 'How do I register Sites (with automatic Branch Admin user creation for Custom Supervisors), Items (11 Contracting Categories + Add New Category), Field Teams, and Clients in Master Registrations?',
    promptSi: 'Master Registrations හි Sites (Custom Supervisor දුන් විට ස්වයංක්‍රීයව User Account එක සෑදීම ඇතුළුව), Items (කර්මාන්ත 11), Teams සහ Clients Register කරන්නේ කොහොමද?',
    targetTab: 'registrations',
  },
  {
    id: 'telecom-new-connection-nc',
    labelEn: '🌐 11 Contracting Section Templates & "+ Add Field"',
    labelSi: '🌐 කර්මාන්ත 11 Section Templates සහ "+ Add Field"',
    promptEn: 'How do the 11 uniform Industry Section Templates (Telecom, Water, Electric, Solar, Joinery, Ceilings, Landscaping, Aluminum, HVAC, CCTV/Fire, Civil/Road) and "+ Add Field" work for registration and 3-step Daily Progress?',
    promptSi: 'Telecom, Water, Electric, Solar ඇතුළු කර්මාන්ත 11ක Section Templates load කරලා "+ Add Field" මගින් අලුත් fields දාලා Register සහ 1-2-3 Daily Progress කරන්නේ කොහොමද?',
    targetTab: 'projects',
  },
  {
    id: 'roles',
    labelEn: '🔐 User Roles, Permissions & Custom Supervisor Editing',
    labelSi: '🔐 User Roles, Permissions සහ Custom Supervisor විස්තර Edit',
    promptEn: 'Based on my current logged-in User Role, what actions and modules can I access, and how does Custom Supervisor auto-user creation work?',
    promptSi: 'මම දැනට ලොග් වෙලා ඉන්න User Role එක අනුව මට කරන්න පුළුවන් වැඩ මොනවද සහ Custom Supervisor ලෙස හැදෙන User Edit කරන්නේ කොහොමද?',
    targetTab: 'manage-users',
  },
  {
    id: 'user-site-history-multi-currency',
    labelEn: '📅 User Site History (Start/End Dates) & Multi-Currency Billing',
    labelSi: '📅 User Site History (Start/End Dates) සහ මුදල් ඒකක 6 Billing',
    promptEn: 'How do User/Supervisor Site Assignment History (Previous Sites, Start & End Dates) and Multi-Currency Subscriptions (LKR, USD, EUR, GBP, AUD, SGD with real-time FX rates) work?',
    promptSi: 'User හෝ Supervisor කෙනෙක් වෙන Site එකකට Assign කරද්දී Previous Sites/Start/End Dates History සහ LKR ඇතුළු මුදල් ඒකක 6 Real-Time FX වලින් ගෙවන්නේ කොහොමද?',
    targetTab: 'manage-users',
  },
  {
    id: 'off-digital-signature-hand-sign',
    labelEn: '✍️ "Off Digital Signature" & 10 Eye-Calm Glass Tone Themes',
    labelSi: '✍️ "Off Digital Signature" සහ Glass Tone Theme 10',
    promptEn: 'How do I enable "Off Digital Signature" to leave blank pen-signing spaces on reports/vouchers, and how do I switch across the 10 eye-calm Glass Tone themes (Sapphire & Gold, Midnight Obsidian, Forest Moss, Velvet Plum, Dark Espresso)?',
    promptSi: 'Reports සහ Vouchers print කරද්දී පෑනෙන් අත්සන් (Hand Sign) තැබීමට "Off Digital Signature" දාන්නේ කොහොමද? ඒ වගේම ඇසට පහසු Glass Tone Theme 10 මාරු කරන්නේ කොහොමද?',
    targetTab: 'templates',
  },
  {
    id: 'format-signers-digital-signatures',
    labelEn: '✒️ ISO Format Settings, Signers & Digital Signatures',
    labelSi: '✒️ ISO Format Settings, Signers සහ Digital Signatures සැකසීම',
    promptEn: 'How do I configure ISO 9001:2015 Format Settings, Auto Tenant Header, Signers (Prepared/Approved/Reviewed), Digital Signatures (draw/upload), and "Off Digital Signature (Default for Printing)" in Document Templates?',
    promptSi: 'Document Templates වල ISO Format Settings, Auto Tenant Header, Signers (අත්සන් කරන නිලධාරීන්ගේ නම්/තනතුරු), Digital Signatures සහ "Off Digital Signature (Default for Printing)" සකස් කරගන්නේ කොහොමද?',
    targetTab: 'templates',
  },
];

const MODULE_LABELS: Record<string, { en: string; si: string }> = {
  dashboard: { en: 'Open Dashboard', si: 'Dashboard වෙත යන්න' },
  'main-stock': { en: 'Open Main Central Stock', si: 'Main Central Stock වෙත යන්න' },
  'client-free-stock': { en: 'Open Client Free Stock (FOC)', si: 'Client Free Stock වෙත යන්න' },
  'client-foc-balance': { en: 'Open Client FOC Balance & SLT Format', si: 'Client FOC Balance & SLT Format වෙත යන්න' },
  procurement: { en: 'Open Supplier Orders (PO)', si: 'Supplier Orders (PO) වෙත යන්න' },
  requests: { en: 'Open Stock Requisitions', si: 'Stock Requisitions වෙත යන්න' },
  'site-stock': { en: 'Open Site Branch Stock', si: 'Site Branch Stock වෙත යන්න' },
  'issue-sub-sites': { en: 'Open Issue to Sub-Sites', si: 'Issue to Sub-Sites වෙත යන්න' },
  dispatch: { en: 'Open Issue to Teams', si: 'Issue to Teams වෙත යන්න' },
  'team-stock': { en: 'Open Team In-Hand Stock', si: 'Team In-Hand Stock වෙත යන්න' },
  projects: { en: 'Open Project & New Section Registry', si: 'Project & New Section Registry වෙත යන්න' },
  'project-usage': { en: 'Open Material Usage / Daily Progress Entry', si: 'Material Usage / Daily Progress Entry වෙත යන්න' },
  returns: { en: 'Open Team Returns', si: 'Team Returns වෙත යන්න' },
  'branch-returns': { en: 'Open Branch Returns', si: 'Branch Returns වෙත යන්න' },
  registrations: { en: 'Open Master Registrations', si: 'Master Registrations වෙත යන්න' },
  items: { en: 'Open Item Catalog', si: 'Item Catalog වෙත යන්න' },
  machinery: { en: 'Open Machinery & Equipment', si: 'Machinery & Equipment වෙත යන්න' },
  'service-repairs': { en: 'Open Service & Repairs Tracker', si: 'Service & Repairs වෙත යන්න' },
  'manage-users': { en: 'Open User Management', si: 'User Management වෙත යන්න' },
  teams: { en: 'Open Teams Registration', si: 'Teams Registration වෙත යන්න' },
  'branch-directory': { en: 'Open Branch Staff & Teams', si: 'Branch Staff & Teams වෙත යන්න' },
  templates: { en: 'Open Document Templates', si: 'Document Templates වෙත යන්න' },
  'recycle-bin': { en: 'Open Recycle Bin', si: 'Recycle Bin වෙත යන්න' },
};

const getWelcomeMessage = (lang: 'en' | 'si'): ChatMessage => ({
  id: `welcome-${lang}`,
  role: 'model',
  text:
    lang === 'en'
      ? 'Welcome to **Chat System Support**! 👋\n\nI can guide you step-by-step through all **ApexStox** features & latest updates:\n• **Client FOC Balance & SLT Reconciliation Format (5-Sheet Annex 1):** Default 5-sheet Annex 1 Excel export (**Store Location**, **Physical Stock**, **WIP-PAT pending**, **PAT Completed (Invoice HQ Submission Pending)**, **Summary** with live Deviation & SUMIF formulas), **4-Step FOC Stage Stepper** (FOC-triggered only, strict no-downgrade & non-FOC isolation), **Pre-Export Review Gate**, and **4-Day Overdue Stage Reminders**\n• **5-Stage Service / Repair & Priority Queue:** Team-held items must first return to Site with **"Need to be Repaired"**, follow **Sub-Site -> Regional Approval**, require Head Office or Region sign-off for **"Repair Done & Ready to Release Back"**, and then **"Receive to Stock"** into Site Stock only\n• **Machinery / Tools / Vehicles & Printed Serial Numbers:** Register generic models -> Bulk PO -> 1-by-1 Serial Entry at **GRN Receiving**, with exact **Serial Numbers** printed automatically on Site & Team Issue Vouchers\n• **Industry-Locked Clients (SLT-Mobitel, Dialog Axiata, Hutch, Custom), Dedicated "Issue to Sub-Sites" Tab, Per-Item Pole No./Remarks, Cloud-Protected Backups & "Off Digital Signature".**\n\nSelect a quick topic above or type your question below!'
      : 'ආයුබෝවන්! **Chat System Support (සිංහල අංශය)** වෙත සාදරයෙන් පිළිගනිමු! 👋\n\n**ApexStox** පද්ධතියේ සියලුම විශේෂාංග සහ නවතම යාවත්කාලීන ගැන **සිංහලෙන් හෝ Singlish වලින්** මගෙන් අහන්න:\n• **Client FOC Balance & SLT Reconciliation Format (පිටු 5 Annex 1):** Default පිටු 5 Annex 1 Excel Export (**Store Location**, **Physical Stock**, **WIP-PAT pending**, **PAT Completed (Invoice HQ Submission Pending)**, **Summary** සජීවී Deviation & SUMIF සූත්‍ර), **පියවර 4 FOC අදියර (Stage Stepper)** (FOC ඇති Projects සඳහා පමණි), **Pre-Export පරීක්ෂාව** සහ **දින 4+ ප්‍රමාද මතක් කිරීම්**\n• **පියවර 5 Service / Repair & Priority Queue:** Team අත ඇති භාණ්ඩ මුලින් **"Need to be Repaired"** ලෙස Site එකට Return කර, **Sub-Site -> Regional Approval** හරහා යවා, Head Office/Region විසින් **"Repair Done & Ready"** කළ පසු පමණක් Site Stock වෙත **"Receive to Stock"** කිරීම\n• **Machinery / Tools / Vehicles & වවුචර්වල Serial Numbers:** GRN භාරගැනීමේදී 1-by-1 Serials ඇතුළත් කිරීම සහ Site / Team Print වවුචර්වල **Serial Numbers** ස්වයංක්‍රීයව පෙන්වීම\n• **Industry-Locked Clients (SLT-Mobitel, Dialog Axiata, Hutch, Custom), වෙනම "Issue to Sub-Sites" ටැබ්, Cloud Backups සහ "Off Digital Signature".**\n\nඉහත ඇති බටන් එකක් තෝරන්න හෝ ඔබගේ ගැටලුව පහතින් ටයිප් කරන්න!',
  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
});

export const AiSupportChatWidget: React.FC<{ currentTab?: string }> = ({ currentTab = 'dashboard' }) => {
  const { currentUser, sites, items, teams, projects, activeProjectTypes, getMainWarehouseStock, pendingRequestsCount } = useStock();
  const [isOpen, setIsOpen] = useState(false);
  // Strictly default to 'en' (English) so Start Chat has zero Sinhala anywhere
  const [language, setLanguage] = useState<'en' | 'si'>('en');
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showAllTopics, setShowAllTopics] = useState(true);

  // Separate message histories for English Section and Sinhala Section
  const [messagesByLang, setMessagesByLang] = useState<{
    en: ChatMessage[];
    si: ChatMessage[];
  }>(() => ({
    en: [getWelcomeMessage('en')],
    si: [getWelcomeMessage('si')],
  }));

  const currentMessages = messagesByLang[language];

  const clientId = useMemo(() => {
    try {
      const existing = sessionStorage.getItem('apex_support_client_id');
      if (existing) return existing;
      const generated = `cli-${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem('apex_support_client_id', generated);
      return generated;
    } catch {
      return 'cli-default';
    }
  }, []);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (currentMessages.length > 1 || isLoading) {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [currentMessages, isLoading, isOpen, language]);

  const activeBranchName = useMemo(() => {
    if (!currentUser?.siteId) return 'All Branches (Central HQ)';
    const found = sites.find((s) => s.id === currentUser.siteId);
    return found ? found.name : 'Assigned Branch';
  }, [currentUser, sites]);

  const workspaceContext: SupportWorkspaceContext = useMemo(() => {
    const activeItems = items.filter((i) => !i.isDeleted);
    const activeSites = sites.filter((s) => !s.isDeleted);
    const activeTeams = teams.filter((t) => !t.isDeleted);
    const activeProjects = projects.filter((p) => !p.isDeleted);

    const lowStockItems = activeItems.filter((item) => {
      const stockInfo = getMainWarehouseStock(item.id);
      return stockInfo.isLowStock;
    });

    return {
      userName: currentUser?.fullName || currentUser?.username || 'User',
      userRole: currentUser?.role || 'Staff',
      currentTab,
      branchName: activeBranchName,
      language,
      activeItemsCount: activeItems.length,
      lowStockItemsCount: lowStockItems.length,
      lowStockItemNames: lowStockItems.map((i) => i.itemName),
      activeSitesCount: activeSites.length,
      siteNames: activeSites.map((s) => s.name),
      activeTeamsCount: activeTeams.length,
      teamNames: activeTeams.map((t) => t.teamName),
      activeProjectsCount: activeProjects.length,
      activeProjectSectionsCount: activeProjectTypes.length,
      projectSectionNames: activeProjectTypes.map((pt) => pt.name),
      pendingRequestsCount,
    };
  }, [items, sites, teams, projects, activeProjectTypes, getMainWarehouseStock, currentUser, currentTab, activeBranchName, language, pendingRequestsCount]);

  const handleNavigate = (tabId: string) => {
    window.dispatchEvent(new CustomEvent('app-navigate', { detail: tabId }));
  };

  const appendMessage = (lang: 'en' | 'si', msg: ChatMessage) => {
    setMessagesByLang((prev) => ({
      ...prev,
      [lang]: [...prev[lang], msg],
    }));
  };

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isLoading) return;

    const targetLang = language;
    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    appendMessage(targetLang, userMsg);
    setInput('');
    setIsLoading(true);
    setShowAllTopics(false);

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    try {
      const historyPayload = messagesByLang[targetLang]
        .filter((m) => !m.id.startsWith('welcome-'))
        .slice(-6)
        .map((m) => ({ role: m.role, text: m.text }));

      const authToken = getApiSessionToken() || (await getCurrentFirebaseIdToken());
      const response = await fetch('/api/support-chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        signal: controller.signal,
        body: JSON.stringify({
          message: trimmed,
          history: historyPayload,
          clientId,
          context: workspaceContext,
        }),
      });

      clearTimeout(timeoutId);

      const contentType = response.headers.get('content-type') || '';
      if (response.ok && contentType.includes('application/json')) {
        const data = await response.json();
        if (data && typeof data.reply === 'string' && data.reply.trim()) {
          const botMsg: ChatMessage = {
            id: `bot-${Date.now()}`,
            role: 'model',
            text: data.reply.trim(),
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            suggestedTab: data.suggestedTab,
          };
          appendMessage(targetLang, botMsg);
          return;
        }
      }

      // If server returned non-JSON (e.g. static deployment) or empty, use instant client-side System Expert Engine
      const localResult = resolveSmartSystemSupportAnswer(trimmed, {
        ...workspaceContext,
        language: targetLang,
      });
      appendMessage(targetLang, {
        id: `bot-local-${Date.now()}`,
        role: 'model',
        text: localResult.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestedTab: localResult.suggestedTab,
      });
    } catch {
      clearTimeout(timeoutId);
      // Instant client-side System Expert Engine ensures every question is answered accurately without failing
      const localResult = resolveSmartSystemSupportAnswer(trimmed, {
        ...workspaceContext,
        language: targetLang,
      });
      appendMessage(targetLang, {
        id: `bot-fallback-${Date.now()}`,
        role: 'model',
        text: localResult.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestedTab: localResult.suggestedTab,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetChat = () => {
    setMessagesByLang((prev) => ({
      ...prev,
      [language]: [getWelcomeMessage(language)],
    }));
    setShowAllTopics(true);
  };

  const renderFormattedText = (raw: string) => {
    return raw.split('\n').map((line, lineIdx) => {
      const parts = line.split(/(\*\*.*?\*\*)/g);
      return (
        <div key={lineIdx} className={line.trim() === '' ? 'h-2' : 'leading-relaxed'}>
          {parts.map((part, partIdx) => {
            if (part.startsWith('**') && part.endsWith('**')) {
              return (
                <strong key={partIdx} className="font-extrabold">
                  {part.slice(2, -2)}
                </strong>
              );
            }
            return <span key={partIdx}>{part}</span>;
          })}
        </div>
      );
    });
  };

  return (
    <div className="no-print">
      {/* Floating Widget Launcher Button - 100% English ("Chat System Support") */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-full bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-500 hover:to-teal-600 text-white font-extrabold text-xs shadow-[0_12px_30px_-6px_rgba(16,185,129,0.55)] border border-emerald-400/50 transition-all duration-200 hover:scale-105 cursor-pointer group"
          title="Open Chat System Support"
        >
          <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-white/20">
            <MessageSquareText className="w-3.5 h-3.5 text-white" />
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-300 ring-2 ring-emerald-700" />
          </span>
          <div className="text-left">
            <div className="leading-none text-[11px] font-black tracking-tight">Chat System Support</div>
            <div className="text-[9px] font-medium text-emerald-100 mt-0.5">Online Help Assistant</div>
          </div>
        </button>
      )}

      {/* Chat Support Window */}
      {isOpen && (
        <div className="fixed bottom-20 lg:bottom-6 right-3 sm:right-6 z-50 w-[calc(100vw-24px)] sm:w-[420px] max-h-[80vh] sm:max-h-[640px] flex flex-col rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200/90 dark:border-slate-700/90 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.35)] overflow-hidden">
          {/* Top Header */}
          <div className="px-4 py-3.5 bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-md shadow-emerald-500/25 shrink-0">
                <MessageSquareText className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="font-extrabold text-xs sm:text-sm tracking-tight truncate">
                    Chat System Support
                  </h3>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                    <CheckCircle2 className="w-2.5 h-2.5" />
                    Online
                  </span>
                </div>
                <p className="text-[10px] text-slate-300 truncate">
                  {language === 'en'
                    ? 'Ask any question about using the system'
                    : 'සිස්ටම් එක ගැන ඕනෑම ගැටලුවක් අහන්න'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Language Section Tabs: English (Default) | Sinhala */}
              <div className="flex items-center bg-white/10 p-0.5 rounded-xl border border-white/15">
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition cursor-pointer ${
                    language === 'en'
                      ? 'bg-emerald-500 text-white shadow-2xs'
                      : 'text-slate-300 hover:text-white'
                  }`}
                  title="English Instructions & Support"
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('si')}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition cursor-pointer ${
                    language === 'si'
                      ? 'bg-emerald-500 text-white shadow-2xs'
                      : 'text-slate-300 hover:text-white'
                  }`}
                  title="Sinhala Instructions & Support"
                >
                  {language === 'si' ? 'සිංහල' : 'Sinhala'}
                </button>
              </div>

              {/* Reset Chat */}
              <button
                type="button"
                onClick={handleResetChat}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition cursor-pointer"
                title="Reset Conversation"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              {/* Minimize */}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-rose-500/80 text-slate-300 hover:text-white transition cursor-pointer"
                title="Minimize Chat System Support"
              >
                <Minimize2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Quick Help Strip: Essential User Tasks Only (Wrapped, No Horizontal Scroll) */}
          <div className="px-3 py-2 bg-slate-50/95 dark:bg-slate-800/80 border-b border-slate-200/70 dark:border-slate-800 shrink-0 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <HelpCircle className="w-3 h-3 text-emerald-600" />
                <span>{language === 'en' ? 'Quick Help (Essentials)' : 'ඉක්මන් උදව් (අත්‍යවශ්‍ය)'}</span>
              </span>
              <button
                type="button"
                onClick={() => setShowAllTopics((prev) => !prev)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition cursor-pointer"
              >
                <span>
                  {language === 'en'
                    ? showAllTopics
                      ? `Hide More Topics`
                      : `All Topics (${MORE_HELP_TOPICS.length})`
                    : showAllTopics
                    ? `වැඩි විස්තර සඟවන්න`
                    : `සියලු මාතෘකා (${MORE_HELP_TOPICS.length})`}
                </span>
                {showAllTopics ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {ESSENTIAL_QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp.id}
                  type="button"
                  disabled={isLoading}
                  onClick={() => sendMessage(language === 'en' ? qp.promptEn : qp.promptSi)}
                  className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-300 border border-slate-200/90 dark:border-slate-700 text-[10.5px] font-semibold text-left leading-tight transition shadow-2xs cursor-pointer disabled:opacity-50 truncate"
                  title={language === 'en' ? qp.labelEn : qp.labelSi}
                >
                  {language === 'en' ? qp.labelEn : qp.labelSi}
                </button>
              ))}
            </div>
          </div>

          {/* Messages Scroll Area */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-gradient-to-b from-slate-50/50 to-white dark:from-slate-900 dark:to-slate-900/95 min-h-[260px] max-h-[400px]">
            {currentMessages.map((msg) => {
              const isUser = msg.role === 'user';
              const navInfo = msg.suggestedTab ? MODULE_LABELS[msg.suggestedTab] : undefined;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs shadow-2xs ${
                      isUser
                        ? 'bg-emerald-600 text-white rounded-br-xs'
                        : 'bg-slate-100/95 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700 rounded-bl-xs'
                    }`}
                  >
                    {renderFormattedText(msg.text)}

                    {/* Direct Module Jump Action Button */}
                    {!isUser && msg.suggestedTab && navInfo && msg.suggestedTab !== currentTab && (
                      <div className="mt-2.5 pt-2 border-t border-slate-200/80 dark:border-slate-700">
                        <button
                          type="button"
                          onClick={() => handleNavigate(msg.suggestedTab!)}
                          className="w-full px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] flex items-center justify-center gap-1.5 transition shadow-2xs cursor-pointer"
                        >
                          <span>{language === 'en' ? navInfo.en : navInfo.si}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <span className="text-[9px] text-slate-400 mt-1 px-1">{msg.timestamp}</span>
                </div>
              );
            })}

            {/* Vertical List of Remaining Detailed System Topics Inside the Chat Box */}
            {showAllTopics && (
              <div className="rounded-2xl border border-slate-200/90 dark:border-slate-700/80 bg-white/95 dark:bg-slate-800/70 p-3 space-y-2 shadow-2xs">
                <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-100 dark:border-slate-700/70">
                  <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
                    {language === 'en'
                      ? 'All System Help Topics & Guides'
                      : 'පද්ධතියේ සියලුම මාතෘකා සහ උපදෙස්'}
                  </span>
                  <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    {MORE_HELP_TOPICS.length}
                  </span>
                </div>
                <div className="flex flex-col gap-1.5">
                  {MORE_HELP_TOPICS.map((qp) => (
                    <button
                      key={qp.id}
                      type="button"
                      disabled={isLoading}
                      onClick={() => sendMessage(language === 'en' ? qp.promptEn : qp.promptSi)}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50/90 dark:bg-slate-900/80 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 text-slate-700 dark:text-slate-200 hover:text-emerald-800 dark:hover:text-emerald-300 border border-slate-200/80 dark:border-slate-700/80 text-[11px] font-semibold text-left leading-snug transition cursor-pointer disabled:opacity-50"
                    >
                      <span>{language === 'en' ? qp.labelEn : qp.labelSi}</span>
                      <ArrowRight className="w-3 h-3 shrink-0 text-slate-400" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isLoading && (
              <div className="flex items-start gap-2">
                <div className="bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl rounded-bl-xs px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 text-emerald-600 animate-spin" />
                  <span>
                    {language === 'en'
                      ? 'Preparing step-by-step answer...'
                      : 'පිළිතුර සකසමින් පවතී...'}
                  </span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Box */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200/80 dark:border-slate-800 flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                language === 'en'
                  ? 'Ask how to do anything in the system...'
                  : 'සිංහලෙන් හෝ Singlish වලින් ඔබගේ ගැටලුව අහන්න...'
              }
              disabled={isLoading}
              className="flex-1 px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/15 transition"
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className="p-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 text-white disabled:text-slate-400 transition shadow-xs cursor-pointer disabled:cursor-not-allowed shrink-0"
              title="Send Question"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
