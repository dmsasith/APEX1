export interface SupportWorkspaceContext {
  userName?: string;
  userRole?: string;
  currentTab?: string;
  branchName?: string;
  language: 'en' | 'si';
  activeItemsCount?: number;
  lowStockItemsCount?: number;
  lowStockItemNames?: string[];
  activeSitesCount?: number;
  siteNames?: string[];
  activeTeamsCount?: number;
  teamNames?: string[];
  activeProjectsCount?: number;
  activeProjectSectionsCount?: number;
  projectSectionNames?: string[];
  pendingRequestsCount?: number;
}

export interface SupportAnswerResult {
  reply: string;
  suggestedTab?: string;
}

interface KnowledgeTopic {
  id: string;
  suggestedTab?: string;
  keywords: string[];
  phrases: string[];
  answerEn: (ctx: SupportWorkspaceContext) => string;
  answerSi: (ctx: SupportWorkspaceContext) => string;
}

// Detect if the user typed in Sinhala script or Singlish
export function detectSinhalaOrSinglishInput(text: string): boolean {
  if (/[\u0D80-\u0DFF]/.test(text)) return true;
  const singlishWords = [
    'kohomada',
    'mokakda',
    'monawada',
    'badu',
    'danne',
    'karanne',
    'yawanne',
    'ganne',
    'ekata',
    'eken',
    'puluwanda',
    'pennanne',
    'naha',
    'makuna',
    'aluth',
    'hadanne',
    'balanne',
    'udaw',
    'wisthara',
    'kiyanna',
    'hadala',
    'widiyath',
    'widiya',
  ];
  const lower = ` ${text.toLowerCase()} `;
  return singlishWords.some((w) => lower.includes(` ${w} `) || lower.includes(`${w}?`));
}

const KNOWLEDGE_TOPICS: KnowledgeTopic[] = [
  {
    id: 'serialized-assets-registration-grn',
    suggestedTab: 'main-stock',
    keywords: [
      'serial',
      'serial number',
      'serial numbers',
      'serialized',
      'isserialized',
      'asset id',
      'auto-generate serial',
      'auto generate serial',
      'machinery',
      'tools',
      'vehicle',
      'vehicles',
      'drill',
      'generator',
      '1-by-1',
      'one by one',
      'grn serial',
      'materials only',
      'machinery only',
      'seriel',
      'seriyal',
      'machin',
    ],
    phrases: [
      'machinery tools vehicles',
      'register machinery',
      'register tool',
      'register vehicle',
      'serial number grn',
      'serial dala grn',
      'grn waladima',
      'auto-generate serials',
      'auto generate serials',
      'duplicate serial',
      'serialized asset',
      'serialized unit',
      'expandable serial',
      'material machinery filter',
      'machin tool vehicle',
      'item register karaddi',
      'grn serial entry',
    ],
    answerEn: () =>
      `**Machinery, Tools & Vehicles — Item Registration, Bulk PO & 1-by-1 Serial Number Entry at GRN:**\n\n` +
      `**1. Item Catalog / Master Data Registration (NO Serial Numbers Here!):**\n` +
      `• Open **Master Registrations -> Add Items** and choose **🚜 Machinery / Tools / Vehicles** (or **Consumable Material** for bulk materials).\n` +
      `• Register **ONLY the generic Item / Model details** (Item Name, Auto Code, Category, Unit, Price, Specs, optional Photo <200KB & Barcode). **Do NOT enter Serial Numbers during catalog registration.**\n` +
      `• The **Serialized Asset Tracking (\`isSerialized\`)** toggle automatically defaults to **ON** for **Machinery**, **Tools**, and **Vehicles** (and **OFF** for consumables/materials).\n\n` +
      `**2. Purchase Orders (PO) — Normal Bulk Ordering:**\n` +
      `• Open **Supplier Orders (PO)** and order normal bulk quantities (e.g., *Bosch Impact Drill — Qty: 10*). No serial numbers are required at the PO stage.\n\n` +
      `**3. Inbound / GRN Receiving — 1-by-1 Serial Entry Happens HERE:**\n` +
      `• When receiving serialized items via **PO -> Receive (GRN)**, **Main Central Stock -> + Add Stock (GRN)** (Manual Stock-In), or **Client Free Stock (FOC)**, the **Serial Entry Panel** opens automatically.\n` +
      `• If Qty **N** arrives (e.g., 10 machines), you must enter **exact N unique Serial Numbers / Asset IDs** before saving:\n` +
      `  - **Scan:** Camera QR/Barcode scanner OR USB barcode scanner (Enter-key support).\n` +
      `  - **Manual Typing:** Fast 1-by-1 keyboard entry.\n` +
      `  - **"Auto-Generate Serials":** Generates clean sequential IDs (e.g., \`DRL-2026-001\`, \`DRL-2026-002\`...) for tools without factory serials.\n` +
      `• **Duplicate Protection:** Blocks any serial number that already exists anywhere in the system or is repeated inside the same GRN batch.\n\n` +
      `**4. Stock Views — Grouped Summary, Expandable Serials & Material/Machinery Filter:**\n` +
      `• In **Main Central Stock** and **Site Branch Stock**, each serialized item displays as one grouped summary row — click to expand its individual **Serial Numbers sub-table** (Location, Status, **Send to Service**, **Repair History**).\n` +
      `• In **Site Branch Stock**, use the **Materials** and **Machinery** filter buttons to inspect live In-Hand materials and machinery/tools separately. When issuing to Sub-Sites or Field Teams, pick the exact serial numbers being handed over.`,
    answerSi: () =>
      `**Machinery, Tools සහ Vehicles ලියාපදිංචි කිරීම, PO දැමීම සහ GRN වලදී 1-by-1 Serial Numbers ඇතුළත් කරන පිළිවෙළ:**\n\n` +
      `**1. Item Catalog / Master Data ලියාපදිංචිය (මෙහි Serial Numbers ඇතුළත් නොකරන්න!):**\n` +
      `• **"Master Registrations -> Add Items"** විවෘත කර **🚜 Machinery / Tools / Vehicles** තෝරන්න (සාමාන්‍ය භාණ්ඩ සඳහා Material තෝරන්න).\n` +
      `• මෙහිදී ඇතුළත් කළ යුත්තේ පොදු **Item / Model විස්තර පමණි** (Item Name, Category, Unit, මිල, අවශ්‍ය නම් Photo <200KB හා Barcode). **Catalog Register කරන විට Serial Numbers ඇතුළත් කරන්න එපා.**\n` +
      `• Machinery, Tools සහ Vehicles සඳහා **Serialized Tracking (\`isSerialized\`)** toggle එක ස්වයංක්‍රීයව **ON** වේ (සාමාන්‍ය Materials සඳහා **OFF** වේ).\n\n` +
      `**2. Purchase Orders (PO) — සාමාන්‍ය Bulk ප්‍රමාණයෙන් ඇණවුම් කිරීම:**\n` +
      `• **"Supplier Orders (PO)"** හි සාමාන්‍ය පරිදි Bulk ප්‍රමාණ (උදා: *Bosch Impact Drill — Qty: 10*) ඇණවුම් කරන්න. PO අවස්ථාවේ Serial Numbers අවශ්‍ය නැත.\n\n` +
      `**3. Inbound / GRN භාරගැනීම — 1-by-1 Serial Numbers ඇතුළත් කරන්නේ මෙතැනදීය:**\n` +
      `• PO **"Receive (GRN)"**, **"Main Central Stock -> + Add Stock (GRN)"** හෝ **Client FOC** මගින් Serialized භාණ්ඩ භාරගන්නා විට **Serial Entry Panel** එක විවෘත වේ.\n` +
      `• ප්‍රමාණය **N** නම් (උදා: Drills 10ක්), GRN Save කිරීමට පෙර අනන්‍ය Serial Numbers **N ප්‍රමාණයක්ම** ඇතුළත් කළ යුතුය:\n` +
      `  - **Scan:** Camera QR/Barcode හෝ USB Barcode Scanner (Enter-key).\n` +
      `  - **Manual Typing:** එකින් එක ටයිප් කිරීම.\n` +
      `  - **"Auto-Generate Serials":** කුඩා මෙවලම් සඳහා ඉබේම Serials සාදාගැනීම (උදා: \`DRL-2026-001\`, \`DRL-2026-002\`...).\n` +
      `• **Duplicate අවහිරය:** පද්ධතියේ දැනටමත් ඇති හෝ එකම GRN එකේ දෙවරක් ඇතුළත් වන Serial Numbers ස්වයංක්‍රීයව Block වේ.\n\n` +
      `**4. Stock බැලීම — Grouped Row, Expandable Serials සහ Materials / Machinery වෙනම Filter කිරීම:**\n` +
      `• **Main Central Stock** සහ **Site Branch Stock** හි එක grouped පේළියක් පෙන්වා, එය Expand කළ විට එක් එක් Serial Number එක, පවතින ස්ථානය, තත්ත්වය, **Send to Service** සහ **Repair History** බැලිය හැක.\n` +
      `• **Site Branch Stock** හි ඇති **"Materials"** සහ **"Machinery"** බටන් මගින් දැනට In-Hand තොග වෙන වෙනම පරීක්ෂා කළ හැක.`,
  },
  {
    id: 'asset-service-repair-lifecycle',
    suggestedTab: 'service-repairs',
    keywords: [
      'service',
      'repair',
      'repairs',
      'maintenance',
      'workshop',
      'service center',
      'send to service',
      'sent to service',
      'pending regional approval',
      'approved - ready to release',
      'repair done',
      'ready to release back',
      'receive to stock',
      'needs repair',
      'need to be repaired',
      'priority queue',
      'repair history',
      'job card',
      'currently in',
      'repaired',
      'fault',
      'aluthwadiya',
      'repair ekata',
      'service ekata',
    ],
    phrases: [
      'send to service',
      'send to repair',
      'service / repair',
      'service & repairs',
      'repair history',
      'sub-site repair approval',
      'pending regional approval',
      'repair done & ready to release back',
      'repair done',
      'receive to stock',
      'need to be repaired',
      'team return repair',
      'priority service',
      'currently in',
      'return from repair',
      'mark repaired',
      'repair ekata yawwata',
      'repair ekata yawanne',
      'service repair',
      'return repair service',
      'repair track',
    ],
    answerEn: () =>
      `**Asset Maintenance — 5-Stage "Send to Service / Repair", Team Custody Rule & Strict Sign-Off Workflow:**\n\n` +
      `**1. Team-Held Items Must Return to Site First ("Need to be Repaired"):**\n` +
      `• Assets currently held by a **Field Team** CANNOT be dispatched directly to Head Office or Region for repair.\n` +
      `• First log a **Team Return (RV)** back to the parent Site selecting condition **\`Need to be Repaired\`**. This immediately releases the Field Team's custody and places the unit in the Site's separate **\`Needs Repair\`** queue (isolated from usable stock — cannot be re-issued to a team until repaired).\n\n` +
      `**2. Send to Service / Repair & Sub-Site -> Regional Approval Gate:**\n` +
      `• Click **"Send to Service / Repair"** from **Main Central Stock**, **Site Branch Stock** (or an expanded Serial row), or **"Service & Repairs"**, and pick an **Active** or **\`Needs Repair\`** unit by its unique **Asset ID / Serial Number**.\n` +
      `• **From HQ or Regional Branch:** Choose destination (**Head Office** or **External Service Center**) and dispatch immediately (**\`Sent to Service / Repair\`**).\n` +
      `• **From a Sub-Site:** Starts as **\`Pending Regional Approval\`** -> Parent Regional Manager (or Main Admin) approves destination (**Head Office**, **Region**, or **External Service Center**) -> **\`Approved - Ready to Release\`** -> physical dispatch.\n\n` +
      `**3. Dashboard Priority Queue, Branch Isolation & Owning Site Visibility:**\n` +
      `• Active repairs appear prominently in the Dashboard **Priority Service & Repair Queue** for fast action. Only Main Admin, the relevant Regional Branch, and the originating Sub-Site can view or act on a branch's repairs (other branches are strictly restricted).\n` +
      `• While out for repair, the asset remains visible in its owning **Site Branch Stock** showing **\`Sent to Service / Repair\`** and **\`Currently In: [Location]\`**.\n\n` +
      `**4. Two-Step Completion: "Repair Done & Ready to Release Back" -> "Receive to Stock" (Site Stock Only):**\n` +
      `• **Step 4 — Mark Repair Done & Ready to Release Back:** For repairs sent to **Head Office**, ONLY authenticated **Head Office / Central HQ users** can mark **\`Repair Done & Ready to Release Back\`**. For repairs sent to a **Region**, ONLY users assigned to **that specific Region** can mark it done. Originating **Sub-Site users cannot** mark repairs done.\n` +
      `• **Step 5 — Receive to Stock:** Unlocks ONLY AFTER status reaches **\`Repair Done & Ready to Release Back\`**. Authorized users at the designated return Site, Region, or HQ click **"Receive to Stock"** to restore the asset into **Site Stock (Active) only** — never directly to a Field Team (create a new **Issue to Team** to hand it back to a crew). Every stage is permanently logged in **Repair History** and the **Audit Trail**.`,
    answerSi: () =>
      `**යන්ත්‍රෝපකරණ / මෙවලම් පියවර 5 Service & Repair ක්‍රියාවලිය, Team Return නීතිය සහ දැඩි අනුමැති පාලනය:**\n\n` +
      `**1. Field Team අත ඇති භාණ්ඩ මුලින්ම "Need to be Repaired" ලෙස Site එකට Return කළ යුතුය:**\n` +
      `• Field Team එකක් භාරයේ ඇති භාණ්ඩ හෝ යන්ත්‍ර කෙලින්ම Head Office හෝ Region වෙත Repair යැවිය නොහැක.\n` +
      `• මුලින්ම **Team Returns (RV)** හරහා **\`Need to be Repaired\`** තෝරා අදාළ Site එකට Return කරන්න. එවිට Team එකේ වගකීම එවෙලේම ඉවත් වී, එය සාමාන්‍ය තොගයට මිශ්‍ර නොවී Site එකේ වෙනම **\`Needs Repair\`** තත්ත්වය යටතේ Repair යැවීමට සූදානම් වේ (අලුත්වැඩියා කරන තුරු නැවත Team වලට දිය නොහැක).\n\n` +
      `**2. Service / Repair යැවීම සහ Sub-Site -> Regional අනුමැති නීතිය:**\n` +
      `• **Site Branch Stock**, **Main Central Stock** හෝ **"Service & Repairs"** පිටුවෙන් **"Send to Service / Repair"** ක්ලික් කර Active හෝ **\`Needs Repair\`** Serial Number එක තෝරන්න.\n` +
      `• **HQ හෝ Regional ශාඛාවකින්:** ගමනාන්තය තෝරා එවෙලේම **\`Sent to Service / Repair\`** ලෙස යැවිය හැක.\n` +
      `• **Sub-Site එකකින්:** **\`Pending Regional Approval\`** වී **Parent Regional කළමනාකරු** (හෝ Main Admin) ගමනාන්තය අනුමත කළ පසු (**\`Approved - Ready to Release\`**) පිටතට යැවේ.\n\n` +
      `**3. Dashboard Priority Queue, ශාඛා සීමාව සහ අයිති Site එකේ "Currently In" පෙන්වීම:**\n` +
      `• සක්‍රීය Repair කටයුතු Dashboard එකේ ඉහළින්ම ඇති **Priority Service & Repair Queue** හි ප්‍රමුඛතාවයෙන් පෙන්වයි. අදාළ නොවන වෙනත් ශාඛාවල Users ලට Repair බැලීමට, යැවීමට හෝ භාරගැනීමට අවසර නැත.\n` +
      `• Repair යැවූ භාණ්ඩ අයිති **Site Branch Stock** එකේ **\`Sent to Service / Repair\`** සහ **\`Currently In: [ස්ථානය]\`** ලෙස නොමැකී පෙන්වයි.\n\n` +
      `**4. පියවර දෙකේ අවසානය: "Repair Done & Ready" -> "Receive to Stock" (Site Stock පමණයි):**\n` +
      `• **පියවර 4 — Repair Done & Ready to Release Back:** **Head Office** වෙත යැවූ Repair එකක් **\`Repair Done & Ready to Release Back\`** කළ හැක්කේ **Head Office / Central HQ නිලධාරීන්ට පමණි**; **Region** එකකට යැවූ Repair එකක් එම **අදාළ Region නිලධාරීන්ට පමණක්** කළ හැක (**Sub-Site Users ලට මෙය කළ නොහැක**).\n` +
      `• **පියවර 5 — Receive to Stock:** **\`Repair Done & Ready to Release Back\`** වූ පසුව පමණක්, අදාළ Site / Region / HQ නිලධාරියාට **"Receive to Stock"** ක්ලික් කර භාණ්ඩය **Site Stock (Active)** වෙත පමණක් භාරගත හැක (කිසිවිටෙක කෙලින්ම Team එකකට නොයයි — Team එකකට දීමට නව **Issue to Team** එකක් දැමිය යුතුය). සියලු පියවර **Repair History** සහ **Audit Trail** හි සුරැකේ.`,
  },
  {
    id: 'issue-to-sub-sites-dedicated-tab',
    suggestedTab: 'issue-sub-sites',
    keywords: [
      'issue to sub-sites',
      'issue to sub sites',
      'issue stock to sub-site',
      'issue sub-site',
      'issue sub site',
      'sub-site transfer',
      'sub site transfer',
      'immediate receive',
      'sub site walata',
      'sub sites walata',
    ],
    phrases: [
      'issue to sub-sites',
      'issue stock to sub-site',
      'redirect to issue to sub-sites',
      'regional branch to sub site',
      'sub-site walata badu issue',
      'sub site ekata issue',
      'issue to sub sites tab',
    ],
    answerEn: () =>
      `**Dedicated "Issue to Sub-Sites" Tab & Direct Redirect from Site Branch Stock:**\n\n` +
      `1. **Sidebar Location ("Issue to Sub-Sites"):** Found directly below **Site Branch Stock** under **Site Operations** in the navigation menu (using the same fast two-step layout as **Issue to Teams**).\n` +
      `2. **Direct Redirect from Site Branch Stock:** When viewing a Regional Branch in **Site Branch Stock**, clicking **Issue Stock to Sub-Site (...)** no longer opens a cramped popup modal — it navigates straight into the **Issue to Sub-Sites** tab with that exact Regional Branch pre-selected!\n` +
      `3. **Step-by-Step Regional -> Sub-Site Dispatch:**\n` +
      `   • Pick your **Regional Branch** and select the linked **Target Sub-Site** (automatically filtered to child sub-sites of that Regional yard).\n` +
      `   • Choose **Priority** (*Normal*, *Urgent*, *Emergency*) and toggle **Immediate Receive** (posts straight to Sub-Site inventory) or **In-Transit** dispatch.\n` +
      `   • Scan barcodes or click **+** on yard inventory rows to assemble multiple items, add optional dispatch remarks, submit, and print official **Sub-Site Transfer Notes** from the paginated history table below.`,
    answerSi: () =>
      `**වෙනම "Issue to Sub-Sites" Navigation ටැබ් එක සහ Site Branch Stock සිට Direct Redirect වීම:**\n\n` +
      `1. **Menu එකේ පිහිටීම:** වම් පස මෙනුවේ **Site Operations** යටතේ **Site Branch Stock** වලට පහළින්ම **"Issue to Sub-Sites"** ටැබ් එක ඇත (**Issue to Teams** ආකෘතියටම සකසා ඇත).\n` +
      `2. **Site Branch Stock සිට කෙලින්ම Redirect වීම:** Regional ශාඛාවක **"Issue Stock to Sub-Site (...)"** බටන් එක එබූ විට අමතර Window එකක් Open නොවී එම Regional ශාඛාව තෝරාගෙන කෙලින්ම **"Issue to Sub-Sites"** ටැබ් එක ඇතුළටම යොමු වේ!\n` +
      `3. **Regional සිට Sub-Site වෙත බඩු නිකුත් කරන ආකාරය:**\n` +
      `   • **Regional Branch** සහ ඊට අදාළ **Target Sub-Site** තෝරන්න.\n` +
      `   • **Priority** (*Normal*, *Urgent*, *Emergency*) සහ **Immediate Receive** (එවෙලේම Sub-Site තොගයට එකතු වේ) හෝ **In-Transit** ලෙස තෝරන්න.\n` +
      `   • Barcode Scanner හෝ **+** බටන් මගින් භාණ්ඩ කිහිපයක් එකතු කර Submit කර, පහළ වගුවෙන් නිල **Transfer Note** Print කරගන්න.`,
  },
  {
    id: 'usage-item-remark-pole-no',
    suggestedTab: 'project-usage',
    keywords: [
      'pole',
      'pole no',
      'pole number',
      'pole numbers',
      'remark',
      'item remark',
      'span',
      'dp box',
      'serial note',
    ],
    phrases: [
      'pole number',
      'pole no',
      'item remark',
      'remark per item',
      'remark danda',
      'pole numbers',
      'kanu anka',
      'usage remark',
    ],
    answerEn: () =>
      `**Per-Item "Remark / Pole No. / Serial" in Material Usage, Reports & Excel/CSV:**\n\n` +
      `1. **Daily Progress / Material Usage Entry:** Every material line item now has a dedicated optional **Item Remark / Pole No. / Serial (Optional)** input right alongside **Qty Used** and **Wastage Qty** (ideal for pole numbers, span IDs, DP boxes, or serial notes).\n` +
      `2. **Editable Anytime:** Open **Usage Vouchers History -> Edit** on any saved **PU** voucher to update individual item remarks or pole numbers.\n` +
      `3. **Visible & Searchable Everywhere:**\n` +
      `   • Search vouchers directly by pole number/remark inside **Usage Vouchers History** and **Site Branch Stock -> Site Material Usage Vouchers** (which displays a dedicated **Remark / Pole No.** column).\n` +
      `   • Included clearly on Printable **PU Vouchers**, **"Full Report for This Site (Project)"**, and exported **Excel / CSV** files.`,
    answerSi: () =>
      `**Material Usage හි සෑම භාණ්ඩයකටම Remark / Pole Number (කණු අංක) ඇතුළත් කිරීම:**\n\n` +
      `1. **Usage ඇතුළත් කිරීම:** **"Material Usage / Daily Progress Entry"** හි සෑම Item එකක් සඳහාම **Qty Used** සහ **Wastage Qty** සමඟ **"Item Remark / Pole No. / Serial (Optional)"** තීරුවක් ඇත — එමගින් ඒ ඒ භාණ්ඩයට අදාළ Pole Numbers, Span ID හෝ සටහන් දැමිය හැක.\n` +
      `2. **පසුව වෙනස් කිරීම (Edit Voucher):** පැරණි **PU** වවුචරයක් **Edit** කර භාණ්ඩයට අදාළ Remark / Pole No. පසුව වෙනස් කළ හැක.\n` +
      `3. **සෑම වාර්තාවකම හා Search හි පෙන්වීම:** Usage History Search, **Site Branch Stock -> Site Material Usage Vouchers** වගුව (**Remark / Pole No.** තීරුව), Printable PU වවුචර්, **"Full Report for This Site (Project)"** සහ **Excel / CSV** Export සියල්ලෙහිම පැහැදිලිව පෙන්වයි.`,
  },
  {
    id: 'sub-site-branch-hierarchy',
    suggestedTab: 'site-stock',
    keywords: [
      'sub-site',
      'subsite',
      'sub site',
      'parent site',
      'parent branch',
      'regional branch',
      'sub branch',
      '3-tier',
      'three tier',
      'sub-site stock',
      'parent avl',
      'upstream return',
      'sub-site lock',
      'delete sub-site',
      'change parent',
      'damaged returns tab',
    ],
    phrases: [
      'sub site branch',
      'sub-site branch',
      'create sub-site',
      'parent site branch',
      'regional site branch',
      'sub site ekata',
      'sub-site ekak hadanne',
      '3-tier warehouse',
      'delete sub site',
      'cannot delete sub-site',
      'damaged returns tab',
    ],
    answerEn: () =>
      `**How the 3-Tier Hierarchy, Sub-Site Stock/FOC Lock & Site "Damaged Returns" Tab Work:**\n\n` +
      `**1. Regional Branches, Nested Sub-Sites & Custody Lock:**\n` +
      `• In **Master Registrations -> Add Site Branches**, select **🏢 Regional Site Branch** (under Central HQ) OR **↳ Sub-Site Branch** (under a **Parent Regional Site Branch ***).\n` +
      `• **Sub-Site Stock & FOC Lock:** Once even a single stock dispatch, Client FOC allocation, team issue, usage, or return exists for a Sub-Site, **deleting that Sub-Site OR changing its Parent Regional Branch / Hierarchy Tier is strictly locked** so branch balances and Client FOC custody never get corrupted.\n` +
      `• Both Regional Site Branches and Sub-Site Branches support **Field Teams** normally inside their own tier.\n\n` +
      `**2. Supplying Stock to a Sub-Site Branch (2 Ways):**\n` +
      `• **Dedicated "Issue to Sub-Sites" Tab & Direct Redirect:** Open **Issue to Sub-Sites** right under **Site Branch Stock** (or click **Issue Stock to Sub-Site** inside Site Branch Stock to jump straight there with the Regional Branch pre-selected).\n` +
      `• **Parent-Routed Stock Requisition (RN):** Sub-Site requisitions automatically route to their **Parent Regional Site Branch** (showing live **Parent Avl:**) instead of Central HQ.\n\n` +
      `**3. Site Branch Stock "Damaged Returns" Tab & Upstream BRM Returns:**\n` +
      `• Inside **Site Branch Stock**, switch to the dedicated **Damaged Returns** tab to view all **Damaged / Scrap** items returned by Field Teams (and child Sub-Sites on Regional sites) quarantined separately from usable stock.\n` +
      `• Right inside the **Damaged Returns** tab (or in **Branch Returns**), click **Return Selected** / **Return All Damaged** to dispatch printable **BRM** vouchers upstream: **Sub-Sites** automatically return to their **Parent Regional Branch**, and **Regional Sites** return to **Central Main Warehouse (Damaged / Scrap Yard)**.`,
    answerSi: () =>
      `**3-Tier ශාඛා ව්‍යුහය, Sub-Site ආරක්ෂණ Lock එක සහ Site "Damaged Returns" ටැබ් එක ක්‍රියාත්මක වන ආකාරය:**\n\n` +
      `**1. Regional & Sub-Site Branches සහ Sub-Site Stock/FOC Lock:**\n` +
      `• **Master Registrations -> Add Site Branches** හි **🏢 Regional Site Branch** හෝ **↳ Sub-Site Branch (Parent Regional Site එකක් යටතේ)** සාදාගත හැක.\n` +
      `• **Sub-Site Stock / FOC Lock:** Sub-Site එකක් Register කළ පසු එයට **එක් භාණ්ඩයක් හෝ Client FOC තොගයක් ලබා දී ඇත්නම්**, FOC සහ තොග ගණනය කිරීම් අවුල් වීම වැළැක්වීම සඳහා **එම Sub-Site එක Delete කිරීම හෝ වෙනත් Parent Regional Branch එකකට මාරු කිරීම ස්වයංක්‍රීයව Lock කෙරේ**.\n` +
      `• Regional සහ Sub-Site දෙකේම සාමාන්‍ය පරිදි **Field Teams** ක්‍රියාත්මක වේ.\n\n` +
      `**2. Sub-Site එකකට බඩු නිකුත් කරන ක්‍රම 2:**\n` +
      `• **වෙනම "Issue to Sub-Sites" ටැබ් එක (හෝ Site Stock සිට "Issue Stock to Sub-Site" Redirect):** Parent Regional Site තොගයෙන් කෙලින්ම Sub-Site එකට බඩු යැවීම.\n` +
      `• **Parent-Routed Requisition (RN):** Sub-Site එකක් දමන Stock Requisition ඉබේම එහි **Parent Regional Branch** වෙත යොමු වේ (**Parent Avl:** සමඟ).\n\n` +
      `**3. Site Branch Stock හි "Damaged Returns" ටැබ් එක සහ Upstream BRM Return:**\n` +
      `• **Site Branch Stock** ඇතුළත ඇති **Damaged Returns** ටැබ් එක මගින් Field Teams සහ Sub-Sites වෙතින් **Damaged / Scrap** ලෙස Return වූ භාණ්ඩ සාමාන්‍ය තොගයෙන් වෙන්ව බලාගත හැක.\n` +
      `• එතැනින්ම **Return Selected** / **Return All Damaged** මගින් Sub-Site භාණ්ඩ එහි **Parent Regional Branch** වෙතත්, Regional Site භාණ්ඩ **Central Main Warehouse** වෙතත් **BRM** වවුචර මගින් කෙලින්ම Return කළ හැක.`,
  },
  {
    id: 'super-admin-first-name-accountability',
    suggestedTab: 'manage-users',
    keywords: [
      'first name',
      'as super admin',
      'accountability',
      'super admin name',
      'full name',
      '20 site',
      '20 branches',
      'extra site',
      '$10',
      '10$',
      'pricing limit',
      'branch limit',
    ],
    phrases: [
      'super admin login',
      'first name verification',
      'as super admin',
      '20 site branches',
      '20 sites',
      'extra site',
      'admin password name',
      'admin login wenakota',
      'first name eka',
      'site 20',
    ],
    answerEn: () =>
      `**Super Admin Personal Accountability Login (Mandatory Full Name + First-Name Verification) & Default 20 Site Branches Allowance:**\n\n` +
      `**1. Mandatory Super Admin Personal Full Name & First-Name Login Verification:**\n` +
      `• When registering a new company workspace, entering the Super Admin's real **Full Name** is **mandatory** (generic placeholders like "Admin" or "Super Admin" are blocked).\n` +
      `• Whenever logging into the workspace using the **Super Admin Password**, the person logging in enters their personal name — the system verifies their **First Name** against the registered Super Admin profile and stamps every Audit Trail entry and Voucher as **[Entered Name] (as Super Admin)** for 100% personal accountability.\n\n` +
      `**2. Default Allowance — Unlimited Users & Teams + 20 Site Branches + HQ (+$10/mo Extra Site):**\n` +
      `• Every workspace includes **Unlimited Users**, **Unlimited Field Teams**, **1 Central HQ Warehouse**, and **20 Regional / Sub-Site Branches** included by default.\n` +
      `• Need more than 20 sites? Extra Site Branches can be added anytime for just **+$10/month per extra site**.`,
    answerSi: () =>
      `**Super Admin පුද්ගලික වගකීම් පද්ධතිය (Mandatory Full Name + First-Name Verification) සහ මූලික Site Branches 20 පහසුකම:**\n\n` +
      `**1. Super Admin අනිවාර්ය Full Name සහ Login වීමේදී First Name පරීක්ෂාව:**\n` +
      `• නව ආයතන ගිණුමක් (Tenant Registry) සෑදීමේදී ප්‍රධාන Super Admin හිමි පුද්ගලයාගේ සැබෑ **Full Name** ඇතුළත් කිරීම **අනිවාර්ය** වේ ("Admin" / "Super Admin" වැනි පොදු නම් භාර නොගනී).\n` +
      `• **Super Admin Password** ගසා ලොග් වන සෑම විටම ලොග් වන පුද්ගලයාගේ නමේ **First Name** එක නිවැරදිව ගැළපේදැයි පද්ධතිය පරීක්ෂා කරන අතර, Audit Trail සහ වවුචර්වල **[නම] (as Super Admin)** ලෙස පැහැදිලිව සටහන් වේ.\n\n` +
      `**2. මූලික පැකේජයේ ධාරිතාව — Unlimited Users & Teams + Site Branches 20 + HQ (+$10/mo Extra Site):**\n` +
      `• සෑම ආයතනයකටම **Unlimited Users**, **Unlimited Field Teams**, **1 Central HQ** සහ **Site Branches 20ක්** මූලික පැකේජයටම නොමිලේ ලැබේ.\n` +
      `• ශාඛා 20කට වඩා අවශ්‍ය නම් අමතර එක් Site Branch එකකට මසකට **$10** බැගින් ඕනෑම ගණනක් එක් කරගත හැක.`,
  },
  {
    id: 'telecom-new-connection-nc-workflow',
    suggestedTab: 'projects',
    keywords: [
      'new connection',
      'telecom new connection',
      'nc',
      'ftth',
      'ont',
      'ont serial',
      'exchange area',
      'nc number',
      'nc line',
      'lock team',
      'team lock',
      'restore telecom',
      'water project',
      'electric project',
      'electrical',
      'solar project',
      'solar pv',
      'add field',
      'custom field',
      'international',
    ],
    phrases: [
      'telecom new connection',
      'new connection',
      'water project',
      'electric project',
      'solar project',
      'add field',
      'international section templates',
      'nc line',
      'nc number',
      'ont serial',
      'register new connection',
      'select nc line',
      'confirm & lock team',
      'restore telecom new connection',
      'new connection section',
      'nc section',
    ],
    answerEn: () =>
      `**How International Industry Section Templates (Telecom, Water, Electric, Solar), "Main Project -> Under New Connections" & Section-Filtered FOC Work:**\n\n` +
      `**1. Ready-to-Load International Section Templates & "+ Add Field":**\n` +
      `In **Project & New Section Registry -> New Section Registry & Material Templates**, load presets for **Telecom New Connection (ITU-T G.984)**, **Water Supply (ISO 4064)**, **Electrical Power (IEC 60364)**, **Solar PV (IEC 62446)**, or **Standard EPC**, and add unlimited custom technical fields via **+ Add Field**.\n\n` +
      `**2. Main Project -> Under New Connections (All 4 Utility Sections) & Section-Filtered FOC:**\n` +
      `• In Telecom, Water, Electrical, and Solar sections, you can register a **Standalone New Connection**, an umbrella **🏢 Main Project (For New Connections)** (for bulk Client FOC), or a connection **↳ Under Main Project (New Connection)**.\n` +
      `• In **Material Usage / Daily Progress Entry**, FOC Main Project dropdowns **ONLY appear if Client FOC stock actually exists for that specific active section** (e.g., Telecom NC only shows Telecom NC FOC Main Projects; normal Company Stock remains completely clutter-free).\n\n` +
      `**3. Daily Progress Entry (Simple 1, 2, 3 Steps with Team & Area Lock):**\n` +
      `• **Step 1 — Team & Area Selection (Locked Until Refresh):** Pick Site Branch, Field Team, and Working Area and click **Confirm & Lock Team / Area**.\n` +
      `• **Step 2 — Select Connection or "+ Register New Connection":** Pick an existing line or register a new connection right inside Step 2.\n` +
      `• **Step 3 — Enter Material Usage:** Log **Qty Used** + **Wastage Qty** (automatically deducts from Parent Main Project FOC balance when linked).`,
    answerSi: () =>
      `**International Section Templates (Telecom, Water, Electric, Solar), "Main Project -> Under New Connections" සහ Section-Filtered FOC:**\n\n` +
      `**1. International Templates සහ "+ Add Field":**\n` +
      `**Project & New Section Registry -> New Section Registry & Material Templates** තුළ **Telecom New Connection**, **Water Project**, **Electrical Power**, සහ **Solar PV** Templates එක ක්ලික් එකෙන් Load කර **"+ Add Field"** මගින් අලුත් Fields එකතු කළ හැක.\n\n` +
      `**2. සියලුම New Connection Section 4 සඳහා "Main Project -> Under New Connections" සහ FOC Filter වීම:**\n` +
      `• Telecom, Water, Electrical, සහ Solar යන ඕනෑම New Connection Section එකක **Standalone New Connection**, **🏢 Main Project (For New Connections)**, හෝ **↳ Under Main Project (New Connection)** ලෙස Register කළ හැක.\n` +
      `• **Material Usage / Daily Progress Entry** හිදී Client FOC තොග ලැබී ඇති **එම අදාළ Section එකේ Main Projects පමණක්** Dropdown එකට Filter වී පෙන්වයි (Company Stock පමණක් නම් අනවශ්‍ය FOC Options පෙන්වන්නේ නැත).\n\n` +
      `**3. Daily Progress Enter කරන පියවර 1, 2, 3:**\n` +
      `• **පියවර 1:** Field Team සහ Area එක තෝරා Confirm කළ පසු Page එක Refresh කරනකම් Lock වී පවතී.\n` +
      `• **පියවර 2:** Connection එක Select කරන්න හෝ **"+ Register New Connection"** මගින් අලුත් Connection එකක් එතැනම Register කරන්න.\n` +
      `• **පියවර 3:** **Qty Used** සහ **Wastage Qty** ඇතුළත් කර Submit කරන්න (Main Project එකට අදාළ නම් FOC තොගයෙන් ඉබේම අඩු වේ).`,
  },
  {
    id: 'field-team-site-transfer-and-site-separated-stock',
    suggestedTab: 'team-stock',
    keywords: [
      'team transfer',
      'transfer team',
      'temporary assigned',
      'permanent',
      'ref:',
      'previous site',
      'stock to return',
      'assigned sites',
      'team history',
      'site transfer',
      'team name lock',
      'rename team',
      'delete team',
      'maru',
      'hitapu site',
      'bara nodipu',
    ],
    phrases: [
      'transfer team',
      'team transfer',
      'temporary assigned to',
      'stock to return',
      'team inhand stock',
      'team in-hand stock',
      'promote to permanent',
      'assigned sites history',
      'transfer karapu team',
      'hitapu site ekata',
      'bara nodipu badu',
      'team eka wena site ekakata',
      'team name wenas',
    ],
    answerEn: () =>
      `**Field Team Governance (View-Only Except Main Admin), Own-Site Transfer Responsibility, Site-Separated In-Hand Stock & Team Name Lock:**\n\n` +
      `**1. Teams Access Control — View-Only for Non-Main-Admin & Own-Site Transfer Only:**\n` +
      `• Only **Main Admin (Super Admin)** can create, edit, rename, or delete Field Teams. All other roles view the **Field Teams** registry in **View-Only** mode.\n` +
      `• Site Officers can execute **Team Transfers** (**Transfer** / **Return** / **Confirm Permanent**) **ONLY** for teams stationed at their **own assigned site(s)**, and every transfer stamps the acting officer's **Name, Role & Site** inside **Team History** for full accountability.\n\n` +
      `**2. Transferring a Field Team ("Temporary Assigned to - [New Site]" -> Permanent "Ref:"):**\n` +
      `• In **Master Registrations -> Field Teams** or **Team In-Hand Stock**, click **Transfer / Site History** on an eligible team.\n` +
      `• Transfers begin as **"Temporary Assigned to - [New Site Name]"** and promote to **Permanent "[Team Name] (Ref: [Previous Site Name])"** once old-site stock clears (or via **Confirm Permanent** when zero stock is held).\n\n` +
      `**3. Site-Separated Team In-Hand Stock ("Stock to Return - [Previous Site Name]") & Name Lock:**\n` +
      `• Unreturned stock from a previous site stays separated under **"Stock to Return - [Previous Site Name]"** (never summed with current-site stock) and cannot be used on the new site. Once a team receives stock, its **Team Name** locks against renaming.`,
    answerSi: () =>
      `**Field Team View-Only පාලනය, ස්වකීය Site Transfer වගකීම, Site අනුව වෙන් කළ Team In-Hand Stock සහ Team Name Lock:**\n\n` +
      `**1. Main Admin හැර අනිත් Users ලට Teams View-Only සහ ස්වකීය Site Transfer පමණක් කිරීම:**\n` +
      `• අලුත් Teams සෑදීම, නම් වෙනස් කිරීම හෝ Delete කිරීම කළ හැක්කේ **Main Admin** හට පමණි; අනෙකුත් සියලුම Users ලට Teams **View-Only** වේ.\n` +
      `• Site නිලධාරීන්ට තමන්ට අදාළ Site එකේ සිටින Teams සඳහා පමණක් **Team Transfer / Return / Confirm Permanent** සිදු කළ හැකි අතර **Transfer එක කළ නිලධාරියා කවුද** (නම, තනතුර හා Site වගකීම) **Team History** හි පැහැදිලිව සටහන් වේ.\n\n` +
      `**2. Team Transfer ක්‍රියාවලිය ("Temporary Assigned to - [New Site]" -> Permanent "Ref:"):**\n` +
      `• මාරු කළ පසු මුලින්ම **"Temporary Assigned to - [New Site Name]"** ලෙස පෙන්වන අතර පරණ Site එකේ බඩු Clear වූ පසු (හෝ Confirm Permanent කළ පසු) **"[Team Name] (Ref: [Previous Site Name])"** බවට පත් වේ.\n\n` +
      `**3. Site අනුව වෙන් කළ Team In-Hand Stock සහ Team Name Lock:**\n` +
      `• කලින් Site එකේ භාර නොදුන් බඩු **"Stock to Return - [පරණ Site නම]"** යටතේ වෙනම පෙන්වයි (අලුත් Site එකේ බඩු සමඟ එකතු නොවේ). බඩු ලබාගත් පසු **Team Name** එක Lock වේ.`,
  },
  {
    id: 'team-project-section-isolation',
    suggestedTab: 'teams',
    keywords: [
      'project section',
      'team section',
      'assign project section',
      'alex nc',
      'alex civil',
      'civil team',
      'cable team',
      'nc team',
      'section locked',
      'change section',
      'switch section',
      'section maru',
      'team maru',
      'badu balance',
      'in-hand balance',
      '0 balance',
    ],
    phrases: [
      'team project section',
      'assign project section',
      'same team different section',
      'change team section',
      'section locked',
      'alex nc team 1',
      'alex civil team 1',
      'ekama team eka',
      'team eke section',
      'section maru karanna',
      'team pennanne naththe',
      'executing field team',
    ],
    answerEn: () =>
      `**Mandatory Team Project Section Assignment, Separate Multi-Section Naming & 0-Balance Section Change Lock:**\n\n` +
      `**1. Mandatory Project Section When Registering Teams:**\n` +
      `• In **Master Registrations -> Field Teams**, choosing an **Assigned Project Section / Department *** (e.g., New Connection, Cable, Civil, Water, Electrical, Solar) is **mandatory** for every new or edited Field Team.\n` +
      `• Each team displays its **[CODE] Section Name** badge in Master Registrations and **Branch Staff & Teams** (any legacy team without one shows an **Assign Project Section** alert button).\n\n` +
      `**2. Deploying the Same Crew Across Multiple Sections (Separate Team Names):**\n` +
      `• If the same crew needs to work across different sections, register a separate team profile under each section with section-specific names — e.g., **\`Alex NC Team 1\`** under *New Connection* and **\`Alex Civil Team 1\`** under *Civil*.\n\n` +
      `**3. 0 In-Hand Stock Rule to Change a Team's Section ("Section Locked"):**\n` +
      `• An existing team's **Project Section cannot be changed** while it holds any unconsumed or unreturned In-Hand Stock (**> 0 units**).\n` +
      `• Balance all In-Hand Stock to **0** first via **Material Usage** or **Team Returns**, and the section selector unlocks automatically!\n\n` +
      `**4. Strict Section-Filtered Team Dropdown in Material Usage:**\n` +
      `• Inside **Material Usage / Daily Progress Entry**, selecting any Project Section strictly filters **Executing Field Team *** to show **ONLY** teams registered under that section — completely eliminating accidental NC/Cable/Civil team mix-ups.`,
    answerSi: () =>
      `**Team ලියාපදිංචියේදී Project Section අනිවාර්ය කිරීම, වෙනම නම් භාවිතය සහ Section මාරු කිරීමේ 0 Balance නීතිය:**\n\n` +
      `**1. Team Register කිරීමේදී අනිවාර්ය Project Section එක:**\n` +
      `• **Master Registrations -> Field Teams** හි සෑම Team එකක්ම Register හෝ Edit කිරීමේදී එම Team එකට අදාළ **Assigned Project Section / Department *** (උදා: New Connection, Cable, Civil) තේරීම **අනිවාර්ය** වේ.\n` +
      `• Section එකක් නොමැති පැරණි Teams මත **"Assign Project Section"** බටන් එක පෙන්වයි.\n\n` +
      `**2. එකම කණ්ඩායම වෙනත් Section වල වැඩට යැවීම:**\n` +
      `• එකම කණ්ඩායම Section කිහිපයක වැඩට යැවීමට අවශ්‍ය නම් අලුත් Team නමකින් අදාළ Section එක යටතේ වෙනම Register කළ යුතුය — උදාහරණයක් ලෙස **\`Alex NC Team 1\`** (*New Connection* යටතේ) සහ **\`Alex Civil Team 1\`** (*Civil* යටතේ).\n\n` +
      `**3. වැඩ කරන Team එකක Section මාරු කිරීමේ නීතිය (Section Locked):**\n` +
      `• දැනට වැඩ කරන Team එකක් අතේ බඩු (**In-Hand Stock > 0**) තිබේ නම් එම Team එකේ Project Section එක **වෙනස් කළ නොහැක**.\n` +
      `• කලින් Section එකේ බඩු **Material Usage** හෝ **Team Returns** මගින් **0 දක්වා Balance කළ පසුව පමණක්** Section මාරු කිරීම Unlock වේ!\n\n` +
      `**4. Material Usage හි Teams Filter වීම:**\n` +
      `• **Material Usage / Daily Progress Entry** හි අදාළ Project Section එක Select කළ විට **Executing Field Team *** තුළ පෙන්වන්නේ **එම Section එක යටතේ Register වූ Teams පමණි** (NC, Cable, Civil කණ්ඩායම් කිසිවිටෙක මාරු නොවේ).`,
  },
  {
    id: 'item-lifecycle-traceability-summary',
    suggestedTab: 'main-stock',
    keywords: [
      'item summary',
      'lifecycle',
      'traceability',
      'forward summary',
      'central stock summary',
      'in hand summary',
      'bedila giye',
      'kocharak',
    ],
    phrases: [
      'item lifecycle',
      'traceability summary',
      'forward summary',
      'select item summary',
      'item ekak select',
      'central stock eke item',
      'site branch stock eken item',
    ],
    answerEn: () =>
      `**Theme-Synced Adaptive 3-Tier Item Lifecycle & Forward Traceability Summaries:**\n\n` +
      `**1. Central Stock Item Summary — Synchronized Frosted Glass UI:**\n` +
      `• Open **Main Central Stock** and click **Summary** (or any item row) to expand its frosted glass lifecycle panel styled automatically to your active **Glass Tone** theme:\n` +
      `  - **With Sub-Sites:** **1. Main Central -> 2. Regional -> 3. Sub-Site -> 4. Team -> 5. Usage & Waste -> 6. Total Balance**.\n` +
      `  - **Without Sub-Sites:** **1. Main -> 2. Regional -> 3. Team -> 4. Usage & Waste -> 5. Total Balance**.\n` +
      `• **Muted Gray Zero Wastage:** Across Sub-Project Distribution, Team Breakdown, Usage Vouchers, and Reconciliation tables, **\`0\` Wastage / Scrap** stays calm muted gray so only real wastage (**\`> 0\`**) highlights in red.\n` +
      `• Includes single-line row buttons (**Summary** / **Hide Trace** / **+ Inbound**), segmented step filter tabs, **Print with Image**, **Off Digital Signature**, **Print A4 Item Report**, and **Download PDF**.\n\n` +
      `**2. Site Branch Stock — Color-Matched SELECT SITE Clusters & Forward Summary:**\n` +
      `• Inside **Site Branch Stock**, Regional yards connect to their child Sub-Sites via **color-matched multi-chevron gradient flow arrows** (both horizontal and vertical).\n` +
      `• Clicking any item opens its branch-forward trace (HQ/Parent receipts -> Sub-Site dispatch -> Field Teams -> Usage & Wastage -> Site & Team In-Hand).`,
    answerSi: () =>
      `**Theme-Synced Item Summary (3-Tier Flow), අළු පැහැති 0 Wastage සහ Printable A4/PDF:**\n\n` +
      `**1. Central Stock Item Summary — නවීන Theme-Synced Frosted පෙනුම:**\n` +
      `• **"Main Central Stock"** හි ඕනෑම Item පේළියක් හෝ **"Summary"** ක්ලික් කළ විට ඔබ තෝරාගත් **Glass Tone Theme** එකටම ගැළපෙන frosted glass පැනලයක් විවෘත වේ:\n` +
      `  - **Sub-Sites ඇත්නම්:** **1. Main Central -> 2. Regional -> 3. Sub-Site -> 4. Team -> 5. Usage & Waste -> 6. Total Balance**.\n` +
      `  - **Sub-Site නොමැති නම්:** **1. Main -> 2. Regional -> 3. Team -> 4. Usage & Waste -> 5. Total Balance**.\n` +
      `• **0 Wastage අළු (Gray) පැහැයෙන්:** Sub-Project Distribution, Team Breakdown, Usage Vouchers සහ Reconciliation වල Wastage/Scrap අගය **\`0\`** නම් අළු පැහැයෙන් පෙන්වන අතර **\`0\` ට වැඩි** අගයන් පමණක් රතු පැහැයෙන් highlight වේ.\n` +
      `• **Print A4 Item Report** සහ **Download PDF** පහසුකම්ද ඇතුළත්ය.\n\n` +
      `**2. Site Branch Stock — Multi-Chevron SELECT SITE Arrows සහ Forward Summary:**\n` +
      `• **SELECT SITE** තුළ Regional සහ Sub-Sites ඒ ඒ cluster පාටට ගැළපෙන **Multi-Chevron Gradient Arrows** වලින් සම්බන්ධ කර ඇත.`,
  },
  {
    id: 'project-sections-and-templates',
    suggestedTab: 'projects',
    keywords: [
      'section',
      'sections',
      'template',
      'templates',
      'bom',
      'new section',
      'section registry',
      'project type',
      'suggested qty',
      'default material',
      'water',
      'electric',
      'solar',
      'add field',
      '11',
      'joinery',
      'ceiling',
      'landscaping',
      'aluminum',
      'hvac',
      'cctv',
      'civil',
    ],
    phrases: [
      'new section registry',
      'project section',
      'project sections',
      'material template',
      'material templates',
      'bom template',
      'create new section',
      'create section',
      'configure material template',
      '11 contracting',
      '11 trade',
      '11 industries',
      '11 industry',
      'section hadala',
      'sections hadala',
      'template hadana',
      'templates hadana',
      'aluth project section',
      'add field',
    ],
    answerEn: (ctx) =>
      `**How to Create Project Sections Across All 11 Contracting Industries, Add Custom Fields ("+ Add Field") & Configure Material Templates (BOM):**\n\n` +
      `**Part 1 — Create a Project Section Across 11 Ready-Made Contracting Industries:**\n` +
      `1. Open **Project & New Section Registry -> New Section Registry & Material Templates** tab and click any uniform template card across **all 11 contracting industries** (or **+ Create New Section / Load Template**):\n` +
      `   • **Utility & Energy (4):** Telecom New Connection, Water Supply, Electrical Power, Solar PV & Renewable Energy\n` +
      `   • **Specialty Contracting & Civil (7):** Pantry Cupboards & Joinery, Ceiling Installation, Landscaping & Irrigation, Aluminum & Glazing, HVAC & Refrigeration, CCTV/Security/Fire, Civil, Road & Municipal\n` +
      `2. Loading any card auto-populates Section Name, Code, Theme Color, 6 Core Field Labels & International Technical Fields. Add unlimited custom fields via **+ Add Field**.\n\n` +
      `**Part 2 — Configure a Default Material Template (BOM) for that Section:**\n` +
      `1. Click **Configure Material Template** on your section card, pick standard items + optional **Suggested Qty**, and click **Save Material Template**.${
        ctx.activeProjectSectionsCount
          ? `\n\n📌 *Current Workspace Status:* **${ctx.activeProjectSectionsCount} project section(s)** configured${
              ctx.projectSectionNames && ctx.projectSectionNames.length > 0
                ? ` (${ctx.projectSectionNames.slice(0, 5).join(', ')})`
                : ''
            }.`
          : ''
      }`,
    answerSi: (ctx) =>
      `**කර්මාන්ත 11ම සඳහා Uniform Section Templates, "+ Add Field" සහ Material Template (BOM) සකස් කරන ආකාරය:**\n\n` +
      `**1 වන පියවර — කර්මාන්ත 11 Section Template එකක් තෝරා "+ Add Field" මගින් Fields එකතු කිරීම:**\n` +
      `1. **"Project & New Section Registry -> New Section Registry & Material Templates"** ටැබ් එකෙහි **කර්මාන්ත 11** සඳහාම Uniform Cards ඇත:\n` +
      `   • Telecom, Water, Electrical Power, Solar PV, Pantry/Joinery, Ceilings, Landscaping, Aluminum & Glazing, HVAC, CCTV/Fire, සහ Civil/Road\n` +
      `2. ඕනෑම Card එකක් ක්ලික් කළ විට අදාළ Core Fields සහ Technical Fields ස්වයංක්‍රීයව Load වන අතර **"+ Add Field"** මගින් අමතර Fields එකතු කළ හැක.\n\n` +
      `**2 වන පියවර — Default Material Template (BOM) එකක් සෑදීම:**\n` +
      `• Section Card එක මත **"Configure Material Template"** ක්ලික් කර නිතර වැය වන Items සහ **Suggested Qty** Save කරන්න.${
        ctx.activeProjectSectionsCount
          ? `\n\n📌 *දැනට පද්ධතියේ Project Sections **${ctx.activeProjectSectionsCount}ක්** සකස් කර ඇත.*`
          : ''
      }`,
  },
  {
    id: 'main-sub-individual-projects-foc-reconciliation',
    suggestedTab: 'projects',
    keywords: [
      'main project',
      'major project',
      'sub project',
      'sub-project',
      'sub projects',
      'sub-projects',
      'individual project',
      'under main project',
      'reconciliation',
      'reconcile',
      'umbrella',
      'parent project',
      'all areas',
      'returnable',
      'completion',
    ],
    phrases: [
      'major project',
      'main project',
      'sub project',
      'sub-project',
      'under main project',
      'individual project',
      'project reconciliation',
      'sub project hadanne',
      'main project eken adu',
      'free stock reconciliation',
      'all areas',
      'reconciliation flow',
    ],
    answerEn: (ctx) =>
      `**5-Stage Standard Free Stock (FOC) Reconciliation Flow, Main/Sub-Projects & "ALL AREAS" Multi-Site Support:**\n\n` +
      `**1. Register Projects with Branch OR "🌐 ALL AREAS (All Site Branches)":**\n` +
      `• In **Project & New Section Registry -> Register Project**, select **Major/Main Project**, **Sub-Project**, **Individual Project**, or **New Connection**.\n` +
      `• Pick a specific **Assigned Site Branch *** OR choose **🌐 ALL AREAS (All Site Branches)** for island-wide contracts (e.g., *"ISLAND WIDE FTTH NEW CONNECTION"*) so **any Site Branch** can request its FOC stock and log material usage without a branch lock.\n\n` +
      `**2. Clear 5-Stage Standard FOC Reconciliation Flow:**\n` +
      `All Client FOC summaries and reports follow one clear, chronological sequence:\n` +
      `   1) **Initial FOC Receipt at Central** (Total received at HQ Central Stock)\n` +
      `   2) **Site Issue** (Dispatched from Central HQ to Site Branches)\n` +
      `   3) **Team Issue** (Issued from Site Branches to Field Teams)\n` +
      `   4) **Usage & Wastage** (Installed Qty & Wastage logged on site/connections)\n` +
      `   5) **Balance / Returnable Stock on Project Completion** (Central + Site + Team In-Hand returnable to Client)\n\n` +
      `**3. Color-Coded Main Project Cards, Sub-Project Flows & Central A4/PDF Reports:**\n` +
      `• Selecting a **Sub-Project** shows its dedicated flow. Selecting a **Main Project** displays **color-coded Main Project cards**, each linked **Sub-Project (e.g., KT-RGL-0505, KT-ABK-0506)** in its own flow section below, and a **Full Usage & Client Balance Summary Report** at the bottom.\n` +
      `• In **Client Free Stock / Central Stock**, print clean A4/PDF reports either **per individual issued item** OR as **one consolidated report for all items in a project**.${
        ctx.activeProjectsCount ? `\n\n📌 *Currently **${ctx.activeProjectsCount} active project(s)** are registered.*` : ''
      }`,
    answerSi: (ctx) =>
      `**පියවර 5 Client Free Stock (FOC) Reconciliation Flow, Main/Sub-Projects සහ "ALL AREAS" පහසුකම:**\n\n` +
      `**1. Project ලියාපදිංචිය — Site Branch හෝ "🌐 ALL AREAS (All Site Branches)":**\n` +
      `• **Project & New Section Registry -> Register Project** තුළ Project එක අදාළ Site Branch එකට හෝ **🌐 ALL AREAS (All Site Branches)** ලෙස Register කළ හැක.\n` +
      `• **ALL AREAS** ලෙස Register කළ විට එම Project එකට ලැබෙන FOC බඩු **ඕනෑම Site Branch එකකින්** Request කර භාවිත කළ හැක (Site Lock බාධාවක් නැත).\n\n` +
      `**2. පැහැදිලි පියවර 5 Standard FOC Reconciliation Flow එක:**\n` +
      `   1) **Initial FOC Receipt at Central:** මුලින්ම Central Stock එකට ලැබුණු FOC ප්‍රමාණය.\n` +
      `   2) **Site Issue:** Central එකෙන් අදාළ Site එකට (හෝ Sites වලට) නිකුත් කළ ප්‍රමාණය.\n` +
      `   3) **Team Issue:** Site එකෙන් Field Teams වලට නිකුත් කළ ප්‍රමාණය.\n` +
      `   4) **Usage & Wastage:** වැඩබිමේදී සිදු වූ භාවිතය (Usage) සහ නාස්තිය (Wastage).\n` +
      `   5) **Balance / Returnable Stock on Project Completion:** Project අවසන් වූ පසු Client වෙත ආපසු භාර දිය හැකි ඉතිරි ප්‍රමාණය.\n\n` +
      `**3. වර්ණ ගැන්වූ Main Project Cards, Sub-Project Flow සහ Central Reports:**\n` +
      `• **Sub-Project** එකක් තේරූ විට එම Sub-Project එකේ Usage Flow එක වෙනම පෙන්වයි. **Main Project** එකක් තේරූ විට වෙනස් වර්ණ Cards යටතේ ඒ යටතේ ඇති හැම **Sub-Project (උදා: KT-RGL-0505, KT-ABK-0506)** එකකම Flow එක පහළට වෙන වෙනම පෙන්වා අවසානයේ **Full Usage & Client Balance Summary Report** එක ලබාදෙයි.\n` +
      `• Central Stock හරහා සෑම Issued Item එකකටම **වෙන වෙනම Report** මෙන්ම Project එකේ **සියලු Items එකට ගත් Consolidated A4/PDF Report** එකක්ද ලබාගත හැක.${
        ctx.activeProjectsCount ? `\n\n📌 *දැනට සක්‍රීය Projects **${ctx.activeProjectsCount}ක්** ලියාපදිංචි කර ඇත.*` : ''
      }`,
  },
  {
    id: 'project-registry-management',
    suggestedTab: 'projects',
    keywords: [
      'project registry',
      'register project',
      'customer phone',
      'site id',
      'connection id',
      'import csv',
      'sample csv',
      'district',
      'sub area',
      'assigned site branch',
      'all areas',
      'select section',
    ],
    phrases: [
      'how to register a project',
      'register new project',
      'select section first',
      'import projects',
      'project master list',
      'project ekak hadanne',
      'project register karanne',
      'all areas branch',
    ],
    answerEn: (ctx) =>
      `**How to Register Projects ("-- Select Section --" First Guard, Main / Sub / Individual & "ALL AREAS"):**\n\n` +
      `1. **Open Project Registry:** Click **Project & New Section Registry -> Register Project**.\n` +
      `2. **Choose "-- Select Section --" First:** The highlighted **Project Section / Type *** selector at the very top starts on **\`-- Select Section --\`** (replacing any generic default) and unlocks the rest of the project form once a real Section is picked.\n` +
      `3. **Choose Structure Type & Branch / "🌐 ALL AREAS":** Select **Major / Main Project**, **Sub-Project**, or **Individual**, then pick an **Assigned Site Branch *** (or **🌐 ALL AREAS** for island-wide contracts), Project ID, Name, Client, District & Sub Area.${
        ctx.activeProjectsCount ? `\n\n📌 *Currently **${ctx.activeProjectsCount} active project(s)** are registered.*` : ''
      }`,
    answerSi: (ctx) =>
      `**අලුත් Project එකක් ("-- Select Section --" මුලින් තෝරා Main / Sub / Individual / "ALL AREAS") ලියාපදිංචි කරන ආකාරය:**\n\n` +
      `1. **"Project & New Section Registry" -> "Register Project"** ක්ලික් කරන්න.\n` +
      `2. **මුලින්ම "-- Select Section --" තෝරන්න:** Form එකේ ඉහළින්ම කැපී පෙනෙන **Project Section / Type *** Dropdown එකෙන් අදාළ Section එක තේරූ පසුවම පහළ Project විස්තර Unlock වේ.\n` +
      `3. **වර්ගය හා Branch / "🌐 ALL AREAS":** Main, Sub, හෝ Individual තෝරා Branch (හෝ **🌐 ALL AREAS**), Project ID, නම, Client, District & Sub Area පුරවා Save කරන්න.${
        ctx.activeProjectsCount ? `\n\n📌 *දැනට සක්‍රීය Projects **${ctx.activeProjectsCount}ක්** ලියාපදිංචි කර ඇත.*` : ''
      }`,
  },
  {
    id: 'project-usage',
    suggestedTab: 'project-usage',
    keywords: [
      'usage',
      'daily progress',
      'consume',
      'consumption',
      'boq',
      'bill of quantities',
      'project material',
      'override',
      'reserved project',
      'waya',
      'section filter',
      'site lock',
      'branch lock',
      'locked',
    ],
    phrases: [
      'record project usage',
      'project material usage',
      'material usage / daily progress entry',
      'daily progress entry',
      'log material usage',
      'cross project override',
      'project ekata',
      'material usage danne',
      'section eka maru karama',
      'site ekakata newei',
    ],
    answerEn: () =>
      `**How to Record Material Usage / Daily Progress Entry (Section-Filtered Teams & Per-Item Pole No./Remarks):**\n\n` +
      `1. **Select Project Section (Strict Team Filter):** Open **Material Usage / Daily Progress Entry** and select your **Project Section**. **Executing Field Team *** immediately filters strictly to **ONLY Field Teams registered under that section**.\n` +
      `2. **Utility New Connection Sections (1-2-3 Workflow):** Lock Site, Team & Area -> Pick/Register Connection -> Enter **Qty Used**, **Wastage Qty**, plus optional **Item Remark / Pole No. / Serial (Optional)** per item.\n` +
      `3. **Standard Sections (Main / Sub / Individual):** Enter **Qty Used (Installed)**, **Wastage Qty**, and **Item Remark / Pole No. / Serial (Optional)** per material row (validated live against **Team In-Hand**). Remarks/pole numbers display in Usage History, Voucher Edit, Site Branch Usage Vouchers, Printable PU Vouchers, Full Site Reports & Excel/CSV.\n` +
      `4. **Usage Vouchers History -> "Full Report for This Site (Project)":** Print/export Team-by-Team Subtotals + Consolidated Grand Total.`,
    answerSi: () =>
      `**Material Usage / Daily Progress Entry හරහා භාවිතය සහ Pole No. / Remarks සටහන් කිරීම:**\n\n` +
      `1. **Project Section තේරීම:** **"Material Usage / Daily Progress Entry"** හි Section එක තේරූ විට **Executing Field Team *** තුළ පෙන්වන්නේ **එම Section එකේ Teams පමණි**.\n` +
      `2. **Qty Used, Wastage Qty සහ Item Remark / Pole No.:** සෑම භාණ්ඩයකටම භාවිත ප්‍රමාණය, Wastage සහ **Item Remark / Pole No. / Serial (Optional)** (කණු අංක/සටහන්) ඇතුළත් කළ හැක. එය Edit, Site Usage Vouchers, Printable PU වවුචර්, Full Site Report හා Excel/CSV සියල්ලෙහිම පෙන්වයි.\n` +
      `3. **Full Report for This Site (Project):** **"Usage Vouchers History"** මගින් Teams වෙන වෙනම භාවිතය සහ සම්පූර්ණ Grand Total ලබාගන්න.`,
  },
  {
    id: 'wastage-and-full-site-report',
    suggestedTab: 'project-usage',
    keywords: [
      'wastage',
      'waste',
      'full report',
      'site report',
      'grand total',
      'team total',
      'vouchers history',
      'apate',
      'wadipura',
      'siyalu teams',
    ],
    phrases: [
      'wastage qty',
      'enter wastage',
      'full report for this site',
      'full site report',
      'usage vouchers history',
      'team by team',
      'wastage danne',
      'wastage enter karanne',
      'full report balanne',
      'teams wena wenama',
    ],
    answerEn: () =>
      `**How Wastage Qty Tracking & "Full Report for This Site (Project)" Work:**\n\n` +
      `**Part 1 — Recording Wastage Qty (Used + Wastage):**\n` +
      `1. Open **Material Usage / Daily Progress Entry** -> Step 4 (**4. Materials Consumed**) or click **Edit** on any existing PU voucher.\n` +
      `2. Alongside **Qty Used (Installed)**, enter the **Wastage Qty** for each material.\n` +
      `3. The form calculates **Total Deduct = Used + Wastage** in real time, checks that total deduction does not exceed **Team In-Hand** stock, and automatically updates **Team In-Hand Stock** (**Used** & **Wastage** columns + CSV), **Reconciliation**, **Site Branch Stock**, and printable **PU Vouchers**.\n\n` +
      `**Part 2 — Viewing "Full Report for This Site (Project)" (All Teams Consolidated):**\n` +
      `1. Open **Material Usage / Daily Progress Entry -> Usage Vouchers History** tab.\n` +
      `2. Filter/select a **Project / Site** from the project selector — a project summary bar appears with the **Full Report for This Site (Project)** button.\n` +
      `3. The report shows:\n` +
      `   • **Part 1 — Team-by-Team Breakdown & Subtotals:** Every team's voucher details, Installed Qty, Wastage Qty, Total Consumed, and **individual Team Subtotal**.\n` +
      `   • **Part 2 — Full Site Consolidated Grand Total:** Combined totals across all teams working on that project.\n` +
      `4. Click **Print / Save PDF** or **Export Excel / CSV** anytime.`,
    answerSi: () =>
      `**Wastage Qty (අපතේ යාම්) ඇතුළත් කිරීම සහ "Full Report for This Site (Project)" ලබාගන්නා ආකාරය:**\n\n` +
      `**1 වන කොටස — Wastage Qty සටහන් කිරීම සහ ස්වයංක්‍රීය ගණනය:**\n` +
      `1. **"Material Usage / Daily Progress Entry"** හි 4 වන පියවරේදී (හෝ පැරණි PU වවුචරයක් **Edit** කිරීමේදී) එක් එක් භාණ්ඩය සඳහා **Qty Used** මෙන්ම **Wastage Qty** ඇතුළත් කරන්න.\n` +
      `2. පද්ධතිය මගින් **Used + Wastage = Total Deduct** ප්‍රමාණය Team In-Hand තොගය සමඟ සජීවීව පරීක්ෂා කරන අතර **Team In-Hand Stock** (Used සහ Wastage තීරු), **Reconciliation**, **Site Stock** සහ **PU වවුචර්** ස්වයංක්‍රීයව නිවැරදිව යාවත්කාලීන කරයි.\n\n` +
      `**2 වන කොටස — සියලුම Teams සඳහා "Full Report for This Site (Project)" වාර්තාව බැලීම:**\n` +
      `1. **"Material Usage / Daily Progress Entry -> Usage Vouchers History"** ටැබ් එකට යන්න.\n` +
      `2. අදාළ **Project / Site** එක තෝරා **"Full Report for This Site (Project)"** බටන් එක ක්ලික් කරන්න.\n` +
      `3. එහිදී වාර්තාව කොටස් 2කින් ලැබේ:\n` +
      `   • **Part 1 (Team-by-Team Breakdown):** එක් එක් Team එක වෙන වෙනම භාවිත කළ සහ Wastage කළ බඩු ප්‍රමාණයන් + **එක් එක් Team එකට අදාළ Total එක (Team Subtotal)**.\n` +
      `   • **Part 2 (Full Site Consolidated Grand Total):** එම Project එකට සියලුම Teams මගින් වැය කළ **සම්පූර්ණ මුළු එකතුව (Grand Total)**.\n` +
      `4. ඉහළින් ඇති **Print / Save PDF** හෝ **Export Excel / CSV** මගින් වාර්තාව බාගත කළ හැක.`,
  },
  {
    id: 'site-transfer',
    suggestedTab: 'requests',
    keywords: ['transfer', 'request', 'requisition', 'dispatch', 'branch yard', 'send stock', 'yawanne', 'illanne', 'select request branch'],
    phrases: [
      'request and transfer',
      'transfer stock',
      'main warehouse to a branch',
      'stock request',
      'stock requisitions',
      'new stock requirement',
      'select request branch',
      'site ekata badu',
      'branch ekata badu',
    ],
    answerEn: (ctx) =>
      `**How to Request & Transfer Stock ("-- Select Request Branch --" Default + Normal vs. Client FOC):**\n\n` +
      `1. **Open Stock Requisitions & Pick Branch:** Go to **Stock Requisitions -> + New Stock Requirement Form**. For multi-site/admin users, **Requesting Site Branch *** safely defaults to **\`-- Select Request Branch --\`** so a branch is never accidentally mis-selected.\n` +
      `2. **Choose Request Mode:**\n` +
      `   • **Tab 1 — 1. Normal Stock Request:** Low-stock items at your site sort to the top (**⚠️ Site Low**) with live **Site Avl:** + **Main:** / **Parent Avl:** balances.\n` +
      `   • **Tab 2 — 2. Client Free Stock for Assigned Project Request:** Shows Major/Main Projects and Individual Projects assigned to your selected Site Branch **PLUS any "🌐 ALL AREAS (All Site Branches)" projects**.\n` +
      `3. **Approve, Dispatch & "Central FOC" Badge in Site Branch Stock:** Approved FOC transfers show a highlighted **🎁 Central FOC** tag inside **Site Branch Stock** (Sub-Site requisitions automatically route upstream to their Parent Regional Branch).${
        ctx.pendingRequestsCount
          ? `\n\n📌 *Live Status:* **${ctx.pendingRequestsCount} pending stock request(s)** waiting for action.`
          : ''
      }`,
    answerSi: (ctx) =>
      `**Main Warehouse සිට Branch / Site එකකට බඩු Request කර Transfer කරගන්නා ආකාරය ("-- Select Request Branch --" Default සහ Normal / FOC):**\n\n` +
      `1. **Requesting Site Branch තේරීම:** **"Stock Requisitions" -> "+ New Stock Requirement Form"** විවෘත කළ විට Default ලෙස **\`-- Select Request Branch --\`** පෙන්වන අතර ඔබේ නිවැරදි Branch එක තෝරන්න.\n` +
      `2. **ටැබ් දෙකෙන් අදාළ වර්ගය තේරීම:**\n` +
      `   • **1. Normal Stock Request:** සාමාන්‍ය ගබඩා තොග ඉල්ලුම් කිරීමට (**"⚠️ Site Low"** භාණ්ඩ උඩින්ම පෙන්වයි).\n` +
      `   • **2. Client Free Stock for Assigned Project Request:** තෝරාගත් Site Branch එකට අදාළ Projects මෙන්ම **"🌐 ALL AREAS"** පොදු Projects ද පෙන්වයි.\n` +
      `3. **Site Branch Stock හි "Central FOC" හා Sub-Site Routing:** Sub-Site ඉල්ලුම් ඉබේම Parent Regional වෙත යොමු වන අතර FOC බඩු **"🎁 Central FOC"** Badge එකකින් වෙන් කර පෙන්වයි.${
        ctx.pendingRequestsCount
          ? `\n\n📌 *දැනට පද්ධතියේ Pending Requests **${ctx.pendingRequestsCount}ක්** ඇත.*`
          : ''
      }`,
  },
  {
    id: 'main-stock-grn',
    suggestedTab: 'main-stock',
    keywords: ['grn', 'main stock', 'main central stock', 'central warehouse', 'receive stock', 'add stock', 'damaged restoration'],
    phrases: [
      'add main stock',
      'add new stock',
      'create grn',
      'restore damaged stock',
      'main stock ekata',
      'badu danne kohomada',
    ],
    answerEn: () =>
      `**How to Manage Main Central Stock, 1-by-1 Serialized GRN Entries & Damaged Stock Restoration:**\n\n` +
      `1. **Open Main Central Stock:** Click **Main Central Stock** in the left sidebar.\n` +
      `2. **Add Stock (GRN) + 1-by-1 Serial Entry:** Click **+ Add Stock (GRN)** (or **Receive GRN** on a Supplier PO), enter Supplier/Invoice details, items and quantities. For serialized **Machinery, Tools, or Vehicles** (\`isSerialized === true\`), enter exact **1-by-1 unique Serial Numbers / Asset IDs** using **Scan** (Camera/USB), **Manual Typing**, or **"Auto-Generate Serials"** (duplicate serials are automatically blocked).\n` +
      `3. **Expandable Serials & Direct Transfer:** Expand any serialized row to view individual Serials, Location, Status, **Send to Service**, and **Repair History**, or transfer stock directly to any Site Branch Yard.\n` +
      `4. **Damaged Stock Restoration & Service/Repairs:** Restore repaired damaged items to Main Stock, or dispatch machinery/tools via **Send to Service / Repair** and track them under **Service & Repairs**.`,
    answerSi: () =>
      `**ප්‍රධාන ගබඩාවට (Main Central Stock) බඩු (GRN) සහ 1-by-1 Serial Numbers ඇතුළත් කිරීම:**\n\n` +
      `1. වම් පස මෙනුවෙන් **"Main Central Stock"** පිටුවට යන්න.\n` +
      `2. **අලුත් බඩු (GRN) සහ 1-by-1 Serials:** **"+ Add Stock (GRN)"** (හෝ PO එකේ **"Receive GRN"**) ක්ලික් කර Supplier, Invoice සහ Items ප්‍රමාණ දමන්න. **Machinery, Tools හෝ Vehicles** (\`isSerialized === true\`) සඳහා GRN Save කිරීමට පෙර **Scan** (Camera/USB), **Manual Typing**, හෝ **"Auto-Generate Serials"** මගින් එකින් එක අනන්‍ය Serial Numbers ඇතුළත් කළ යුතුය (Duplicate Serials අවහිර වේ).\n` +
      `3. **Expandable Serials & Direct Transfer:** Serialized Item පේළිය Expand කර එක් එක් Serial එක, ස්ථානය, **Send to Service** සහ **Repair History** බැලිය හැක.\n` +
      `4. **Damaged Restoration & Service/Repair:** අලුත්වැඩියා කළ Damaged භාණ්ඩ නැවත තොගයට ගැනීමට හෝ **"Service & Repairs"** හරහා අලුත්වැඩියා කළමනාකරණය කළ හැක.`,
  },
  {
    id: 'issue-to-teams',
    suggestedTab: 'dispatch',
    keywords: ['issue', 'dispatch', 'field team', 'squad', 'gate pass', 'team in-hand', 'hand over'],
    phrases: [
      'issue items to a team',
      'issue materials',
      'issue to teams',
      'team in-hand stock',
      'team ekakata badu',
      'team ekata issue',
    ],
    answerEn: (ctx) =>
      `**How to Issue Materials to Field Teams & Track Site-Separated Team In-Hand Custody:**\n\n` +
      `1. **Check Branch Inventory:** Ensure the required items have available stock (> 0) in **Site Branch Stock**.\n` +
      `2. **Open Issue to Teams:** Click **Issue to Teams** in the left sidebar.\n` +
      `3. **Select Branch & Team:** Choose the **Branch Yard** and the **Field Team** receiving the items.\n` +
      `4. **Select Items & Print Gate Pass:** Pick the items and quantities, click **Issue Material to Team**, and print the official **Gate Pass / Issue Voucher** (with optional **"Print with Image"** thumbnail toggle).\n` +
      `5. **Site-Separated Team In-Hand Stock:** Open **Team In-Hand Stock** to monitor the live balance held by each team. For transferred teams, stock is **never summed across sites**: unreturned items from a previous site appear separately under **"Stock to Return - [Previous Site Name]"** (and cannot be used on the new site), while current-site items appear under **"[Current Site Name] — Active Site Stock"**.${
        ctx.activeTeamsCount ? `\n\n📌 *Currently **${ctx.activeTeamsCount} active field team(s)** are registered.*` : ''
      }`,
    answerSi: (ctx) =>
      `**Branch එකේ සිට Field Team එකකට බඩු නිකුත් කිරීම (Issue to Teams) සහ Site අනුව වෙන් කළ Team In-Hand බැලීම:**\n\n` +
      `1. පළමුව අදාළ Branch එකේ (**Site Branch Stock**) නිකුත් කිරීමට අවශ්‍ය බඩු තොගය තිබිය යුතුය.\n` +
      `2. වම් පස මෙනුවෙන් **"Issue to Teams"** තෝරන්න.\n` +
      `3. බඩු නිකුත් කරන **Branch Yard එක** සහ **Field Team එක** තෝරා, Items සහ ප්‍රමාණයන් ඇතුළත් කර **"Issue Material to Team"** ක්ලික් කරන්න.\n` +
      `4. **Site අනුව වෙන් වූ Team In-Hand Stock:** **"Team In-Hand Stock"** පිටුවේදී Transfer කරපු Team වල බඩු ඔක්කොම එකට එකතු කර පෙන්වන්නේ නැත. කලින් හිටපු Site එකට භාර නොදුන් බඩු **"Stock to Return - [පරණ Site නම]"** යටතේ වෙනමත්, අලුතින් ගිය Site එකේ බඩු එම අලුත් Site එකේ නම යටතේත් වෙන වෙනම පෙන්වයි.${
        ctx.activeTeamsCount ? `\n\n📌 *දැනට සක්‍රීය Teams **${ctx.activeTeamsCount}ක්** ලියාපදිංචි කර ඇත.*` : ''
      }`,
  },
  {
    id: 'returns',
    suggestedTab: 'returns',
    keywords: ['return', 'unused', 'damaged', 'surplus', 'hand back', 'branch return', 'team return', 'ithiri', 'multiple items', 'batch return', 'eka sare'],
    phrases: [
      'return unused stock',
      'team returns',
      'branch returns',
      'return materials',
      'badu return karanne',
      'multiple items return',
      'godak item add karala',
      'eka sare return',
    ],
    answerEn: () =>
      `**How to Return Items in Team Returns (RV), "Need to be Repaired" Queue, Site "Damaged Returns" & Branch Returns (BRM):**\n\n` +
      `• **Option A — Multi-Item Team Returns to Branch Yard ("Team Returns"):**\n` +
      `  1. Open **Team Returns**, select **Receiving Site Branch** & **Field Team**, and add items (**+ Add Item** / **+ Add All Held** / barcode).\n` +
      `  2. Choose the exact condition per item:\n` +
      `     - **Good / Restock:** Restores directly to usable Branch Stock.\n` +
      `     - **Need to be Repaired:** Immediately releases the Field Team's custody and places the item into the parent Site's separate **Needs Repair** queue (never mixed with normal usable stock or re-issuable until repaired) so the Site can dispatch it to Head Office or Region for repair.\n` +
      `     - **Damaged / Scrap:** Enters that Branch's dedicated **Damaged Returns** quarantine.\n\n` +
      `• **Option B — Site Branch Stock -> Dedicated "Damaged Returns" Tab (Direct Upstream Return):**\n` +
      `  1. Open **Site Branch Stock -> Damaged Returns** tab to view all quarantined **Damaged / Scrap** items returned from Field Teams (and child Sub-Sites on Regional branches) separately from usable yard stock.\n` +
      `  2. Click **Return Selected** or **Return All Damaged** right inside the tab to dispatch printable **BRM** damaged return vouchers upstream: **Sub-Site Branches** automatically return to their **Parent Regional Branch**, and **Regional Site Branches** return directly to **Central Main Warehouse (Damaged / Scrap Yard)**.\n\n` +
      `• **Option C — Multi-Item Upstream Branch Return ("Branch Returns"):**\n` +
      `  1. Open **Branch Returns**, select your **Returning Site Branch**, and add surplus Good or Damaged items (**+ Add Item** / **+ Add All Available**) to submit one batch **BRM** voucher upstream to Parent Site or Central HQ.`,
    answerSi: () =>
      `**Team Returns (RV), "Need to be Repaired" පෝලිම, Site "Damaged Returns" ටැබ් සහ Branch Returns (BRM):**\n\n` +
      `• **1. Team එකක සිට Site Branch වෙත Return කිරීම ("Team Returns"):**\n` +
      `  - **Team Returns** හි **"+ Add Item"** / **"+ Add All Held"** මගින් භාණ්ඩ කිහිපයක් එකවර Return කර එක් එක් භාණ්ඩයේ තත්ත්වය තෝරන්න:\n` +
      `    - **Good / Restock:** සාමාන්‍ය භාවිත කළ හැකි Site තොගයට එකතු වේ.\n` +
      `    - **Need to be Repaired:** Team එකේ වගකීම එවෙලේම ඉවත් වී, භාණ්ඩය සාමාන්‍ය තොගයට මිශ්‍ර නොවී Site එකේ වෙනම **Needs Repair** පෝලිමට එකතු වේ (Head Office හෝ Region වෙත Repair යවන තුරු නැවත Team වලට Issue කළ නොහැක).\n` +
      `    - **Damaged / Scrap:** Site එකේ **Damaged Returns** කොටසේ වෙන්ව තැන්පත් වේ.\n\n` +
      `• **2. Site Branch Stock -> "Damaged Returns" ටැබ් එක (සෘජුවම Parent / Main වෙත යැවීම):**\n` +
      `  - **Site Branch Stock** ඇතුළත **Damaged Returns** ටැබ් එක මගින් Teams හා Sub-Sites වෙතින් ආ **Damaged** බඩු සාමාන්‍ය තොගයෙන් වෙන්ව බලාගත හැක.\n` +
      `  - එම ටැබ් එක තුළින්ම **Return Selected** / **Return All Damaged** ක්ලික් කර **Sub-Site** බඩු එහි **Parent Regional Branch** වෙතත්, **Regional Site** බඩු **Central Main Warehouse** වෙතත් **BRM** වවුචර මගින් සෘජුවම ආපසු යැවිය හැක!\n\n` +
      `• **3. සාමාන්‍ය Branch Returns (BRM):**\n` +
      `  - **Branch Returns** හරහා **"+ Add Item"** / **"+ Add All Available"** මගින් අතිරික්ත හෝ Damaged භාණ්ඩ ගණනාවක් තනි **BRM** වවුචරයකින් Parent Site / Central HQ වෙත ආපසු යැවිය හැක.`,
  },
  {
    id: 'procurement-po',
    suggestedTab: 'procurement',
    keywords: ['procurement', 'supplier', 'purchase order', 'po', 'debit note', 'rtv', 'settlement', 'vendor'],
    phrases: [
      'create purchase order',
      'supplier orders',
      'supplier return',
      'debit note',
      'supplier po',
    ],
    answerEn: () =>
      `**How to Manage Supplier Orders (Bulk PO), Serialized GRN Batches, Supplier Returns (RTV) & Debit Notes:**\n\n` +
      `1. **Create a Purchase Order (Normal Bulk Qty):** Open **Supplier Orders (PO)** and click **+ New Purchase Order**. Order materials OR machinery/tools/vehicles in normal bulk quantities (e.g., *Drill — Qty: 10*) — no serial numbers are entered on POs.\n` +
      `2. **Full or Partial Multi-Item GRN Receipt (1-by-1 Serials at GRN):** When goods arrive, click **Receive GRN** on the PO. For any serialized item (\`Machinery / Tools / Vehicles\`), enter exact 1-by-1 unique Serial Numbers via **Scan**, **Manual Typing**, or **"Auto-Generate Serials"** before saving into **Main Central Stock**.\n` +
      `3. **Supplier Returns (RTV) & Debit Notes:** For defective or damaged deliveries, create a **Supplier Return**, dispatch with Gate Pass & vehicle details, print an official **Debit Note**, and record supplier settlement (Replacement, Credit Note, or Refund).`,
    answerSi: () =>
      `**Supplier Orders (Bulk PO), Serialized GRN භාරගැනීම, Supplier Returns (RTV) සහ Debit Notes:**\n\n` +
      `1. **Purchase Order සෑදීම (සාමාන්‍ය Bulk ප්‍රමාණයෙන්):** **"Supplier Orders (PO)"** වෙත ගොස් සාමාන්‍ය Bulk ප්‍රමාණයෙන් PO සාදන්න (PO හි Serial Numbers දැමිය යුතු නැත).\n` +
      `2. **PO එකට බඩු භාරගැනීම (GRN හි 1-by-1 Serials):** Supplier බඩු එවූ පසු **"Receive GRN"** ක්ලික් කරන්න. Serialized භාණ්ඩ (**Machinery / Tools / Vehicles**) සඳහා **Scan**, **Manual Typing**, හෝ **"Auto-Generate Serials"** මගින් එකින් එක අනන්‍ය Serial Numbers ඇතුළත් කර Main Central Stock වෙත භාරගන්න.\n` +
      `3. **Supplier Return & Debit Note:** හානි වූ බඩු Gate Pass සහ **Debit Note** සමඟ Supplier වෙත ආපසු යැවීමට Supplier Return භාවිතා කරන්න.`,
  },
  {
    id: 'client-foc-balance-slt-annex1-stages',
    suggestedTab: 'client-foc-balance',
    keywords: [
      'slt',
      'slt-mobitel',
      'slt mobitel',
      'annex 1',
      'annex1',
      'slt reconciliation',
      'foc balance',
      'client foc balance',
      'pat pending',
      'pat completed',
      'invoice hq',
      'invoiced',
      'closed',
      'stage stepper',
      '4-step',
      '4 step',
      'reconciliation stage',
      'pre-export',
      'verify project stages',
      '4-day',
      '4 day',
      'overdue',
      'aging',
      'deviation',
      'offline',
      'drum',
      'dialog',
      'hutch',
      'client preset',
      'industry lock',
      'non-foc',
    ],
    phrases: [
      'slt reconciliation format',
      'slt annex 1',
      'client foc balance',
      '4-step foc stage',
      '4 step foc',
      'foc stage stepper',
      'wip - pat pending',
      'wip-pat pending',
      'pat completed',
      'invoice hq submission pending',
      'invoiced / closed',
      'mark pat completed',
      'mark invoiced',
      'verify project stages before export',
      'pre-export review gate',
      'looks good — download excel now',
      '4-day overdue',
      'overdue 4+ days',
      'non-foc project',
      'slt excel',
      'slt format',
      'annex 1 excel',
      'pat iwara',
      'dina 4',
      '4 days overdue',
      'client register',
      'new client register',
    ],
    answerEn: () =>
      `**Client FOC Balance, Official 5-Sheet SLT Reconciliation Format (Annex 1), 4-Step FOC Stage Workflow & 4-Day Overdue Reminders:**\n\n` +
      `1. **SLT Reconciliation Format (Default) vs. Standard FOC Balance ("Client FOC Balance"):**\n` +
      `   • **"SLT Reconciliation Format"** is shown first and selected by default, organizing live FOC data into all 5 official Annex 1 tabs: **(1) Store Location Details**, **(2) Physical Stock details** (with Drum/Serial No.; blank SLT Item Code displays **"OFFLINE"**), **(3) WIP-PAT pending**, **(4) PAT Completed (Invoice HQ Submission Pending)**, and **(5) Summary** (enter \`Quantity (SLT system Qty) [a]\` inline to see live \`Deviation [a-b]\` + auto-generated \`SUMIF\`/\`SUMIFS\` formulas in \`.xlsx\`).\n` +
      `   • Switch to **"Standard FOC Balance"** anytime for multi-client reconciliation with inline Client Statement Qty & Variance. The unified filter bar (Scope: All Island-wide / Area-Store / Project, Store, Project, Client, Manager, Stage / Overdue 4+ Days, Search) applies identically to screen tables and exports.\n\n` +
      `2. **4-Step FOC Reconciliation Stage Workflow (FOC-Triggered Only & Strict No-Downgrade Rule):**\n` +
      `   • **Strict Non-FOC Project Isolation:** New projects start with NO reconciliation stage assigned. Projects with no linked Client FOC records NEVER show the 4-step stepper, NEVER trigger aging alerts, and remain strictly excluded from **Client FOC Balance** and **SLT Annex 1**.\n` +
      `   • **Stage 1 — In Stock / Store:** Auto-activates **ONLY** when Client FOC Stock-In is logged against that project (recording \`stageUpdatedAt\`).\n` +
      `   • **Stage 2 — WIP - PAT Pending:** Auto-promotes the moment any FOC requisition/issue or FOC usage is saved (strict **No-Downgrade Rule**: never overwrites Stage 3 or Stage 4).\n` +
      `   • **Stage 3 — PAT Completed (Invoice HQ Submission Pending):** Strictly manual via 1-click **"Mark PAT Completed ->"** button (or the quick inline prompt when changing an FOC project's general \`Status\` to **Completed**).\n` +
      `   • **Stage 4 — Invoiced / Closed:** Strictly manual via 1-click **"Mark Invoiced / Closed ✓"** with confirmation (excluded from active Annex 1 open stock while preserved in Standard FOC history).\n\n` +
      `3. **Pre-Export Review Gate ("Verify Project Stages Before Export"):**\n` +
      `   • Clicking **Export Official SLT Annex 1 (.xlsx)** first opens the **"Verify Project Stages Before Export"** modal listing all active \`WIP - PAT Pending\` and \`PAT Completed - Inv Pending\` projects with 1-click advance buttons, followed by **"Looks Good — Download Excel Now"**.\n\n` +
      `4. **4-Day Overdue Stage Reminders & Industry-Locked Client Presets:**\n` +
      `   • FOC projects staying in \`WIP - PAT Pending\` or \`PAT Completed - Inv Pending\` for **4+ days** trigger an amber reminder banner on **Client FOC Balance** and a subtle indicator on the **Dashboard** with a 1-click **Overdue 4+ Days** filter.\n` +
      `   • Under **Master Registrations -> New Client Register**, presets list **SLT-Mobitel** first (plus **Dialog Axiata**, **Hutch**, and **Custom**). Preset client names lock against editing (editable only for **Custom**), and Client Industry automatically locks to your tenant's registered industry.`,
    answerSi: () =>
      `**Client FOC Balance, නිල පිටු 5 SLT Reconciliation Format (Annex 1), පියවර 4 FOC අදියර සහ දින 4+ ප්‍රමාද මතක් කිරීම්:**\n\n` +
      `1. **SLT Reconciliation Format (Default පිටු 5 Annex 1) සහ Standard FOC Balance ("Client FOC Balance"):**\n` +
      `   • ප්‍රථමයෙන් සහ Default ලෙස **"SLT Reconciliation Format"** පෙන්වන අතර එහි නිල Annex 1 පිටු 5ම ඇත: **(1) Store Location Details**, **(2) Physical Stock details** (Drum/Serial No. සමඟ; SLT Item Code නැති අයිතම **"OFFLINE"** ලෙස පෙන්වයි), **(3) WIP-PAT pending**, **(4) PAT Completed (Invoice HQ Submission Pending)**, සහ **(5) Summary** (\`SLT system Qty [a]\` ඇතුළත් කර සජීවී \`Deviation [a-b]\` හා ස්වයංක්‍රීය \`SUMIF\`/\`SUMIFS\` Excel සූත්‍ර ලබාගන්න).\n` +
      `   • වෙනත් Clients සඳහා **"Standard FOC Balance"** ටැබ් එක භාවිත කළ හැක. ඉහළ Filter තීරුව (All Island-wide / Area-Store / Project, Store, Project, Client, Manager, Stage / Overdue 4+ Days) තිරයට හා Excel වාර්තාවට එක ලෙස ක්‍රියාත්මක වේ.\n\n` +
      `2. **ස්වයංක්‍රීය පියවර 4 FOC අදියර (FOC ඇති Projects සඳහා පමණි & No-Downgrade නීතිය):**\n` +
      `   • **FOC-නොවන Projects වෙන්කිරීම:** අලුත් Project එකක් Register කරද්දී FOC Stage එකක් නොවැටේ. Client FOC වාර්තා නොමැති Projects වල 4-Step Stepper හෝ Alerts කිසිවිටෙක නොපෙන්වන අතර Client FOC Balance සහ SLT Annex 1 වලින් වෙන්ව පවතී.\n` +
      `   • **පියවර 1 — In Stock / Store:** Project එකට Client FOC Stock-In ඇතුළත් කළ විට **පමණක්** ස්වයංක්‍රීයව සක්‍රීය වේ.\n` +
      `   • **පියවර 2 — WIP - PAT Pending:** FOC බඩු ඉල්ලුම්/නිකුත් කිරීමක් හෝ FOC Usage සටහන් කළ සැණින් ඉබේම ඉදිරියට යයි (දැඩි **No-Downgrade නීතිය**: දැනටමත් පියවර 3 හෝ 4 හි ඇති Projects ආපසු පහළට නොවැටේ).\n` +
      `   • **පියවර 3 — PAT Completed (Invoice HQ Submission Pending):** 1-Click **"Mark PAT Completed ->"** බටන් එකෙන් හෝ Project \`Status\` එක **Completed** කළ විට එන Smart Prompt එකෙන් Manually සකසන්න.\n` +
      `   • **පියවර 4 — Invoiced / Closed:** තහවුරු කිරීමකින් පසු **"Mark Invoiced / Closed ✓"** ලෙස Manually වසා දමන්න (සක්‍රීය Annex 1 වලින් ඉවත් වී Standard FOC ඉතිහාසයේ සුරැකේ).\n\n` +
      `3. **Export කිරීමට පෙර අදියර පරීක්ෂාව ("Verify Project Stages Before Export"):**\n` +
      `   • **"Export Official SLT Annex 1 (.xlsx)"** ක්ලික් කළ විට මුලින්ම **"Verify Project Stages Before Export"** කවුළුව විවෘත වී සියලුම \`WIP - PAT Pending\` සහ \`PAT Completed - Inv Pending\` Projects 1-Click Advance බටන් සමඟ පෙන්වයි. සියල්ල නිවැරදි නම් **"Looks Good — Download Excel Now"** ක්ලික් කර Excel ගොනුව බාගන්න.\n\n` +
      `4. **දින 4+ ප්‍රමාද මතක් කිරීම් සහ Industry-Locked Client Presets:**\n` +
      `   • FOC Project එකක් දින 4කට වඩා \`WIP - PAT Pending\` හෝ \`PAT Completed - Inv Pending\` අදියරේ පවතී නම් **Client FOC Balance** ඉහළින් Amber තීරුවක් සහ **Dashboard** හි දැන්වීමක් පෙන්වා 1-Click මගින් **Overdue 4+ Days** Filter කළ හැක.\n` +
      `   • **Master Registrations -> New Client Register** හි **SLT-Mobitel** මුලින්ම (සහ **Dialog Axiata**, **Hutch**, **Custom**) ඇත. Preset තේරූ විට Client නම Lock වන අතර **Custom** සඳහා පමණක් Edit කළ හැක; Client Industry එක ආයතනයේ Industry එකට ස්වයංක්‍රීයව Lock වේ.`,
  },
  {
    id: 'client-foc',
    suggestedTab: 'client-free-stock',
    keywords: [
      'client free',
      'foc',
      'free issue',
      'customer supplied',
      'principal',
      'client stock',
      'free stock',
      'allocated site branch',
      'reassign',
      'edit foc',
      'waradila',
      'central foc',
      'returnable',
      'all areas',
    ],
    phrases: [
      'client free stock',
      'free of charge',
      'client material',
      'under main project',
      'wrong project foc',
      'correct foc',
      'foc waradila',
      'central foc',
      'free stock report',
    ],
    answerEn: () =>
      `**How Client Free Stock (FOC) Stock-In, Auto Stage 1 Activation, Central FOC Badges & Reconciliation Work:**\n\n` +
      `1. **Log Client FOC (+ Log Client Free Stock):** Select **🏢 Under Main Project** (including **Main Project for New Connections**) or **📄 Individual Project** and enter optional **Drum / Serial No.** Physical stock enters **Main Central Warehouse**, while **Allocated Site Branch** automatically locks to the project's branch — or choose **🌐 ALL AREAS** so any branch can draw from it.\n` +
      `2. **Automatic FOC Stage 1 -> Stage 2 Progression:** Logging Client FOC Stock-In automatically activates **Stage 1 (In Stock / Store)** on that project (non-FOC projects stay completely unset and isolated). The moment FOC items are requisitioned/issued or consumed, the project auto-promotes to **Stage 2 (WIP - PAT Pending)** without ever downgrading manual **PAT Completed** or **Invoiced / Closed** stages.\n` +
      `3. **Site Branch Stock "Central FOC" Badge & Client FOC Balance / SLT Annex 1:** Inside **Site Branch Stock**, stock sourced from Central FOC displays a highlighted **🎁 Central FOC** tag. Open **Client FOC Balance** for the default 5-Sheet **SLT Reconciliation Format (Annex 1)** Excel export (with Pre-Export Review Gate & 4-day overdue reminders) or **Standard FOC Balance**.\n` +
      `4. **Color-Coded Main/Sub-Project Cards & Central Printable Reports:** Color-coded Main Project cards show each Sub-Project below with a consolidated completion balance, and Admins can reassign mis-logged FOC vouchers anytime.`,
    answerSi: () =>
      `**Client Free Stock (FOC) ඇතුළත් කිරීම, ස්වයංක්‍රීය Stage 1 සක්‍රීය වීම, "Central FOC" Badge සහ වාර්තා:**\n\n` +
      `1. **Client FOC ඇතුළත් කිරීම (+ Log Client Free Stock):** Project එක තේරූ විට **Allocated Site Branch** එක එම Project එකේ ශාඛාවට Lock වේ (නැතිනම් **🌐 ALL AREAS** ලෙස **ඕනෑම Site එකකට** නිකුත් කළ හැක). අවශ්‍ය නම් **Drum / Serial No.** ද සටහන් කළ හැක.\n` +
      `2. **ස්වයංක්‍රීය Stage 1 -> Stage 2 ඉදිරි ගමන:** Client FOC Stock-In ඇතුළත් කළ සැණින් එම Project එකට **Stage 1 (In Stock / Store)** ඉබේම සක්‍රීය වේ (FOC නොමැති Projects වලට Stage නොවැටේ). FOC බඩු ඉල්ලුම්/නිකුත් කිරීමක් හෝ Usage සටහන් කළ සැණින් **Stage 2 (WIP - PAT Pending)** වෙත ඉබේම යන අතර Manually සැකසූ **PAT Completed** / **Invoiced** අදියර පහළට නොවැටේ.\n` +
      `3. **Site Branch Stock "Central FOC" & Client FOC Balance (SLT Annex 1):** Site Branch Stock හි FOC භාණ්ඩ **"🎁 Central FOC"** Badge එකෙන් වෙන් කර පෙන්වයි. නිල පිටු 5 **SLT Reconciliation Format (Annex 1)** Excel export (Pre-Export පරීක්ෂාව සහ දින 4+ මතක් කිරීම් සමඟ) සඳහා **Client FOC Balance** පිටුවට යන්න.\n` +
      `4. **Main/Sub-Project Cards & Central Reports:** සෑම Item එකකටම වෙන වෙනම හෝ මුළු Project එකටම A4/PDF Report ලබාගත හැකි අතර වැරදි Project එකකට වැටුණු FOC වවුචර Admin හට Edit කර මාරු කළ හැක.`,
  },
  {
    id: 'items-barcodes-machinery',
    suggestedTab: 'items',
    keywords: ['barcode', 'qr', 'scanner', 'usb scanner', 'camera scan', 'machinery', 'plant', 'equipment', 'excel import', 'item catalog', 'scan now', 'image', 'photo', '200kb', 'print with image'],
    phrases: [
      'item catalog',
      'plant & equipment',
      'print barcode',
      'barcode scanner',
      'import items excel',
      'scan now',
      'item image',
      'print with image',
      '200kb',
    ],
    answerEn: (ctx) =>
      `**Item Catalog, Auto-Compressed Item Photos (<200KB) in PO & Return Dropdowns, "Print with Image" & Single-Shot Scanner:**\n\n` +
      `• **Item Catalog & Plant/Equipment:** Open **Item Catalog** or **Plant & Equipment** (sequential **ITM-0001** / **MCH-0001** codes).\n` +
      `• **Item Photos (<200KB) Across Dropdowns & "Print with Image":** Attach an optional Item Photo (auto-compressed under 200KB). Item thumbnails automatically display inside dropdown lists when creating **Purchase Orders (PO)**, **Stock Requisitions (RN)**, **Team Returns (RV)**, and **Branch Returns (BRM)**, and vouchers include a **"Print with Image"** toggle.\n` +
      `• **Excel Bulk Import / Export:** Import via **Sync**, **Append Only**, or **Replace** modes.\n` +
      `• **Single-Shot Barcode Scanner ("Scan Now"):** Detects once and auto-hides the camera to prevent duplicate scans.\n\n` +
      `📌 *Current Catalog:* **${ctx.activeItemsCount ?? 0}** active items (**${ctx.lowStockItemsCount ?? 0}** low-stock alerts).`,
    answerSi: (ctx) =>
      `**Item Catalog, PO හා Return Dropdown වල පෙන්වන Item Images (<200KB), "Print with Image" සහ Single-Shot Scanner:**\n\n` +
      `• **Item Catalog & Plant/Equipment:** 0001 සිට අංකනය වන සියලුම භාණ්ඩ සහ යන්ත්‍රෝපකරණ.\n` +
      `• **Dropdown වල Item Photo සහ "Print with Image":** භාණ්ඩයකට Photo එකක් එක් කළ විට (200KB ට අඩුවෙන් Auto-Compress වේ) **Purchase Orders (PO)**, **Requisitions (RN)**, **Team Returns (RV)** සහ **Branch Returns (BRM)** දමන Dropdown ලැයිස්තු තුළද එම භාණ්ඩයේ රූපය පෙන්වයි. Print කිරීමේදී **"Print with Image"** භාවිත කළ හැක.\n` +
      `• **Single-Shot Barcode Scanner ("Scan Now"):** එක වරක් Detect වූ සැණින් Camera එක ඉබේම නතර වේ.\n\n` +
      `📌 *දැනට පද්ධතියේ:* සක්‍රීය Items **${ctx.activeItemsCount ?? 0}**ක් ඇත.`,
  },
  {
    id: 'registrations-setup',
    suggestedTab: 'registrations',
    keywords: ['register', 'master setup', 'master registrations', 'new branch', 'new site', 'new team', 'crew member', 'team member', 'add new category', '11 categories', 'client register'],
    phrases: [
      'how to register',
      'master registrations',
      'register a branch',
      'register a team',
      'add team members',
      'add new category',
      'new client register',
      'add items',
      'site ekak hadanne',
      'team ekak hadanne',
    ],
    answerEn: (ctx) =>
      `**Master Registrations Split-Pill Tabs, 11 Contracting Categories (+ Add New Category) & Tenant Governance:**\n\n` +
      `• **Glossy Split-Pill Tabs in Master Registrations:** Switch cleanly between **Add Items**, **Add Site Branches**, **Add System Users**, **Add Field Working Teams**, and **New Client Register**.\n` +
      `• **11 Contracting Categories + Custom Category Builder:** The Master Item Creation Form & Item Catalog include all **11 Contracting Industry Categories** (*Electrical & Power, Telecom/FTTH, Solar PV, Water Supply, Pantry Cupboards & Joinery, Ceilings, Landscaping, Aluminum & Glazing, HVAC, CCTV/Fire, Civil & Road*) plus **"+ Add New Category..."** to create your own anytime.\n` +
      `• **Sites / Branches (3-Tier · 20 Included + HQ):** Create **Regional Site Branches** or child **Sub-Site Branches** (Sub-Sites lock once stock or FOC is issued). Entering any **Custom / Unregistered Supervisor Name** automatically creates a linked **Branch Admin** System User (default pass \`pass123\`) editable later under **System Users**.\n` +
      `• **Field Teams & Users:** Main Admin controls Teams (View-Only for staff + Own-Site Team Transfers) and tracks User/Supervisor **Previous Sites, Start Dates & End Dates**.\n\n` +
      `📌 *Workspace Summary:* **${ctx.activeItemsCount ?? 0}** Items · **${ctx.activeSitesCount ?? 0}** Branches · **${ctx.activeTeamsCount ?? 0}** Teams.`,
    answerSi: (ctx) =>
      `**Master Registrations Split-Pill බටන්, කර්මාන්ත කාණ්ඩ 11 (+ Add New Category) සහ Governance:**\n\n` +
      `• **Master Registrations Split-Pill බටන්:** **Add Items**, **Add Site Branches**, **Add System Users**, **Add Field Working Teams**, සහ **New Client Register** ලෙස පැහැදිලිව වෙන් කර ඇත.\n` +
      `• **කර්මාන්ත කාණ්ඩ 11 + Add New Category:** Item Form හා Catalog හි ප්‍රධාන කර්මාන්ත කාණ්ඩ 11ම මෙන්ම **\`+ Add New Category...\`** මගින් අලුත් කාණ්ඩ සෑදීමටද පුළුවන.\n` +
      `• **Sites / Branches & Custom Supervisor Auto-Sync:** Regional / Sub-Site ශාඛා සෑදීමේදී **Custom Supervisor Name** එකක් දුන් විට එයා ස්වයංක්‍රීයව **Branch Admin** User කෙනෙක් ලෙස Register වී **System Users** තුළින් Username/Email/Password Edit කිරීමට පෙන්වයි.\n\n` +
      `📌 *දැනට පද්ධතියේ:* Items **${ctx.activeItemsCount ?? 0}**ක් · Branches **${ctx.activeSitesCount ?? 0}**ක් · Teams **${ctx.activeTeamsCount ?? 0}**ක් ඇත.`,
  },
  {
    id: 'users-roles-permissions',
    suggestedTab: 'manage-users',
    keywords: ['role', 'permission', 'access', 'user', 'password', 'login', 'supervisor', 'storekeeper', 'admin', 'view as', 'first name', 'super admin', 'site history', 'start date', 'end date', 'custom supervisor'],
    phrases: [
      'what permissions',
      'my role',
      'create user',
      'user management',
      'cannot see',
      'user kenek',
      'mage role',
      'super admin login',
      'site assignment history',
      'previous sites',
      'custom supervisor',
    ],
    answerEn: (ctx) =>
      `**User Roles, Custom Supervisor Auto-Sync, Site Assignment History & Super Admin Login:**\n\n` +
      `You are logged in as **${ctx.userName || 'User'}** with role **${ctx.userRole || 'Staff'}** (Branch: **${ctx.branchName || 'All Branches'}**).\n\n` +
      `• **Custom Supervisor Auto-Registration:** Adding or editing a Site Branch with a Custom Supervisor name automatically creates a linked **Branch Admin** account (default password \`pass123\`). Open **System Users** (or click **Complete User Details** on the Branch card) anytime to customize their Username, Email, Password, Role, or Sites.\n` +
      `• **User / Supervisor Site Assignment History:** Reassigning any User or Supervisor to a different Site Branch automatically records an **Assigned Sites History** log displaying **Previous Sites, Start Dates, and End Dates**.\n` +
      `• **Teams Governance:** **Main Admin** holds full Teams create/edit/delete control. All other roles see Teams as **View-Only** and can only execute **Own-Site Team Transfers** (with officer accountability logged in Team History).\n` +
      `• **Super Admin Central (First-Name Verified):** Full control across HQ, Regional/Sub-Sites, POs, Templates, Audit Trail & Backups; verifies First Name on login and stamps **[Name] (as Super Admin)**.`,
    answerSi: (ctx) =>
      `**User Roles, Custom Supervisor Auto-Sync, Site Assignment History සහ Super Admin Login:**\n\n` +
      `ඔබ දැනට ලොග් වී සිටින්නේ **${ctx.userName || 'User'}** ලෙස **${ctx.userRole || 'Staff'}** තනතුරෙන් (Branch: **${ctx.branchName || 'All Branches'}**).\n\n` +
      `• **Custom Supervisor Auto-Sync:** Site Branch එකක් හදද්දී හෝ edit කරද්දී Custom Supervisor නමක් දුන් විට ස්වයංක්‍රීයව **Branch Admin** User account එකක් හැදී Site එකට link වේ (මුල් password: \`pass123\`). පසුව **System Users** තුළ Edit කර Username, Email සහ Password වෙනස් කළ හැක.\n` +
      `• **User / Supervisor Site Assignment History:** ඕනෑම User හෝ Supervisor කෙනෙකු වෙනත් Site එකකට Assign කරන විට **Previous Sites, Start Dates සහ End Dates** පෙන්වන සම්පූර්ණ Site History වාර්තාවක් පවත්වාගෙන යයි.\n` +
      `• **Teams පාලනය:** **Main Admin** හැර අනිත් සියලු Users ලට Teams **View-Only** වන අතර තම Site එකේ Team Transfer පමණක් කර **Team History** හි වගකීම සටහන් කරයි.\n` +
      `• **Super Admin Central (First-Name Verified):** පූර්ණ බලතල හිමි අතර ලොග් වීමේදී First Name පරීක්ෂා කර **[නම] (as Super Admin)** ලෙස සටහන් වේ.`,
  },
  {
    id: 'recycle-bin-delete',
    suggestedTab: 'recycle-bin',
    keywords: ['delete', 'deleted', 'recycle bin', 'restore', 'recover', 'remove permanently', 'makuna'],
    phrases: [
      'restore deleted',
      'accidentally deleted',
      'recycle bin',
      'delete permanently',
    ],
    answerEn: () =>
      `**Admin Password Protection for Deletions & How to Restore Records (Recycle Bin):**\n\n` +
      `1. **Mandatory Admin Password Verification on Delete:** Whenever any record or transaction is deleted across the system, the confirmation dialog requires entering the **Admin Password** before the deletion can proceed.\n` +
      `2. **Open Recycle Bin:** Click **Recycle Bin** from the left sidebar (or top header trash icon).\n` +
      `3. **Restore or Permanently Delete:** Browse deleted **Items, Sites, Teams, Users, Projects, or Stock Transactions**. Click **Restore** to bring a record back immediately, or **Delete Permanently** (with Admin Password) to erase it forever.`,
    answerSi: () =>
      `**දත්ත මැකීමේදී Admin Password ආරක්ෂාව සහ මැකුණු දත්ත නැවත ගැනීම (Recycle Bin):**\n\n` +
      `1. **Delete කිරීමේදී Admin Password අනිවාර්ය වීම:** පද්ධතියේ ඕනෑම දෙයක් Delete කිරීමේදී නිකන්ම Confirm වීම වෙනුවට **Admin Password** එක ඇතුළත් කිරීම අනිවාර්ය කර ඇත.\n` +
      `2. **Recycle Bin විවෘත කිරීම:** වම් පස මෙනුවෙන් **"Recycle Bin"** වෙත යන්න.\n` +
      `3. **Restore හෝ Delete Permanently:** මැකුණු Items, Sites, Teams, Users, Projects හෝ ගනුදෙනු නැවත පද්ධතියට ගැනීමට **"Restore"** බටන් එකත්, ස්ථිරවම ඉවත් කිරීමට **"Delete Permanently"** බටන් එකත් භාවිතා කරන්න.`,
  },
  {
    id: 'low-stock-inventory',
    suggestedTab: 'site-stock',
    keywords: ['low stock', 'out of stock', 'reorder', 'shortage', 'balance', 'site branch stock', 'adu'],
    phrases: ['low stock items', 'check stock balance', 'stock level', 'branch stock'],
    answerEn: (ctx) =>
      `**How to Check Stock Balances & Low-Stock Alerts:**\n\n` +
      `• **Main Central Stock:** View central warehouse quantities, total received, dispatched, and low-stock indicators.\n` +
      `• **Site Branch Stock:** Inspect inventory held at each individual branch yard (*Received − Issued to Teams − Direct Project Usage + Team Returns − Branch Returns*).\n` +
      `• **Team In-Hand Stock:** View materials currently held by each field squad.\n\n` +
      `📌 *Live Workspace Status:* Out of **${ctx.activeItemsCount ?? 0}** active items, **${ctx.lowStockItemsCount ?? 0}** item(s) are currently at or below their low-stock threshold${
        ctx.lowStockItemNames && ctx.lowStockItemNames.length > 0
          ? ` (${ctx.lowStockItemNames.slice(0, 4).join(', ')})`
          : ''
      }.`,
    answerSi: (ctx) =>
      `**බඩු තොග (Stock Balances) සහ Low Stock පරීක්ෂා කරන ආකාරය:**\n\n` +
      `• **Main Central Stock:** ප්‍රධාන ගබඩාවේ දැනට පවතින තොග ප්‍රමාණයන් බලාගැනීමට.\n` +
      `• **Site Branch Stock:** එක් එක් Branch / Site එකෙහි පවතින බඩු තොග වෙන වෙනම බලාගැනීමට.\n` +
      `• **Team In-Hand Stock:** එක් එක් Team එක අතේ දැනට පවතින බඩු බලාගැනීමට.\n\n` +
      `📌 *දැනට පද්ධතියේ:* සක්‍රීය Items **${ctx.activeItemsCount ?? 0}** අතරින් Items **${ctx.lowStockItemsCount ?? 0}**ක් Low Stock සීමාවේ පවතී.`,
  },
  {
    id: 'format-settings-signers-digital-signatures',
    suggestedTab: 'templates',
    keywords: [
      'format',
      'formats',
      'iso',
      '9001',
      'signer',
      'signers',
      'signature',
      'signatures',
      'digital signature',
      'letterhead',
      'tenant header',
      'prepared by',
      'approved by',
      'reviewed by',
      'athsana',
      'athsan',
    ],
    phrases: [
      'format settings',
      'document templates',
      'digital signature',
      'digital signatures',
      'iso format',
      'auto tenant header',
      'signers',
      'add digital signature',
      'draw signature',
      'upload signature',
      'prepared by',
      'approved by',
      'format hadanne',
      'signature danne',
      'signers hadanne',
      'digital signature',
    ],
    answerEn: () =>
      `**How to Configure ISO 9001:2015 Format Settings, Auto Tenant Header, Signers & Digital Signatures ("Document Templates"):**\n\n` +
      `Open **Document Templates** from the left sidebar — it is organized into **3 clear tabs**:\n\n` +
      `**Tab 1 — "1. Section Formats (ISO Standard & Upload PDF/Image)":**\n` +
      `1. **Default ISO 9001:2015 Standard:** All 4 format groups (**FORMAT-01** to **FORMAT-04**) automatically default to the **ISO 9001:2015 Controlled Document Format** with your logged-in **Tenant Company Name**, Phone, Email, and Address auto-populated in the header.\n` +
      `2. **Upload Custom PDF / Image Format (Optional):** Click **Upload PDF or Image Format** on any card to upload your company's `.concat(
        `own PDF or Image layout. Check **"Use FORMAT-01 across all GRN, FOC & Stock Return sections too"** to unify Format-01 & 02 in 1 click.\n` +
          `3. **Format Settings & Live A4 Studio:** Click **Customize Format Settings & Preview** on any card to adjust **Render Mode** (*Header Banner + System Table*, *Full Page Watermark*, or *Smart Grid*), **Header Crop %**, **Table Column Labels**, and **Sign-Off Titles**, then click **Save Format Settings**.\n\n` +
          `**Tab 2 — "2. Auto Tenant Header & Signers":**\n` +
          `1. **Company Identity & Logo:** Review your auto-loaded **Tenant Registered Company Name**, Scope Subtitle, Phone, Email, Address, and choose **Logo Monogram Text** or **Logo Image (Upload)** (click **Sync from Tenant Account** anytime to re-sync).\n` +
          `2. **ISO Signer Names, Designations & Department Matrix:** Enter the **Signer Full Name**, **Designation**, and **Department** for:\n` +
          `   • **Prepared & Checked By** (Field / Site / Store Officer)\n` +
          `   • **Authorized & Approved By** (Central Management / Logistics Controller)\n` +
          `   • **Reviewed By**, **ISO Issue Number**, and **ISO Revision Number**\n` +
          `3. Click **Save ISO Header & Signers**.\n\n` +
          `**Tab 3 — "3. Digital Signatures" (Draw or Upload) & Default Print Mode:**\n` +
          `1. Click **+ Add Digital Signature**, enter the **Signer Full Name**, **Designation / Role**, and **Department**, then either **Draw Signature** on the pad or **Upload Signature Image** (PNG/JPG) and click **Save Signature**.\n` +
          `2. **Off Digital Signature (Default for Printing):** Enable this checkbox in Tab 3 if you want all printed vouchers and reports to hide digital signature images by default and leave clean dashed **Hand Signature & Stamp** spaces for wet-ink pen signing.\n` +
          `3. **Per-Print Toggle & Auto-Match:** Saved signatures auto-match signers by name. Inside any Voucher/Report print window, you can toggle **"Off Digital Signature"** right in the top toolbar OR select **"✍️ Off Digital Signature (Blank Hand-Sign Space)"** per signer inside **Edit Signers & Designations** before clicking **Print** or **Save PDF**!`
      ),
    answerSi: () =>
      `**Document Templates හි ISO 9001:2015 Format Settings, Auto Tenant Header, Signers, Digital Signatures සහ "Off Digital Signature" සකස් කරගන්නා ආකාරය:**\n\n` +
      `වම් පස මෙනුවෙන් **"Document Templates"** වෙත පිවිසෙන්න. එහි පැහැදිලි **ටැබ් 3ක්** ඇත:\n\n` +
      `**1 වන ටැබ් එක — "1. Section Formats (ISO Standard & Upload PDF/Image)":**\n` +
      `1. **Default ISO 9001:2015 Format:** කිසිදු ගොනුවක් Upload නොකළද, කාණ්ඩ 4ම (**FORMAT-01** සිට **FORMAT-04**) ජාත්‍යන්තර **ISO 9001:2015 Controlled Document Format** එකෙන් සහ ඔබේ ආයතනයේ නම (**Tenant Company Name**), දුරකථන, Email හා ලිපිනය ස්වයංක්‍රීයව Header එකට යොදාගෙන ක්‍රියාත්මක වේ.\n` +
      `2. **PDF / Image Upload සහ Unified Format:** ඔබේම PDF (.pdf) හෝ Image (.png/.jpg) ආකෘතියක් Upload කිරීමටත්, **"Use FORMAT-01 across all GRN, FOC & Stock Return sections too"** මගින් Format-01 හා 02 එකවර ඒකාබද්ධ කිරීමටත් පුළුවන.\n` +
      `3. **Format Settings වෙනස් කිරීම:** ඕනෑම කාණ්ඩයක **"Customize Format Settings & Preview"** ක්ලික් කර දකුණු පස Live A4 Studio එකෙන් **Render Mode**, **Header Crop %**, **Table Column Names** සහ **Sign-Off Titles** වෙනස් කර Save කළ හැක.\n\n` +
      `**2 වන ටැබ් එක — "2. Auto Tenant Header & Signers" (Signers සහ Logo සැකසීම):**\n` +
      `1. **Tenant Header & Logo:** ස්වයංක්‍රීයව ලැබී ඇති ආයතනයේ නම, දුරකථන, Email, ලිපිනය පරීක්ෂා කර **"Logo Monogram Text"** හෝ **"Logo Image (Upload)"** මගින් ආයතනික ලාංඡනය එක් කරන්න (**"Sync from Tenant Account"** මගින් නැවත Auto-fill කළ හැක).\n` +
      `2. **Signers (අත්සන් කරන නිලධාරීන්ගේ නම් සහ තනතුරු):** **"2. ISO Signer Names, Designations & Department Matrix"** යටතේ:\n` +
      `   • **Prepared & Checked By:** සකස් කරන නිලධාරියාගේ නම (Signer Full Name), තනතුර (Designation) සහ අංශය (Department)\n` +
      `   • **Authorized & Approved By:** අනුමත කරන නිලධාරියාගේ නම, තනතුර සහ අංශය\n` +
      `   • **Reviewed By** සහ **ISO Issue / Revision Numbers** ඇතුළත් කර **"Save ISO Header & Signers"** ක්ලික් කරන්න.\n\n` +
      `**3 වන ටැබ් එක — "3. Digital Signatures" සහ "Off Digital Signature (Default for Printing)":**\n` +
      `1. **"+ Add Digital Signature"** ක්ලික් කර නිලධාරියාගේ නම, තනතුර සහ අංශය ඇතුළත් කර තිරය මත අත්සන අඳින්න (**Draw Signature**) නැතිනම් Image එකක් **Upload** කර **"Save Signature"** ක්ලික් කරන්න.\n` +
      `2. **"Off Digital Signature (Default for Printing)":** කඩදාසි මත පෑනෙන් අත්සන් (Hand Sign) තැබීමට අවශ්‍ය නම් මෙම Checkbox එක On කර සියලුම මුද්‍රණ සඳහා ස්ථිර Default ලෙස Digital Signatures නිවා දමා හිස් **Hand Signature & Stamp** ඉඩ තබාගත හැක.\n` +
      `3. **වවුචර් වලට යෙදීම සහ Per-Print Toggle:** ඕනෑම වවුචරයක් හෝ වාර්තාවක් Print කරන විට ඉහළ තීරුවේ ඇති **"Off Digital Signature"** Checkbox එක හෝ **"Customize Voucher Header, Signers & Digital Signatures"** මගින් එම මුද්‍රණයට පමණක් Hand-Sign හිස් ඉඩ තබා Print / PDF කළ හැක!`,
  },
  {
    id: 'off-digital-signature-hand-sign',
    suggestedTab: 'templates',
    keywords: [
      'off digital',
      'hand sign',
      'hand signature',
      'pen sign',
      'manual sign',
      'ink sign',
      'rubber stamp',
      'athsan',
      'athsin',
      'panen',
      'blank sign',
    ],
    phrases: [
      'off digital signature',
      'hand sign',
      'hand signature',
      'blank hand-sign',
      'print without signature',
      'sign karanna ida',
      'athsan gahanna',
      'hand sign gahanda',
      'off digital',
    ],
    answerEn: () =>
      `**How to Use "Off Digital Signature" Mode for Physical Pen Signing & Rubber Stamping:**\n\n` +
      `Whenever you need to print physical copies for wet-ink pen signatures and official stamps, you have **3 convenient ways** to turn off Digital Signatures and open generous blank signing spaces:\n\n` +
      `1. **Quick Per-Print Toggle (Any Voucher or Report):** Open any Print / PDF modal across **All Vouchers (RN, IN, PU, TSR, GRN, FOC, RV, BRM, PO, RTV/Debit Note)**, **Client FOC Item/Project Reports**, **Full Report for This Site (Project)**, **Item Lifecycle / Forward Summaries**, or **Branch Staff & Teams Directory**, and check **"Off Digital Signature"** right in the top toolbar.\n` +
      `2. **Per-Signer Override ("Edit Signers & Designations"):** Inside any Voucher Print Preview, click **Customize Voucher Header, Signers & Digital Signatures** and pick **"✍️ Off Digital Signature (Blank Hand-Sign Space)"** individually for *Prepared By* or *Approved By*.\n` +
      `3. **Organization-Wide Default ("Document Templates -> 3. Digital Signatures"):** Check **"Off Digital Signature (Default for Printing)"** in Tab 3 if your company prefers hand-signed printouts by default across all reports.\n\n` +
      `When active, digital signature images are hidden and generous dashed signing zones (**Hand Signature & Date** / **Hand Signature & Stamp**) appear cleanly above each officer's name & designation.`,
    answerSi: () =>
      `**වවුචර් සහ වාර්තා Print කරද්දී පෑනෙන් අත්සන් (Hand Sign) තැබීමට "Off Digital Signature" භාවිත කරන ආකාරය:**\n\n` +
      `මුද්‍රිත පිටපත් මත පෑනෙන් අත්සන් කිරීමට සහ රබර් මුද්‍රා (Stamp) තැබීමට Digital අත්සන් සඟවා ප්‍රමාණවත් හිස් ඉඩක් ලබාගැනීමට **ක්‍රම 3ක්** ඇත:\n\n` +
      `1. **Print කරන මොහොතේදීම (ඕනෑම Voucher හෝ Report එකක):** සියලුම වවුචර් (**RN, IN, PU, TSR, GRN, FOC, RV, BRM, PO, RTV/Debit Note**), **Client FOC වාර්තා**, **Full Report for This Site (Project)**, **Item Lifecycle Summaries** සහ **Branch Directory** වල Print තිරයේ ඉහළ තීරුවේ ඇති **"Off Digital Signature"** Checkbox එක On කරන්න.\n` +
      `2. **එක් නිලධාරියෙකු සඳහා පමණක් ("Edit Signers"):** වවුචරය Print Preview කර **"Customize Voucher Header, Signers & Digital Signatures"** ක්ලික් කර *Prepared By* හෝ *Approved By* Dropdown වෙතින් **"✍️ Off Digital Signature (Blank Hand-Sign Space)"** තෝරන්න.\n` +
      `3. **ආයතනයේ ස්ථිර Default ක්‍රමය ලෙස ("Document Templates -> 3. Digital Signatures"):** සෑම මුද්‍රණයක්ම Hand-Sign ක්‍රමයට තැබීමට අවශ්‍ය නම් Tab 3 හි **"Off Digital Signature (Default for Printing)"** Checkbox එක On කරන්න.\n\n` +
      `එවිට Digital Signature රූප සැඟවී, නිලධාරියාගේ නම සහ තනතුරට ඉහළින් පෑනෙන් අත්සන් තැබීමට සහ මුද්‍රා තැබීමට ඉතා පැහැදිලි හිස් කොටුවක් (**Hand Signature & Date / Stamp**) ලැබේ!`,
  },
  {
    id: 'glass-tone-themes-ui-subscriptions',
    suggestedTab: 'dashboard',
    keywords: [
      'glass tone',
      'theme',
      'themes',
      'sapphire',
      'gold',
      'midnight obsidian',
      'forest moss',
      'velvet plum',
      'espresso',
      'waterfall',
      'mobile button',
      'select site',
      'chevron',
      'arrow',
      'color',
      'colors',
      'palette',
      'font',
      'typography',
      'subscription',
      'payments.lk',
      'payable',
      'stripe',
      'usd',
      'lkr',
      'eur',
      'gbp',
      'aud',
      'sgd',
      'currency',
      'fx',
      'exchange rate',
      'billing',
      'inbound',
    ],
    phrases: [
      'glass tone',
      'sapphire & gold',
      'sapphire and gold',
      'midnight obsidian',
      'forest moss',
      'velvet plum',
      'dark espresso',
      'waterfall menu',
      'change theme',
      'theme color',
      'mobile button',
      'select site arrow',
      'wagu wala akuru',
      'akuru size',
      'font size',
      'payments.lk',
      'usd to lkr',
      'select currency',
      'multi currency',
      'auto renew',
      'card subscription',
    ],
    answerEn: () =>
      `**10 Eye-Calm "Glass Tone" Waterfall Themes, Modern UI & Multi-Currency FX:**\n\n` +
      `1. **10 Live "Glass Tone" Themes (Default: Sapphire & Gold):**\n` +
      `   • Click the **"Glass Tone"** dropdown in the sticky Header bar to switch live across 10 eye-calm themes (now including deep dark matte glare-free options replacing bright glare themes):\n` +
      `     - **Sapphire & Gold** (Default), **Midnight Obsidian**, **Deep Forest Moss**, **Deep Velvet Plum**, **Dark Espresso Bronze**, **Deep Emerald**, **Abyssal Teal**, **Deep Indigo**, **Deep Burgundy**, and **Liquid Titanium**.\n\n` +
      `2. **60fps Liquid Glass Waterfall Navigation & Synchronized Item Summaries:**\n` +
      `   • Cascading color-coded **Waterfall Menu** groups + matching **Item Summary** banners, frosted 6-step cards, and compact row pills (**Summary / Hide Trace / + Inbound**).\n` +
      `   • **SELECT SITE** clusters connect Regional -> Sub-Sites with **color-matched multi-chevron gradient arrows**.\n` +
      `   • **Mobile Uniform Action Toolbars:** Multi-button toolbars stack cleanly full-width on mobile phones and 2-column on tablets.\n\n` +
      `3. **Multi-Currency Subscription Checkout (LKR + USD, EUR, GBP, AUD, SGD with Real-Time FX):**\n` +
      `   • Pay via **Payments.lk / PAYable** (live **LKR** FX conversion) or **Stripe**, with Customer Billing Portal auto-renewal management.`,
    answerSi: () =>
      `**ඇසට පහසු "Glass Tone" Theme 10, Liquid Glass Waterfall Menu, Mobile UI සහ FX Subscriptions:**\n\n` +
      `1. **ඇසට පහසු සජීවී "Glass Tone" Theme 10 ("Sapphire & Gold" Default):**\n` +
      `   • ඉහළ sticky Header තීරුවේ **"Glass Tone"** Dropdown එකෙන් glare අඩු තද පැහැති Dark Matte themes ඇතුළු Theme 10ක් අතර මාරු විය හැක:\n` +
      `     - **Sapphire & Gold** (Default), **Midnight Obsidian**, **Deep Forest Moss**, **Deep Velvet Plum**, **Dark Espresso Bronze**, **Deep Emerald**, **Abyssal Teal**, **Deep Indigo**, **Deep Burgundy**, සහ **Liquid Titanium**.\n\n` +
      `2. **නවීන 60fps Waterfall Menu, Theme-Synced Item Summary & Mobile Buttons:**\n` +
      `   • වම් පස **Waterfall Menu** එකට හා active theme එකට ගැළපෙන frosted glass **Item Summary** පැනල, අළු (Gray) පැහැති \`0\` Wastage සටහන්, **SELECT SITE** හි පාටට ගැළපෙන **Multi-Chevron Gradient Arrows**, සහ **Mobile** දුරකථන වලදී එකම ප්‍රමාණයට full-width align වන Hero Action Buttons.\n\n` +
      `3. **LKR සහ ප්‍රධාන මුදල් ඒකක 5 (USD, EUR, GBP, AUD, SGD) Real-Time FX ගෙවීම්:**\n` +
      `   • **Payments.lk / PAYable** (සජීවී **LKR** FX අනුපාත) හෝ **Stripe** මගින් ගෙවීම් සහ auto-renewal කළමනාකරණය කළ හැක.`,
  },
  {
    id: 'directory-audit-letterhead-backup',
    suggestedTab: 'branch-directory',
    keywords: ['directory', 'audit', 'report', 'print', 'backup', 'flush', 'config'],
    phrases: [
      'branch staff & teams',
      'audit trail',
      'system backup',
      'system config',
    ],
    answerEn: () =>
      `**Branch Directory, Printed Serial Numbers, Audit Trail & Cloud-Protected System Backups:**\n\n` +
      `• **Branch Staff & Teams:** View, filter, export to Excel (**Export Members**), and print the complete hierarchy of branches, supervisors, field teams, and crew members (including **"Off Digital Signature"** toggle).\n` +
      `• **Isolated Single-Click A4 Print & Printed Serial Numbers:** Every Print button across all Vouchers (including exact **Machinery / Tool Serial Numbers** on Requisition, Sub-Site Transfer & Issue Vouchers), Full Site Reports, Barcode Labels, Team In-Hand, Branch Directory, and Audit Trail opens a clean A4 print preview with optional **"Off Digital Signature"** hand-sign spaces.\n` +
      `• **Audit Trail:** Inspect chronological logs of every transaction (including Team Returns \`Need to be Repaired\`, \`Repair Done & Ready\`, and \`Receive to Stock\`) with PDF/CSV export.\n` +
      `• **Cloud-Protected System Backups & Config (Top Header):** Create and restore named backups safely persisted in the cloud (they remain intact even after logging out or performing a **Full System Flush**), open the **Offline Backup Viewer**, or switch across **10 Eye-Calm Glass Tone** themes.`,
    answerSi: () =>
      `**Branch Directory, වවුචර්වල Serial Numbers මුද්‍රණය, Audit Trail සහ Cloud-ආරක්ෂිත Backups:**\n\n` +
      `• **Branch Staff & Teams:** සියලුම Branches, Supervisors, Teams සහ සාමාජිකයින්ගේ විස්තර බලාගැනීමට සහ **"Off Digital Signature"** සහිතව Print / Excel Export කිරීමට.\n` +
      `• **Isolated Single-Click A4 Print & Serial Numbers:** Machinery / Tools නිකුත් කරන සියලුම වවුචර්වල **Serial Numbers** ස්වයංක්‍රීයව මුද්‍රණය වන අතර, අවශ්‍ය නම් **"Off Digital Signature"** මගින් පෑනෙන් අත්සන් තැබීමට ඉඩ තැබිය හැක.\n` +
      `• **Audit Trail:** Team Return (\`Need to be Repaired\`), \`Repair Done & Ready\`, \`Receive to Stock\` ඇතුළු සියලුම ගනුදෙනු වාර්තා පරීක්ෂා කිරීමට.\n` +
      `• **Cloud-ආරක්ෂිත System Backups & Config (ඉහළ Header තීරුව):** Save කරන Backups Cloud හි සුරැකෙන බැවින් Logout වුවත් හෝ **Full System Flush** එකකින් පසුවත් Restore කළ හැක.`,
  },
  {
    id: 'email-verification-branding',
    suggestedTab: 'dashboard',
    keywords: [
      'email',
      'verify',
      'verification',
      'apexstox',
      'support@apexstox.com',
      'domain',
      'inbox',
      'link',
    ],
    phrases: [
      'email verification',
      'send verification email',
      'verify email',
      'verify account',
      'email link',
      'verify karanne',
    ],
    answerEn: () =>
      `**Automatic Email Verification & Official Support Contact (apexstox.com):**\n\n` +
      `1. **1-Click Send Verification Email:** In the email verification screen, click **Send Verification Email**.\n` +
      `2. **Instant Verification on Link Click:** Open your inbox (check Spam/Promotions if needed) and click the verification link from **apexstox.com** — your account automatically completes verification as soon as the link is clicked without extra confirmation buttons.\n` +
      `3. **Official Support Contact:** Need account or workspace help? Contact **support@apexstox.com** (Website: **apexstox.com**).`,
    answerSi: () =>
      `**ස්වයංක්‍රීය Email Verification සහ නිල සහාය සේවාව (apexstox.com):**\n\n` +
      `1. **Send Verification Email:** Verification පණිවිඩයේ ඇති **"Send Verification Email"** බටන් එක ක්ලික් කරන්න.\n` +
      `2. **ලින්ක් එක ක්ලික් කළ සැණින් Verify වීම:** ඔබේ Email Inbox එකට (නැතිනම් Spam folder එකට) **apexstox.com** වෙතින් ලැබෙන Email එකේ Verification Link එක ක්ලික් කළ සැණින් අමතර බටන් එබීමකින් තොරව ගිණුම ස්වයංක්‍රීයව Verify වේ.\n` +
      `3. **නිල සම්බන්ධතා විස්තර:** ඕනෑම තාක්ෂණික සහායක් සඳහා **support@apexstox.com** හෝ **apexstox.com** වෙත පිවිසෙන්න.`,
  },
];

export function resolveSmartSystemSupportAnswer(
  userQuestion: string,
  ctx: SupportWorkspaceContext
): SupportAnswerResult {
  const q = userQuestion.trim().toLowerCase();
  const useSinhala = ctx.language === 'si' || detectSinhalaOrSinglishInput(userQuestion);

  let bestTopic: KnowledgeTopic | null = null;
  let bestScore = 0;

  for (const topic of KNOWLEDGE_TOPICS) {
    let score = 0;
    for (const phrase of topic.phrases) {
      if (q.includes(phrase)) {
        score += 6;
      }
    }
    for (const kw of topic.keywords) {
      if (q.includes(kw)) {
        score += 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestTopic = topic;
    }
  }

  if (bestTopic && bestScore > 0) {
    return {
      reply: useSinhala ? bestTopic.answerSi(ctx) : bestTopic.answerEn(ctx),
      suggestedTab: bestTopic.suggestedTab,
    };
  }

  if (useSinhala) {
    return {
      suggestedTab: ctx.currentTab || 'dashboard',
      reply:
        `**ApexStox (Apex Stock) Enterprise — සම්පූර්ණ මගපෙන්වීම:**\n\n` +
        `ඔබ දැනට **${ctx.userRole || 'Staff'}** ලෙස **${ctx.branchName || 'All Branches'}** හි සිටී. පද්ධතියේ ප්‍රධාන සහ නවතම විශේෂාංග:\n` +
        `1. **Machinery / Tools / Vehicles & Printed Serial Numbers:** Catalog හි පොදු Model එක පමණක් -> Bulk PO -> GRN භාරගැනීමේදී 1-by-1 Serials + Site/Team වෙත Issue කරන Print වවුචර්වල Serial Numbers පෙන්වීම.\n` +
        `2. **පියවර 5 Service & Repairs, Dashboard Priority Queue & Team Return නීතිය:** Team භාණ්ඩ මුලින් **"Need to be Repaired"** ලෙස Site වෙත Return කිරීම, Sub-Site -> Regional අනුමැතිය, Head Office/Region විසින් **"Repair Done & Ready"** කළ පසු පමණක් Site Stock වෙත **"Receive to Stock"** කිරීම.\n` +
        `3. **වෙනම "Issue to Sub-Sites" ටැබ් & Direct Redirect:** Site Branch Stock යටතේ ඇති ටැබ් එකෙන් Regional සිට Sub-Sites වෙත Barcode Scanner සහ Transfer Notes සමඟ කෙලින්ම බඩු නිකුත් කිරීම.\n` +
        `4. **Client FOC Balance, SLT Reconciliation Format (පිටු 5 Annex 1), පියවර 4 FOC අදියර & දින 4+ මතක් කිරීම්:** Default SLT Reconciliation Format Excel Export, Pre-Export පරීක්ෂාව, FOC-නොවන Projects වෙන්කිරීම, සහ Industry-Locked Client Presets (SLT-Mobitel, Dialog Axiata, Hutch, Custom).\n` +
        `5. **Material Usage Pole No./Remarks, Returns (RV / BRM / RTV), Cloud-ආරක්ෂිත Backups & "Off Digital Signature":** සෑම Item එකකටම කණු අංක/සටහන් දැමීම, Logout/Flush වලින් පසුවත් සුරැකෙන Backups සහ පෑනෙන් අත්සන් තැබීමේ පහසුකම.\n\n` +
        `ඉහත Quick Help බටන් එකක් තෝරන්න හෝ ඔබට දැනගැනීමට අවශ්‍ය ඕනෑම කොටසක් ගැන අහන්න!`,
    };
  }

  return {
    suggestedTab: ctx.currentTab || 'dashboard',
    reply:
      `**ApexStox (Apex Stock) Enterprise — Complete Feature Guide:**\n\n` +
      `You are logged in as **${ctx.userRole || 'Staff'}** (${ctx.branchName || 'All Branches'}). Key modules & latest updates:\n` +
      `1. **Client FOC Balance, SLT Reconciliation Format (5-Sheet Annex 1), 4-Step FOC Stages & 4-Day Overdue Reminders:** Default 5-sheet Annex 1 Excel export, Pre-Export Review Gate ("Verify Project Stages Before Export"), automatic FOC-only Stage 1->2 progression with strict No-Downgrade & Non-FOC project isolation, 4-day aging banners, and Industry-Locked Client Presets (SLT-Mobitel, Dialog Axiata, Hutch, Custom).\n` +
      `2. **Machinery / Tools / Vehicles & Printed Serial Numbers:** Register generic models -> Bulk PO -> 1-by-1 Serial Entry at GRN, with exact Serial Numbers printed automatically on Site & Team Issue Vouchers.\n` +
      `3. **5-Stage Service / Repair, Priority Queue & Team Return Rule:** Team-held items must first return to Site with **"Need to be Repaired"**, follow Sub-Site -> Regional approval, require Head Office or Region sign-off for **"Repair Done & Ready to Release Back"**, and then **"Receive to Stock"** into Site Stock only.\n` +
      `4. **Dedicated "Issue to Sub-Sites" Tab & Per-Item Pole No. / Remarks in Material Usage:** Direct Regional -> Sub-Site dispatch, Full Site Reports, Excel/CSV exports, and strict Section-Filtered Teams.\n` +
      `5. **Returns (RV/BRM/RTV), Cloud-Protected Backups & "Off Digital Signature":** Safe backup restore across logout/flush, wet-ink signing mode & multi-currency FX billing.\n\n` +
      `Click any **Quick Help** topic above or ask about any specific feature!`,
  };
}
