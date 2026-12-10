import React, { useState, useEffect } from 'react';
import jsPDF from 'jspdf';
import {
  ArrowLeft,
  Download,
  BookOpen,
  Boxes,
  Building2,
  Users2,
  Send,
  Truck,
  Gift,
  FolderKanban,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Search,
  RotateCcw,
  FileText,
  HardHat,
  Layers,
  UserCheck,
  Lock,
  Award,
  Globe,
  Wrench,
} from 'lucide-react';
import { printHtmlElement } from '../../utils/printUtils';
import { useStock } from '../../context/StockContext';
import { computePlatformPricingMetrics } from '../../types';

interface SystemUserGuideViewProps {
  onBackToOverview: () => void;
  onOpenSignup?: () => void;
  onOpenLogin?: () => void;
  initialLanguage?: GuideLanguage;
  isInsideWorkspaceModal?: boolean;
}

type GuideLanguage = 'en' | 'si';
type GuideCategory = 'setup' | 'inbound' | 'operations' | 'reports';

interface GuideChapter {
  id: string;
  number: string;
  category: GuideCategory;
  roleBadge: string;
  screenPath: string;
  title: string;
  summary: string;
  icon: React.ElementType;
  steps: Array<{
    stepTitle: string;
    detail: string;
  }>;
  keyRules: string[];
}

interface FormatSlotGuide {
  code: string;
  title: string;
  affectsTo: string[];
}

interface RolePermissionGuide {
  role: string;
  scope: string;
  canDo: string[];
  cannotDo: string[];
}

// ==================== ENGLISH OPERATIONAL USER GUIDE (12 CLEAR CHAPTERS) ====================
const GUIDE_CHAPTERS_EN: GuideChapter[] = [
  {
    id: 'ch-01',
    number: 'Chapter 01',
    category: 'setup',
    roleBadge: 'Main Admin Only',
    screenPath: 'Master Registrations · Item Catalog · Plant & Equipment',
    title: 'Register Master Items (Materials vs. Machinery, Tools & Vehicles), Suppliers & Clients',
    summary:
      'Start here before moving any stock. Register generic Item/Model master data only (with optional SLT / Client Item Code mapping) — never enter Serial Numbers in the Item Catalog. Serialized tracking is controlled by a simple toggle and captured later during Inbound / GRN receiving.',
    icon: Boxes,
    steps: [
      {
        stepTitle: '1. Register Consumable Materials vs. Machinery, Tools & Vehicles (NO Serials Here)',
        detail:
          'Open "Master Registrations -> Add Items" (or bulk upload via Excel/CSV in "Item Catalog"). Select either Consumable Material OR "Machinery / Tools / Vehicles", enter ONLY the generic Model/Item details (Item Name, Auto Code, optional SLT Stores Item Code / Client ERP Code for official reconciliation sheets, Category or "+ Add New Category...", Unit, Unit Price, Low Stock Threshold, optional Photo <200KB & Barcode). Do NOT enter Serial Numbers here — the "Serialized Asset Tracking (isSerialized)" toggle automatically defaults to ON for Machinery, Tools, and Vehicles (and OFF for bulk consumables).',
      },
      {
        stepTitle: '2. Add Suppliers & Industry-Locked Clients (Sri Lanka Presets + Custom)',
        detail:
          'Register approved Suppliers with contact details and Payment Terms (e.g., Net 30, Cash on Delivery) for Purchase Orders. Under "New Client Register", select a built-in client preset (e.g., "SLT-Mobitel" listed first, "Dialog Axiata", "Hutch") or choose "Custom" to enter another client. Selecting a preset automatically locks the Client Name field against accidental changes (editable only for Custom clients), and the Client Industry Category automatically locks to your company\'s registered industry so Free Stock (FOC) always matches your sector cleanly.',
      },
    ],
    keyRules: [
      'NO Serial Numbers in Item Catalog: Always register Machinery, Tools, and Vehicles as generic models with Serialized Tracking ON — individual unit Serial Numbers / Asset IDs are entered 1-by-1 strictly during Inbound / GRN Receiving.',
      'Client Name & Industry Lock: Built-in Client presets lock the Client Name field (only Custom clients can edit it), and Client Industry automatically locks to your workspace\'s registered industry.',
      'Only Head Office (Main Admin) can add, edit, or delete Master Items, Suppliers, and Clients; Item codes generate automatically in sequence (ITM-0001 / MCH-0001).',
    ],
  },
  {
    id: 'ch-02',
    number: 'Chapter 02',
    category: 'setup',
    roleBadge: 'Main Admin Only',
    screenPath: 'Master Registrations -> Add Site Branches',
    title: 'Set Up Central Warehouse, Regional Branches & Sub-Sites',
    summary:
      'Build your 2-tier (HQ -> Site) or 3-tier (HQ -> Regional Site -> Sub-Site) branch structure before dispatching stock.',
    icon: Building2,
    steps: [
      {
        stepTitle: '1. Create Regional Site Branches',
        detail:
          'Go to "Master Registrations -> Add Site Branches". Your Central Main Warehouse is created automatically. Add each Regional Site Yard with its branch name, location, and assigned supervisor.',
      },
      {
        stepTitle: '2. Add Optional Sub-Site Branches Under a Regional Site',
        detail:
          'If a regional yard supplies smaller local depots, create them as Sub-Site Branches and link them to their Parent Regional Branch. Sub-Sites follow strict 3-tier routing: stock requests automatically lock to their Parent Regional Branch (Central HQ is hidden), and returns flow back to the Parent Regional Branch so regional reports never break.',
      },
    ],
    keyRules: [
      'Protection Lock: Once a Sub-Site receives stock, Client FOC, or team issues, it cannot be deleted or moved to a different Parent Branch.',
      'Strict 3-Tier Routing: Sub-Sites can only request stock from their assigned Parent Regional Branch—never directly from Central HQ.',
    ],
  },
  {
    id: 'ch-03',
    number: 'Chapter 03',
    category: 'setup',
    roleBadge: 'Main Admin & Branch Staff',
    screenPath: 'Project & New Section Registry / Project Registry',
    title: 'Create Project Sections & Register Projects',
    summary:
      'Organize work by industry section (Telecom, Water, Electrical, Solar, Civil, etc.) and bind every project to a Site Branch or ALL AREAS.',
    icon: FolderKanban,
    steps: [
      {
        stepTitle: '1. Main Admin Sets Up Project Sections & Main Projects',
        detail:
          'Only Main Admin creates, edits, or deletes Project Sections (using built-in industry templates or custom fields) and registers parent "Main Projects" that hold shared Client FOC pools.',
      },
      {
        stepTitle: '2. Register a Project Inside an Existing Section',
        detail:
          'Click "Register Project", choose the target Section first ("-- Select Section --"), then fill in the Project Name, Client, and assigned Site Branch (or "ALL AREAS" for island-wide contracts). Branch Admins and authorized staff can register projects inside existing sections without altering section settings.',
      },
    ],
    keyRules: [
      'Only Main Admin can create, modify, or delete Project Sections and Main Projects.',
      'Staff users can register new Projects into existing sections for their assigned branch.',
    ],
  },
  {
    id: 'ch-04',
    number: 'Chapter 04',
    category: 'setup',
    roleBadge: 'Main Admin Only',
    screenPath: 'Master Registrations · User Management',
    title: 'Register Field Teams & Staff User Accounts',
    summary:
      'Assign every field crew to a Project Section and create branch-locked login accounts for storekeepers, supervisors, and admins.',
    icon: UserCheck,
    steps: [
      {
        stepTitle: '1. Register Field Working Teams (Mandatory Project Section)',
        detail:
          'Head Office creates Field Teams under "Master Registrations -> Add Field Working Teams" and selects both the Site Branch and the Team\'s Project Section (e.g., New Connection, Cable, Civil, Water, Electrical, Solar). If one crew works in two sections, register them separately with distinct names (e.g., "Team A - NC" and "Team A - Civil").',
      },
      {
        stepTitle: '2. Create Staff Logins & Track Site Assignment History',
        detail:
          'Open "User Management" to create accounts ("Super Admin Central", "All Site Branch Admin", "Branch Admin", or "Branch System User") and lock each officer to their assigned branch(es). Whenever a user or supervisor is reassigned to a new branch, their Previous Sites, Start Dates, and End Dates are logged automatically.',
      },
    ],
    keyRules: [
      'Staff users see Field Teams as View-Only and cannot create, rename, or delete teams.',
      'Once stock is issued to a Team, it cannot be deleted or renamed. Its Section can only be changed when Team In-Hand balance is 0.',
    ],
  },
  {
    id: 'ch-05',
    number: 'Chapter 05',
    category: 'inbound',
    roleBadge: 'Main Admin Only',
    screenPath: 'Supplier Orders (PO) · Main Central Stock (GRN) · Client Free Stock (FOC)',
    title: 'Purchase Orders (Bulk PO), 1-by-1 Serialized GRN Receiving & Client Free Stock (FOC)',
    summary:
      'Order machinery, tools, vehicles, and materials in normal bulk quantities on Purchase Orders, then capture exact 1-by-1 Serial Numbers / Asset IDs at Inbound / GRN Receiving before stock enters Main Warehouse.',
    icon: Gift,
    steps: [
      {
        stepTitle: '1. Issue Normal Bulk Purchase Orders (PO) — No Serials Needed Yet',
        detail:
          'Open "Supplier Orders (PO)" to create and print an official PO with normal bulk quantities (for example, "Bosch Impact Drill — Qty: 10") along with supplier payment terms and tax/discounts. No serial numbers are entered at the PO stage.',
      },
      {
        stepTitle: '2. Inbound / GRN Receiving — Mandatory 1-by-1 Serial Entry for Machinery, Tools & Vehicles',
        detail:
          'When goods arrive at HQ — via PO "Receive (GRN)", "Main Central Stock -> + Add Stock (GRN)" Manual Stock-In, or "Client Free Stock (FOC)" — any item with Serialized Tracking ON opens the Serial Entry Panel. If Qty N arrives (e.g., 10 drills), you must enter exactly N unique Serial Numbers / Asset IDs before saving: use "Scan" (Camera QR/Barcode or USB scanner Enter-key), rapid Manual Typing, or "Auto-Generate Serials" (e.g., DRL-2026-001, DRL-2026-002...) for small tools without factory serials. Duplicate serials across the system or within the same GRN batch are automatically blocked.',
      },
      {
        stepTitle: '3. Grouped Stock Views, Expandable Individual Serials & Material/Machinery Filter',
        detail:
          'Inside "Main Central Stock" and "Site Branch Stock", serialized items appear as one clean grouped summary row showing total quantity — click to expand the individual Serial Numbers sub-table (showing each unit\'s Serial, Location, Status, "Send to Service", and "Repair History"). In "Site Branch Stock", use the dedicated "Materials" vs. "Machinery" filter buttons to inspect live in-hand consumables and machinery/tools separately.',
      },
      {
        stepTitle: '4. Log Client-Supplied Free Stock (FOC) & Auto-Activate Stage 1',
        detail:
          'Open "Client Free Stock (FOC) -> + Log Client Free Stock" and select the Client, Target Project, and optional Drum / Serial / Batch No. The system automatically locks the Project\'s assigned Site Branch (unless set to "ALL AREAS"). New projects start with NO FOC reconciliation stage assigned — the moment you log Client FOC Stock-In against a project, the system automatically activates Stage 1 ("In Stock / Store") and records the stage timestamp. Standard non-FOC projects stay strictly isolated from FOC tracking.',
      },
    ],
    keyRules: [
      'Bulk ordering happens on Purchase Orders; 1-by-1 unique Serial Number / Asset ID capture happens strictly at Inbound / GRN Receiving (and Manual Stock-In / FOC).',
      'Duplicate Validation: The system blocks any Serial Number / Asset ID that already exists anywhere in your workspace or is duplicated inside the same GRN batch.',
      'FOC-Triggered Activation Only: Logging Client FOC Stock-In activates Stage 1 ("In Stock / Store") on that project automatically, while projects without FOC records stay cleanly excluded from FOC Balance & SLT Annex 1.',
    ],
  },
  {
    id: 'ch-06',
    number: 'Chapter 06',
    category: 'operations',
    roleBadge: 'HQ & Branch Officers',
    screenPath: 'Stock Requisitions · Issue to Sub-Sites · Site Branch Stock',
    title: 'Request Stock (RN), Dispatch to Branches & Issue to Sub-Sites',
    summary:
      'Move stock cleanly across the 3-tier hierarchy (Central HQ -> Regional Branch -> Sub-Site) with real-time stock enforcement, short-close dispatch, and strict Sub-Site approval controls.',
    icon: Send,
    steps: [
      {
        stepTitle: '1. Submit Stock Requisition (RN) — Auto-Locked Source & Live Stock',
        detail:
          'Open "Stock Requisitions -> + New Stock Requirement Form", pick your Requesting Branch, and choose Tab 1 ("Normal Stock Request") or Tab 2 ("Client Free Stock Request" with Section filter & search). Regional Branch requests route to Central HQ; whenever a Sub-Site is selected, its Parent Regional Branch is auto-selected and locked as the Supplying Stock Source (Central HQ is completely hidden), and item availability displays live Parent Branch stock only.',
      },
      {
        stepTitle: '2. Review & Approve — Real-Time Stock Lock & "Send Available Only"',
        detail:
          'Approving or dispatching more than the supplying source\'s real-time available stock is strictly blocked at both UI and database levels (preventing phantom stock or negative balances). When requested qty exceeds available stock (> 0), click "Send Available Only" to dispatch the exact available balance and automatically mark the remainder as "Short-Closed". Items with 0 stock are locked at 0 with an "Out of Stock – Cannot Dispatch" badge.',
      },
      {
        stepTitle: '3. Strict Approval Permissions for Sub-Site Requests',
        detail:
          'Sub-Site requisitions can only be Reviewed, Approved, or Rejected by Main Admin / Super Admin or the assigned Regional Branch Manager / authorized officer of that exact Parent Regional Branch. Sub-Site staff and officers from other Regional Branches see a read-only "Awaiting [Parent Branch]" status and are blocked from approving or rejecting.',
      },
      {
        stepTitle: '4. Direct Issue to Sub-Sites, Printed Serial Numbers & Verified Receipt (GRN Gate Cap)',
        detail:
          'Regional Branches can also push materials or serialized machinery directly to child Sub-Sites via "Issue to Sub-Sites" (with barcode scanning and Transfer Notes). All issued Machinery/Tools/Vehicles automatically display their exact Serial Numbers on printed Requisition / Issue / Transfer Vouchers and PDFs. Once goods physically arrive, the receiving site clicks "Count & Receive / Confirm Receipt (GRN)" to add them into "Site Branch Stock"—Received Qty is strictly capped at <= Dispatched Qty so phantom stock can never be added at receipt.',
      },
    ],
    keyRules: [
      'Sub-Site requests auto-lock to their Parent Regional Branch (Central HQ is hidden) and can only be approved by Main/Super Admin or that Parent Regional Branch\'s authorized managers.',
      'Zero-stock items are blocked ("Out of Stock – Cannot Dispatch"); partial stock uses "Send Available Only" and records the shortfall as "Short-Closed" on records and printouts.',
      'Exact Serial Numbers of issued Machinery, Tools, and Vehicles appear automatically on all printed Transfer & Issue Vouchers.',
      'Stock enters a branch balance only after the receiving yard confirms GRN (strictly capped at Received Qty <= Dispatched Qty), unless dispatched with Immediate Receive.',
      'Client FOC items display a "Central FOC" badge inside Site Branch Stock.',
    ],
  },
  {
    id: 'ch-07',
    number: 'Chapter 07',
    category: 'operations',
    roleBadge: 'Branch Officers',
    screenPath: 'Issue to Teams · Team In-Hand Stock · Branch Staff & Teams',
    title: 'Issue Stock to Teams (IN) & Transfer Teams Between Sites',
    summary:
      'Hand over daily materials and tools to field crews, monitor live Team In-Hand custody, and transfer teams cleanly between branches.',
    icon: Users2,
    steps: [
      {
        stepTitle: '1. Issue Materials & Tools to Field Teams (IN)',
        detail:
          'Open "Issue to Teams", pick your Site Branch and Field Team, add materials or returnable machinery (via search or barcode scanner), and save. Print the signed Issue Note (IN) / Gate Pass—balances appear immediately under "Team In-Hand Stock".',
      },
      {
        stepTitle: '2. Transfer a Team to Another Site Safely',
        detail:
          'Officers can transfer teams stationed at their own site from "Branch Staff & Teams". If the team still holds old-site stock, it moves as "Temporary Assigned" and old items stay isolated under "Stock to Return - [Previous Site]" (cannot be used on the new site). Once old stock returns to 0, the team becomes Permanent and the officer\'s name is recorded in Team History.',
      },
    ],
    keyRules: [
      'Both Regional Branches and Sub-Sites can issue stock directly to their assigned Field Teams.',
      'Old-site stock held by a transferred team is strictly isolated until returned to the previous branch.',
    ],
  },
  {
    id: 'ch-08',
    number: 'Chapter 08',
    category: 'operations',
    roleBadge: 'Branch Officers',
    screenPath: 'Material Usage / Daily Progress Entry',
    title: 'Record Daily Material Usage & Project Progress (PU)',
    summary:
      'Log actual installed quantities, wastage, and pole/serial remarks daily so Team In-Hand balances and Client FOC pools update automatically.',
    icon: HardHat,
    steps: [
      {
        stepTitle: '1. Select Section, Team & Project',
        detail:
          'Open "Material Usage / Daily Progress Entry" and choose the Project Section. The "Executing Field Team" list automatically filters to show ONLY teams registered under that section. Select the Project (or New Connection under a Main Project) and the work date.',
      },
      {
        stepTitle: '2. Enter Qty Used, Wastage & Optional Pole No. / Remark',
        detail:
          'For each item consumed from the team\'s In-Hand balance, enter Installed Qty Used, Wastage Qty (if any), and an optional "Item Remark / Pole No. / Serial". Saving automatically deducts from Team In-Hand and Client FOC pools, and lets you print PU Vouchers, Full Site Reports, or export Excel/CSV.',
      },
    ],
    keyRules: [
      'You cannot record usage higher than the Team\'s available In-Hand balance.',
      'Remarks / Pole Numbers are searchable in history and appear on printed vouchers, full site reports, and Excel exports.',
    ],
  },
  {
    id: 'ch-09',
    number: 'Chapter 09',
    category: 'operations',
    roleBadge: 'Branch Officers & HQ',
    screenPath: 'Team Returns · Branch Returns · Supplier Orders (RTV)',
    title: 'Handle Team Returns (RV), Damaged Stock, Branch Returns & Vendor RTV',
    summary:
      'Return surplus or damaged materials step-by-step up the chain from Field Teams to Site Yards, Central HQ, and Suppliers.',
    icon: RotateCcw,
    steps: [
      {
        stepTitle: '1. Team Returns (RV) — Good, "Need to be Repaired", or Damaged/Scrap',
        detail:
          'Open "Team Returns", pick the Team, and add one or multiple held items ("+ Add Item" or "+ Add All Held"). Choose the exact condition for each line: "Good / Restock" (restores usable Site Branch Stock), "Need to be Repaired" (immediately releases the Field Team\'s custody and moves the item into the Site\'s separate "Needs Repair" pending-repair queue so the Site can send it to Head Office or Region for repair — never mixed with normal stock or re-issuable until repaired), or "Damaged / Scrap" (quarantined in the "Damaged Returns" tab).',
      },
      {
        stepTitle: '2. Upstream Branch Returns (BRM) & Return to Vendor (RTV)',
        detail:
          'Use "Branch Returns" to send surplus or damaged goods upstream: Sub-Sites automatically return to their Parent Regional Branch, and Regional Branches return to Central HQ. At HQ, defective supplier items can be sent back via "Return to Vendor (RTV)" with a Debit Note and Outward Gate Pass.',
      },
    ],
    keyRules: [
      'Team-held items that require repair CANNOT be sent straight from a Team to repair — first complete a Team Return with condition "Need to be Repaired" to release team custody into the Site\'s "Needs Repair" queue.',
      'Both "Needs Repair" and "Damaged / Scrap" returns stay strictly separated from normal usable branch stock and cannot be re-issued to field teams until restored.',
      'Sub-Site Branch Returns always route upstream to their Parent Regional Branch first.',
    ],
  },
  {
    id: 'ch-10',
    number: 'Chapter 10',
    category: 'operations',
    roleBadge: 'All Branches, Regional & HQ',
    screenPath: 'Dashboard Priority Queue · Service & Repairs · Site Branch Stock · Main Stock',
    title: '5-Stage Asset Service / Repair Lifecycle, Team Custody Rule & Strict Sign-Off Controls',
    summary:
      'Manage Machinery, Tools, and Vehicles across a strict 5-stage repair workflow with Dashboard Priority Queue visibility, branch-isolated permissions, Team-to-Site return enforcement, and two-step Repair Done -> Receive to Stock sign-off.',
    icon: Wrench,
    steps: [
      {
        stepTitle: '1. Team-Held Items Must Return to Site First ("Need to be Repaired")',
        detail:
          'Assets currently held by a Field Team cannot be dispatched directly to Head Office or Region for repair. First record a "Team Return" back to the parent Site selecting condition "Need to be Repaired". This immediately clears the Team\'s accountability and holds the item under a separate "Needs Repair" status at the Site ready for repair dispatch.',
      },
      {
        stepTitle: '2. Send to Service / Repair & Sub-Site -> Regional Approval Gate',
        detail:
          'From Site Branch Stock, Main Central Stock, or "Service & Repairs", click "Send to Service / Repair" and pick an Active or "Needs Repair" unit by its unique Asset ID / Serial Number. HQ and Regional dispatches release immediately ("Sent to Service / Repair"); Sub-Site requests start as "Pending Regional Approval" until the Parent Regional Branch (or Main Admin) approves the destination ("Head Office", "Region", or "External Service Center") -> "Approved - Ready to Release" -> physical dispatch.',
      },
      {
        stepTitle: '3. Dashboard Priority Queue & Owning Site Visibility ("Currently In")',
        detail:
          'Active repairs appear prominently in the Dashboard "Priority Service & Repair Queue" for quick action, strictly scoped so unrelated branches cannot view or act on another branch\'s repairs. Assets stay visible in their owning Site Branch Stock showing "Sent to Service / Repair" and "Currently In: [Location]".',
      },
      {
        stepTitle: '4. Two-Step Completion: "Mark Repair Done & Ready" -> "Receive to Stock" (Site Stock Only)',
        detail:
          'Step 4 (Mark Repair Done & Ready to Release Back): When sent to Head Office, ONLY authenticated Head Office / Central HQ users can mark "Repair Done & Ready to Release Back"; when sent to a Region, ONLY users assigned to that specific Regional Hub can mark it done (originating Sub-Site users cannot mark repairs done). Step 5 (Receive to Stock): Only AFTER status reaches "Repair Done & Ready to Release Back", authorized users at the designated return Site, Region, or HQ click "Receive to Stock" to restore the asset strictly into Site Stock (Active) — never directly to a Field Team. To give it back to a crew, create a new "Issue to Team" voucher.',
      },
    ],
    keyRules: [
      'Branch Isolation: Users from unrelated branches cannot view, send, approve, mark done, or receive repairs belonging to other branches.',
      'Strict Completion RBAC: Only Head Office users (for HQ repairs) or the designated Region\'s users (for Regional repairs) can mark "Repair Done & Ready to Release Back" — Sub-Site users are strictly blocked.',
      'Site Stock Return Only: "Receive to Stock" unlocks only after "Repair Done & Ready to Release Back" and always restores the asset into Site Stock (Active). Every stage is logged permanently in Per-Item Repair History and the Audit Trail.',
    ],
  },
  {
    id: 'ch-11-foc-reconciliation',
    number: 'Chapter 11',
    category: 'reports',
    roleBadge: 'HQ, Branch Staff & Coordinators',
    screenPath: 'Client FOC Balance · Projects · Dashboard',
    title: 'Client FOC Balance, SLT Reconciliation Format (Annex 1), 4-Step Stage Workflow & 4-Day Reminders',
    summary:
      'Reconcile Client Free Stock (FOC) with official 5-Sheet SLT Annex 1 Excel exports, track FOC projects across an automatic 4-step stage stepper, review active stages before exporting, and catch projects stalled for 4+ days.',
    icon: Layers,
    steps: [
      {
        stepTitle: '1. SLT Reconciliation Format (Default 5-Sheet Annex 1) vs. Standard FOC Balance',
        detail:
          'Open "Client FOC Balance" from the sidebar. "SLT Reconciliation Format" is shown first and selected by default, organizing live data into all 5 official Annex 1 sheets: (1) Store Location Details (Coordinator header & GPS store directory), (2) Physical Stock details (unissued/excess balance with Drum/Serial No.; items without an SLT Item Code automatically display "OFFLINE"), (3) WIP-PAT pending (issued/consumed WIP materials), (4) PAT Completed (Invoice HQ Submission Pending) (exact Annex 1 column order), and (5) Summary (enter SLT system Qty [a] inline to see live Deviation [a-b] with auto-generated SUMIF/SUMIFS Excel formulas). Switch to "Standard FOC Balance" anytime for universal multi-client reconciliation with inline Client Statement Qty & Variance. Use the unified filter bar (All Island-wide / Area-Store / Project scope, Store, Project, Client, Manager, Stage/Overdue 4+ Days, Search) to filter both screen tables and exports identically.',
      },
      {
        stepTitle: '2. Automatic 4-Step FOC Stage Workflow, Strict No-Downgrade & Non-FOC Isolation',
        detail:
          'FOC-linked projects display a color-coded 4-Step Progress Stepper in Projects, Project Details, and Client FOC Balance: Stage 1 "In Stock / Store" (activates ONLY when Client FOC Stock-In is logged against that project — new projects start unset) -> Stage 2 "WIP - PAT Pending" (auto-promotes the moment any FOC material requisition/issue or FOC usage is saved; strict No-Downgrade rule ensures projects already in Stage 3 or 4 are never overwritten) -> Stage 3 "PAT Completed (Invoice HQ Submission Pending)" (strictly manual via 1-click "Mark PAT Completed ->" button, or via the smart inline prompt when changing an FOC project\'s general status to "Completed") -> Stage 4 "Invoiced / Closed" (strictly manual via 1-click "Mark Invoiced / Closed" with confirmation; closed projects are excluded from active Annex 1 open stock while preserved in Standard FOC history). Non-FOC projects never display the FOC stepper or alerts.',
      },
      {
        stepTitle: '3. Pre-Export Review Gate ("Verify Project Stages Before Export")',
        detail:
          'Before generating the official 5-sheet workbook via "Export Official SLT Annex 1 (.xlsx)", ApexStox opens a lightweight "Verify Project Stages Before Export" review modal listing every active "WIP - PAT Pending" and "PAT Completed - Inv Pending" project included in the export. Coordinators can advance any recently completed or invoiced project in 1 click right inside the modal, then click "Looks Good — Download Excel Now" to download the verified .xlsx file.',
      },
      {
        stepTitle: '4. 4-Day Overdue Stage Aging Reminders (Dashboard & Client FOC Balance)',
        detail:
          'Any FOC-linked project that remains in "WIP - PAT Pending" or "PAT Completed - Inv Pending" for more than 4 days (measured from its last stage update timestamp) is automatically flagged as Overdue 4+ Days. An amber reminder banner appears at the top of "Client FOC Balance" and a subtle indicator banner appears on the main "Dashboard", both offering a 1-click jump/filter to inspect and update overdue projects immediately.',
      },
    ],
    keyRules: [
      'Strict Non-FOC Project Isolation: Projects with no Client FOC records linked never show the 4-step FOC stepper, never trigger 4-day aging reminders, and stay excluded from Client FOC Balance & SLT Annex 1.',
      'Strict No-Downgrade Rule: Auto-promotion to Stage 2 ("WIP - PAT Pending") only moves forward from unset or Stage 1 — manual Stage 3 ("PAT Completed") and Stage 4 ("Invoiced / Closed") are never overwritten.',
      'Pre-Export Accuracy: Always confirm pending PAT/Invoiced projects inside the "Verify Project Stages Before Export" gate before sending the 5-Sheet SLT Annex 1 Excel file to HQ.',
    ],
  },
  {
    id: 'ch-12',
    number: 'Chapter 12',
    category: 'reports',
    roleBadge: 'All Staff / Main Admin',
    screenPath: 'Main Central Stock · Document Templates · Audit Trail · Recycle Bin',
    title: 'Stock Traceability Reports, Document Formats, Signatures & Cloud-Protected Backups',
    summary:
      'Audit any item from purchase to project usage, configure official print templates & signatures, and safeguard company records with cloud-persisted backups.',
    icon: FileText,
    steps: [
      {
        stepTitle: '1. Check End-to-End Item Traceability & Print Reports',
        detail:
          'Click any item row in "Main Central Stock" or "Site Branch Stock" to view its full flow (Main -> Regional -> Sub-Site -> Team -> Usage & Wastage -> Service/Repairs -> Balance) and print/download A4 PDF reports. Use "Client Free Stock (FOC)" for individual item or full consolidated project reconciliation PDFs.',
      },
      {
        stepTitle: '2. Configure Document Formats, Signatures & Cloud-Safe Backups',
        detail:
          'In "Document Templates", Main Admin sets up ISO 9001:2015 formats (or uploads custom company PDF/Image letterheads under 1MB), sets Prepared/Approved/Reviewed signer names, and saves Digital Signatures—or enables "Off Digital Signature" to leave clean blank boxes for wet-ink pen signatures & stamps. All deletions require Admin Password verification, go to "Recycle Bin", and log in "Audit Trail". Named System Backups created from the header are safely stored in the cloud and remain available for Restore even after logging out or performing a Full System Flush.',
      },
    ],
    keyRules: [
      'Every voucher and report supports both Digital Signatures and Hand-Sign ("Off Digital Signature") print mode.',
      'Cloud-Protected Backups stay intact across logout and Full System Flush so Admins can restore previous snapshots safely anytime.',
      'Deleted records move safely to the Recycle Bin and are tracked permanently in the Audit Trail.',
    ],
  },
];

// ==================== SINHALA OPERATIONAL USER GUIDE (පරිච්ඡේද 12 - පැහැදිලි සිංහල අත්පොත) ====================
const GUIDE_CHAPTERS_SI: GuideChapter[] = [
  {
    id: 'ch-01',
    number: '01 වන පරිච්ඡේදය',
    category: 'setup',
    roleBadge: 'Main Admin පමණයි',
    screenPath: 'Master Registrations · Item Catalog · Plant & Equipment',
    title: 'භාණ්ඩ (Materials හා Machinery/Tools/Vehicles), Suppliers සහ Clients ලියාපදිංචි කිරීම',
    summary:
      'බඩු ගනුදෙනු ආරම්භ කිරීමට පෙර ප්‍රධාන කාර්යාලය (Head Office) විසින් සියලුම Materials, Machinery, Tools සහ Vehicles පොදු ආකෘති (Master Model) ලෙස ලියාපදිංචි කළ යුතුය (අවශ්‍ය නම් SLT / Client Item Code සමඟ). මෙහිදී Serial Numbers ඇතුළත් නොකරන අතර Serials ඇතුළත් කරන්නේ GRN භාරගැනීමේදී පමණි.',
    icon: Boxes,
    steps: [
      {
        stepTitle: '1. Materials සහ Machinery / Tools / Vehicles ලියාපදිංචි කිරීම (මෙහි Serials නැත)',
        detail:
          '"Master Registrations -> Add Items" වෙත යන්න (හෝ "Item Catalog" හරහා Excel/CSV Import කරන්න). Consumable Material හෝ "Machinery / Tools / Vehicles" වර්ගය තෝරා, පොදු Item / Model විස්තර පමණක් (Item Name, SLT Reconciliation සඳහා අවශ්‍ය නම් SLT Stores Item Code / Client ERP Code, Category, මිනුම් ඒකකය, මිල, අවශ්‍ය නම් Photo <200KB හා Barcode) ඇතුළත් කරන්න. Machinery, Tools සහ Vehicles සඳහා "Serialized Asset Tracking (isSerialized)" ස්වයංක්‍රීයව ON වේ (Materials සඳහා OFF වේ) — Catalog ලියාපදිංචියේදී Serial Numbers ඇතුළත් නොකරන්න.',
      },
      {
        stepTitle: '2. සැපයුම්කරුවන් (Suppliers) සහ Industry-Locked Clients ලියාපදිංචි කිරීම',
        detail:
          'Purchase Orders දැමීම සඳහා Suppliers ලාගේ විස්තර සහ ගෙවීමේ කොන්දේසි (Net 30, Cash on Delivery ආදිය) ඇතුළත් කරන්න. "New Client Register" යටතේ ශ්‍රී ලංකා Telecom Client presets ("SLT-Mobitel" මුලින්ම, "Dialog Axiata", "Hutch") හෝ වෙනත් Client කෙනෙකු සඳහා "Custom" තෝරන්න. Preset Client කෙනෙකු තේරූ විට Client Name කොටුව වැරදීමකින් වෙනස් නොවීමට ඉබේම Lock වේ ("Custom" තේරූ විට පමණක් Edit කළ හැක). එමෙන්ම Client Industry Category එක ඔබේ ආයතනය Register කළ Industry එකට ස්වයංක්‍රීයව Lock වී අදාළ ක්ෂේත්‍රය පමණක් තබාගනී.',
      },
    ],
    keyRules: [
      'Item Catalog හි Serial Numbers ඇතුළත් නොකරන්න: Machinery, Tools සහ Vehicles සඳහා පොදු Model එක පමණක් Register කරන්න (Serialized Tracking ON). එකින් එක Serial Number ඇතුළත් කිරීම GRN භාරගැනීමේදී සිදුවේ.',
      'Client නම සහ Industry Lock නීතිය: Preset Client කෙනෙකු තේරූ විට නම Lock වන අතර Custom සඳහා පමණක් Edit කළ හැක; Client Industry එක ආයතනයේ Industry එකට ස්වයංක්‍රීයව Lock වේ.',
      'Master Items, Suppliers සහ Clients ඇතුළත් කිරීම/වෙනස් කිරීම/මැකීම කළ හැක්කේ Head Office (Main Admin) හට පමණි (ITM-0001 / MCH-0001 ලෙස ස්වයංක්‍රීය අංක සෑදේ).',
    ],
  },
  {
    id: 'ch-02',
    number: '02 වන පරිච්ඡේදය',
    category: 'setup',
    roleBadge: 'Main Admin පමණයි',
    screenPath: 'Master Registrations -> Add Site Branches',
    title: 'ප්‍රධාන ගබඩාව, ප්‍රාදේශීය ශාඛා (Regional) සහ Sub-Sites සැකසීම',
    summary:
      'ඔබේ ආයතනයේ ගබඩා ව්‍යුහය (HQ -> Regional Site හෝ HQ -> Regional -> Sub-Site) පිහිටුවා ගන්නා ආකාරය.',
    icon: Building2,
    steps: [
      {
        stepTitle: '1. ප්‍රාදේශීය ශාඛා ගබඩා (Regional Site Branches) සෑදීම',
        detail:
          '"Master Registrations -> Add Site Branches" විවෘත කරන්න. Central Main Warehouse එක ස්වයංක්‍රීයවම සෑදී ඇත. ඔබේ සෑම ප්‍රාදේශීය වැඩබිම් ගබඩාවක්ම නම, ස්ථානය සහ භාර පරීක්ෂක (Supervisor) සමඟ ලියාපදිංචි කරන්න.',
      },
      {
        stepTitle: '2. අවශ්‍ය නම් Regional ශාඛාවක් යටතේ Sub-Site Branches සෑදීම',
        detail:
          'ප්‍රාදේශීය ශාඛාවකින් කුඩා උප වැඩබිම් වෙත බඩු බෙදා හරින්නේ නම්, ඒවා Sub-Site Branch ලෙස සාදා අදාළ Parent Regional Branch එකට සම්බන්ධ කරන්න. Sub-Site බඩු ඉල්ලුම්පත් සැමවිටම එම Parent Regional ශාඛාවට පමණක් Lock වන අතර (Central HQ සඟවා ඇත) ආපසු භාරදීම්ද Parent ශාඛාවට යොමු වේ.',
      },
    ],
    keyRules: [
      'ආරක්ෂණ නීතිය: Sub-Site එකකට භාණ්ඩ, Client FOC හෝ Team නිකුත් කිරීම් සිදු කළ පසු එම Sub-Site එක Delete කිරීම හෝ Parent ශාඛාව මාරු කිරීම Lock වේ.',
      'දැඩි ශාඛා පිළිවෙළ (3-Tier Routing): Sub-Site එකකට කිසිවිටෙකත් කෙලින්ම Central HQ වෙතින් බඩු ඉල්ලුම් කළ නොහැක; එය සැමවිටම අදාළ Parent Regional ශාඛාව හරහා පමණක් සිදු වේ.',
    ],
  },
  {
    id: 'ch-03',
    number: '03 වන පරිච්ඡේදය',
    category: 'setup',
    roleBadge: 'Main Admin සහ ශාඛා නිලධාරීන්',
    screenPath: 'Project & New Section Registry / Project Registry',
    title: 'Project Sections සැකසීම සහ ව්‍යාපෘති (Projects) ලියාපදිංචි කිරීම',
    summary:
      'වැඩ ක්ෂේත්‍ර අනුව (Telecom, Water, Electrical, Solar, Civil ආදිය) Sections පාලනය කිරීම සහ එක් එක් ව්‍යාපෘතිය අදාළ ශාඛාවට සම්බන්ධ කිරීම.',
    icon: FolderKanban,
    steps: [
      {
        stepTitle: '1. Main Admin මගින් Project Sections සහ Main Projects සෑදීම',
        detail:
          'නව Project Sections සෑදීම, වෙනස් කිරීම, මැකීම සහ ප්‍රධාන "Main Projects" ලියාපදිංචි කිරීම සිදු කළ හැක්කේ Main Admin හට පමණි. කර්මාන්ත අනුව සූදානම් කළ Templates භාවිතයෙන් ඉක්මනින් Sections සෑදිය හැක.',
      },
      {
        stepTitle: '2. පවතින Section එකක් යටතේ Project එකක් Register කිරීම',
        detail:
          '"Register Project" ක්ලික් කර මුලින්ම අදාළ Section එක ("-- Select Section --") තෝරන්න. ඉන්පසු Project නම, Client සහ අදාළ Site Branch එක (නැතිනම් රටපුරා ව්‍යාපෘති සඳහා "ALL AREAS") තෝරා සුරකින්න. ශාඛා නිලධාරීන්ටද පවතින Section එකකට අලුත් Project එකක් Register කළ හැක.',
      },
    ],
    keyRules: [
      'Project Sections සහ Main Projects සෑදීම/වෙනස් කිරීම/මැකීම Main Admin හට පමණක් සීමා වේ.',
      'අනෙකුත් අවසර ලත් නිලධාරීන්ට පවතින Section එකකට අදාළ Project එකක් Register කරගත හැක.',
    ],
  },
  {
    id: 'ch-04',
    number: '04 වන පරිච්ඡේදය',
    category: 'setup',
    roleBadge: 'Main Admin පමණයි',
    screenPath: 'Master Registrations · User Management',
    title: 'වැඩ කණ්ඩායම් (Field Teams) සහ නිලධාරී ගිණුම් (Users) සෑදීම',
    summary:
      'සෑම වැඩ කණ්ඩායමක්ම අදාළ Project Section එකට වෙන් කිරීම සහ ගබඩා භාරකරුවන්ට/පරීක්ෂකවරුන්ට ශාඛා මට්ටමින් Login ගිණුම් සෑදීම.',
    icon: UserCheck,
    steps: [
      {
        stepTitle: '1. Field Teams ලියාපදිංචි කිරීම (Project Section තේරීම අනිවාර්යයි)',
        detail:
          '"Master Registrations -> Add Field Working Teams" තුළ Head Office විසින් Team එකක් සාදන විට Site Branch එක සහ Project Section එක (උදා: New Connection, Cable, Civil, Water, Electrical, Solar) තේරීම අනිවාර්ය වේ. එකම කණ්ඩායම Sections දෙකක වැඩ කරන්නේ නම් වෙනම නම්වලින් ("Team A - NC", "Team A - Civil") ලියාපදිංචි කරන්න.',
      },
      {
        stepTitle: '2. නිලධාරී ගිණුම් සෑදීම සහ Site Assignment History',
        detail:
          '"User Management" තුළ Super Admin, All Site Branch Admin, Branch Admin හෝ Branch System User ලෙස ගිණුම් සාදා අදාළ ශාඛාවලට Assign කරන්න. නිලධාරියෙකු හෝ Supervisor කෙනෙකු වෙනත් ශාඛාවකට මාරු කළ සෑම විටම පෙර සේවය කළ ශාඛා සහ ආරම්භක/අවසන් දිනයන් ස්වයංක්‍රීයව සුරැකේ.',
      },
    ],
    keyRules: [
      'සාමාන්‍ය Users ලට Field Teams සෑදීම, Edit කිරීම හෝ Delete කිරීම කළ නොහැක (View-Only).',
      'Team එකකට බඩු නිකුත් කළ පසු එය Delete හෝ Rename කළ නොහැක. අත ඇති බඩු 0 වූ පසු පමණක් Section එක මාරු කළ හැක.',
    ],
  },
  {
    id: 'ch-05',
    number: '05 වන පරිච්ඡේදය',
    category: 'inbound',
    roleBadge: 'Main Admin පමණයි',
    screenPath: 'Supplier Orders (PO) · Main Central Stock (GRN) · Client Free Stock (FOC)',
    title: 'සැපයුම්කරු ඇණවුම් (Bulk PO), 1-by-1 Serial GRN භාරගැනීම සහ Client FOC',
    summary:
      'Purchase Order (PO) වලදී සාමාන්‍ය Bulk ප්‍රමාණයෙන් ඇණවුම් කර, භාණ්ඩ ගබඩාවට ලැබෙන GRN අවස්ථාවේදී Machinery, Tools සහ Vehicles සඳහා එකින් එක අනන්‍ය Serial Numbers / Asset IDs ඇතුළත් කර ගබඩාවට ගන්නා ආකාරය.',
    icon: Gift,
    steps: [
      {
        stepTitle: '1. සාමාන්‍ය Bulk ප්‍රමාණයෙන් Purchase Order (PO) නිකුත් කිරීම',
        detail:
          '"Supplier Orders (PO)" වෙතින් සාමාන්‍ය පරිදි Bulk ප්‍රමාණ (උදා: "Bosch Impact Drill — Qty: 10") සහ ගෙවීමේ කොන්දේසි යොදා නිල PO එකක් සාදා මුද්‍රණය කරන්න. PO අවස්ථාවේදී Serial Numbers ඇතුළත් කිරීම අවශ්‍ය නැත.',
      },
      {
        stepTitle: '2. GRN / Manual Stock-In භාරගැනීමේදී 1-by-1 Serial Numbers ඇතුළත් කිරීම',
        detail:
          'PO "Receive (GRN)", "Main Central Stock -> + Add Stock (GRN)" හෝ "Client Free Stock (FOC)" මගින් Serialized (Machinery/Tools/Vehicles) භාණ්ඩයක් භාරගන්නා විට Serial Entry Panel එක විවෘත වේ. ප්‍රමාණය N නම් (උදා: Drills 10ක්) GRN Save කිරීමට පෙර අනන්‍ය Serial Numbers N ප්‍රමාණයක් ඇතුළත් කළ යුතුය: "Scan" (Camera QR/Barcode හෝ USB Scanner Enter-key), Manual Typing හෝ කුඩා මෙවලම් සඳහා "Auto-Generate Serials" (උදා: DRL-2026-001, DRL-2026-002...) භාවිත කළ හැක. පද්ධතියේ දැනටමත් ඇති හෝ එකම GRN එකේ දෙවරක් ඇතුළත් වන Duplicate Serials ස්වයංක්‍රීයව අවහිර වේ.',
      },
      {
        stepTitle: '3. Grouped Stock වගු, Expandable Serials සහ Materials / Machinery වෙනම බැලීම',
        detail:
          '"Main Central Stock" සහ "Site Branch Stock" වගුවල සෑම Item එකක්ම එක Grouped පේළියක් ලෙස පෙන්වන අතර එය Expand කළ විට එක් එක් Serial Number එක, පවතින ස්ථානය, තත්ත්වය, "Send to Service" සහ "Repair History" බලාගත හැක. "Site Branch Stock" හි ඇති "Materials" සහ "Machinery" Filter බටන් මගින් දැනට අත ඇති (In-Hand) භාණ්ඩ හා යන්ත්‍රෝපකරණ වෙන වෙනම බැලිය හැක.',
      },
      {
        stepTitle: '4. Client නොමිලේ සපයන භාණ්ඩ (Client FOC) සටහන් කිරීම සහ Stage 1 සක්‍රීය වීම',
        detail:
          '"Client Free Stock (FOC) -> + Log Client Free Stock" විවෘත කර Client, Project එක සහ අවශ්‍ය නම් Drum / Serial / Batch No. ඇතුළත් කරන්න. එම Project එකට අදාළ Site Branch එක පද්ධතියෙන් ස්වයංක්‍රීයව හඳුනාගෙන Lock කරයි ("ALL AREAS" හැර). අලුත් Project එකක් Register කරද්දී FOC අදියරක් (Stage) නොවැටෙන අතර, එම Project එකට Client FOC Stock-In ඇතුළත් කළ සැණින් Stage 1 ("In Stock / Store") ස්වයංක්‍රීයව සක්‍රීය වේ. FOC නොමැති සාමාන්‍ය Projects සම්පූර්ණයෙන් වෙන්ව පවතී.',
      },
    ],
    keyRules: [
      'PO දමන්නේ සාමාන්‍ය Bulk ප්‍රමාණයෙන් වන අතර, Machinery / Tools / Vehicles සඳහා 1-by-1 Serial Number ඇතුළත් කිරීම GRN / Stock-In භාරගැනීමේදී පමණක් සිදුවේ.',
      'Duplicate Validation: පද්ධතියේ දැනටමත් ලියාපදිංචි වී ඇති Serial Number එකක් නැවත ඇතුළත් කිරීම සම්පූර්ණයෙන් අවහිර වේ.',
      'FOC මගින් පමණක් Stage 1 සක්‍රීය වේ: Client FOC Stock-In ඇතුළත් කළ Project වලට පමණක් 4-Step FOC අදියර ක්‍රියාත්මක වන අතර FOC නොමැති Projects Client FOC Balance සහ SLT Annex 1 වලින් වෙන්ව පවතී.',
    ],
  },
  {
    id: 'ch-06',
    number: '06 වන පරිච්ඡේදය',
    category: 'operations',
    roleBadge: 'HQ සහ ශාඛා නිලධාරීන්',
    screenPath: 'Stock Requisitions · Issue to Sub-Sites · Site Branch Stock',
    title: 'බඩු ඉල්ලුම් කිරීම (RN), ශාඛා වෙත යැවීම සහ Sub-Sites වෙත නිකුත් කිරීම',
    summary:
      'ප්‍රධාන ගබඩාවෙන් ප්‍රාදේශීය ශාඛාවලටත්, ප්‍රාදේශීය ශාඛාවෙන් Sub-Sites වෙතටත් සජීවී තොග පරීක්ෂාව, "Send Available Only" කෙටි-වැසීම (Short-Close) සහ දැඩි අනුමත කිරීම් නීති යටතේ ආරක්ෂිතව බඩු බෙදා හැරීම.',
    icon: Send,
    steps: [
      {
        stepTitle: '1. Stock Requisition (RN) — ඉබේ Lock වන සැපයුම් මූලාශ්‍රය සහ සජීවී තොගය',
        detail:
          '"Stock Requisitions -> + New Stock Requirement Form" විවෘත කර ශාඛාව තෝරා Tab 1 ("Normal Stock Request") හෝ Tab 2 ("Client Free Stock Request" — Section filter හා Search සමඟ) මගින් ඉල්ලුම් කරන්න. Regional ශාඛා ඉල්ලුම්පත් Central HQ වෙත යන අතර, Sub-Site එකක් තේරූ සැණින් එහි Parent Regional Branch එක ඉබේම තේරී Lock වේ (Central HQ සම්පූර්ණයෙන් ඉවත් කර ඇත). එවිට පෙන්වන්නේ Parent Regional ශාඛාවේ සජීවී තොගය පමණි.',
      },
      {
        stepTitle: '2. අනුමත කිරීම (Review & Approve) — තොග සීමා නීතිය සහ "Send Available Only"',
        detail:
          'සැපයුම් ගබඩාවේ සජීවීව ඇති ප්‍රමාණයට (Available Stock) වඩා වැඩි ප්‍රමාණයක් අනුමත කිරීම හෝ නිකුත් කිරීම UI සහ පද්ධති මට්ටමින්ම සම්පූර්ණයෙන් අවහිර කර ඇත (ව්‍යාජ තොග හෝ ඍණ ශේෂ සෑදීම වළක්වයි). ඉල්ලූ ප්‍රමාණය ඇති තොගයට වඩා වැඩි නම් (තොගය > 0 විට), "Send Available Only" ක්ලික් කර ඇති ප්‍රමාණය පමණක් යවා ඉතිරි හිඟය ඉබේම "Short-Closed" ලෙස සටහන් කළ හැක. තොගය 0 වන භාණ්ඩ "Out of Stock – Cannot Dispatch" ලෙස Lock වේ.',
      },
      {
        stepTitle: '3. Sub-Site ඉල්ලුම්පත් අනුමත කිරීමේ දැඩි අවසර නීති (Approval RBAC)',
        detail:
          'Sub-Site බඩු ඉල්ලුම්පත් Review, Approve හෝ Reject කළ හැක්කේ Main Admin / Super Admin හට හෝ එම Sub-Site එක අයත් Parent Regional ශාඛාවේ බලයලත් කළමනාකරු / Branch Admin හට පමණි. Sub-Site නිලධාරීන්ට සහ වෙනත් Regional ශාඛාවල නිලධාරීන්ට Approve බොත්තම අවහිර කර "Awaiting [Parent Branch]" ලෙස පමණක් පෙන්වයි.',
      },
      {
        stepTitle: '4. Issue to Sub-Sites, මුද්‍රිත වවුචර්වල Serial Numbers සහ භාණ්ඩ භාරගැනීම (GRN සීමාව)',
        detail:
          'Regional ශාඛාවකින් තම Sub-Sites වෙත කෙලින්ම බඩු හෝ යන්ත්‍රෝපකරණ යැවීමට "Issue to Sub-Sites" ටැබ් එක භාවිත කළ හැක. Machinery/Tools/Vehicles නිකුත් කරන සෑම Requisition / Issue / Transfer වවුචරයකම සහ PDF එකේම අදාළ Serial Numbers පැහැදිලිව මුද්‍රණය වේ. භාණ්ඩ ශාඛාවට ලැබුණු පසු "Count & Receive / Confirm Receipt (GRN)" මගින් භාරගන්නා විට උපරිම ප්‍රමාණය යැවූ ප්‍රමාණයට (Received Qty <= Dispatched Qty) සීමා වේ.',
      },
    ],
    keyRules: [
      'Sub-Site ඉල්ලුම්පත් ඉබේම Parent Regional ශාඛාවට Lock වන අතර (Central HQ පෙන්වන්නේ නැත), ඒවා Approve කළ හැක්කේ Main/Super Admin හෝ අදාළ Parent Regional ශාඛාවේ බලයලත් නිලධාරීන්ට පමණි.',
      'තොගය 0 වන භාණ්ඩ නිකුත් කළ නොහැක ("Out of Stock – Cannot Dispatch"); අර්ධ තොග සඳහා "Send Available Only" භාවිත කළ විට ඉතිරි කොටස "Short-Closed" ලෙස වාර්තා හා මුද්‍රිත පත්‍රිකාවල සටහන් වේ.',
      'Machinery, Tools සහ Vehicles නිකුත් කරන සියලුම Print වවුචර් සහ PDF වල අදාළ Serial Numbers ස්වයංක්‍රීයව පෙන්වයි.',
      'භාණ්ඩ ශාඛා තොගයට එකතු වන්නේ ලබාගන්නා ශාඛාව GRN තහවුරු කළ පසුවය (Received Qty <= Dispatched Qty සීමාව යටතේ, Immediate Receive තේරූ අවස්ථා හැර).',
      'Client FOC භාණ්ඩ Site Branch Stock තුළ "Central FOC" සලකුණින් පැහැදිලිව වෙන් කර පෙන්වයි.',
    ],
  },
  {
    id: 'ch-07',
    number: '07 වන පරිච්ඡේදය',
    category: 'operations',
    roleBadge: 'ශාඛා නිලධාරීන්',
    screenPath: 'Issue to Teams · Team In-Hand Stock · Branch Staff & Teams',
    title: 'වැඩ කණ්ඩායම් වෙත බඩු නිකුත් කිරීම (IN) සහ Team Transfer කිරීම',
    summary:
      'දෛනික වැඩ සඳහා Field Teams වෙත භාණ්ඩ/මෙවලම් නිකුත් කිරීම, Team අත ඇති තොග බැලීම සහ කණ්ඩායම් වෙනත් ශාඛාවකට මාරු කිරීම.',
    icon: Users2,
    steps: [
      {
        stepTitle: '1. Field Teams වෙත බඩු සහ මෙවලම් නිකුත් කිරීම (IN)',
        detail:
          '"Issue to Teams" විවෘත කර ඔබේ ශාඛාව සහ අදාළ Field Team එක තෝරා භාණ්ඩ/යන්ත්‍රෝපකරණ එක් කර සුරකින්න. අත්සන් සහිත Issue Note (IN) / Gate Pass මුද්‍රණය කරගත හැකි අතර සජීවී ශේෂය "Team In-Hand Stock" හි පෙන්වයි.',
      },
      {
        stepTitle: '2. Team එකක් වෙනත් ශාඛාවකට ආරක්ෂිතව Transfer කිරීම',
        detail:
          'ශාඛා නිලධාරීන්ට "Branch Staff & Teams" වෙතින් තම ශාඛාවේ සිටින Team එකක් වෙනත් ශාඛාවකට Transfer කළ හැක. Team එක අතේ පරණ ශාඛාවේ බඩු තිබේ නම් එය "Temporary Assigned" ලෙස මාරු වන අතර පරණ බඩු "Stock to Return - [පෙර ශාඛාව]" ලෙස වෙන්ව පෙන්වයි (අලුත් ශාඛාවේ භාවිත කළ නොහැක). පරණ බඩු 0 වූ පසු Permanent වන අතර Transfer කළ නිලධාරියාගේ නම Team History හි සටහන් වේ.',
      },
    ],
    keyRules: [
      'Regional සහ Sub-Site ශාඛා දෙකටම තම Field Teams වෙත කෙලින්ම බඩු නිකුත් කළ හැක.',
      'Transfer කළ Team එකක පරණ ශාඛාවේ බඩු, ආපසු භාරදෙන තුරු අලුත් ශාඛාවේ තොග සමඟ කිසිවිටෙක මිශ්‍ර නොවේ.',
    ],
  },
  {
    id: 'ch-08',
    number: '08 වන පරිච්ඡේදය',
    category: 'operations',
    roleBadge: 'ශාඛා නිලධාරීන්',
    screenPath: 'Material Usage / Daily Progress Entry',
    title: 'දෛනික භාණ්ඩ භාවිතය සහ වැඩ ප්‍රගතිය සටහන් කිරීම (PU)',
    summary:
      'වැඩබිමේ භාවිත කළ ප්‍රමාණය (Used), අපතේ ගිය ප්‍රමාණය (Wastage) සහ කණු අංක/සටහන් (Pole No. / Remark) නිවැරදිව සටහන් කිරීම.',
    icon: HardHat,
    steps: [
      {
        stepTitle: '1. Project Section, Team සහ Project එක තේරීම',
        detail:
          '"Material Usage / Daily Progress Entry" විවෘත කර Project Section එක තෝරන්න. එවිට "Executing Field Team" ලැයිස්තුවේ පෙන්වන්නේ එම Section එකට ලියාපදිංචි කළ Teams පමණි. ඉන්පසු අදාළ Project එක (හෝ Main Project යටතේ ඇති New Connection එක) සහ දිනය තෝරන්න.',
      },
      {
        stepTitle: '2. භාවිත ප්‍රමාණය, Wastage සහ Remark / Pole No. ඇතුළත් කිරීම',
        detail:
          'Team එක අතේ ඇති භාණ්ඩ වලින් භාවිත කළ ප්‍රමාණය (Qty Used), අපතේ ගිය ප්‍රමාණය (Wastage Qty) සහ අවශ්‍ය නම් සෑම භාණ්ඩයකටම "Item Remark / Pole No. / Serial" ඇතුළත් කර සුරකින්න. Team ශේෂය සහ Client FOC තොගය ඉබේම අඩු වන අතර PU වවුචර්, Full Site Reports සහ Excel/CSV ලබාගත හැක.',
      },
    ],
    keyRules: [
      'Team එක අතේ ඇති ශේෂයට (Team In-Hand) වඩා වැඩි ප්‍රමාණයක් භාවිතය ලෙස සටහන් කළ නොහැක.',
      'දමන Pole No. / Remark විස්තර History Search, මුද්‍රිත වවුචර්, Full Site Reports සහ Excel වල පෙන්වයි.',
    ],
  },
  {
    id: 'ch-09',
    number: '09 වන පරිච්ඡේදය',
    category: 'operations',
    roleBadge: 'ශාඛා නිලධාරීන් සහ HQ',
    screenPath: 'Team Returns · Branch Returns · Supplier Orders (RTV)',
    title: 'බඩු ආපසු භාරදීම (RV), කැඩුණු භාණ්ඩ, ශාඛා Return (BRM) සහ Vendor RTV',
    summary:
      'වැඩ අවසන් වූ පසු ඉතිරි වන හෝ කැඩුණු භාණ්ඩ Team වලින් ශාඛාවටත්, ශාඛාවෙන් ප්‍රධාන ගබඩාවටත්, දෝෂ සහිත භාණ්ඩ සැපයුම්කරුටත් ආපසු යවන ආකාරය.',
    icon: RotateCcw,
    steps: [
      {
        stepTitle: '1. Team Returns (RV) — Good, "Need to be Repaired" හෝ Damaged/Scrap',
        detail:
          '"Team Returns" වෙත ගොස් Team එක තෝරා භාණ්ඩ එකක් හෝ කිහිපයක් ("+ Add Item" / "+ Add All Held") තෝරන්න. එක් එක් භාණ්ඩය සඳහා නිවැරදි තත්ත්වය තෝරන්න: "Good / Restock" (සාමාන්‍ය ශාඛා තොගයට එකතු වේ), "Need to be Repaired" (Team එකේ වගකීම එවෙලේම ඉවත් කර, භාණ්ඩය සාමාන්‍ය තොගයට මිශ්‍ර නොවී Site එකේ වෙනම "Needs Repair" පෝලිමට එකතු වේ — අලුත්වැඩියා කරන තුරු නැවත Team වලට දිය නොහැක), හෝ "Damaged / Scrap" ("Damaged Returns" ටැබ් එකේ වෙන්ව තැන්පත් වේ).',
      },
      {
        stepTitle: '2. ශාඛා ආපසු යැවීම් (BRM) සහ සැපයුම්කරු වෙත ආපසු යැවීම (RTV)',
        detail:
          '"Branch Returns" මගින් අතිරික්ත හෝ කැඩුණු භාණ්ඩ ඉහළට යැවිය හැක: Sub-Sites වලින් Parent Regional ශාඛාවටත්, Regional ශාඛාවලින් ප්‍රධාන ගබඩාවටත් ඉබේම යොමු වේ. ප්‍රධාන ගබඩාවෙන් දෝෂ සහිත භාණ්ඩ Debit Note සහ Gate Pass සහිතව "Return to Vendor (RTV)" මගින් සැපයුම්කරුට යැවිය හැක.',
      },
    ],
    keyRules: [
      'Field Team එකක් අතේ ඇති භාණ්ඩ කෙලින්ම Repair යැවිය නොහැක — මුලින්ම "Team Returns" හරහා "Need to be Repaired" ලෙස තම Site එකට Return කළ යුතුය.',
      '"Needs Repair" සහ "Damaged / Scrap" භාණ්ඩ සාමාන්‍ය භාවිත කළ හැකි Site තොගය සමඟ කිසිවිටෙක මිශ්‍ර නොවන අතර නැවත Team වලට Issue කළ නොහැක.',
      'Sub-Site Branch Returns සැමවිටම මුලින්ම එහි Parent Regional ශාඛාවට යොමු වේ.',
    ],
  },
  {
    id: 'ch-10',
    number: '10 වන පරිච්ඡේදය',
    category: 'operations',
    roleBadge: 'සියලුම ශාඛා, Regional සහ HQ',
    screenPath: 'Dashboard Priority Queue · Service & Repairs · Site Branch Stock · Main Stock',
    title: 'පියවර 5 Service & Repair ක්‍රියාවලිය, Team Return නීතිය සහ දැඩි අනුමැති පාලනය',
    summary:
      'Dashboard Priority Queue හරහා ප්‍රමුඛතාවයෙන් Repair නිරීක්ෂණය, අනෙක් ශාඛාවලට අවහිර කළ ශාඛා-සීමිත අවසර, Team Return පෙර-කොන්දේසිය සහ Repair Done -> Receive to Stock පියවර දෙකේ තහවුරු කිරීම.',
    icon: Wrench,
    steps: [
      {
        stepTitle: '1. Team අත ඇති භාණ්ඩ මුලින්ම "Need to be Repaired" ලෙස Site එකට Return කළ යුතුය',
        detail:
          'Field Team එකක් සතු භාණ්ඩ හෝ යන්ත්‍රෝපකරණ කෙලින්ම Head Office හෝ Region වෙත Repair යැවිය නොහැක. මුලින්ම "Team Returns" හරහා "Need to be Repaired" තෝරා අදාළ Site එකට Return කරන්න. එවිට Team එකේ වගකීම ඉවත් වී, භාණ්ඩය Site එකේ වෙනම "Needs Repair" තත්ත්වය යටතේ Repair යැවීමට සූදානම් වේ.',
      },
      {
        stepTitle: '2. Service / Repair යැවීම සහ Sub-Site -> Regional අනුමැති නීතිය',
        detail:
          'Site Branch Stock, Main Central Stock හෝ "Service & Repairs" පිටුවෙන් "Send to Service / Repair" ක්ලික් කර Active හෝ "Needs Repair" Serial Number එක තෝරන්න. HQ හෝ Regional වෙතින් කෙලින්ම "Sent to Service / Repair" ලෙස නිකුත් කළ හැකි අතර, Sub-Site ඉල්ලීම් "Pending Regional Approval" වී Parent Regional ශාඛාව (හෝ Main Admin) අනුමත කළ පසු ("Approved - Ready to Release") පිටතට යැවේ.',
      },
      {
        stepTitle: '3. Dashboard Priority Queue සහ අයිති ශාඛාවේ "Currently In" පෙන්වීම',
        detail:
          'සක්‍රීය Repair කටයුතු Dashboard එකේ ඉහළින්ම ඇති "Priority Service & Repair Queue" හි ප්‍රමුඛතාවයෙන් පෙන්වයි. අදාළ නොවන වෙනත් ශාඛාවල නිලධාරීන්ට එම Repair විස්තර බැලීමට, යැවීමට හෝ භාරගැනීමට අවසර නැත. Repair යැවූ භාණ්ඩ අයිති Site Stock එකේ "Sent to Service / Repair" සහ "Currently In: [ස්ථානය]" ලෙස නොමැකී පෙන්වයි.',
      },
      {
        stepTitle: '4. පියවර දෙකේ අවසානය: "Repair Done & Ready" -> "Receive to Stock" (Site Stock පමණයි)',
        detail:
          'පියවර 4 (Repair Done & Ready to Release Back): Head Office වෙත යැවූ Repair එකක් "Repair Done & Ready to Release Back" කළ හැක්කේ Head Office / Central HQ නිලධාරීන්ට පමණි; Region එකකට යැවූ Repair එකක් එම අදාළ Region නිලධාරීන්ට පමණක් කළ හැක (Sub-Site නිලධාරීන්ට මෙය කළ නොහැක). පියවර 5 (Receive to Stock): "Repair Done & Ready to Release Back" වූ පසු පමණක්, අදාළ Site/Region/HQ නිලධාරියාට "Receive to Stock" ක්ලික් කර භාණ්ඩය Site Stock (Active) වෙත පමණක් භාරගත හැක — කිසිවිටෙක කෙලින්ම Team එකකට නොයයි (Team එකකට දීමට නව Issue to Team වවුචරයක් දැමිය යුතුය).',
      },
    ],
    keyRules: [
      'ශාඛා ආරක්ෂාව: Main Admin, අදාළ Regional ශාඛාව සහ අයිති Sub-Site හැර වෙනත් ශාඛාවල Users ලට Repair කටයුතු සඳහා අවසර නැත.',
      'දැඩි අවසාන තහවුරු කිරීම (RBAC): "Repair Done & Ready to Release Back" කළ හැක්කේ අදාළ Head Office හෝ Region නිලධාරීන්ට පමණි — Sub-Site Users ලට අවහිර කර ඇත.',
      'Site Stock වෙත පමණක් භාරගැනීම: "Receive to Stock" සක්‍රීය වන්නේ Repair Done වූ පසුව පමණක් වන අතර භාණ්ඩය සැමවිටම Site Stock (Active) වෙත ලැබී Repair History සහ Audit Trail හි සුරැකේ.',
    ],
  },
  {
    id: 'ch-11-foc-reconciliation',
    number: '11 වන පරිච්ඡේදය',
    category: 'reports',
    roleBadge: 'HQ, ශාඛා නිලධාරීන් සහ Coordinators',
    screenPath: 'Client FOC Balance · Projects · Dashboard',
    title: 'Client FOC Balance, SLT Reconciliation Format (Annex 1), පියවර 4 FOC අදියර සහ දින 4 මතක් කිරීම්',
    summary:
      'නිල පිටු 5 SLT Reconciliation Format (Annex 1) Excel වාර්තා ලබාගැනීම, FOC ව්‍යාපෘති සඳහා ස්වයංක්‍රීය පියවර 4 Stage Stepper පාලනය, Export කිරීමට පෙර පරීක්ෂාව සහ දින 4+ ප්‍රමාද මතක් කිරීම් කළමනාකරණය.',
    icon: Layers,
    steps: [
      {
        stepTitle: '1. SLT Reconciliation Format (ප්‍රධාන පිටු 5 Annex 1) සහ Standard FOC Balance',
        detail:
          'වම් මෙනුවෙන් "Client FOC Balance" විවෘත කරන්න. ප්‍රථමයෙන් සහ Default ලෙස "SLT Reconciliation Format" තේරී පවතින අතර එහි නිල Annex 1 පිටු 5ම සජීවීව ඇත: (1) Store Location Details (Coordinator හා ගබඩා/GPS විස්තර), (2) Physical Stock details (නිකුත් නොකළ තොග හා Drum/Serial අංක; SLT Item Code හිස් නම් "OFFLINE" ලෙස පෙන්වයි), (3) WIP-PAT pending (වැඩ ක්‍රියාත්මක වන Projects වල FOC භාණ්ඩ), (4) PAT Completed (Invoice HQ Submission Pending) (නිල Annex 1 තීරු පිළිවෙළටම), සහ (5) Summary (SLT system Qty [a] ඇතුළත් කර සජීවී Deviation [a-b] සහ ස්වයංක්‍රීය SUMIF/SUMIFS Excel සූත්‍ර ලබාගන්න). වෙනත් Clients සඳහා "Standard FOC Balance" ටැබ් එක භාවිත කළ හැකි අතර ඉහළ Filter තීරුවෙන් (All Island-wide / Area-Store / Project, Store, Project, Client, Manager, Stage/Overdue 4+ Days) තිරයේ හා Excel වාර්තාවේ දෙකෙහිම දත්ත එක ලෙස Filter වේ.',
      },
      {
        stepTitle: '2. ස්වයංක්‍රීය පියවර 4 FOC අදියර (4-Step Stage Stepper) සහ FOC-නොවන Projects වෙන්කිරීම',
        detail:
          'Client FOC සම්බන්ධ වූ Projects සඳහා Projects වගුවේ, Project Details වල සහ Client FOC Balance හි වර්ණවත් 4-Step Progress Stepper එකක් පෙන්වයි: පියවර 1 "In Stock / Store" (Client FOC Stock-In ඇතුළත් කළ විට පමණක් ස්වයංක්‍රීයව සක්‍රීය වේ) -> පියවර 2 "WIP - PAT Pending" (FOC බඩු ඉල්ලුම්/නිකුත් කිරීමක් හෝ FOC Usage සටහන් කළ සැණින් ඉබේම ඉදිරියට යයි; දැඩි No-Downgrade නීතිය නිසා දැනටමත් පියවර 3 හෝ 4 හි ඇති Projects කිසිවිටෙක ආපසු පහළට නොවැටේ) -> පියවර 3 "PAT Completed (Invoice HQ Submission Pending)" ("Mark PAT Completed ->" 1-Click බටන් එකෙන් හෝ Project එකේ Status "Completed" කළ විට එන Smart Prompt එකෙන් Manually තෝරන්න) -> පියවර 4 "Invoiced / Closed" (තහවුරු කිරීමකින් පසු "Mark Invoiced / Closed" ලෙස Manually වසා දැමිය හැක; වැසූ Projects සක්‍රීය Annex 1 වලින් ඉවත් වී Standard FOC ඉතිහාසයේ සුරැකේ). FOC නොමැති Projects වල මෙම Stepper හෝ Alerts කිසිවිටෙක නොපෙන්වයි.',
      },
      {
        stepTitle: '3. Export කිරීමට පෙර අදියර පරීක්ෂාව ("Verify Project Stages Before Export")',
        detail:
          '"Export Official SLT Annex 1 (.xlsx)" ක්ලික් කළ සැණින් Excel ගොනුව බාගැනීමට පෙර "Verify Project Stages Before Export" පරීක්ෂණ කවුළුව විවෘත වේ. එහි Export එකට ඇතුළත් වන සියලුම "WIP - PAT Pending" සහ "PAT Completed - Inv Pending" Projects පෙන්වන අතර, මෑතකදී PAT හෝ Invoice අවසන් වූ ඕනෑම Project එකක් එතැනින්ම 1-Click මගින් යාවත්කාලීන කර "Looks Good — Download Excel Now" ක්ලික් කර නිවැරදිම .xlsx වාර්තාව බාගත හැක.',
      },
      {
        stepTitle: '4. දින 4+ ප්‍රමාද වූ අදියර මතක් කිරීම් (4-Day Overdue Reminders)',
        detail:
          'FOC සම්බන්ධ Project එකක් දින 4කට වඩා වැඩි කාලයක් "WIP - PAT Pending" හෝ "PAT Completed - Inv Pending" අදියරේ රැඳී ඇත්නම් (අවසන් වරට Stage යාවත්කාලීන කළ දිනය අනුව) එය ස්වයංක්‍රීයව "Overdue 4+ Days" ලෙස සලකුණු වේ. "Client FOC Balance" ඉහළින් ඇති Amber Reminder තීරුවෙන් සහ ප්‍රධාන "Dashboard" හි දැන්වීමෙන් එවැනි Projects ගණන බලා 1-Click මගින් ඒවා පමණක් Filter කර වහාම යාවත්කාලීන කළ හැක.',
      },
    ],
    keyRules: [
      'FOC-නොවන Projects සම්පූර්ණයෙන් වෙන්ව පවතී: Client FOC වාර්තා නොමැති සාමාන්‍ය Projects වල 4-Step FOC Stepper නොපෙන්වන අතර දින 4 මතක් කිරීම්, Client FOC Balance සහ SLT Annex 1 වලින් සම්පූර්ණයෙන් ඉවත්ව තබා ඇත.',
      'දැඩි No-Downgrade නීතිය: ස්වයංක්‍රීය ඉදිරි ගමන Stage 1 සිට Stage 2 දක්වා පමණක් සිදුවන අතර Manually සැකසූ PAT Completed හෝ Invoiced / Closed අදියර කිසිවිටෙක පහළට නොවැටේ.',
      'නිවැරදි Excel වාර්තා: HQ වෙත SLT Annex 1 (.xlsx) යැවීමට පෙර "Verify Project Stages Before Export" කවුළුව හරහා PAT/Invoice තත්ත්වයන් තහවුරු කර බාගන්න.',
    ],
  },
  {
    id: 'ch-12',
    number: '12 වන පරිච්ඡේදය',
    category: 'reports',
    roleBadge: 'සියලුම නිලධාරීන් / Main Admin',
    screenPath: 'Main Central Stock · Document Templates · Audit Trail · Recycle Bin',
    title: 'තොග වාර්තා, Document Formats, අත්සන් (Signatures) සහ Cloud-ආරක්ෂිත Backups',
    summary:
      'ඕනෑම භාණ්ඩයක සම්පූර්ණ ගමන් මග පරීක්ෂා කිරීම, ආයතනයේ ලිපි ශීර්ෂ සහ අත්සන් සැකසීම, සහ Logout හෝ System Flush වලින් පසුවත් සුරැකී පවතින Cloud Backups මගින් දත්ත ආරක්ෂා කරගැනීම.',
    icon: FileText,
    steps: [
      {
        stepTitle: '1. සම්පූර්ණ තොග පරීක්ෂණ වාර්තා (A4 / PDF) ලබාගැනීම',
        detail:
          '"Main Central Stock" හෝ "Site Branch Stock" හි ඕනෑම භාණ්ඩ පේළියක් මත ක්ලික් කළ විට එහි සම්පූර්ණ ප්‍රවාහය (Main -> Regional -> Sub-Site -> Team -> Usage & Wastage -> Service/Repairs -> Balance) පෙන්වන අතර A4/PDF ලෙස Print හෝ Download කළ හැක. Client FOC වාර්තා එක් එක් භාණ්ඩයට හෝ මුළු Project එකටම ගත හැක.',
      },
      {
        stepTitle: '2. Document Formats, Digital/Hand අත්සන් සහ Cloud-ආරක්ෂිත Backups',
        detail:
          '"Document Templates" තුළ Main Admin හට ISO 9001:2015 ආකෘති හෝ ආයතනයේ PDF/Image Letterhead (උපරිම 1MB) Upload කිරීමටත්, Prepared/Approved/Reviewed නම් සහ Digital Signatures සුරැකීමටත් හැක. පෑනෙන් අත්සන් කිරීමට අවශ්‍ය නම් "Off Digital Signature" ක්‍රියාත්මක කරන්න. සෑම Delete කිරීමක්ම Admin Password පරීක්ෂාවෙන් පසු "Recycle Bin" වෙත යන අතර "Audit Trail" හි සටහන් වේ. Header වෙතින් Save කරන System Backups ආරක්ෂිතව Cloud හි සුරැකෙන බැවින් Logout වී නැවත පැමිණියත් හෝ Full System Flush එකකින් පසුවත් Restore කළ හැක.',
      },
    ],
    keyRules: [
      'ඕනෑම වවුචරයක් Digital Signature සමඟ හෝ පෑනෙන් අත්සන් කිරීමට ("Off Digital Signature") මුද්‍රණය කළ හැක.',
      'Cloud-ආරක්ෂිත Backups, Logout වීමකින් හෝ Full System Flush එකකින් නොමැකී පවතින බැවින් Admin හට ඕනෑම වේලාවක Restore කළ හැක.',
      'මකන ලද දත්ත Recycle Bin වෙත යන අතර සෑම ක්‍රියාවක්ම Audit Trail හි සටහන් වේ.',
    ],
  },
];

// ==================== 4 DOCUMENT FORMAT SLOTS (CONCISE & PRACTICAL) ====================
const FORMAT_GROUPS_MATRIX_EN: FormatSlotGuide[] = [
  {
    code: 'FORMAT-01',
    title: 'Requisition, Team Issue & Daily Usage Format',
    affectsTo: [
      'RN — Stock Requisitions',
      'IN — Issue to Teams & Gate Pass',
      'PU — Material Usage / Daily Progress Vouchers',
      'TSR — Team In-Hand Stock Balance Report',
    ],
  },
  {
    code: 'FORMAT-02',
    title: 'Goods Receipt (GRN), Client FOC & Returns Format',
    affectsTo: [
      'GRN — Goods Receipt Notes (Supplier & Site)',
      'FOC — Client Free-Issue Material Receipt Vouchers',
      'RV — Team Stock Return Vouchers',
      'BRM — Branch Return Vouchers',
    ],
  },
  {
    code: 'FORMAT-03',
    title: 'Official Supplier Purchase Order Format',
    affectsTo: ['PO — Supplier Purchase Orders (Commercial Pricing & Terms)'],
  },
  {
    code: 'FORMAT-04',
    title: 'Return to Vendor (RTV) & Debit Note Format',
    affectsTo: [
      'RTV — Supplier Return / Official Debit Note',
      'GATE-PASS — Outward Supplier Return Gate Pass',
    ],
  },
];

const FORMAT_GROUPS_MATRIX_SI: FormatSlotGuide[] = [
  {
    code: 'FORMAT-01',
    title: 'බඩු ඉල්ලුම්පත්, Team නිකුත් කිරීම් සහ භාවිත වවුචර් ආකෘතිය',
    affectsTo: [
      'RN — Stock Requisitions (ශාඛා බඩු ඉල්ලුම්පත්)',
      'IN — Issue to Teams සහ Gate Pass',
      'PU — Material Usage / Daily Progress වවුචර්',
      'TSR — Team In-Hand Stock ශේෂ වාර්තාව',
    ],
  },
  {
    code: 'FORMAT-02',
    title: 'භාණ්ඩ භාරගැනීම් (GRN), Client FOC සහ ආපසු භාරදීමේ ආකෘතිය',
    affectsTo: [
      'GRN — Goods Receipt Notes (ප්‍රධාන සහ ශාඛා භාරගැනීම්)',
      'FOC — Client නොමිලේ භාණ්ඩ භාරගැනීමේ වවුචර්',
      'RV — Team Returns (කණ්ඩායම් ආපසු භාරදීම්)',
      'BRM — Branch Returns (ශාඛා ආපසු යැවීම්)',
    ],
  },
  {
    code: 'FORMAT-03',
    title: 'නිල සැපයුම්කරු ඇණවුම් ආකෘතිය (Purchase Order)',
    affectsTo: ['PO — Supplier Purchase Orders (මිල ගණන් සහ කොන්දේසි සහිත)'],
  },
  {
    code: 'FORMAT-04',
    title: 'සැපයුම්කරු ආපසු යැවීම් (RTV) සහ Debit Note ආකෘතිය',
    affectsTo: [
      'RTV — Supplier Return / නිල Debit Note වවුචරය',
      'GATE-PASS — භාණ්ඩ පිටතට යැවීමේ Gate Pass පත්‍රිකාව',
    ],
  },
];

// ==================== CLEAR ROLE PERMISSIONS MATRIX (WHO CAN DO WHAT) ====================
const ROLE_PERMISSIONS_EN: RolePermissionGuide[] = [
  {
    role: 'Main Admin (Head Office / Super Admin)',
    scope: 'Full Company Access — Central HQ + All Regional & Sub-Site Branches',
    canDo: [
      'Register/edit/delete Master Items (including SLT/Client Item Codes), Suppliers, Industry-Locked Clients (SLT-Mobitel, Dialog Axiata, Hutch, Custom), Branches, Sub-Sites & Field Teams',
      'Create/edit/delete Project Sections, Templates & Main Projects',
      'Create/manage Staff User accounts, Document Templates, Signatures, Backups & Recycle Bin',
      'Create Supplier POs (bulk qty), receive Main GRNs with 1-by-1 Serial Numbers, log Client FOC (auto-activating Stage 1), manage 4-Step FOC Reconciliation Stages (PAT Completed / Invoiced & Closed), run Pre-Export Review Gate & export Official 5-Sheet SLT Annex 1 (.xlsx), approve Requisitions & Service/Repair requests, mark HQ repairs "Repair Done & Ready", confirm "Receive to Stock", and run Vendor RTV',
    ],
    cannotDo: [
      'Cannot approve or dispatch more than real-time available stock (0-stock items are blocked; partial stock uses "Send Available Only" + "Short-Closed")',
      'Cannot dispatch a Team-held item straight to repair without first logging a Team Return ("Need to be Repaired"), or return a repaired asset directly to a Team (Site Stock only)',
      'Cannot save a GRN for serialized Machinery/Tools/Vehicles without entering exact unique Serial Numbers (duplicates are blocked)',
      'Cannot downgrade a manually marked Stage 3 ("PAT Completed") or Stage 4 ("Invoiced / Closed") FOC project via auto-progression, or delete/rename an issued Field Team / active Sub-Site',
    ],
  },
  {
    role: 'Branch Admin / Regional Site Supervisor',
    scope: 'Assigned Regional Site(s) + Linked Child Sub-Sites',
    canDo: [
      'Request Normal & Client FOC stock from Central HQ (RN) and confirm Site Receipts (GRN, capped at <= Dispatched Qty)',
      'Issue stock directly to linked Sub-Sites ("Issue to Sub-Sites") & approve/reject Sub-Site Requisitions and Sub-Site Service / Repair requests strictly for their own Parent Regional Branch\'s child Sub-Sites',
      'Send own-branch Active or "Needs Repair" Machinery/Tools/Vehicles to Head Office or External Service Center, mark repairs routed to their Region as "Repair Done & Ready to Release Back", and confirm "Receive to Stock" for designated returns',
      'Register new Projects under existing Sections, advance FOC project stages (PAT Completed / Invoiced), review 4-day overdue FOC reminders & export filtered Client FOC Balance / SLT Annex 1 sheets, issue to Teams (IN), log Daily Usage (PU), process Returns (RV/BRM) & transfer own-site Teams',
    ],
    cannotDo: [
      'Cannot view, approve, mark done, or receive Service/Repair records belonging to other unrelated Regional Branches, or mark Head Office repairs done',
      'Cannot approve or reject Sub-Site stock requests belonging to other Regional Branches, or dispatch above live Parent Branch stock',
      'Cannot create/edit/delete Project Sections, Main Projects, Master Items, Branches, or Field Teams (View-Only)',
      'Cannot view or modify stock belonging to other unassigned branches',
    ],
  },
  {
    role: 'Branch System User / Sub-Site Officer',
    scope: 'Strictly Locked to Assigned Site or Sub-Site Branch',
    canDo: [
      'Submit Stock Requisitions (Sub-Site requests auto-lock to their Parent Regional Branch showing live Parent stock only)',
      'Confirm incoming stock receipts (GRN, strictly capped at <= Dispatched Qty), filter Site Stock by Materials vs. Machinery, and initiate Sub-Site Service / Repair requests ("Pending Regional Approval") from Active or "Needs Repair" Site Stock',
      'Receive repaired assets back into Site Stock ("Receive to Stock") ONLY after Head Office or Region marks them "Repair Done & Ready to Release Back"',
      'Register Projects under existing Sections, view own-branch Client FOC Balance & 4-day overdue alerts, issue stock to Teams (IN), record Daily Usage (PU) & process Returns (RV including "Need to be Repaired" / BRM)',
    ],
    cannotDo: [
      'Cannot mark a Service/Repair as "Repair Done & Ready to Release Back" (strictly restricted to Head Office or the designated Regional Hub) or receive an asset back before Repair Done',
      'Cannot route Sub-Site stock requests to Central HQ, release Sub-Site Service/Repair units without Parent Regional Branch approval, or view repairs from other branches',
      'Cannot create/edit/delete Project Sections, Master Data, Field Teams, Users, or Company Templates',
      'Cannot access Central Warehouse PO/GRN/RTV, Admin Backups, or other branches',
    ],
  },
];

const ROLE_PERMISSIONS_SI: RolePermissionGuide[] = [
  {
    role: 'Main Admin (ප්‍රධාන කාර්යාලය / Super Admin)',
    scope: 'සම්පූර්ණ පද්ධති බලතල — ප්‍රධාන ගබඩාව සහ සියලුම ශාඛා/Sub-Sites',
    canDo: [
      'Master Items (SLT/Client Item Codes ඇතුළුව Materials හා Serialized Machinery/Tools/Vehicles), Suppliers, Industry-Locked Clients (SLT-Mobitel, Dialog Axiata, Hutch, Custom), ශාඛා, Sub-Sites සහ Field Teams ලියාපදිංචි කිරීම හා පාලනය',
      'Project Sections, Templates සහ Main Projects සෑදීම, වෙනස් කිරීම හා මැකීම',
      'නිලධාරී ගිණුම් (Users), Document Formats, Digital Signatures, Cloud Backups සහ Recycle Bin පාලනය',
      'Supplier PO (Bulk) දැමීම, 1-by-1 Serial Numbers සමඟ Main GRN භාරගැනීම, Client FOC දැමීම (Stage 1 ඉබේ සක්‍රීය වේ), 4-Step FOC අදියර පාලනය, Pre-Export පරීක්ෂාව සහ නිල පිටු 5 SLT Annex 1 (.xlsx) Export කිරීම, Requisitions හා Service/Repair Approve කිරීම, Head Office Repair "Repair Done & Ready" කිරීම, "Receive to Stock" සහ RTV යැවීම',
    ],
    cannotDo: [
      'සැපයුම් ගබඩාවේ සජීවීව ඇති තොගයට වඩා වැඩි ප්‍රමාණයක් Approve හෝ නිකුත් කළ නොහැක (තොග 0 නම් අවහිර වේ; අර්ධ තොග "Send Available Only" + "Short-Closed")',
      'Team එකක් අත ඇති භාණ්ඩ මුලින් "Need to be Repaired" ලෙස Site එකට Return නොකර කෙලින්ම Repair යැවීම හෝ අලුත්වැඩියා කළ භාණ්ඩ කෙලින්ම Team එකකට භාරදීම කළ නොහැක',
      'Machinery/Tools/Vehicles GRN වලදී අනන්‍ය Serial Numbers නොමැතිව හෝ Duplicate Serials සමඟ Save කළ නොහැක',
      'Manually "PAT Completed" හෝ "Invoiced / Closed" කළ FOC ව්‍යාපෘති ස්වයංක්‍රීයව පහළට නොවැටෙන අතර, බඩු නිකුත් කළ Team හෝ ගනුදෙනු ඇති Sub-Site Delete/Rename කළ නොහැක',
    ],
  },
  {
    role: 'Branch Admin / Regional ශාඛා පරීක්ෂක',
    scope: 'තමන්ට Assign කළ Regional ශාඛාව(න්) සහ ඒ යටතේ ඇති Sub-Sites',
    canDo: [
      'ප්‍රධාන ගබඩාවෙන් Normal හා FOC බඩු ඉල්ලුම් කිරීම (RN) සහ භාණ්ඩ භාරගැනීම (GRN — යැවූ ප්‍රමාණයට <= සීමා වේ)',
      'තම Sub-Sites වෙත කෙලින්ම බඩු නිකුත් කිරීම ("Issue to Sub-Sites") සහ තමන්ට අයත් Child Sub-Site බඩු ඉල්ලුම්පත් මෙන්ම Service/Repair ඉල්ලීම් Approve/Reject කිරීම',
      'තම Regional ශාඛාවේ Active හෝ "Needs Repair" Machinery/Tools/Vehicles Service වෙත යැවීම, තම Region වෙත එවූ Repair "Repair Done & Ready to Release Back" කිරීම සහ "Receive to Stock" තහවුරු කිරීම',
      'පවතින Section එකකට Project Register කිරීම, FOC අදියර (PAT Completed / Invoiced) යාවත්කාලීන කිරීම, දින 4+ ප්‍රමාද FOC මතක් කිරීම් හා SLT Annex 1 වාර්තා බැලීම, Teams වෙත බඩු දීම (IN), Usage (PU), Returns (RV/BRM) සහ තම Site එකේ Team Transfer කිරීම',
    ],
    cannotDo: [
      'වෙනත් අදාළ නොවන Regional ශාඛාවල Service/Repair බැලීමට, Approve කිරීමට, Repair Done කිරීමට හෝ භාරගැනීමට නොහැක (Head Office Repair ද Done කළ නොහැක)',
      'වෙනත් Regional ශාඛාවලට අයත් Sub-Site ඉල්ලුම්පත් Approve/Reject කිරීමට හෝ තම Parent ශාඛාවේ සජීවී තොගයට වඩා නිකුත් කිරීමට නොහැක',
      'Project Sections, Main Projects, Master Items, ශාඛා හෝ Field Teams සෑදීම/වෙනස් කිරීම/මැකීම කළ නොහැක',
      'තමන්ට අයත් නොවන වෙනත් ශාඛාවල තොග බැලීමට හෝ වෙනස් කිරීමට නොහැක',
    ],
  },
  {
    role: 'Branch System User / Sub-Site නිලධාරියා',
    scope: 'තමන්ට Assign කළ ශාඛාවට හෝ Sub-Site එකට පමණක් සීමා වේ',
    canDo: [
      'බඩු ඉල්ලුම්පත් යැවීම (Sub-Site ඉල්ලුම්පත් ඉබේම Parent Regional ශාඛාවට Lock වී එහි සජීවී තොගය පමණක් පෙන්වයි)',
      'ලැබෙන භාණ්ඩ භාරගැනීම (GRN — යැවූ ප්‍රමාණයට <= සීමා වේ), Site Stock හි Materials හා Machinery වෙනම බැලීම සහ Active හෝ "Needs Repair" භාණ්ඩ සඳහා Service/Repair ඉල්ලීම් ("Pending Regional Approval") යොමු කිරීම',
      'Head Office හෝ Region විසින් "Repair Done & Ready to Release Back" කළ පසුව පමණක් "Receive to Stock" මගින් අයිති Site Stock වෙත භාරගැනීම',
      'Project Register කිරීම, තම ශාඛාවේ Client FOC Balance සහ දින 4+ මතක් කිරීම් බැලීම, Teams වෙත බඩු දීම (IN), Usage (PU) සහ Returns ("Need to be Repaired" ඇතුළුව RV/BRM)',
    ],
    cannotDo: [
      'Repair එකක් "Repair Done & Ready to Release Back" ලෙස සලකුණු කිරීමට හෝ Repair Done වීමට පෙර භාරගැනීමට Sub-Site නිලධාරීන්ට කිසිවිටෙක අවසර නැත',
      'Sub-Site ඉල්ලුම්පත් Central HQ වෙත යොමු කිරීමට, Parent Regional අනුමැතිය නොමැතිව Service/Repair භාණ්ඩ නිකුත් කිරීමට හෝ වෙනත් ශාඛාවල Repair බැලීමට නොහැක',
      'Project Sections, Master දත්ත, Field Teams, Users හෝ Document Templates සැකසිය නොහැක',
      'ප්‍රධාන ගබඩා PO/GRN/RTV, Cloud Backups හෝ වෙනත් ශාඛාවල දත්ත වෙත පිවිසිය නොහැක',
    ],
  },
];

export const SystemUserGuideView: React.FC<SystemUserGuideViewProps> = ({
  onBackToOverview,
  onOpenSignup,
  onOpenLogin,
  initialLanguage = 'en',
  isInsideWorkspaceModal = false,
}) => {
  const { platformPricing } = useStock();
  const pricingMetrics = computePlatformPricingMetrics(platformPricing);

  const [guideLang, setGuideLang] = useState<GuideLanguage>(initialLanguage);

  useEffect(() => {
    setGuideLang(initialLanguage);
  }, [initialLanguage]);

  const [selectedCategory, setSelectedCategory] = useState<'all' | GuideCategory>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [pdfSuccessMessage, setPdfSuccessMessage] = useState<string | null>(null);

  // Load Noto Sans Sinhala from Google Fonts so Sinhala text on screen & canvas PDF looks crisp
  useEffect(() => {
    const fontId = 'apex-noto-sans-sinhala-font';
    if (!document.getElementById(fontId)) {
      const link = document.createElement('link');
      link.id = fontId;
      link.rel = 'stylesheet';
      link.crossOrigin = 'anonymous';
      link.href =
        'https://fonts.googleapis.com/css2?family=Noto+Sans+Sinhala:wght@400;500;600;700;800&display=swap';
      document.head.appendChild(link);
    }
  }, []);

  const activeChapters = guideLang === 'si' ? GUIDE_CHAPTERS_SI : GUIDE_CHAPTERS_EN;
  const activeFormatMatrix = guideLang === 'si' ? FORMAT_GROUPS_MATRIX_SI : FORMAT_GROUPS_MATRIX_EN;
  const activeRoles = guideLang === 'si' ? ROLE_PERMISSIONS_SI : ROLE_PERMISSIONS_EN;

  const filteredChapters = activeChapters.filter((ch) => {
    const matchesCat = selectedCategory === 'all' || ch.category === selectedCategory;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return matchesCat;
    const inTitle =
      ch.title.toLowerCase().includes(q) ||
      ch.summary.toLowerCase().includes(q) ||
      ch.screenPath.toLowerCase().includes(q);
    const inSteps = ch.steps.some(
      (s) => s.stepTitle.toLowerCase().includes(q) || s.detail.toLowerCase().includes(q)
    );
    const inRules = ch.keyRules.some((r) => r.toLowerCase().includes(q));
    return matchesCat && (inTitle || inSteps || inRules);
  });

  // ==================== ENGLISH VECTOR A4 PDF GENERATOR ====================
  const generateEnglishVectorPdf = () => {
    const pdfSafeText = (raw: string): string =>
      raw
        .replace(/\u2192|→/g, '->')
        .replace(/\u2014|\u2013|—|–/g, ' - ')
        .replace(/\u2022|\u00B7|•|·/g, '-')
        .replace(/\u2713|\u2714|✓|✔/g, '[x]')
        .replace(/[\u201C\u201D“”]/g, '"')
        .replace(/[\u2018\u2019‘’]/g, "'")
        .replace(/[^\x20-\x7E\n]/g, '')
        .replace(/\s{2,}/g, ' ')
        .trim();

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const marginX = 14;
    const contentW = pageW - marginX * 2;
    const innerPadX = 4.5;
    const innerTextW = contentW - innerPadX * 2 - 2;
    let y = 14;

    const ensureSpace = (neededMm: number) => {
      if (y + neededMm > pageH - 18) {
        doc.addPage();
        doc.setFillColor(12, 24, 54);
        doc.rect(marginX, 10, contentW, 6.5, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(245, 185, 66);
        doc.text('APEXSTOX - OFFICIAL SYSTEM USER GUIDE (ENGLISH)', marginX + 3, 14.5);
        doc.setTextColor(255, 255, 255);
        doc.text(`Edition ${new Date().getFullYear()}`, pageW - marginX - 3, 14.5, { align: 'right' });
        y = 22;
      }
    };

    // Cover Banner
    doc.setFillColor(12, 24, 54);
    doc.roundedRect(marginX, y, contentW, 27, 3, 3, 'F');
    doc.setFillColor(245, 185, 66);
    doc.rect(marginX, y + 25, contentW, 2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(245, 185, 66);
    doc.text('PRACTICAL STEP-BY-STEP OPERATIONS HANDBOOK (ENGLISH EDITION)', marginX + 6, y + 7.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(255, 255, 255);
    doc.text('APEXSTOX - SYSTEM USER GUIDE', marginX + 6, y + 15.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(226, 232, 240);
    doc.text(
      'How to Operate Central Warehouse, Site Branches, Sub-Sites, Field Teams, Client FOC & Reports',
      marginX + 6,
      y + 21.5
    );
    y += 33;

    // 4-Phase Quick Overview
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(12, 24, 54);
    doc.text('DAILY OPERATIONS QUICK FLOW (4 PHASES)', marginX, y);
    y += 4;

    const phases = [
      'Phase 1 - Initial Setup (Ch. 01-04): Register Master Items (Materials & Serialized Machinery/Tools/Vehicles), Suppliers/Industry-Locked Clients, Regional & Sub-Site Branches, Project Sections/Projects, Field Teams & Staff Accounts.',
      'Phase 2 - Inbound Stock (Ch. 05): Issue Bulk Supplier POs, confirm GRN receipts with 1-by-1 Serial Numbers into Central Warehouse & log Client Free Stock (FOC) (auto-activating Stage 1).',
      'Phase 3 - Daily Site Operations & Service (Ch. 06-10): Submit Requisitions (RN), Issue to Sub-Sites, Issue to Teams (IN), log Daily Usage (PU), handle Returns (RV/BRM/RTV) & manage Asset Service / Repair.',
      'Phase 4 - FOC Reconciliation, SLT Annex 1 & Controls (Ch. 11-12): Manage 4-Step FOC Stages, 4-Day Overdue Reminders, Pre-Export Review Gate & 5-Sheet SLT Reconciliation Format (.xlsx), Traceability PDFs, Document Formats, Audit Trail & Backups.',
    ];

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const wrappedPhases = phases.map((p) => doc.splitTextToSize(`- ${pdfSafeText(p)}`, innerTextW));
    const phaseLinesCount = wrappedPhases.reduce((acc, lines) => acc + lines.length, 0);
    const phaseBoxH = 5 + phaseLinesCount * 3.8 + (phases.length - 1) * 1.4;

    doc.setFillColor(250, 246, 238);
    doc.setDrawColor(220, 165, 70);
    doc.roundedRect(marginX, y, contentW, phaseBoxH, 2, 2, 'FD');

    let py = y + 5;
    doc.setTextColor(15, 23, 42);
    wrappedPhases.forEach((lines) => {
      doc.text(lines, marginX + innerPadX, py);
      py += lines.length * 3.8 + 1.4;
    });
    y += phaseBoxH + 6;

    // Chapters 01 to 10
    GUIDE_CHAPTERS_EN.forEach((ch) => {
      ensureSpace(46);

      doc.setFillColor(12, 24, 54);
      doc.roundedRect(marginX, y, contentW, 8.2, 1.5, 1.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(245, 185, 66);
      doc.text(
        pdfSafeText(`${ch.number.toUpperCase()} | ${ch.roleBadge.toUpperCase()} | ${ch.screenPath}`),
        marginX + innerPadX,
        y + 5.5
      );
      y += 11.5;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.8);
      doc.setTextColor(15, 23, 42);
      const titleLines = doc.splitTextToSize(pdfSafeText(ch.title), contentW);
      doc.text(titleLines, marginX, y);
      y += titleLines.length * 4.4 + 0.5;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(71, 85, 105);
      const summaryLines = doc.splitTextToSize(pdfSafeText(ch.summary), contentW);
      doc.text(summaryLines, marginX, y);
      y += summaryLines.length * 3.8 + 2.5;

      ch.steps.forEach((st) => {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        const stepTitleLines = doc.splitTextToSize(pdfSafeText(st.stepTitle), innerTextW);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        const detailLines = doc.splitTextToSize(pdfSafeText(st.detail), innerTextW);

        const titleH = stepTitleLines.length * 4;
        const detailH = detailLines.length * 3.8;
        const boxH = 4 + titleH + 1.5 + detailH + 3;
        ensureSpace(boxH + 3);

        doc.setFillColor(253, 250, 245);
        doc.setDrawColor(220, 165, 70);
        doc.roundedRect(marginX, y, contentW, boxH, 1.5, 1.5, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(12, 24, 54);
        doc.text(stepTitleLines, marginX + innerPadX, y + 4.8);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(51, 65, 85);
        doc.text(detailLines, marginX + innerPadX, y + 4.8 + titleH + 1.2);

        y += boxH + 2.2;
      });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      const rulesText = pdfSafeText(`Key Rules: ${ch.keyRules.join('  |  ')}`);
      const ruleLines = doc.splitTextToSize(rulesText, contentW);
      ensureSpace(ruleLines.length * 3.8 + 5);
      doc.setTextColor(158, 92, 25);
      doc.text(ruleLines, marginX, y + 2);
      y += ruleLines.length * 3.8 + 5;
    });

    // Document Formats Section
    ensureSpace(55);
    doc.setFillColor(12, 24, 54);
    doc.roundedRect(marginX, y, contentW, 8.2, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(245, 185, 66);
    doc.text('DOCUMENT FORMATS REFERENCE (FORMAT-01 TO FORMAT-04)', marginX + innerPadX, y + 5.5);
    y += 11.5;

    FORMAT_GROUPS_MATRIX_EN.forEach((slot) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.6);
      const slotTitleLines = doc.splitTextToSize(pdfSafeText(`${slot.code}: ${slot.title}`), innerTextW);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      const affectsLines: string[] = [];
      slot.affectsTo.forEach((a) => {
        affectsLines.push(...doc.splitTextToSize(pdfSafeText(`- ${a}`), innerTextW - 3));
      });
      const slotH = 5 + slotTitleLines.length * 4 + affectsLines.length * 3.6 + 4;
      ensureSpace(slotH + 2.5);

      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(marginX, y, contentW, slotH, 1.5, 1.5, 'FD');

      let sy = y + 4.8;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.6);
      doc.setTextColor(12, 24, 54);
      doc.text(slotTitleLines, marginX + innerPadX, sy);
      sy += slotTitleLines.length * 4 + 1;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(51, 65, 85);
      doc.text(affectsLines, marginX + innerPadX + 2, sy);

      y += slotH + 2.2;
    });

    // Role Permissions Matrix
    ensureSpace(55);
    y += 2;
    doc.setFillColor(12, 24, 54);
    doc.roundedRect(marginX, y, contentW, 8.2, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(245, 185, 66);
    doc.text('WHO CAN DO WHAT - USER ROLE PERMISSIONS GUIDE', marginX + innerPadX, y + 5.5);
    y += 11.5;

    ROLE_PERMISSIONS_EN.forEach((r) => {
      ensureSpace(32);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(12, 24, 54);
      doc.text(pdfSafeText(`${r.role} (${r.scope})`), marginX, y);
      y += 4.5;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.9);
      doc.setTextColor(22, 101, 52);
      r.canDo.forEach((c) => {
        const lines = doc.splitTextToSize(pdfSafeText(`[CAN] ${c}`), contentW - 5);
        ensureSpace(lines.length * 3.7 + 1);
        doc.text(lines, marginX + 2.5, y);
        y += lines.length * 3.7 + 0.6;
      });

      doc.setTextColor(153, 27, 27);
      r.cannotDo.forEach((c) => {
        const lines = doc.splitTextToSize(pdfSafeText(`[LOCKED] ${c}`), contentW - 5);
        ensureSpace(lines.length * 3.7 + 1);
        doc.text(lines, marginX + 2.5, y);
        y += lines.length * 3.7 + 0.6;
      });
      y += 3;
    });

    const totalPages = doc.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setDrawColor(203, 213, 225);
      doc.line(marginX, pageH - 12, pageW - marginX, pageH - 12);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        'ApexStox Enterprise SaaS | Official System User Guide | apexstox.com | support@apexstox.com',
        marginX,
        pageH - 7.5
      );
      doc.setFont('helvetica', 'bold');
      doc.text(`Page ${p} of ${totalPages}`, pageW - marginX, pageH - 7.5, { align: 'right' });
    }

    doc.save('ApexStox_User_Guide_English.pdf');
  };

  // ==================== SINHALA NATIVE HARFBUZZ CANVAS A4 PDF GENERATOR ====================
  const generateSinhalaCanvasPdf = async () => {
    try {
      if ((document as any).fonts && (document as any).fonts.ready) {
        await (document as any).fonts.ready;
      }
    } catch {}

    const PAGE_W = 1240;
    const PAGE_H = 1754;
    const MARGIN_X = 76;
    const CONTENT_W = PAGE_W - MARGIN_X * 2;
    const INNER_PAD_X = 28;
    const INNER_TEXT_W = CONTENT_W - INNER_PAD_X * 2 - 8;
    const BOTTOM_LIMIT = PAGE_H - 95;

    const fontStack = '"Noto Sans Sinhala", "Iskoola Pota", "Nirmala UI", system-ui, sans-serif';
    const pages: HTMLCanvasElement[] = [];

    const createPage = (
      isFirstPage: boolean
    ): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; y: number } => {
      const canvas = document.createElement('canvas');
      canvas.width = PAGE_W;
      canvas.height = PAGE_H;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, PAGE_W, PAGE_H);
      ctx.textBaseline = 'top';

      if (!isFirstPage) {
        ctx.fillStyle = '#0c1836';
        ctx.fillRect(MARGIN_X, 52, CONTENT_W, 38);
        ctx.font = `700 15px ${fontStack}`;
        ctx.fillStyle = '#f5b942';
        ctx.fillText('APEXSTOX — නිල සිංහල පරිශීලක අත්පොත (USER GUIDE)', MARGIN_X + 16, 62);
        return { canvas, ctx, y: 112 };
      }
      return { canvas, ctx, y: 68 };
    };

    const drawRoundedRect = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      w: number,
      h: number,
      r: number,
      fill?: string,
      stroke?: string,
      lineWidth: number = 2
    ) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
    };

    const wrapTextLines = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] => {
      const paragraphs = text.split('\n');
      const lines: string[] = [];
      for (const para of paragraphs) {
        const words = para.trim().split(/\s+/);
        if (words.length === 0 || (words.length === 1 && words[0] === '')) {
          lines.push('');
          continue;
        }
        let currentLine = words[0];
        for (let i = 1; i < words.length; i++) {
          const word = words[i];
          const testLine = `${currentLine} ${word}`;
          if (ctx.measureText(testLine).width <= maxWidth) {
            currentLine = testLine;
          } else {
            lines.push(currentLine);
            currentLine = word;
          }
        }
        lines.push(currentLine);
      }
      return lines;
    };

    let current = createPage(true);
    pages.push(current.canvas);

    const ensureSpace = (neededPx: number) => {
      if (current.y + neededPx > BOTTOM_LIMIT) {
        current = createPage(false);
        pages.push(current.canvas);
      }
    };

    // Cover Banner
    drawRoundedRect(current.ctx, MARGIN_X, current.y, CONTENT_W, 160, 16, '#0c1836');
    current.ctx.fillStyle = '#f5b942';
    current.ctx.fillRect(MARGIN_X, current.y + 148, CONTENT_W, 12);

    current.ctx.font = `700 17px ${fontStack}`;
    current.ctx.fillStyle = '#f5b942';
    current.ctx.fillText('පද්ධතිය ක්‍රියාත්මක කරන ආකාරය පිළිබඳ ප්‍රායෝගික අත්පොත (SINHALA USER GUIDE)', MARGIN_X + 30, current.y + 24);

    current.ctx.font = `800 30px ${fontStack}`;
    current.ctx.fillStyle = '#ffffff';
    current.ctx.fillText('APEXSTOX — නිල සිංහල පරිශීලක අත්පොත', MARGIN_X + 30, current.y + 56);

    current.ctx.font = `500 17px ${fontStack}`;
    current.ctx.fillStyle = '#e2e8f0';
    current.ctx.fillText(
      'ප්‍රධාන ගබඩාව, ප්‍රාදේශීය ශාඛා, Sub-Sites, වැඩ කණ්ඩායම්, ව්‍යාපෘති සහ වාර්තා භාවිතය',
      MARGIN_X + 30,
      current.y + 104
    );
    current.y += 188;

    // 4-Phase Quick Flow
    current.ctx.font = `800 20px ${fontStack}`;
    current.ctx.fillStyle = '#0c1836';
    current.ctx.fillText('පද්ධතියේ දෛනික ක්‍රියාපටිපාටිය (ප්‍රධාන අදියර 4)', MARGIN_X, current.y);
    current.y += 30;

    const siPhases = [
      'අදියර 01 — මූලික සැකසුම් (01–04): Materials සහ Machinery/Tools/Vehicles, Suppliers/Industry-Locked Clients, ශාඛා හා Sub-Sites, Project Sections/Projects, Field Teams සහ Users සැකසීම.',
      'අදියර 02 — ගබඩාවට භාණ්ඩ ගැනීම (05): සැපයුම්කරු Bulk PO යවා 1-by-1 Serial Numbers සමඟ GRN මගින් ප්‍රධාන ගබඩාවට ගැනීම සහ Client FOC (Stage 1 ස්වයංක්‍රීයව සක්‍රීය කරමින්) සටහන් කිරීම.',
      'අදියර 03 — දෛනික වැඩබිම් මෙහෙයුම් සහ Service (06–10): බඩු ඉල්ලුම් (RN), Sub-Sites/Teams වෙත බඩු නිකුත් කිරීම (IN), දෛනික Usage (PU), Returns (RV/BRM/RTV) සහ Asset Service / Repair.',
      'අදියර 04 — FOC Reconciliation, SLT Annex 1 සහ පාලනය (11–12): පියවර 4 FOC අදියර, දින 4 මතක් කිරීම්, Pre-Export පරීක්ෂාව සහ පිටු 5 SLT Reconciliation Format (.xlsx), A4/PDF වාර්තා, Document Formats, Audit Trail සහ Backups.',
    ];

    current.ctx.font = `600 16.5px ${fontStack}`;
    const wrappedPhases = siPhases.map((s) => wrapTextLines(current.ctx, `• ${s}`, INNER_TEXT_W));
    const totalPhaseLines = wrappedPhases.reduce((acc, l) => acc + l.length, 0);
    const phaseBoxH = 26 + totalPhaseLines * 25 + (siPhases.length - 1) * 8;

    drawRoundedRect(current.ctx, MARGIN_X, current.y, CONTENT_W, phaseBoxH, 12, '#faf6ee', '#dca546', 2);
    let stY = current.y + 15;
    current.ctx.fillStyle = '#0f172a';
    wrappedPhases.forEach((lines) => {
      lines.forEach((line) => {
        current.ctx.fillText(line, MARGIN_X + INNER_PAD_X, stY);
        stY += 25;
      });
      stY += 8;
    });
    current.y += phaseBoxH + 30;

    // Chapters 01 to 10
    GUIDE_CHAPTERS_SI.forEach((ch) => {
      ensureSpace(220);

      drawRoundedRect(current.ctx, MARGIN_X, current.y, CONTENT_W, 44, 10, '#0c1836');
      current.ctx.font = `700 16px ${fontStack}`;
      current.ctx.fillStyle = '#f5b942';
      current.ctx.fillText(`${ch.number}  |  ${ch.roleBadge}  |  ${ch.screenPath}`, MARGIN_X + INNER_PAD_X, current.y + 12);
      current.y += 56;

      current.ctx.font = `800 22px ${fontStack}`;
      current.ctx.fillStyle = '#0f172a';
      wrapTextLines(current.ctx, ch.title, CONTENT_W).forEach((l) => {
        current.ctx.fillText(l, MARGIN_X, current.y);
        current.y += 30;
      });
      current.y += 4;

      current.ctx.font = `500 16.5px ${fontStack}`;
      current.ctx.fillStyle = '#334155';
      wrapTextLines(current.ctx, ch.summary, CONTENT_W).forEach((l) => {
        current.ctx.fillText(l, MARGIN_X, current.y);
        current.y += 24;
      });
      current.y += 12;

      ch.steps.forEach((st) => {
        current.ctx.font = `700 17.5px ${fontStack}`;
        const stepTitleLines = wrapTextLines(current.ctx, st.stepTitle, INNER_TEXT_W);

        current.ctx.font = `500 16.5px ${fontStack}`;
        const stepDetailLines = wrapTextLines(current.ctx, st.detail, INNER_TEXT_W);

        const boxH = 22 + stepTitleLines.length * 25 + 8 + stepDetailLines.length * 24 + 16;
        ensureSpace(boxH + 14);
        drawRoundedRect(current.ctx, MARGIN_X, current.y, CONTENT_W, boxH, 10, '#fdfaf5', '#dca546', 1.8);

        let curStepY = current.y + 14;
        current.ctx.font = `700 17.5px ${fontStack}`;
        current.ctx.fillStyle = '#0c1836';
        stepTitleLines.forEach((l) => {
          current.ctx.fillText(l, MARGIN_X + INNER_PAD_X, curStepY);
          curStepY += 25;
        });

        curStepY += 6;
        current.ctx.font = `500 16.5px ${fontStack}`;
        current.ctx.fillStyle = '#1e293b';
        stepDetailLines.forEach((l) => {
          current.ctx.fillText(l, MARGIN_X + INNER_PAD_X, curStepY);
          curStepY += 24;
        });

        current.y += boxH + 12;
      });

      current.ctx.font = `700 15.5px ${fontStack}`;
      const ruleLines = wrapTextLines(current.ctx, `වැදගත් නීති: ${ch.keyRules.join('   |   ')}`, CONTENT_W);
      ensureSpace(ruleLines.length * 24 + 24);
      current.ctx.fillStyle = '#9e5c19';
      ruleLines.forEach((l) => {
        current.ctx.fillText(l, MARGIN_X, current.y + 4);
        current.y += 24;
      });
      current.y += 24;
    });

    // Document Formats Section
    ensureSpace(260);
    drawRoundedRect(current.ctx, MARGIN_X, current.y, CONTENT_W, 44, 10, '#0c1836');
    current.ctx.font = `700 16.5px ${fontStack}`;
    current.ctx.fillStyle = '#f5b942';
    current.ctx.fillText('මුද්‍රිත ලේඛන ආකෘති කාණ්ඩ 4 (FORMAT-01 සිට FORMAT-04)', MARGIN_X + INNER_PAD_X, current.y + 12);
    current.y += 58;

    FORMAT_GROUPS_MATRIX_SI.forEach((slot) => {
      current.ctx.font = `700 17.5px ${fontStack}`;
      const titleLines = wrapTextLines(current.ctx, `${slot.code}: ${slot.title}`, INNER_TEXT_W);

      current.ctx.font = `500 16px ${fontStack}`;
      const affectsLines: string[] = [];
      slot.affectsTo.forEach((a) => {
        affectsLines.push(...wrapTextLines(current.ctx, `✓  ${a}`, INNER_TEXT_W - 12));
      });

      const boxH = 24 + titleLines.length * 25 + 8 + affectsLines.length * 24 + 16;
      ensureSpace(boxH + 14);
      drawRoundedRect(current.ctx, MARGIN_X, current.y, CONTENT_W, boxH, 10, '#ffffff', '#cbd5e1', 2);

      let sy = current.y + 14;
      current.ctx.font = `700 17.5px ${fontStack}`;
      current.ctx.fillStyle = '#0c1836';
      titleLines.forEach((l) => {
        current.ctx.fillText(l, MARGIN_X + INNER_PAD_X, sy);
        sy += 25;
      });

      sy += 6;
      current.ctx.font = `500 16px ${fontStack}`;
      current.ctx.fillStyle = '#0f172a';
      affectsLines.forEach((l) => {
        current.ctx.fillText(l, MARGIN_X + INNER_PAD_X + 8, sy);
        sy += 24;
      });

      current.y += boxH + 14;
    });

    // Role Permissions Matrix
    ensureSpace(240);
    current.y += 10;
    drawRoundedRect(current.ctx, MARGIN_X, current.y, CONTENT_W, 44, 10, '#0c1836');
    current.ctx.font = `700 16.5px ${fontStack}`;
    current.ctx.fillStyle = '#f5b942';
    current.ctx.fillText('එක් එක් නිලධාරියාට කළ හැකි සහ කළ නොහැකි දේ (Role Permissions)', MARGIN_X + INNER_PAD_X, current.y + 12);
    current.y += 58;

    ROLE_PERMISSIONS_SI.forEach((r) => {
      ensureSpace(160);
      current.ctx.font = `700 18px ${fontStack}`;
      current.ctx.fillStyle = '#0c1836';
      current.ctx.fillText(`${r.role} — ${r.scope}`, MARGIN_X, current.y);
      current.y += 28;

      current.ctx.font = `500 16px ${fontStack}`;
      current.ctx.fillStyle = '#166534';
      r.canDo.forEach((c) => {
        const lines = wrapTextLines(current.ctx, `✓  ${c}`, CONTENT_W - 20);
        ensureSpace(lines.length * 24 + 6);
        lines.forEach((l) => {
          current.ctx.fillText(l, MARGIN_X + 12, current.y);
          current.y += 24;
        });
        current.y += 3;
      });

      current.ctx.fillStyle = '#991b1b';
      r.cannotDo.forEach((c) => {
        const lines = wrapTextLines(current.ctx, `✕  ${c}`, CONTENT_W - 20);
        ensureSpace(lines.length * 24 + 6);
        lines.forEach((l) => {
          current.ctx.fillText(l, MARGIN_X + 12, current.y);
          current.y += 24;
        });
        current.y += 3;
      });
      current.y += 18;
    });

    const totalPages = pages.length;
    pages.forEach((canvas, idx) => {
      const ctx = canvas.getContext('2d')!;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, PAGE_H - 68);
      ctx.lineTo(PAGE_W - MARGIN_X, PAGE_H - 68);
      ctx.stroke();

      ctx.font = `500 14px ${fontStack}`;
      ctx.fillStyle = '#64748b';
      ctx.fillText(
        'ApexStox Enterprise SaaS · නිල සිංහල පරිශීලක අත්පොත · apexstox.com · support@apexstox.com',
        MARGIN_X,
        PAGE_H - 48
      );
      ctx.font = `700 14px ${fontStack}`;
      const pageLabel = `පිටුව ${idx + 1} / ${totalPages}`;
      const labelW = ctx.measureText(pageLabel).width;
      ctx.fillText(pageLabel, PAGE_W - MARGIN_X - labelW, PAGE_H - 48);
    });

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    pages.forEach((canvas, idx) => {
      if (idx > 0) pdf.addPage();
      const imgData = canvas.toDataURL('image/jpeg', 0.92);
      pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    });

    pdf.save('ApexStox_User_Guide_Sinhala.pdf');
  };

  const handlePrintPdfManual = async () => {
    setIsDownloadingPdf(true);
    try {
      if (guideLang === 'si') {
        await generateSinhalaCanvasPdf();
        setPdfSuccessMessage('සිංහල PDF අත්පොත බාගත විය!');
      } else {
        generateEnglishVectorPdf();
        setPdfSuccessMessage('English PDF Downloaded!');
      }
      setTimeout(() => setPdfSuccessMessage(null), 4000);
    } catch (err) {
      console.error('Failed to generate User Guide PDF:', err);
      try {
        await printHtmlElement('user-guide-printable-area', 'ApexStox_User_Guide');
      } catch {}
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const quickPhases: Array<{
    phase: string;
    category: GuideCategory;
    title: string;
    desc: string;
    icon: React.ElementType;
  }> =
    guideLang === 'si'
      ? [
          {
            phase: 'අදියර 01 · පරිච්ඡේද 01–04',
            category: 'setup',
            title: 'මූලික සැකසුම් (Head Office)',
            desc: 'Materials හා Machinery/Tools/Vehicles, Suppliers, Clients, ශාඛා/Sub-Sites, Project Sections/Projects, Field Teams සහ Users ලියාපදිංචිය.',
            icon: Building2,
          },
          {
            phase: 'අදියර 02 · පරිච්ඡේදය 05',
            category: 'inbound',
            title: 'ගබඩාවට භාණ්ඩ ගැනීම',
            desc: 'සැපයුම්කරු Bulk PO යවා 1-by-1 Serial Numbers සමඟ GRN භාරගැනීම සහ Client Free Stock (FOC) ඇතුළත් කිරීම.',
            icon: Gift,
          },
          {
            phase: 'අදියර 03 · පරිච්ඡේද 06–10',
            category: 'operations',
            title: 'දෛනික මෙහෙයුම් සහ Service',
            desc: 'බඩු ඉල්ලුම් (RN), Sub-Sites හා Teams නිකුත් කිරීම් (IN), දෛනික Usage (PU), Returns (RV/BRM/RTV) සහ Asset Service / Repair.',
            icon: Truck,
          },
          {
            phase: 'අදියර 04 · පරිච්ඡේද 11–12',
            category: 'reports',
            title: 'FOC Reconciliation, SLT Annex 1 & වාර්තා',
            desc: 'SLT Reconciliation Format (පිටු 5 Annex 1), පියවර 4 FOC අදියර, දින 4 මතක් කිරීම්, A4/PDF වාර්තා, Formats සහ Backups.',
            icon: FileText,
          },
        ]
      : [
          {
            phase: 'Phase 01 · Chapters 01–04',
            category: 'setup',
            title: 'Initial Setup (Head Office)',
            desc: 'Register Materials & Machinery/Tools/Vehicles, Suppliers, Industry-Locked Clients, Regional & Sub-Sites, Project Sections/Projects, Field Teams & Staff Users.',
            icon: Building2,
          },
          {
            phase: 'Phase 02 · Chapter 05',
            category: 'inbound',
            title: 'Inbound Stock (HQ)',
            desc: 'Send Bulk Supplier POs, confirm GRN deliveries with 1-by-1 Serial Numbers into Main Stock & log Client Free Stock (FOC).',
            icon: Gift,
          },
          {
            phase: 'Phase 03 · Chapters 06–10',
            category: 'operations',
            title: 'Daily Site Operations & Service',
            desc: 'Submit Stock Requisitions (RN), Issue to Sub-Sites & Teams (IN), log Daily Usage (PU), handle Returns (RV/BRM/RTV) & Asset Service / Repair.',
            icon: Truck,
          },
          {
            phase: 'Phase 04 · Chapters 11–12',
            category: 'reports',
            title: 'FOC Reconciliation, SLT Annex 1 & Controls',
            desc: 'Run 4-Step FOC Stages, 4-Day Overdue Reminders, Pre-Export Review Gate & 5-Sheet SLT Annex 1 (.xlsx), Traceability PDFs, Formats & Backups.',
            icon: FileText,
          },
        ];

  return (
    <div
      className="py-6 sm:py-10 relative z-10"
      style={
        guideLang === 'si'
          ? { fontFamily: '"Noto Sans Sinhala", "Iskoola Pota", system-ui, sans-serif' }
          : undefined
      }
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        {/* ==================== TOP BAR: BACK + LANGUAGE TABS + DOWNLOAD PDF ==================== */}
        <div className="no-print flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 mb-5 sm:mb-6">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToOverview}
              className="px-3.5 sm:px-4 py-2.5 rounded-xl bg-white/[0.09] hover:bg-white/[0.16] backdrop-blur-xl text-white border border-amber-300/35 text-xs font-extrabold flex items-center justify-center gap-1.5 sm:gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] cursor-pointer transition whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4 text-amber-400" />
              <span>
                {isInsideWorkspaceModal
                  ? guideLang === 'si'
                    ? 'වසන්න (Close Guide)'
                    : 'Close User Guide'
                  : guideLang === 'si'
                  ? 'ප්‍රධාන පිටුවට (Overview)'
                  : 'Back to Overview'}
              </span>
            </button>

            {/* 2-TAB LANGUAGE SWITCHER: ENGLISH vs SINHALA */}
            <div className="bg-[#08122b]/75 backdrop-blur-xl p-1 rounded-xl border border-white/15 flex items-center gap-1 shadow-md">
              <button
                type="button"
                onClick={() => setGuideLang('en')}
                className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                  guideLang === 'en'
                    ? 'bg-gradient-to-r from-amber-400 to-amber-300 text-[#071026] shadow-xs'
                    : 'text-slate-200 hover:text-white hover:bg-white/10'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>English Guide</span>
              </button>

              <button
                type="button"
                onClick={() => setGuideLang('si')}
                className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                  guideLang === 'si'
                    ? 'bg-gradient-to-r from-amber-400 to-amber-300 text-[#071026] shadow-xs'
                    : 'text-slate-200 hover:text-white hover:bg-white/10'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>සිංහල අත්පොත (Sinhala)</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-2.5 w-full lg:w-auto">
            <button
              type="button"
              onClick={handlePrintPdfManual}
              disabled={isDownloadingPdf}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-300 hover:to-yellow-300 text-[#071026] font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 ring-1 ring-white/40 cursor-pointer transition whitespace-nowrap disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              <span>
                {isDownloadingPdf
                  ? guideLang === 'si'
                    ? 'සිංහල PDF සකසමින්...'
                    : 'Generating PDF...'
                  : pdfSuccessMessage
                  ? pdfSuccessMessage
                  : guideLang === 'si'
                  ? 'සිංහල PDF අත්පොත බාගන්න'
                  : 'Download English PDF'}
              </span>
            </button>

            {!isInsideWorkspaceModal && onOpenSignup && (
              <button
                type="button"
                onClick={onOpenSignup}
                className="w-full sm:w-auto px-3.5 sm:px-4 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] backdrop-blur-xl text-white border border-white/18 font-bold text-xs flex items-center justify-center gap-1.5 sm:gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] cursor-pointer transition whitespace-nowrap"
              >
                <span className="text-amber-300 font-black">
                  {guideLang === 'si'
                    ? `දින ${pricingMetrics.trialDays}ක නොමිලේ ගිණුම අරඹන්න`
                    : `Start ${pricingMetrics.trialDays}-Day Free Trial`}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
              </button>
            )}
          </div>
        </div>

        {/* ==================== PRINTABLE & INTERACTIVE MANUAL CONTAINER ==================== */}
        <div id="user-guide-printable-area" className="printable-document space-y-6">
          {/* Official Print-Only Cover Header */}
          <div className="print-only border-b-2 border-slate-900 pb-4 mb-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold text-slate-950">
                  {guideLang === 'si'
                    ? 'APEXSTOX — නිල සිංහල පරිශීලක අත්පොත'
                    : 'APEXSTOX — OFFICIAL SYSTEM USER GUIDE'}
                </h1>
                <p className="text-xs text-slate-700 mt-1">
                  {guideLang === 'si'
                    ? 'ප්‍රධාන ගබඩාව, ප්‍රාදේශීය ශාඛා, Sub-Sites, වැඩ කණ්ඩායම්, ව්‍යාපෘති සහ වාර්තා භාවිතය'
                    : 'Step-by-Step Operations Manual for Central Warehouse, Site Branches, Field Teams & Projects'}
                </p>
              </div>
              <div className="text-right text-xs text-slate-600 font-mono">
                <div>Edition: {new Date().getFullYear()} | apexstox.com</div>
                <div>support@apexstox.com</div>
              </div>
            </div>
          </div>

          {/* Hero Banner + Clickable 4-Phase Operations Map */}
          <div className="rounded-2xl sm:rounded-[28px] landing-glass-card-light p-5 sm:p-8 relative overflow-hidden">
            <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-[#09132c] via-amber-400 to-[#09132c] no-print" />

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="max-w-3xl">
                <div className="flex items-center gap-2 text-xs font-extrabold text-amber-700 mb-2">
                  <BookOpen className="w-4 h-4 text-amber-600" />
                  <span>
                    {guideLang === 'si'
                      ? `ප්‍රායෝගික පරිශීලක මාර්ගෝපදේශය · පරිච්ඡේද ${activeChapters.length}`
                      : `Practical Operations Manual · ${activeChapters.length} Step-by-Step Chapters`}
                  </span>
                </div>
                <h1 className="text-2xl sm:text-4xl font-bold text-[#081024] leading-tight text-balance">
                  {guideLang === 'si'
                    ? 'ApexStox පද්ධතිය නිවැරදිව ක්‍රියාත්මක කරන ආකාරය'
                    : 'How to Operate ApexStox — Step-by-Step User Guide'}
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 mt-2.5 leading-relaxed font-medium">
                  {guideLang === 'si'
                    ? 'ප්‍රධාන ගබඩාව සැකසීම, Machinery/Tools/Vehicles 1-by-1 Serial GRN, ශාඛා හා Sub-Sites බෙදාහැරීම, දෛනික භාවිතය (Usage), ආපසු භාරදීම් (Returns), Service & Repair, Client FOC Balance, පිටු 5 SLT Reconciliation Format (Annex 1), පියවර 4 FOC අදියර හා දින 4 මතක් කිරීම් දක්වා සරලව හා පැහැදිලිව මෙහි විස්තර කර ඇත.'
                    : 'A clear, practical handbook covering Head Office setup, 1-by-1 Serialized GRN receiving, branch & sub-site transfers, field team dispatches, daily usage, returns, asset Service & Repair, Client FOC Balance, Official 5-Sheet SLT Reconciliation Format (Annex 1), 4-Step FOC Stage tracking, 4-Day overdue reminders, and role permissions.'}
                </p>
              </div>

              {/* Compact PDF Download Card */}
              <div className="no-print shrink-0 landing-glass-card text-white rounded-2xl p-4 sm:p-5 lg:w-76 shadow-xl">
                <div className="text-xs font-bold text-amber-300">
                  {guideLang === 'si' ? 'Offline කියවීමට PDF බාගන්න' : 'Save as Printable A4 PDF'}
                </div>
                <p className="text-[11px] text-slate-200 mt-1 leading-relaxed">
                  {guideLang === 'si'
                    ? 'සම්පූර්ණ සිංහල අත්පොත PDF ගොනුවක් ලෙස බාගත කර ඔබේ කාර්ය මණ්ඩලය සමඟ බෙදාගන්න.'
                    : 'Download this complete manual as a clean A4 PDF to train storekeepers, supervisors, and admins.'}
                </p>
                <button
                  type="button"
                  onClick={handlePrintPdfManual}
                  disabled={isDownloadingPdf}
                  className="mt-3 w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-300 hover:to-yellow-300 text-[#071026] font-black text-xs flex items-center justify-center gap-2 cursor-pointer transition whitespace-nowrap disabled:opacity-60 shadow-md shadow-amber-500/20"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {isDownloadingPdf
                      ? guideLang === 'si'
                        ? 'PDF සකසමින්...'
                        : 'Generating PDF...'
                      : pdfSuccessMessage
                      ? pdfSuccessMessage
                      : guideLang === 'si'
                      ? 'සිංහල PDF බාගන්න'
                      : 'Download English PDF'}
                  </span>
                </button>
              </div>
            </div>

            {/* Clean 4-Phase Clickable Operations Map (Replaces Redundant 12-Card Wall) */}
            <div className="mt-6 pt-5 border-t border-slate-200/80">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-3">
                <div className="text-xs sm:text-sm font-extrabold text-[#081024] flex items-center gap-2">
                  <Layers className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    {guideLang === 'si'
                      ? 'පද්ධතියේ ක්‍රියාපටිපාටිය — අදියර 4 (අවශ්‍ය අදියර ක්ලික් කරන්න)'
                      : 'End-to-End Operations Flow — 4 Phases (Click any phase to filter)'}
                  </span>
                </div>
                {selectedCategory !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className="text-[11px] font-bold text-amber-700 hover:underline self-start sm:self-auto cursor-pointer"
                  >
                    {guideLang === 'si'
                      ? `සියලුම පරිච්ඡේද (${activeChapters.length}) පෙන්වන්න`
                      : `Show all ${activeChapters.length} chapters`}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {quickPhases.map((item) => {
                  const StageIcon = item.icon;
                  const isActive = selectedCategory === item.category;
                  return (
                    <button
                      key={item.category}
                      type="button"
                      onClick={() =>
                        setSelectedCategory(isActive ? 'all' : item.category)
                      }
                      className={`text-left rounded-2xl p-4 border transition cursor-pointer flex flex-col justify-between ${
                        isActive
                          ? 'bg-[#081024] text-white border-amber-400 shadow-md'
                          : 'bg-white/95 hover:bg-white text-[#081024] border-slate-200/90 hover:border-amber-400/70 shadow-2xs'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span
                            className={`text-[11px] font-mono font-extrabold ${
                              isActive ? 'text-amber-300' : 'text-amber-700'
                            }`}
                          >
                            {item.phase}
                          </span>
                          <StageIcon
                            className={`w-4 h-4 shrink-0 ${
                              isActive ? 'text-amber-300' : 'text-[#081024]'
                            }`}
                          />
                        </div>
                        <h3
                          className={`text-xs sm:text-sm font-bold ${
                            isActive ? 'text-white' : 'text-[#081024]'
                          }`}
                        >
                          {item.title}
                        </h3>
                        <p
                          className={`text-[11.5px] mt-1.5 leading-relaxed font-medium ${
                            isActive ? 'text-slate-200' : 'text-slate-600'
                          }`}
                        >
                          {item.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ==================== INTERACTIVE FILTER & SEARCH BAR (WEB ONLY) ==================== */}
          <div className="no-print rounded-2xl landing-glass-card-light p-3.5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
              {(guideLang === 'si'
                ? [
                    { id: 'all', label: `සියලුම පරිච්ඡේද (${activeChapters.length})` },
                    { id: 'setup', label: '01–04. මූලික සැකසුම්' },
                    { id: 'inbound', label: '05. PO, Serial GRN සහ FOC' },
                    { id: 'operations', label: '06–10. මෙහෙයුම්, Returns & Service' },
                    { id: 'reports', label: '11–12. FOC / SLT Annex 1, වාර්තා & Backups' },
                  ]
                : [
                    { id: 'all', label: `All Chapters (${activeChapters.length})` },
                    { id: 'setup', label: '01–04. Initial Setup' },
                    { id: 'inbound', label: '05. PO, Serial GRN & FOC' },
                    { id: 'operations', label: '06–10. Operations, Returns & Service' },
                    { id: 'reports', label: '11–12. FOC / SLT Annex 1, Reports & Backups' },
                  ]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedCategory(tab.id as 'all' | GuideCategory)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedCategory === tab.id
                      ? 'bg-[#081024] text-amber-300 shadow-xs'
                      : 'text-[#081024] hover:bg-amber-400/20'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative md:w-72 shrink-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  guideLang === 'si'
                    ? 'උපදෙස් සොයන්න (උදා: SLT Annex 1, PAT, FOC, GRN, Service)...'
                    : 'Search guide (e.g. SLT Annex 1, PAT, FOC, GRN, Service)...'
                }
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white/90 border border-slate-200 text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          {/* ==================== STEP-BY-STEP OPERATIONAL CHAPTERS ==================== */}
          <div className="space-y-5">
            {filteredChapters.length === 0 ? (
              <div className="rounded-2xl landing-glass-card-light p-10 text-center">
                <p className="text-sm font-bold text-slate-800">
                  {guideLang === 'si'
                    ? `"${searchQuery}" සඳහා ගැළපෙන කොටසක් හමු නොවීය.`
                    : `No guide sections matched "${searchQuery}".`}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('all');
                  }}
                  className="mt-3 px-4 py-2 rounded-xl bg-[#081024] text-white text-xs font-bold cursor-pointer"
                >
                  {guideLang === 'si' ? 'සියලුම පරිච්ඡේද පෙන්වන්න' : 'Show All Chapters'}
                </button>
              </div>
            ) : (
              filteredChapters.map((chapter) => {
                const ChapterIcon = chapter.icon;
                return (
                  <div
                    key={chapter.id}
                    className="rounded-[24px] landing-glass-card-light p-5 sm:p-7 break-inside-avoid"
                  >
                    {/* Chapter Header */}
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-200/80">
                      <div className="flex items-start gap-3.5">
                        <div className="w-10 h-10 rounded-xl bg-[#081024] text-amber-400 flex items-center justify-center shrink-0 shadow-xs no-print">
                          <ChapterIcon className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold">
                            <span className="font-mono font-extrabold text-amber-700">
                              {chapter.number}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="px-2 py-0.5 rounded-md bg-slate-900/10 text-[#081024] text-[11px] font-extrabold">
                              {chapter.roleBadge}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="text-slate-600 font-semibold">{chapter.screenPath}</span>
                          </div>
                          <h2 className="text-lg sm:text-xl font-bold text-[#081024] mt-1">
                            {chapter.title}
                          </h2>
                          <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed font-medium max-w-3xl">
                            {chapter.summary}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Practical Steps Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                      {chapter.steps.map((st) => (
                        <div
                          key={st.stepTitle}
                          className="rounded-2xl bg-white/95 border border-slate-200/80 p-4 shadow-2xs"
                        >
                          <h3 className="text-xs sm:text-sm font-bold text-[#081024]">
                            {st.stepTitle}
                          </h3>
                          <p className="text-xs text-slate-700 mt-1.5 leading-relaxed font-medium">
                            {st.detail}
                          </p>
                        </div>
                      ))}
                    </div>

                    {/* Important Operational Rules */}
                    <div className="mt-4 pt-3.5 border-t border-slate-200/80 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-5 gap-y-1.5 text-xs">
                      <span className="font-extrabold text-[#081024] flex items-center gap-1.5 shrink-0">
                        <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                        <span>{guideLang === 'si' ? 'වැදගත් නීති:' : 'Key Rules:'}</span>
                      </span>
                      {chapter.keyRules.map((rule) => (
                        <span key={rule} className="flex items-start gap-1.5 font-semibold text-slate-700">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{rule}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* ==================== WHO CAN DO WHAT: CLEAR ROLE PERMISSIONS GUIDE ==================== */}
          <div className="rounded-[24px] landing-glass-card-light p-5 sm:p-7 break-inside-avoid">
            <div className="pb-4 border-b border-slate-200/80">
              <div className="flex items-center gap-2 text-xs font-extrabold text-amber-700 mb-1">
                <Lock className="w-4 h-4 text-amber-600" />
                <span>
                  {guideLang === 'si'
                    ? 'නිලධාරී බලතල සාරාංශය (Role Permissions)'
                    : 'Staff Access & Permissions Summary'}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#081024]">
                {guideLang === 'si'
                  ? 'එක් එක් නිලධාරියාට කළ හැකි සහ කළ නොහැකි දේ'
                  : 'Who Can Do What in ApexStox'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 font-medium">
                {guideLang === 'si'
                  ? 'ප්‍රධාන පරිපාලක (Main Admin) සහ ශාඛා නිලධාරීන් අතර වැඩ කටයුතු පැහැදිලිව බෙදා ඇති ආකාරය.'
                  : 'Clear boundary between Head Office controls and daily Regional / Sub-Site branch operations.'}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-5">
              {activeRoles.map((item) => (
                <div
                  key={item.role}
                  className="rounded-2xl bg-white/95 border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between shadow-2xs"
                >
                  <div>
                    <h3 className="text-sm font-bold text-[#081024]">{item.role}</h3>
                    <p className="text-[11px] font-bold text-amber-700 mt-0.5">{item.scope}</p>

                    <div className="mt-3.5 space-y-1.5">
                      <div className="text-[10.5px] font-black uppercase tracking-wider text-emerald-700">
                        {guideLang === 'si' ? 'කළ හැකි දේ (Allowed)' : 'Can Do'}
                      </div>
                      {item.canDo.map((point) => (
                        <div key={point} className="flex items-start gap-1.5 text-xs text-slate-700 font-medium leading-snug">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{point}</span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-3.5 pt-3 border-t border-slate-200/80 space-y-1.5">
                      <div className="text-[10.5px] font-black uppercase tracking-wider text-rose-700">
                        {guideLang === 'si' ? 'සීමා / ආරක්ෂණ (Restricted)' : 'Restricted / Protected'}
                      </div>
                      {item.cannotDo.map((point) => (
                        <div key={point} className="flex items-start gap-1.5 text-xs text-slate-600 font-medium leading-snug">
                          <Lock className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                          <span>{point}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ==================== CONCISE DOCUMENT FORMATS REFERENCE (FORMAT-01 TO 04) ==================== */}
          <div className="rounded-[24px] landing-glass-card-light p-5 sm:p-7 break-inside-avoid">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-200/80">
              <div>
                <div className="flex items-center gap-2 text-xs font-extrabold text-amber-700 mb-1">
                  <Award className="w-4 h-4 text-amber-600" />
                  <span>
                    {guideLang === 'si'
                      ? 'Document Templates — මුද්‍රිත වවුචර් ආකෘති කාණ්ඩ 4'
                      : 'Document Templates — 4 Printable Voucher Format Groups'}
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#081024]">
                  {guideLang === 'si'
                    ? 'එක් එක් Format එක බලපාන ලේඛන මොනවාද?'
                    : 'Which Vouchers Each Format Controls'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-1 font-medium max-w-3xl">
                  {guideLang === 'si'
                    ? '"Document Templates" තුළ Default ISO 9001:2015 ආකෘති භාවිත කිරීමට හෝ ඔබේ ආයතනයේ PDF/Image Letterhead (උපරිම 1MB) Upload කිරීමට හැක. Digital Signature හෝ පෑනෙන් අත්සන් කිරීම ("Off Digital Signature") තෝරාගත හැක.'
                    : 'Use built-in ISO 9001:2015 layouts with your company header automatically, or upload your own PDF/Image letterhead (max 1MB) in "Document Templates". Toggle between Digital Signatures and blank wet-ink signature boxes anytime.'}
                </p>
              </div>
              <div className="shrink-0 bg-[#081024] text-amber-300 px-3.5 py-2 rounded-xl text-xs font-extrabold border border-amber-400/35 self-start lg:self-center">
                {guideLang === 'si'
                  ? 'PDF / PNG / JPG (උපරිම 1MB)'
                  : 'PDF / PNG / JPG (Max 1MB)'}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 mt-4">
              {activeFormatMatrix.map((slot) => (
                <div
                  key={slot.code}
                  className="rounded-2xl bg-white/95 border border-slate-200/80 p-4 flex flex-col justify-between shadow-2xs"
                >
                  <div>
                    <span className="inline-block px-2.5 py-0.5 rounded-md bg-[#081024] text-amber-300 font-mono text-[11px] font-black mb-2">
                      {slot.code}
                    </span>
                    <h3 className="text-xs sm:text-sm font-bold text-[#081024] leading-snug">
                      {slot.title}
                    </h3>
                    <div className="mt-3 pt-2.5 border-t border-slate-200/80 space-y-1.5">
                      {slot.affectsTo.map((sec) => (
                        <div key={sec} className="flex items-start gap-1.5 text-xs text-slate-700 font-medium leading-snug">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{sec}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Bottom CTA (ONLY shown on public Landing Page, NEVER inside logged-in Workspace Modal) */}
            {!isInsideWorkspaceModal && (onOpenSignup || onOpenLogin) && (
              <div className="no-print mt-6 pt-5 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="text-xs font-semibold text-slate-700 text-center sm:text-left">
                  {guideLang === 'si'
                    ? `දින ${pricingMetrics.trialDays}ක නොමිලේ අත්හදා බැලීම සමඟ ශාඛා ${pricingMetrics.includedSiteBranches}ක්, Unlimited Users සහ Teams ඇතුළත්ය.`
                    : `Includes ${pricingMetrics.trialDays}-day free trial, 1 Central HQ + ${pricingMetrics.includedSiteBranches} Site Branches, Unlimited Users & Teams.`}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0">
                  {onOpenSignup && (
                    <button
                      type="button"
                      onClick={onOpenSignup}
                      className="py-2.5 px-4 rounded-xl bg-[#081024] hover:bg-[#0f1d3d] text-amber-300 font-black text-xs flex items-center gap-2 cursor-pointer transition whitespace-nowrap shadow-sm"
                    >
                      <span>
                        {guideLang === 'si'
                          ? `දින ${pricingMetrics.trialDays}ක නොමිලේ ගිණුම අරඹන්න`
                          : `Start ${pricingMetrics.trialDays}-Day Free Trial`}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {onOpenLogin && (
                    <button
                      type="button"
                      onClick={onOpenLogin}
                      className="py-2.5 px-4 rounded-xl bg-white hover:bg-slate-50 text-[#081024] border border-slate-300 font-bold text-xs cursor-pointer transition whitespace-nowrap"
                    >
                      {guideLang === 'si' ? 'පද්ධතියට පිවිසෙන්න (Login)' : 'Client Login'}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Print-Only Footer Attribution */}
          <div className="print-only pt-6 border-t border-slate-300 text-center text-xs text-slate-600">
            ApexStox Enterprise SaaS · Official System User Guide · Apex Developer | System Developed By Sasith Dissanayake
          </div>
        </div>
      </div>
    </div>
  );
};
