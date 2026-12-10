// server.ts
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import express2 from "express";

// server/apiApp.ts
import "dotenv/config";
import express from "express";

// server/apiCore.ts
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

// src/utils/supportKnowledgeEngine.ts
function detectSinhalaOrSinglishInput(text) {
  if (/[\u0D80-\u0DFF]/.test(text)) return true;
  const singlishWords = [
    "kohomada",
    "mokakda",
    "monawada",
    "badu",
    "danne",
    "karanne",
    "yawanne",
    "ganne",
    "ekata",
    "eken",
    "puluwanda",
    "pennanne",
    "naha",
    "makuna",
    "aluth",
    "hadanne",
    "balanne",
    "udaw",
    "wisthara",
    "kiyanna",
    "hadala",
    "widiyath",
    "widiya"
  ];
  const lower = ` ${text.toLowerCase()} `;
  return singlishWords.some((w) => lower.includes(` ${w} `) || lower.includes(`${w}?`));
}
var KNOWLEDGE_TOPICS = [
  {
    id: "serialized-assets-registration-grn",
    suggestedTab: "main-stock",
    keywords: [
      "serial",
      "serial number",
      "serial numbers",
      "serialized",
      "isserialized",
      "asset id",
      "auto-generate serial",
      "auto generate serial",
      "machinery",
      "tools",
      "vehicle",
      "vehicles",
      "drill",
      "generator",
      "1-by-1",
      "one by one",
      "grn serial",
      "materials only",
      "machinery only",
      "seriel",
      "seriyal",
      "machin"
    ],
    phrases: [
      "machinery tools vehicles",
      "register machinery",
      "register tool",
      "register vehicle",
      "serial number grn",
      "serial dala grn",
      "grn waladima",
      "auto-generate serials",
      "auto generate serials",
      "duplicate serial",
      "serialized asset",
      "serialized unit",
      "expandable serial",
      "material machinery filter",
      "machin tool vehicle",
      "item register karaddi",
      "grn serial entry"
    ],
    answerEn: () => `**Machinery, Tools & Vehicles \u2014 Item Registration, Bulk PO & 1-by-1 Serial Number Entry at GRN:**

**1. Item Catalog / Master Data Registration (NO Serial Numbers Here!):**
\u2022 Open **Master Registrations -> Add Items** and choose **\u{1F69C} Machinery / Tools / Vehicles** (or **Consumable Material** for bulk materials).
\u2022 Register **ONLY the generic Item / Model details** (Item Name, Auto Code, Category, Unit, Price, Specs, optional Photo <200KB & Barcode). **Do NOT enter Serial Numbers during catalog registration.**
\u2022 The **Serialized Asset Tracking (\`isSerialized\`)** toggle automatically defaults to **ON** for **Machinery**, **Tools**, and **Vehicles** (and **OFF** for consumables/materials).

**2. Purchase Orders (PO) \u2014 Normal Bulk Ordering:**
\u2022 Open **Supplier Orders (PO)** and order normal bulk quantities (e.g., *Bosch Impact Drill \u2014 Qty: 10*). No serial numbers are required at the PO stage.

**3. Inbound / GRN Receiving \u2014 1-by-1 Serial Entry Happens HERE:**
\u2022 When receiving serialized items via **PO -> Receive (GRN)**, **Main Central Stock -> + Add Stock (GRN)** (Manual Stock-In), or **Client Free Stock (FOC)**, the **Serial Entry Panel** opens automatically.
\u2022 If Qty **N** arrives (e.g., 10 machines), you must enter **exact N unique Serial Numbers / Asset IDs** before saving:
  - **Scan:** Camera QR/Barcode scanner OR USB barcode scanner (Enter-key support).
  - **Manual Typing:** Fast 1-by-1 keyboard entry.
  - **"Auto-Generate Serials":** Generates clean sequential IDs (e.g., \`DRL-2026-001\`, \`DRL-2026-002\`...) for tools without factory serials.
\u2022 **Duplicate Protection:** Blocks any serial number that already exists anywhere in the system or is repeated inside the same GRN batch.

**4. Stock Views \u2014 Grouped Summary, Expandable Serials & Material/Machinery Filter:**
\u2022 In **Main Central Stock** and **Site Branch Stock**, each serialized item displays as one grouped summary row \u2014 click to expand its individual **Serial Numbers sub-table** (Location, Status, **Send to Service**, **Repair History**).
\u2022 In **Site Branch Stock**, use the **Materials** and **Machinery** filter buttons to inspect live In-Hand materials and machinery/tools separately. When issuing to Sub-Sites or Field Teams, pick the exact serial numbers being handed over.`,
    answerSi: () => `**Machinery, Tools \u0DC3\u0DC4 Vehicles \u0DBD\u0DD2\u0DBA\u0DCF\u0DB4\u0DAF\u0DD2\u0D82\u0DA0\u0DD2 \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8, PO \u0DAF\u0DD0\u0DB8\u0DD3\u0DB8 \u0DC3\u0DC4 GRN \u0DC0\u0DBD\u0DAF\u0DD3 1-by-1 Serial Numbers \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DBB\u0DB1 \u0DB4\u0DD2\u0DC5\u0DD2\u0DC0\u0DD9\u0DC5:**

**1. Item Catalog / Master Data \u0DBD\u0DD2\u0DBA\u0DCF\u0DB4\u0DAF\u0DD2\u0D82\u0DA0\u0DD2\u0DBA (\u0DB8\u0DD9\u0DC4\u0DD2 Serial Numbers \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0DB1\u0DDC\u0D9A\u0DBB\u0DB1\u0DCA\u0DB1!):**
\u2022 **"Master Registrations -> Add Items"** \u0DC0\u0DD2\u0DC0\u0DD8\u0DAD \u0D9A\u0DBB **\u{1F69C} Machinery / Tools / Vehicles** \u0DAD\u0DDD\u0DBB\u0DB1\u0DCA\u0DB1 (\u0DC3\u0DCF\u0DB8\u0DCF\u0DB1\u0DCA\u200D\u0DBA \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9 \u0DC3\u0DB3\u0DC4\u0DCF Material \u0DAD\u0DDD\u0DBB\u0DB1\u0DCA\u0DB1).
\u2022 \u0DB8\u0DD9\u0DC4\u0DD2\u0DAF\u0DD3 \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DC5 \u0DBA\u0DD4\u0DAD\u0DCA\u0DAD\u0DDA \u0DB4\u0DDC\u0DAF\u0DD4 **Item / Model \u0DC0\u0DD2\u0DC3\u0DCA\u0DAD\u0DBB \u0DB4\u0DB8\u0DAB\u0DD2** (Item Name, Category, Unit, \u0DB8\u0DD2\u0DBD, \u0D85\u0DC0\u0DC1\u0DCA\u200D\u0DBA \u0DB1\u0DB8\u0DCA Photo <200KB \u0DC4\u0DCF Barcode). **Catalog Register \u0D9A\u0DBB\u0DB1 \u0DC0\u0DD2\u0DA7 Serial Numbers \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1 \u0D91\u0DB4\u0DCF.**
\u2022 Machinery, Tools \u0DC3\u0DC4 Vehicles \u0DC3\u0DB3\u0DC4\u0DCF **Serialized Tracking (\`isSerialized\`)** toggle \u0D91\u0D9A \u0DC3\u0DCA\u0DC0\u0DBA\u0D82\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA\u0DC0 **ON** \u0DC0\u0DDA (\u0DC3\u0DCF\u0DB8\u0DCF\u0DB1\u0DCA\u200D\u0DBA Materials \u0DC3\u0DB3\u0DC4\u0DCF **OFF** \u0DC0\u0DDA).

**2. Purchase Orders (PO) \u2014 \u0DC3\u0DCF\u0DB8\u0DCF\u0DB1\u0DCA\u200D\u0DBA Bulk \u0DB4\u0DCA\u200D\u0DBB\u0DB8\u0DCF\u0DAB\u0DBA\u0DD9\u0DB1\u0DCA \u0D87\u0DAB\u0DC0\u0DD4\u0DB8\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8:**
\u2022 **"Supplier Orders (PO)"** \u0DC4\u0DD2 \u0DC3\u0DCF\u0DB8\u0DCF\u0DB1\u0DCA\u200D\u0DBA \u0DB4\u0DBB\u0DD2\u0DAF\u0DD2 Bulk \u0DB4\u0DCA\u200D\u0DBB\u0DB8\u0DCF\u0DAB (\u0D8B\u0DAF\u0DCF: *Bosch Impact Drill \u2014 Qty: 10*) \u0D87\u0DAB\u0DC0\u0DD4\u0DB8\u0DCA \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1. PO \u0D85\u0DC0\u0DC3\u0DCA\u0DAE\u0DCF\u0DC0\u0DDA Serial Numbers \u0D85\u0DC0\u0DC1\u0DCA\u200D\u0DBA \u0DB1\u0DD0\u0DAD.

**3. Inbound / GRN \u0DB7\u0DCF\u0DBB\u0D9C\u0DD0\u0DB1\u0DD3\u0DB8 \u2014 1-by-1 Serial Numbers \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1\u0DDA \u0DB8\u0DD9\u0DAD\u0DD0\u0DB1\u0DAF\u0DD3\u0DBA:**
\u2022 PO **"Receive (GRN)"**, **"Main Central Stock -> + Add Stock (GRN)"** \u0DC4\u0DDD **Client FOC** \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA Serialized \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9 \u0DB7\u0DCF\u0DBB\u0D9C\u0DB1\u0DCA\u0DB1\u0DCF \u0DC0\u0DD2\u0DA7 **Serial Entry Panel** \u0D91\u0D9A \u0DC0\u0DD2\u0DC0\u0DD8\u0DAD \u0DC0\u0DDA.
\u2022 \u0DB4\u0DCA\u200D\u0DBB\u0DB8\u0DCF\u0DAB\u0DBA **N** \u0DB1\u0DB8\u0DCA (\u0D8B\u0DAF\u0DCF: Drills 10\u0D9A\u0DCA), GRN Save \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DA7 \u0DB4\u0DD9\u0DBB \u0D85\u0DB1\u0DB1\u0DCA\u200D\u0DBA Serial Numbers **N \u0DB4\u0DCA\u200D\u0DBB\u0DB8\u0DCF\u0DAB\u0DBA\u0D9A\u0DCA\u0DB8** \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DC5 \u0DBA\u0DD4\u0DAD\u0DD4\u0DBA:
  - **Scan:** Camera QR/Barcode \u0DC4\u0DDD USB Barcode Scanner (Enter-key).
  - **Manual Typing:** \u0D91\u0D9A\u0DD2\u0DB1\u0DCA \u0D91\u0D9A \u0DA7\u0DBA\u0DD2\u0DB4\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8.
  - **"Auto-Generate Serials":** \u0D9A\u0DD4\u0DA9\u0DCF \u0DB8\u0DD9\u0DC0\u0DBD\u0DB8\u0DCA \u0DC3\u0DB3\u0DC4\u0DCF \u0D89\u0DB6\u0DDA\u0DB8 Serials \u0DC3\u0DCF\u0DAF\u0DCF\u0D9C\u0DD0\u0DB1\u0DD3\u0DB8 (\u0D8B\u0DAF\u0DCF: \`DRL-2026-001\`, \`DRL-2026-002\`...).
\u2022 **Duplicate \u0D85\u0DC0\u0DC4\u0DD2\u0DBB\u0DBA:** \u0DB4\u0DAF\u0DCA\u0DB0\u0DAD\u0DD2\u0DBA\u0DDA \u0DAF\u0DD0\u0DB1\u0DA7\u0DB8\u0DAD\u0DCA \u0D87\u0DAD\u0DD2 \u0DC4\u0DDD \u0D91\u0D9A\u0DB8 GRN \u0D91\u0D9A\u0DDA \u0DAF\u0DD9\u0DC0\u0DBB\u0D9A\u0DCA \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0DC0\u0DB1 Serial Numbers \u0DC3\u0DCA\u0DC0\u0DBA\u0D82\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA\u0DC0 Block \u0DC0\u0DDA.

**4. Stock \u0DB6\u0DD0\u0DBD\u0DD3\u0DB8 \u2014 Grouped Row, Expandable Serials \u0DC3\u0DC4 Materials / Machinery \u0DC0\u0DD9\u0DB1\u0DB8 Filter \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8:**
\u2022 **Main Central Stock** \u0DC3\u0DC4 **Site Branch Stock** \u0DC4\u0DD2 \u0D91\u0D9A grouped \u0DB4\u0DDA\u0DC5\u0DD2\u0DBA\u0D9A\u0DCA \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DCF, \u0D91\u0DBA Expand \u0D9A\u0DC5 \u0DC0\u0DD2\u0DA7 \u0D91\u0D9A\u0DCA \u0D91\u0D9A\u0DCA Serial Number \u0D91\u0D9A, \u0DB4\u0DC0\u0DAD\u0DD2\u0DB1 \u0DC3\u0DCA\u0DAE\u0DCF\u0DB1\u0DBA, \u0DAD\u0DAD\u0DCA\u0DAD\u0DCA\u0DC0\u0DBA, **Send to Service** \u0DC3\u0DC4 **Repair History** \u0DB6\u0DD0\u0DBD\u0DD2\u0DBA \u0DC4\u0DD0\u0D9A.
\u2022 **Site Branch Stock** \u0DC4\u0DD2 \u0D87\u0DAD\u0DD2 **"Materials"** \u0DC3\u0DC4 **"Machinery"** \u0DB6\u0DA7\u0DB1\u0DCA \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA \u0DAF\u0DD0\u0DB1\u0DA7 In-Hand \u0DAD\u0DDC\u0D9C \u0DC0\u0DD9\u0DB1 \u0DC0\u0DD9\u0DB1\u0DB8 \u0DB4\u0DBB\u0DD3\u0D9A\u0DCA\u0DC2\u0DCF \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A.`
  },
  {
    id: "asset-service-repair-lifecycle",
    suggestedTab: "service-repairs",
    keywords: [
      "service",
      "repair",
      "repairs",
      "maintenance",
      "workshop",
      "service center",
      "send to service",
      "sent to service",
      "pending regional approval",
      "approved - ready to release",
      "repair done",
      "ready to release back",
      "receive to stock",
      "needs repair",
      "need to be repaired",
      "priority queue",
      "repair history",
      "job card",
      "currently in",
      "repaired",
      "fault",
      "aluthwadiya",
      "repair ekata",
      "service ekata"
    ],
    phrases: [
      "send to service",
      "send to repair",
      "service / repair",
      "service & repairs",
      "repair history",
      "sub-site repair approval",
      "pending regional approval",
      "repair done & ready to release back",
      "repair done",
      "receive to stock",
      "need to be repaired",
      "team return repair",
      "priority service",
      "currently in",
      "return from repair",
      "mark repaired",
      "repair ekata yawwata",
      "repair ekata yawanne",
      "service repair",
      "return repair service",
      "repair track"
    ],
    answerEn: () => `**Asset Maintenance \u2014 5-Stage "Send to Service / Repair", Team Custody Rule & Strict Sign-Off Workflow:**

**1. Team-Held Items Must Return to Site First ("Need to be Repaired"):**
\u2022 Assets currently held by a **Field Team** CANNOT be dispatched directly to Head Office or Region for repair.
\u2022 First log a **Team Return (RV)** back to the parent Site selecting condition **\`Need to be Repaired\`**. This immediately releases the Field Team's custody and places the unit in the Site's separate **\`Needs Repair\`** queue (isolated from usable stock \u2014 cannot be re-issued to a team until repaired).

**2. Send to Service / Repair & Sub-Site -> Regional Approval Gate:**
\u2022 Click **"Send to Service / Repair"** from **Main Central Stock**, **Site Branch Stock** (or an expanded Serial row), or **"Service & Repairs"**, and pick an **Active** or **\`Needs Repair\`** unit by its unique **Asset ID / Serial Number**.
\u2022 **From HQ or Regional Branch:** Choose destination (**Head Office** or **External Service Center**) and dispatch immediately (**\`Sent to Service / Repair\`**).
\u2022 **From a Sub-Site:** Starts as **\`Pending Regional Approval\`** -> Parent Regional Manager (or Main Admin) approves destination (**Head Office**, **Region**, or **External Service Center**) -> **\`Approved - Ready to Release\`** -> physical dispatch.

**3. Dashboard Priority Queue, Branch Isolation & Owning Site Visibility:**
\u2022 Active repairs appear prominently in the Dashboard **Priority Service & Repair Queue** for fast action. Only Main Admin, the relevant Regional Branch, and the originating Sub-Site can view or act on a branch's repairs (other branches are strictly restricted).
\u2022 While out for repair, the asset remains visible in its owning **Site Branch Stock** showing **\`Sent to Service / Repair\`** and **\`Currently In: [Location]\`**.

**4. Two-Step Completion: "Repair Done & Ready to Release Back" -> "Receive to Stock" (Site Stock Only):**
\u2022 **Step 4 \u2014 Mark Repair Done & Ready to Release Back:** For repairs sent to **Head Office**, ONLY authenticated **Head Office / Central HQ users** can mark **\`Repair Done & Ready to Release Back\`**. For repairs sent to a **Region**, ONLY users assigned to **that specific Region** can mark it done. Originating **Sub-Site users cannot** mark repairs done.
\u2022 **Step 5 \u2014 Receive to Stock:** Unlocks ONLY AFTER status reaches **\`Repair Done & Ready to Release Back\`**. Authorized users at the designated return Site, Region, or HQ click **"Receive to Stock"** to restore the asset into **Site Stock (Active) only** \u2014 never directly to a Field Team (create a new **Issue to Team** to hand it back to a crew). Every stage is permanently logged in **Repair History** and the **Audit Trail**.`,
    answerSi: () => `**\u0DBA\u0DB1\u0DCA\u0DAD\u0DCA\u200D\u0DBB\u0DDD\u0DB4\u0D9A\u0DBB\u0DAB / \u0DB8\u0DD9\u0DC0\u0DBD\u0DB8\u0DCA \u0DB4\u0DD2\u0DBA\u0DC0\u0DBB 5 Service & Repair \u0D9A\u0DCA\u200D\u0DBB\u0DD2\u0DBA\u0DCF\u0DC0\u0DBD\u0DD2\u0DBA, Team Return \u0DB1\u0DD3\u0DAD\u0DD2\u0DBA \u0DC3\u0DC4 \u0DAF\u0DD0\u0DA9\u0DD2 \u0D85\u0DB1\u0DD4\u0DB8\u0DD0\u0DAD\u0DD2 \u0DB4\u0DCF\u0DBD\u0DB1\u0DBA:**

**1. Field Team \u0D85\u0DAD \u0D87\u0DAD\u0DD2 \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9 \u0DB8\u0DD4\u0DBD\u0DD2\u0DB1\u0DCA\u0DB8 "Need to be Repaired" \u0DBD\u0DD9\u0DC3 Site \u0D91\u0D9A\u0DA7 Return \u0D9A\u0DC5 \u0DBA\u0DD4\u0DAD\u0DD4\u0DBA:**
\u2022 Field Team \u0D91\u0D9A\u0D9A\u0DCA \u0DB7\u0DCF\u0DBB\u0DBA\u0DDA \u0D87\u0DAD\u0DD2 \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9 \u0DC4\u0DDD \u0DBA\u0DB1\u0DCA\u0DAD\u0DCA\u200D\u0DBB \u0D9A\u0DD9\u0DBD\u0DD2\u0DB1\u0DCA\u0DB8 Head Office \u0DC4\u0DDD Region \u0DC0\u0DD9\u0DAD Repair \u0DBA\u0DD0\u0DC0\u0DD2\u0DBA \u0DB1\u0DDC\u0DC4\u0DD0\u0D9A.
\u2022 \u0DB8\u0DD4\u0DBD\u0DD2\u0DB1\u0DCA\u0DB8 **Team Returns (RV)** \u0DC4\u0DBB\u0DC4\u0DCF **\`Need to be Repaired\`** \u0DAD\u0DDD\u0DBB\u0DCF \u0D85\u0DAF\u0DCF\u0DC5 Site \u0D91\u0D9A\u0DA7 Return \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1. \u0D91\u0DC0\u0DD2\u0DA7 Team \u0D91\u0D9A\u0DDA \u0DC0\u0D9C\u0D9A\u0DD3\u0DB8 \u0D91\u0DC0\u0DD9\u0DBD\u0DDA\u0DB8 \u0D89\u0DC0\u0DAD\u0DCA \u0DC0\u0DD3, \u0D91\u0DBA \u0DC3\u0DCF\u0DB8\u0DCF\u0DB1\u0DCA\u200D\u0DBA \u0DAD\u0DDC\u0D9C\u0DBA\u0DA7 \u0DB8\u0DD2\u0DC1\u0DCA\u200D\u0DBB \u0DB1\u0DDC\u0DC0\u0DD3 Site \u0D91\u0D9A\u0DDA \u0DC0\u0DD9\u0DB1\u0DB8 **\`Needs Repair\`** \u0DAD\u0DAD\u0DCA\u0DAD\u0DCA\u0DC0\u0DBA \u0DBA\u0DA7\u0DAD\u0DDA Repair \u0DBA\u0DD0\u0DC0\u0DD3\u0DB8\u0DA7 \u0DC3\u0DD6\u0DAF\u0DCF\u0DB1\u0DB8\u0DCA \u0DC0\u0DDA (\u0D85\u0DBD\u0DD4\u0DAD\u0DCA\u0DC0\u0DD0\u0DA9\u0DD2\u0DBA\u0DCF \u0D9A\u0DBB\u0DB1 \u0DAD\u0DD4\u0DBB\u0DD4 \u0DB1\u0DD0\u0DC0\u0DAD Team \u0DC0\u0DBD\u0DA7 \u0DAF\u0DD2\u0DBA \u0DB1\u0DDC\u0DC4\u0DD0\u0D9A).

**2. Service / Repair \u0DBA\u0DD0\u0DC0\u0DD3\u0DB8 \u0DC3\u0DC4 Sub-Site -> Regional \u0D85\u0DB1\u0DD4\u0DB8\u0DD0\u0DAD\u0DD2 \u0DB1\u0DD3\u0DAD\u0DD2\u0DBA:**
\u2022 **Site Branch Stock**, **Main Central Stock** \u0DC4\u0DDD **"Service & Repairs"** \u0DB4\u0DD2\u0DA7\u0DD4\u0DC0\u0DD9\u0DB1\u0DCA **"Send to Service / Repair"** \u0D9A\u0DCA\u0DBD\u0DD2\u0D9A\u0DCA \u0D9A\u0DBB Active \u0DC4\u0DDD **\`Needs Repair\`** Serial Number \u0D91\u0D9A \u0DAD\u0DDD\u0DBB\u0DB1\u0DCA\u0DB1.
\u2022 **HQ \u0DC4\u0DDD Regional \u0DC1\u0DCF\u0D9B\u0DCF\u0DC0\u0D9A\u0DD2\u0DB1\u0DCA:** \u0D9C\u0DB8\u0DB1\u0DCF\u0DB1\u0DCA\u0DAD\u0DBA \u0DAD\u0DDD\u0DBB\u0DCF \u0D91\u0DC0\u0DD9\u0DBD\u0DDA\u0DB8 **\`Sent to Service / Repair\`** \u0DBD\u0DD9\u0DC3 \u0DBA\u0DD0\u0DC0\u0DD2\u0DBA \u0DC4\u0DD0\u0D9A.
\u2022 **Sub-Site \u0D91\u0D9A\u0D9A\u0DD2\u0DB1\u0DCA:** **\`Pending Regional Approval\`** \u0DC0\u0DD3 **Parent Regional \u0D9A\u0DC5\u0DB8\u0DB1\u0DCF\u0D9A\u0DBB\u0DD4** (\u0DC4\u0DDD Main Admin) \u0D9C\u0DB8\u0DB1\u0DCF\u0DB1\u0DCA\u0DAD\u0DBA \u0D85\u0DB1\u0DD4\u0DB8\u0DAD \u0D9A\u0DC5 \u0DB4\u0DC3\u0DD4 (**\`Approved - Ready to Release\`**) \u0DB4\u0DD2\u0DA7\u0DAD\u0DA7 \u0DBA\u0DD0\u0DC0\u0DDA.

**3. Dashboard Priority Queue, \u0DC1\u0DCF\u0D9B\u0DCF \u0DC3\u0DD3\u0DB8\u0DCF\u0DC0 \u0DC3\u0DC4 \u0D85\u0DBA\u0DD2\u0DAD\u0DD2 Site \u0D91\u0D9A\u0DDA "Currently In" \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DD3\u0DB8:**
\u2022 \u0DC3\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA Repair \u0D9A\u0DA7\u0DBA\u0DD4\u0DAD\u0DD4 Dashboard \u0D91\u0D9A\u0DDA \u0D89\u0DC4\u0DC5\u0DD2\u0DB1\u0DCA\u0DB8 \u0D87\u0DAD\u0DD2 **Priority Service & Repair Queue** \u0DC4\u0DD2 \u0DB4\u0DCA\u200D\u0DBB\u0DB8\u0DD4\u0D9B\u0DAD\u0DCF\u0DC0\u0DBA\u0DD9\u0DB1\u0DCA \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DBA\u0DD2. \u0D85\u0DAF\u0DCF\u0DC5 \u0DB1\u0DDC\u0DC0\u0DB1 \u0DC0\u0DD9\u0DB1\u0DAD\u0DCA \u0DC1\u0DCF\u0D9B\u0DCF\u0DC0\u0DBD Users \u0DBD\u0DA7 Repair \u0DB6\u0DD0\u0DBD\u0DD3\u0DB8\u0DA7, \u0DBA\u0DD0\u0DC0\u0DD3\u0DB8\u0DA7 \u0DC4\u0DDD \u0DB7\u0DCF\u0DBB\u0D9C\u0DD0\u0DB1\u0DD3\u0DB8\u0DA7 \u0D85\u0DC0\u0DC3\u0DBB \u0DB1\u0DD0\u0DAD.
\u2022 Repair \u0DBA\u0DD0\u0DC0\u0DD6 \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9 \u0D85\u0DBA\u0DD2\u0DAD\u0DD2 **Site Branch Stock** \u0D91\u0D9A\u0DDA **\`Sent to Service / Repair\`** \u0DC3\u0DC4 **\`Currently In: [\u0DC3\u0DCA\u0DAE\u0DCF\u0DB1\u0DBA]\`** \u0DBD\u0DD9\u0DC3 \u0DB1\u0DDC\u0DB8\u0DD0\u0D9A\u0DD3 \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DBA\u0DD2.

**4. \u0DB4\u0DD2\u0DBA\u0DC0\u0DBB \u0DAF\u0DD9\u0D9A\u0DDA \u0D85\u0DC0\u0DC3\u0DCF\u0DB1\u0DBA: "Repair Done & Ready" -> "Receive to Stock" (Site Stock \u0DB4\u0DB8\u0DAB\u0DBA\u0DD2):**
\u2022 **\u0DB4\u0DD2\u0DBA\u0DC0\u0DBB 4 \u2014 Repair Done & Ready to Release Back:** **Head Office** \u0DC0\u0DD9\u0DAD \u0DBA\u0DD0\u0DC0\u0DD6 Repair \u0D91\u0D9A\u0D9A\u0DCA **\`Repair Done & Ready to Release Back\`** \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A\u0DCA\u0D9A\u0DDA **Head Office / Central HQ \u0DB1\u0DD2\u0DBD\u0DB0\u0DCF\u0DBB\u0DD3\u0DB1\u0DCA\u0DA7 \u0DB4\u0DB8\u0DAB\u0DD2**; **Region** \u0D91\u0D9A\u0D9A\u0DA7 \u0DBA\u0DD0\u0DC0\u0DD6 Repair \u0D91\u0D9A\u0D9A\u0DCA \u0D91\u0DB8 **\u0D85\u0DAF\u0DCF\u0DC5 Region \u0DB1\u0DD2\u0DBD\u0DB0\u0DCF\u0DBB\u0DD3\u0DB1\u0DCA\u0DA7 \u0DB4\u0DB8\u0DAB\u0D9A\u0DCA** \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A (**Sub-Site Users \u0DBD\u0DA7 \u0DB8\u0DD9\u0DBA \u0D9A\u0DC5 \u0DB1\u0DDC\u0DC4\u0DD0\u0D9A**).
\u2022 **\u0DB4\u0DD2\u0DBA\u0DC0\u0DBB 5 \u2014 Receive to Stock:** **\`Repair Done & Ready to Release Back\`** \u0DC0\u0DD6 \u0DB4\u0DC3\u0DD4\u0DC0 \u0DB4\u0DB8\u0DAB\u0D9A\u0DCA, \u0D85\u0DAF\u0DCF\u0DC5 Site / Region / HQ \u0DB1\u0DD2\u0DBD\u0DB0\u0DCF\u0DBB\u0DD2\u0DBA\u0DCF\u0DA7 **"Receive to Stock"** \u0D9A\u0DCA\u0DBD\u0DD2\u0D9A\u0DCA \u0D9A\u0DBB \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9\u0DBA **Site Stock (Active)** \u0DC0\u0DD9\u0DAD \u0DB4\u0DB8\u0DAB\u0D9A\u0DCA \u0DB7\u0DCF\u0DBB\u0D9C\u0DAD \u0DC4\u0DD0\u0D9A (\u0D9A\u0DD2\u0DC3\u0DD2\u0DC0\u0DD2\u0DA7\u0DD9\u0D9A \u0D9A\u0DD9\u0DBD\u0DD2\u0DB1\u0DCA\u0DB8 Team \u0D91\u0D9A\u0D9A\u0DA7 \u0DB1\u0DDC\u0DBA\u0DBA\u0DD2 \u2014 Team \u0D91\u0D9A\u0D9A\u0DA7 \u0DAF\u0DD3\u0DB8\u0DA7 \u0DB1\u0DC0 **Issue to Team** \u0D91\u0D9A\u0D9A\u0DCA \u0DAF\u0DD0\u0DB8\u0DD2\u0DBA \u0DBA\u0DD4\u0DAD\u0DD4\u0DBA). \u0DC3\u0DD2\u0DBA\u0DBD\u0DD4 \u0DB4\u0DD2\u0DBA\u0DC0\u0DBB **Repair History** \u0DC3\u0DC4 **Audit Trail** \u0DC4\u0DD2 \u0DC3\u0DD4\u0DBB\u0DD0\u0D9A\u0DDA.`
  },
  {
    id: "issue-to-sub-sites-dedicated-tab",
    suggestedTab: "issue-sub-sites",
    keywords: [
      "issue to sub-sites",
      "issue to sub sites",
      "issue stock to sub-site",
      "issue sub-site",
      "issue sub site",
      "sub-site transfer",
      "sub site transfer",
      "immediate receive",
      "sub site walata",
      "sub sites walata"
    ],
    phrases: [
      "issue to sub-sites",
      "issue stock to sub-site",
      "redirect to issue to sub-sites",
      "regional branch to sub site",
      "sub-site walata badu issue",
      "sub site ekata issue",
      "issue to sub sites tab"
    ],
    answerEn: () => `**Dedicated "Issue to Sub-Sites" Tab & Direct Redirect from Site Branch Stock:**

1. **Sidebar Location ("Issue to Sub-Sites"):** Found directly below **Site Branch Stock** under **Site Operations** in the navigation menu (using the same fast two-step layout as **Issue to Teams**).
2. **Direct Redirect from Site Branch Stock:** When viewing a Regional Branch in **Site Branch Stock**, clicking **Issue Stock to Sub-Site (...)** no longer opens a cramped popup modal \u2014 it navigates straight into the **Issue to Sub-Sites** tab with that exact Regional Branch pre-selected!
3. **Step-by-Step Regional -> Sub-Site Dispatch:**
   \u2022 Pick your **Regional Branch** and select the linked **Target Sub-Site** (automatically filtered to child sub-sites of that Regional yard).
   \u2022 Choose **Priority** (*Normal*, *Urgent*, *Emergency*) and toggle **Immediate Receive** (posts straight to Sub-Site inventory) or **In-Transit** dispatch.
   \u2022 Scan barcodes or click **+** on yard inventory rows to assemble multiple items, add optional dispatch remarks, submit, and print official **Sub-Site Transfer Notes** from the paginated history table below.`,
    answerSi: () => `**\u0DC0\u0DD9\u0DB1\u0DB8 "Issue to Sub-Sites" Navigation \u0DA7\u0DD0\u0DB6\u0DCA \u0D91\u0D9A \u0DC3\u0DC4 Site Branch Stock \u0DC3\u0DD2\u0DA7 Direct Redirect \u0DC0\u0DD3\u0DB8:**

1. **Menu \u0D91\u0D9A\u0DDA \u0DB4\u0DD2\u0DC4\u0DD2\u0DA7\u0DD3\u0DB8:** \u0DC0\u0DB8\u0DCA \u0DB4\u0DC3 \u0DB8\u0DD9\u0DB1\u0DD4\u0DC0\u0DDA **Site Operations** \u0DBA\u0DA7\u0DAD\u0DDA **Site Branch Stock** \u0DC0\u0DBD\u0DA7 \u0DB4\u0DC4\u0DC5\u0DD2\u0DB1\u0DCA\u0DB8 **"Issue to Sub-Sites"** \u0DA7\u0DD0\u0DB6\u0DCA \u0D91\u0D9A \u0D87\u0DAD (**Issue to Teams** \u0D86\u0D9A\u0DD8\u0DAD\u0DD2\u0DBA\u0DA7\u0DB8 \u0DC3\u0D9A\u0DC3\u0DCF \u0D87\u0DAD).
2. **Site Branch Stock \u0DC3\u0DD2\u0DA7 \u0D9A\u0DD9\u0DBD\u0DD2\u0DB1\u0DCA\u0DB8 Redirect \u0DC0\u0DD3\u0DB8:** Regional \u0DC1\u0DCF\u0D9B\u0DCF\u0DC0\u0D9A **"Issue Stock to Sub-Site (...)"** \u0DB6\u0DA7\u0DB1\u0DCA \u0D91\u0D9A \u0D91\u0DB6\u0DD6 \u0DC0\u0DD2\u0DA7 \u0D85\u0DB8\u0DAD\u0DBB Window \u0D91\u0D9A\u0D9A\u0DCA Open \u0DB1\u0DDC\u0DC0\u0DD3 \u0D91\u0DB8 Regional \u0DC1\u0DCF\u0D9B\u0DCF\u0DC0 \u0DAD\u0DDD\u0DBB\u0DCF\u0D9C\u0DD9\u0DB1 \u0D9A\u0DD9\u0DBD\u0DD2\u0DB1\u0DCA\u0DB8 **"Issue to Sub-Sites"** \u0DA7\u0DD0\u0DB6\u0DCA \u0D91\u0D9A \u0D87\u0DAD\u0DD4\u0DC5\u0DA7\u0DB8 \u0DBA\u0DDC\u0DB8\u0DD4 \u0DC0\u0DDA!
3. **Regional \u0DC3\u0DD2\u0DA7 Sub-Site \u0DC0\u0DD9\u0DAD \u0DB6\u0DA9\u0DD4 \u0DB1\u0DD2\u0D9A\u0DD4\u0DAD\u0DCA \u0D9A\u0DBB\u0DB1 \u0D86\u0D9A\u0DCF\u0DBB\u0DBA:**
   \u2022 **Regional Branch** \u0DC3\u0DC4 \u0D8A\u0DA7 \u0D85\u0DAF\u0DCF\u0DC5 **Target Sub-Site** \u0DAD\u0DDD\u0DBB\u0DB1\u0DCA\u0DB1.
   \u2022 **Priority** (*Normal*, *Urgent*, *Emergency*) \u0DC3\u0DC4 **Immediate Receive** (\u0D91\u0DC0\u0DD9\u0DBD\u0DDA\u0DB8 Sub-Site \u0DAD\u0DDC\u0D9C\u0DBA\u0DA7 \u0D91\u0D9A\u0DAD\u0DD4 \u0DC0\u0DDA) \u0DC4\u0DDD **In-Transit** \u0DBD\u0DD9\u0DC3 \u0DAD\u0DDD\u0DBB\u0DB1\u0DCA\u0DB1.
   \u2022 Barcode Scanner \u0DC4\u0DDD **+** \u0DB6\u0DA7\u0DB1\u0DCA \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9 \u0D9A\u0DD2\u0DC4\u0DD2\u0DB4\u0DBA\u0D9A\u0DCA \u0D91\u0D9A\u0DAD\u0DD4 \u0D9A\u0DBB Submit \u0D9A\u0DBB, \u0DB4\u0DC4\u0DC5 \u0DC0\u0D9C\u0DD4\u0DC0\u0DD9\u0DB1\u0DCA \u0DB1\u0DD2\u0DBD **Transfer Note** Print \u0D9A\u0DBB\u0D9C\u0DB1\u0DCA\u0DB1.`
  },
  {
    id: "usage-item-remark-pole-no",
    suggestedTab: "project-usage",
    keywords: [
      "pole",
      "pole no",
      "pole number",
      "pole numbers",
      "remark",
      "item remark",
      "span",
      "dp box",
      "serial note"
    ],
    phrases: [
      "pole number",
      "pole no",
      "item remark",
      "remark per item",
      "remark danda",
      "pole numbers",
      "kanu anka",
      "usage remark"
    ],
    answerEn: () => `**Per-Item "Remark / Pole No. / Serial" in Material Usage, Reports & Excel/CSV:**

1. **Daily Progress / Material Usage Entry:** Every material line item now has a dedicated optional **Item Remark / Pole No. / Serial (Optional)** input right alongside **Qty Used** and **Wastage Qty** (ideal for pole numbers, span IDs, DP boxes, or serial notes).
2. **Editable Anytime:** Open **Usage Vouchers History -> Edit** on any saved **PU** voucher to update individual item remarks or pole numbers.
3. **Visible & Searchable Everywhere:**
   \u2022 Search vouchers directly by pole number/remark inside **Usage Vouchers History** and **Site Branch Stock -> Site Material Usage Vouchers** (which displays a dedicated **Remark / Pole No.** column).
   \u2022 Included clearly on Printable **PU Vouchers**, **"Full Report for This Site (Project)"**, and exported **Excel / CSV** files.`,
    answerSi: () => `**Material Usage \u0DC4\u0DD2 \u0DC3\u0DD1\u0DB8 \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9\u0DBA\u0D9A\u0DA7\u0DB8 Remark / Pole Number (\u0D9A\u0DAB\u0DD4 \u0D85\u0D82\u0D9A) \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8:**

1. **Usage \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8:** **"Material Usage / Daily Progress Entry"** \u0DC4\u0DD2 \u0DC3\u0DD1\u0DB8 Item \u0D91\u0D9A\u0D9A\u0DCA \u0DC3\u0DB3\u0DC4\u0DCF\u0DB8 **Qty Used** \u0DC3\u0DC4 **Wastage Qty** \u0DC3\u0DB8\u0D9F **"Item Remark / Pole No. / Serial (Optional)"** \u0DAD\u0DD3\u0DBB\u0DD4\u0DC0\u0D9A\u0DCA \u0D87\u0DAD \u2014 \u0D91\u0DB8\u0D9C\u0DD2\u0DB1\u0DCA \u0D92 \u0D92 \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9\u0DBA\u0DA7 \u0D85\u0DAF\u0DCF\u0DC5 Pole Numbers, Span ID \u0DC4\u0DDD \u0DC3\u0DA7\u0DC4\u0DB1\u0DCA \u0DAF\u0DD0\u0DB8\u0DD2\u0DBA \u0DC4\u0DD0\u0D9A.
2. **\u0DB4\u0DC3\u0DD4\u0DC0 \u0DC0\u0DD9\u0DB1\u0DC3\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8 (Edit Voucher):** \u0DB4\u0DD0\u0DBB\u0DAB\u0DD2 **PU** \u0DC0\u0DC0\u0DD4\u0DA0\u0DBB\u0DBA\u0D9A\u0DCA **Edit** \u0D9A\u0DBB \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9\u0DBA\u0DA7 \u0D85\u0DAF\u0DCF\u0DC5 Remark / Pole No. \u0DB4\u0DC3\u0DD4\u0DC0 \u0DC0\u0DD9\u0DB1\u0DC3\u0DCA \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A.
3. **\u0DC3\u0DD1\u0DB8 \u0DC0\u0DCF\u0DBB\u0DCA\u0DAD\u0DCF\u0DC0\u0D9A\u0DB8 \u0DC4\u0DCF Search \u0DC4\u0DD2 \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DD3\u0DB8:** Usage History Search, **Site Branch Stock -> Site Material Usage Vouchers** \u0DC0\u0D9C\u0DD4\u0DC0 (**Remark / Pole No.** \u0DAD\u0DD3\u0DBB\u0DD4\u0DC0), Printable PU \u0DC0\u0DC0\u0DD4\u0DA0\u0DBB\u0DCA, **"Full Report for This Site (Project)"** \u0DC3\u0DC4 **Excel / CSV** Export \u0DC3\u0DD2\u0DBA\u0DBD\u0DCA\u0DBD\u0DD9\u0DC4\u0DD2\u0DB8 \u0DB4\u0DD0\u0DC4\u0DD0\u0DAF\u0DD2\u0DBD\u0DD2\u0DC0 \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DBA\u0DD2.`
  },
  {
    id: "sub-site-branch-hierarchy",
    suggestedTab: "site-stock",
    keywords: [
      "sub-site",
      "subsite",
      "sub site",
      "parent site",
      "parent branch",
      "regional branch",
      "sub branch",
      "3-tier",
      "three tier",
      "sub-site stock",
      "parent avl",
      "upstream return",
      "sub-site lock",
      "delete sub-site",
      "change parent",
      "damaged returns tab"
    ],
    phrases: [
      "sub site branch",
      "sub-site branch",
      "create sub-site",
      "parent site branch",
      "regional site branch",
      "sub site ekata",
      "sub-site ekak hadanne",
      "3-tier warehouse",
      "delete sub site",
      "cannot delete sub-site",
      "damaged returns tab"
    ],
    answerEn: () => `**How the 3-Tier Hierarchy, Sub-Site Stock/FOC Lock & Site "Damaged Returns" Tab Work:**

**1. Regional Branches, Nested Sub-Sites & Custody Lock:**
\u2022 In **Master Registrations -> Add Site Branches**, select **\u{1F3E2} Regional Site Branch** (under Central HQ) OR **\u21B3 Sub-Site Branch** (under a **Parent Regional Site Branch ***).
\u2022 **Sub-Site Stock & FOC Lock:** Once even a single stock dispatch, Client FOC allocation, team issue, usage, or return exists for a Sub-Site, **deleting that Sub-Site OR changing its Parent Regional Branch / Hierarchy Tier is strictly locked** so branch balances and Client FOC custody never get corrupted.
\u2022 Both Regional Site Branches and Sub-Site Branches support **Field Teams** normally inside their own tier.

**2. Supplying Stock to a Sub-Site Branch (2 Ways):**
\u2022 **Dedicated "Issue to Sub-Sites" Tab & Direct Redirect:** Open **Issue to Sub-Sites** right under **Site Branch Stock** (or click **Issue Stock to Sub-Site** inside Site Branch Stock to jump straight there with the Regional Branch pre-selected).
\u2022 **Parent-Routed Stock Requisition (RN):** Sub-Site requisitions automatically route to their **Parent Regional Site Branch** (showing live **Parent Avl:**) instead of Central HQ.

**3. Site Branch Stock "Damaged Returns" Tab & Upstream BRM Returns:**
\u2022 Inside **Site Branch Stock**, switch to the dedicated **Damaged Returns** tab to view all **Damaged / Scrap** items returned by Field Teams (and child Sub-Sites on Regional sites) quarantined separately from usable stock.
\u2022 Right inside the **Damaged Returns** tab (or in **Branch Returns**), click **Return Selected** / **Return All Damaged** to dispatch printable **BRM** vouchers upstream: **Sub-Sites** automatically return to their **Parent Regional Branch**, and **Regional Sites** return to **Central Main Warehouse (Damaged / Scrap Yard)**.`,
    answerSi: () => `**3-Tier \u0DC1\u0DCF\u0D9B\u0DCF \u0DC0\u0DCA\u200D\u0DBA\u0DD4\u0DC4\u0DBA, Sub-Site \u0D86\u0DBB\u0D9A\u0DCA\u0DC2\u0DAB Lock \u0D91\u0D9A \u0DC3\u0DC4 Site "Damaged Returns" \u0DA7\u0DD0\u0DB6\u0DCA \u0D91\u0D9A \u0D9A\u0DCA\u200D\u0DBB\u0DD2\u0DBA\u0DCF\u0DAD\u0DCA\u0DB8\u0D9A \u0DC0\u0DB1 \u0D86\u0D9A\u0DCF\u0DBB\u0DBA:**

**1. Regional & Sub-Site Branches \u0DC3\u0DC4 Sub-Site Stock/FOC Lock:**
\u2022 **Master Registrations -> Add Site Branches** \u0DC4\u0DD2 **\u{1F3E2} Regional Site Branch** \u0DC4\u0DDD **\u21B3 Sub-Site Branch (Parent Regional Site \u0D91\u0D9A\u0D9A\u0DCA \u0DBA\u0DA7\u0DAD\u0DDA)** \u0DC3\u0DCF\u0DAF\u0DCF\u0D9C\u0DAD \u0DC4\u0DD0\u0D9A.
\u2022 **Sub-Site Stock / FOC Lock:** Sub-Site \u0D91\u0D9A\u0D9A\u0DCA Register \u0D9A\u0DC5 \u0DB4\u0DC3\u0DD4 \u0D91\u0DBA\u0DA7 **\u0D91\u0D9A\u0DCA \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9\u0DBA\u0D9A\u0DCA \u0DC4\u0DDD Client FOC \u0DAD\u0DDC\u0D9C\u0DBA\u0D9A\u0DCA \u0DBD\u0DB6\u0DCF \u0DAF\u0DD3 \u0D87\u0DAD\u0DCA\u0DB1\u0DB8\u0DCA**, FOC \u0DC3\u0DC4 \u0DAD\u0DDC\u0D9C \u0D9C\u0DAB\u0DB1\u0DBA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DCA \u0D85\u0DC0\u0DD4\u0DBD\u0DCA \u0DC0\u0DD3\u0DB8 \u0DC0\u0DD0\u0DC5\u0DD0\u0D9A\u0DCA\u0DC0\u0DD3\u0DB8 \u0DC3\u0DB3\u0DC4\u0DCF **\u0D91\u0DB8 Sub-Site \u0D91\u0D9A Delete \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8 \u0DC4\u0DDD \u0DC0\u0DD9\u0DB1\u0DAD\u0DCA Parent Regional Branch \u0D91\u0D9A\u0D9A\u0DA7 \u0DB8\u0DCF\u0DBB\u0DD4 \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8 \u0DC3\u0DCA\u0DC0\u0DBA\u0D82\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA\u0DC0 Lock \u0D9A\u0DD9\u0DBB\u0DDA**.
\u2022 Regional \u0DC3\u0DC4 Sub-Site \u0DAF\u0DD9\u0D9A\u0DDA\u0DB8 \u0DC3\u0DCF\u0DB8\u0DCF\u0DB1\u0DCA\u200D\u0DBA \u0DB4\u0DBB\u0DD2\u0DAF\u0DD2 **Field Teams** \u0D9A\u0DCA\u200D\u0DBB\u0DD2\u0DBA\u0DCF\u0DAD\u0DCA\u0DB8\u0D9A \u0DC0\u0DDA.

**2. Sub-Site \u0D91\u0D9A\u0D9A\u0DA7 \u0DB6\u0DA9\u0DD4 \u0DB1\u0DD2\u0D9A\u0DD4\u0DAD\u0DCA \u0D9A\u0DBB\u0DB1 \u0D9A\u0DCA\u200D\u0DBB\u0DB8 2:**
\u2022 **\u0DC0\u0DD9\u0DB1\u0DB8 "Issue to Sub-Sites" \u0DA7\u0DD0\u0DB6\u0DCA \u0D91\u0D9A (\u0DC4\u0DDD Site Stock \u0DC3\u0DD2\u0DA7 "Issue Stock to Sub-Site" Redirect):** Parent Regional Site \u0DAD\u0DDC\u0D9C\u0DBA\u0DD9\u0DB1\u0DCA \u0D9A\u0DD9\u0DBD\u0DD2\u0DB1\u0DCA\u0DB8 Sub-Site \u0D91\u0D9A\u0DA7 \u0DB6\u0DA9\u0DD4 \u0DBA\u0DD0\u0DC0\u0DD3\u0DB8.
\u2022 **Parent-Routed Requisition (RN):** Sub-Site \u0D91\u0D9A\u0D9A\u0DCA \u0DAF\u0DB8\u0DB1 Stock Requisition \u0D89\u0DB6\u0DDA\u0DB8 \u0D91\u0DC4\u0DD2 **Parent Regional Branch** \u0DC0\u0DD9\u0DAD \u0DBA\u0DDC\u0DB8\u0DD4 \u0DC0\u0DDA (**Parent Avl:** \u0DC3\u0DB8\u0D9F).

**3. Site Branch Stock \u0DC4\u0DD2 "Damaged Returns" \u0DA7\u0DD0\u0DB6\u0DCA \u0D91\u0D9A \u0DC3\u0DC4 Upstream BRM Return:**
\u2022 **Site Branch Stock** \u0D87\u0DAD\u0DD4\u0DC5\u0DAD \u0D87\u0DAD\u0DD2 **Damaged Returns** \u0DA7\u0DD0\u0DB6\u0DCA \u0D91\u0D9A \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA Field Teams \u0DC3\u0DC4 Sub-Sites \u0DC0\u0DD9\u0DAD\u0DD2\u0DB1\u0DCA **Damaged / Scrap** \u0DBD\u0DD9\u0DC3 Return \u0DC0\u0DD6 \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9 \u0DC3\u0DCF\u0DB8\u0DCF\u0DB1\u0DCA\u200D\u0DBA \u0DAD\u0DDC\u0D9C\u0DBA\u0DD9\u0DB1\u0DCA \u0DC0\u0DD9\u0DB1\u0DCA\u0DC0 \u0DB6\u0DBD\u0DCF\u0D9C\u0DAD \u0DC4\u0DD0\u0D9A.
\u2022 \u0D91\u0DAD\u0DD0\u0DB1\u0DD2\u0DB1\u0DCA\u0DB8 **Return Selected** / **Return All Damaged** \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA Sub-Site \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9 \u0D91\u0DC4\u0DD2 **Parent Regional Branch** \u0DC0\u0DD9\u0DAD\u0DAD\u0DCA, Regional Site \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9 **Central Main Warehouse** \u0DC0\u0DD9\u0DAD\u0DAD\u0DCA **BRM** \u0DC0\u0DC0\u0DD4\u0DA0\u0DBB \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA \u0D9A\u0DD9\u0DBD\u0DD2\u0DB1\u0DCA\u0DB8 Return \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A.`
  },
  {
    id: "super-admin-first-name-accountability",
    suggestedTab: "manage-users",
    keywords: [
      "first name",
      "as super admin",
      "accountability",
      "super admin name",
      "full name",
      "20 site",
      "20 branches",
      "extra site",
      "$10",
      "10$",
      "pricing limit",
      "branch limit"
    ],
    phrases: [
      "super admin login",
      "first name verification",
      "as super admin",
      "20 site branches",
      "20 sites",
      "extra site",
      "admin password name",
      "admin login wenakota",
      "first name eka",
      "site 20"
    ],
    answerEn: () => `**Super Admin Personal Accountability Login (Mandatory Full Name + First-Name Verification) & Default 20 Site Branches Allowance:**

**1. Mandatory Super Admin Personal Full Name & First-Name Login Verification:**
\u2022 When registering a new company workspace, entering the Super Admin's real **Full Name** is **mandatory** (generic placeholders like "Admin" or "Super Admin" are blocked).
\u2022 Whenever logging into the workspace using the **Super Admin Password**, the person logging in enters their personal name \u2014 the system verifies their **First Name** against the registered Super Admin profile and stamps every Audit Trail entry and Voucher as **[Entered Name] (as Super Admin)** for 100% personal accountability.

**2. Default Allowance \u2014 Unlimited Users & Teams + 20 Site Branches + HQ (+$10/mo Extra Site):**
\u2022 Every workspace includes **Unlimited Users**, **Unlimited Field Teams**, **1 Central HQ Warehouse**, and **20 Regional / Sub-Site Branches** included by default.
\u2022 Need more than 20 sites? Extra Site Branches can be added anytime for just **+$10/month per extra site**.`,
    answerSi: () => `**Super Admin \u0DB4\u0DD4\u0DAF\u0DCA\u0D9C\u0DBD\u0DD2\u0D9A \u0DC0\u0D9C\u0D9A\u0DD3\u0DB8\u0DCA \u0DB4\u0DAF\u0DCA\u0DB0\u0DAD\u0DD2\u0DBA (Mandatory Full Name + First-Name Verification) \u0DC3\u0DC4 \u0DB8\u0DD6\u0DBD\u0DD2\u0D9A Site Branches 20 \u0DB4\u0DC4\u0DC3\u0DD4\u0D9A\u0DB8:**

**1. Super Admin \u0D85\u0DB1\u0DD2\u0DC0\u0DCF\u0DBB\u0DCA\u0DBA Full Name \u0DC3\u0DC4 Login \u0DC0\u0DD3\u0DB8\u0DDA\u0DAF\u0DD3 First Name \u0DB4\u0DBB\u0DD3\u0D9A\u0DCA\u0DC2\u0DCF\u0DC0:**
\u2022 \u0DB1\u0DC0 \u0D86\u0DBA\u0DAD\u0DB1 \u0D9C\u0DD2\u0DAB\u0DD4\u0DB8\u0D9A\u0DCA (Tenant Registry) \u0DC3\u0DD1\u0DAF\u0DD3\u0DB8\u0DDA\u0DAF\u0DD3 \u0DB4\u0DCA\u200D\u0DBB\u0DB0\u0DCF\u0DB1 Super Admin \u0DC4\u0DD2\u0DB8\u0DD2 \u0DB4\u0DD4\u0DAF\u0DCA\u0D9C\u0DBD\u0DBA\u0DCF\u0D9C\u0DDA \u0DC3\u0DD0\u0DB6\u0DD1 **Full Name** \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8 **\u0D85\u0DB1\u0DD2\u0DC0\u0DCF\u0DBB\u0DCA\u0DBA** \u0DC0\u0DDA ("Admin" / "Super Admin" \u0DC0\u0DD0\u0DB1\u0DD2 \u0DB4\u0DDC\u0DAF\u0DD4 \u0DB1\u0DB8\u0DCA \u0DB7\u0DCF\u0DBB \u0DB1\u0DDC\u0D9C\u0DB1\u0DD3).
\u2022 **Super Admin Password** \u0D9C\u0DC3\u0DCF \u0DBD\u0DDC\u0D9C\u0DCA \u0DC0\u0DB1 \u0DC3\u0DD1\u0DB8 \u0DC0\u0DD2\u0DA7\u0DB8 \u0DBD\u0DDC\u0D9C\u0DCA \u0DC0\u0DB1 \u0DB4\u0DD4\u0DAF\u0DCA\u0D9C\u0DBD\u0DBA\u0DCF\u0D9C\u0DDA \u0DB1\u0DB8\u0DDA **First Name** \u0D91\u0D9A \u0DB1\u0DD2\u0DC0\u0DD0\u0DBB\u0DAF\u0DD2\u0DC0 \u0D9C\u0DD0\u0DC5\u0DB4\u0DDA\u0DAF\u0DD0\u0DBA\u0DD2 \u0DB4\u0DAF\u0DCA\u0DB0\u0DAD\u0DD2\u0DBA \u0DB4\u0DBB\u0DD3\u0D9A\u0DCA\u0DC2\u0DCF \u0D9A\u0DBB\u0DB1 \u0D85\u0DAD\u0DBB, Audit Trail \u0DC3\u0DC4 \u0DC0\u0DC0\u0DD4\u0DA0\u0DBB\u0DCA\u0DC0\u0DBD **[\u0DB1\u0DB8] (as Super Admin)** \u0DBD\u0DD9\u0DC3 \u0DB4\u0DD0\u0DC4\u0DD0\u0DAF\u0DD2\u0DBD\u0DD2\u0DC0 \u0DC3\u0DA7\u0DC4\u0DB1\u0DCA \u0DC0\u0DDA.

**2. \u0DB8\u0DD6\u0DBD\u0DD2\u0D9A \u0DB4\u0DD0\u0D9A\u0DDA\u0DA2\u0DBA\u0DDA \u0DB0\u0DCF\u0DBB\u0DD2\u0DAD\u0DCF\u0DC0 \u2014 Unlimited Users & Teams + Site Branches 20 + HQ (+$10/mo Extra Site):**
\u2022 \u0DC3\u0DD1\u0DB8 \u0D86\u0DBA\u0DAD\u0DB1\u0DBA\u0D9A\u0DA7\u0DB8 **Unlimited Users**, **Unlimited Field Teams**, **1 Central HQ** \u0DC3\u0DC4 **Site Branches 20\u0D9A\u0DCA** \u0DB8\u0DD6\u0DBD\u0DD2\u0D9A \u0DB4\u0DD0\u0D9A\u0DDA\u0DA2\u0DBA\u0DA7\u0DB8 \u0DB1\u0DDC\u0DB8\u0DD2\u0DBD\u0DDA \u0DBD\u0DD0\u0DB6\u0DDA.
\u2022 \u0DC1\u0DCF\u0D9B\u0DCF 20\u0D9A\u0DA7 \u0DC0\u0DA9\u0DCF \u0D85\u0DC0\u0DC1\u0DCA\u200D\u0DBA \u0DB1\u0DB8\u0DCA \u0D85\u0DB8\u0DAD\u0DBB \u0D91\u0D9A\u0DCA Site Branch \u0D91\u0D9A\u0D9A\u0DA7 \u0DB8\u0DC3\u0D9A\u0DA7 **$10** \u0DB6\u0DD0\u0D9C\u0DD2\u0DB1\u0DCA \u0D95\u0DB1\u0DD1\u0DB8 \u0D9C\u0DAB\u0DB1\u0D9A\u0DCA \u0D91\u0D9A\u0DCA \u0D9A\u0DBB\u0D9C\u0DAD \u0DC4\u0DD0\u0D9A.`
  },
  {
    id: "telecom-new-connection-nc-workflow",
    suggestedTab: "projects",
    keywords: [
      "new connection",
      "telecom new connection",
      "nc",
      "ftth",
      "ont",
      "ont serial",
      "exchange area",
      "nc number",
      "nc line",
      "lock team",
      "team lock",
      "restore telecom",
      "water project",
      "electric project",
      "electrical",
      "solar project",
      "solar pv",
      "add field",
      "custom field",
      "international"
    ],
    phrases: [
      "telecom new connection",
      "new connection",
      "water project",
      "electric project",
      "solar project",
      "add field",
      "international section templates",
      "nc line",
      "nc number",
      "ont serial",
      "register new connection",
      "select nc line",
      "confirm & lock team",
      "restore telecom new connection",
      "new connection section",
      "nc section"
    ],
    answerEn: () => `**How International Industry Section Templates (Telecom, Water, Electric, Solar), "Main Project -> Under New Connections" & Section-Filtered FOC Work:**

**1. Ready-to-Load International Section Templates & "+ Add Field":**
In **Project & New Section Registry -> New Section Registry & Material Templates**, load presets for **Telecom New Connection (ITU-T G.984)**, **Water Supply (ISO 4064)**, **Electrical Power (IEC 60364)**, **Solar PV (IEC 62446)**, or **Standard EPC**, and add unlimited custom technical fields via **+ Add Field**.

**2. Main Project -> Under New Connections (All 4 Utility Sections) & Section-Filtered FOC:**
\u2022 In Telecom, Water, Electrical, and Solar sections, you can register a **Standalone New Connection**, an umbrella **\u{1F3E2} Main Project (For New Connections)** (for bulk Client FOC), or a connection **\u21B3 Under Main Project (New Connection)**.
\u2022 In **Material Usage / Daily Progress Entry**, FOC Main Project dropdowns **ONLY appear if Client FOC stock actually exists for that specific active section** (e.g., Telecom NC only shows Telecom NC FOC Main Projects; normal Company Stock remains completely clutter-free).

**3. Daily Progress Entry (Simple 1, 2, 3 Steps with Team & Area Lock):**
\u2022 **Step 1 \u2014 Team & Area Selection (Locked Until Refresh):** Pick Site Branch, Field Team, and Working Area and click **Confirm & Lock Team / Area**.
\u2022 **Step 2 \u2014 Select Connection or "+ Register New Connection":** Pick an existing line or register a new connection right inside Step 2.
\u2022 **Step 3 \u2014 Enter Material Usage:** Log **Qty Used** + **Wastage Qty** (automatically deducts from Parent Main Project FOC balance when linked).`,
    answerSi: () => `**International Section Templates (Telecom, Water, Electric, Solar), "Main Project -> Under New Connections" \u0DC3\u0DC4 Section-Filtered FOC:**

**1. International Templates \u0DC3\u0DC4 "+ Add Field":**
**Project & New Section Registry -> New Section Registry & Material Templates** \u0DAD\u0DD4\u0DC5 **Telecom New Connection**, **Water Project**, **Electrical Power**, \u0DC3\u0DC4 **Solar PV** Templates \u0D91\u0D9A \u0D9A\u0DCA\u0DBD\u0DD2\u0D9A\u0DCA \u0D91\u0D9A\u0DD9\u0DB1\u0DCA Load \u0D9A\u0DBB **"+ Add Field"** \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA \u0D85\u0DBD\u0DD4\u0DAD\u0DCA Fields \u0D91\u0D9A\u0DAD\u0DD4 \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A.

**2. \u0DC3\u0DD2\u0DBA\u0DBD\u0DD4\u0DB8 New Connection Section 4 \u0DC3\u0DB3\u0DC4\u0DCF "Main Project -> Under New Connections" \u0DC3\u0DC4 FOC Filter \u0DC0\u0DD3\u0DB8:**
\u2022 Telecom, Water, Electrical, \u0DC3\u0DC4 Solar \u0DBA\u0DB1 \u0D95\u0DB1\u0DD1\u0DB8 New Connection Section \u0D91\u0D9A\u0D9A **Standalone New Connection**, **\u{1F3E2} Main Project (For New Connections)**, \u0DC4\u0DDD **\u21B3 Under Main Project (New Connection)** \u0DBD\u0DD9\u0DC3 Register \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A.
\u2022 **Material Usage / Daily Progress Entry** \u0DC4\u0DD2\u0DAF\u0DD3 Client FOC \u0DAD\u0DDC\u0D9C \u0DBD\u0DD0\u0DB6\u0DD3 \u0D87\u0DAD\u0DD2 **\u0D91\u0DB8 \u0D85\u0DAF\u0DCF\u0DC5 Section \u0D91\u0D9A\u0DDA Main Projects \u0DB4\u0DB8\u0DAB\u0D9A\u0DCA** Dropdown \u0D91\u0D9A\u0DA7 Filter \u0DC0\u0DD3 \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DBA\u0DD2 (Company Stock \u0DB4\u0DB8\u0DAB\u0D9A\u0DCA \u0DB1\u0DB8\u0DCA \u0D85\u0DB1\u0DC0\u0DC1\u0DCA\u200D\u0DBA FOC Options \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DB1\u0DCA\u0DB1\u0DDA \u0DB1\u0DD0\u0DAD).

**3. Daily Progress Enter \u0D9A\u0DBB\u0DB1 \u0DB4\u0DD2\u0DBA\u0DC0\u0DBB 1, 2, 3:**
\u2022 **\u0DB4\u0DD2\u0DBA\u0DC0\u0DBB 1:** Field Team \u0DC3\u0DC4 Area \u0D91\u0D9A \u0DAD\u0DDD\u0DBB\u0DCF Confirm \u0D9A\u0DC5 \u0DB4\u0DC3\u0DD4 Page \u0D91\u0D9A Refresh \u0D9A\u0DBB\u0DB1\u0D9A\u0DB8\u0DCA Lock \u0DC0\u0DD3 \u0DB4\u0DC0\u0DAD\u0DD3.
\u2022 **\u0DB4\u0DD2\u0DBA\u0DC0\u0DBB 2:** Connection \u0D91\u0D9A Select \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1 \u0DC4\u0DDD **"+ Register New Connection"** \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA \u0D85\u0DBD\u0DD4\u0DAD\u0DCA Connection \u0D91\u0D9A\u0D9A\u0DCA \u0D91\u0DAD\u0DD0\u0DB1\u0DB8 Register \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1.
\u2022 **\u0DB4\u0DD2\u0DBA\u0DC0\u0DBB 3:** **Qty Used** \u0DC3\u0DC4 **Wastage Qty** \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DBB Submit \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1 (Main Project \u0D91\u0D9A\u0DA7 \u0D85\u0DAF\u0DCF\u0DC5 \u0DB1\u0DB8\u0DCA FOC \u0DAD\u0DDC\u0D9C\u0DBA\u0DD9\u0DB1\u0DCA \u0D89\u0DB6\u0DDA\u0DB8 \u0D85\u0DA9\u0DD4 \u0DC0\u0DDA).`
  },
  {
    id: "field-team-site-transfer-and-site-separated-stock",
    suggestedTab: "team-stock",
    keywords: [
      "team transfer",
      "transfer team",
      "temporary assigned",
      "permanent",
      "ref:",
      "previous site",
      "stock to return",
      "assigned sites",
      "team history",
      "site transfer",
      "team name lock",
      "rename team",
      "delete team",
      "maru",
      "hitapu site",
      "bara nodipu"
    ],
    phrases: [
      "transfer team",
      "team transfer",
      "temporary assigned to",
      "stock to return",
      "team inhand stock",
      "team in-hand stock",
      "promote to permanent",
      "assigned sites history",
      "transfer karapu team",
      "hitapu site ekata",
      "bara nodipu badu",
      "team eka wena site ekakata",
      "team name wenas"
    ],
    answerEn: () => `**Field Team Governance (View-Only Except Main Admin), Own-Site Transfer Responsibility, Site-Separated In-Hand Stock & Team Name Lock:**

**1. Teams Access Control \u2014 View-Only for Non-Main-Admin & Own-Site Transfer Only:**
\u2022 Only **Main Admin (Super Admin)** can create, edit, rename, or delete Field Teams. All other roles view the **Field Teams** registry in **View-Only** mode.
\u2022 Site Officers can execute **Team Transfers** (**Transfer** / **Return** / **Confirm Permanent**) **ONLY** for teams stationed at their **own assigned site(s)**, and every transfer stamps the acting officer's **Name, Role & Site** inside **Team History** for full accountability.

**2. Transferring a Field Team ("Temporary Assigned to - [New Site]" -> Permanent "Ref:"):**
\u2022 In **Master Registrations -> Field Teams** or **Team In-Hand Stock**, click **Transfer / Site History** on an eligible team.
\u2022 Transfers begin as **"Temporary Assigned to - [New Site Name]"** and promote to **Permanent "[Team Name] (Ref: [Previous Site Name])"** once old-site stock clears (or via **Confirm Permanent** when zero stock is held).

**3. Site-Separated Team In-Hand Stock ("Stock to Return - [Previous Site Name]") & Name Lock:**
\u2022 Unreturned stock from a previous site stays separated under **"Stock to Return - [Previous Site Name]"** (never summed with current-site stock) and cannot be used on the new site. Once a team receives stock, its **Team Name** locks against renaming.`,
    answerSi: () => `**Field Team View-Only \u0DB4\u0DCF\u0DBD\u0DB1\u0DBA, \u0DC3\u0DCA\u0DC0\u0D9A\u0DD3\u0DBA Site Transfer \u0DC0\u0D9C\u0D9A\u0DD3\u0DB8, Site \u0D85\u0DB1\u0DD4\u0DC0 \u0DC0\u0DD9\u0DB1\u0DCA \u0D9A\u0DC5 Team In-Hand Stock \u0DC3\u0DC4 Team Name Lock:**

**1. Main Admin \u0DC4\u0DD0\u0DBB \u0D85\u0DB1\u0DD2\u0DAD\u0DCA Users \u0DBD\u0DA7 Teams View-Only \u0DC3\u0DC4 \u0DC3\u0DCA\u0DC0\u0D9A\u0DD3\u0DBA Site Transfer \u0DB4\u0DB8\u0DAB\u0D9A\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8:**
\u2022 \u0D85\u0DBD\u0DD4\u0DAD\u0DCA Teams \u0DC3\u0DD1\u0DAF\u0DD3\u0DB8, \u0DB1\u0DB8\u0DCA \u0DC0\u0DD9\u0DB1\u0DC3\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8 \u0DC4\u0DDD Delete \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8 \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A\u0DCA\u0D9A\u0DDA **Main Admin** \u0DC4\u0DA7 \u0DB4\u0DB8\u0DAB\u0DD2; \u0D85\u0DB1\u0DD9\u0D9A\u0DD4\u0DAD\u0DCA \u0DC3\u0DD2\u0DBA\u0DBD\u0DD4\u0DB8 Users \u0DBD\u0DA7 Teams **View-Only** \u0DC0\u0DDA.
\u2022 Site \u0DB1\u0DD2\u0DBD\u0DB0\u0DCF\u0DBB\u0DD3\u0DB1\u0DCA\u0DA7 \u0DAD\u0DB8\u0DB1\u0DCA\u0DA7 \u0D85\u0DAF\u0DCF\u0DC5 Site \u0D91\u0D9A\u0DDA \u0DC3\u0DD2\u0DA7\u0DD2\u0DB1 Teams \u0DC3\u0DB3\u0DC4\u0DCF \u0DB4\u0DB8\u0DAB\u0D9A\u0DCA **Team Transfer / Return / Confirm Permanent** \u0DC3\u0DD2\u0DAF\u0DD4 \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A\u0DD2 \u0D85\u0DAD\u0DBB **Transfer \u0D91\u0D9A \u0D9A\u0DC5 \u0DB1\u0DD2\u0DBD\u0DB0\u0DCF\u0DBB\u0DD2\u0DBA\u0DCF \u0D9A\u0DC0\u0DD4\u0DAF** (\u0DB1\u0DB8, \u0DAD\u0DB1\u0DAD\u0DD4\u0DBB \u0DC4\u0DCF Site \u0DC0\u0D9C\u0D9A\u0DD3\u0DB8) **Team History** \u0DC4\u0DD2 \u0DB4\u0DD0\u0DC4\u0DD0\u0DAF\u0DD2\u0DBD\u0DD2\u0DC0 \u0DC3\u0DA7\u0DC4\u0DB1\u0DCA \u0DC0\u0DDA.

**2. Team Transfer \u0D9A\u0DCA\u200D\u0DBB\u0DD2\u0DBA\u0DCF\u0DC0\u0DBD\u0DD2\u0DBA ("Temporary Assigned to - [New Site]" -> Permanent "Ref:"):**
\u2022 \u0DB8\u0DCF\u0DBB\u0DD4 \u0D9A\u0DC5 \u0DB4\u0DC3\u0DD4 \u0DB8\u0DD4\u0DBD\u0DD2\u0DB1\u0DCA\u0DB8 **"Temporary Assigned to - [New Site Name]"** \u0DBD\u0DD9\u0DC3 \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DB1 \u0D85\u0DAD\u0DBB \u0DB4\u0DBB\u0DAB Site \u0D91\u0D9A\u0DDA \u0DB6\u0DA9\u0DD4 Clear \u0DC0\u0DD6 \u0DB4\u0DC3\u0DD4 (\u0DC4\u0DDD Confirm Permanent \u0D9A\u0DC5 \u0DB4\u0DC3\u0DD4) **"[Team Name] (Ref: [Previous Site Name])"** \u0DB6\u0DC0\u0DA7 \u0DB4\u0DAD\u0DCA \u0DC0\u0DDA.

**3. Site \u0D85\u0DB1\u0DD4\u0DC0 \u0DC0\u0DD9\u0DB1\u0DCA \u0D9A\u0DC5 Team In-Hand Stock \u0DC3\u0DC4 Team Name Lock:**
\u2022 \u0D9A\u0DBD\u0DD2\u0DB1\u0DCA Site \u0D91\u0D9A\u0DDA \u0DB7\u0DCF\u0DBB \u0DB1\u0DDC\u0DAF\u0DD4\u0DB1\u0DCA \u0DB6\u0DA9\u0DD4 **"Stock to Return - [\u0DB4\u0DBB\u0DAB Site \u0DB1\u0DB8]"** \u0DBA\u0DA7\u0DAD\u0DDA \u0DC0\u0DD9\u0DB1\u0DB8 \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DBA\u0DD2 (\u0D85\u0DBD\u0DD4\u0DAD\u0DCA Site \u0D91\u0D9A\u0DDA \u0DB6\u0DA9\u0DD4 \u0DC3\u0DB8\u0D9F \u0D91\u0D9A\u0DAD\u0DD4 \u0DB1\u0DDC\u0DC0\u0DDA). \u0DB6\u0DA9\u0DD4 \u0DBD\u0DB6\u0DCF\u0D9C\u0DAD\u0DCA \u0DB4\u0DC3\u0DD4 **Team Name** \u0D91\u0D9A Lock \u0DC0\u0DDA.`
  },
  {
    id: "team-project-section-isolation",
    suggestedTab: "teams",
    keywords: [
      "project section",
      "team section",
      "assign project section",
      "alex nc",
      "alex civil",
      "civil team",
      "cable team",
      "nc team",
      "section locked",
      "change section",
      "switch section",
      "section maru",
      "team maru",
      "badu balance",
      "in-hand balance",
      "0 balance"
    ],
    phrases: [
      "team project section",
      "assign project section",
      "same team different section",
      "change team section",
      "section locked",
      "alex nc team 1",
      "alex civil team 1",
      "ekama team eka",
      "team eke section",
      "section maru karanna",
      "team pennanne naththe",
      "executing field team"
    ],
    answerEn: () => `**Mandatory Team Project Section Assignment, Separate Multi-Section Naming & 0-Balance Section Change Lock:**

**1. Mandatory Project Section When Registering Teams:**
\u2022 In **Master Registrations -> Field Teams**, choosing an **Assigned Project Section / Department *** (e.g., New Connection, Cable, Civil, Water, Electrical, Solar) is **mandatory** for every new or edited Field Team.
\u2022 Each team displays its **[CODE] Section Name** badge in Master Registrations and **Branch Staff & Teams** (any legacy team without one shows an **Assign Project Section** alert button).

**2. Deploying the Same Crew Across Multiple Sections (Separate Team Names):**
\u2022 If the same crew needs to work across different sections, register a separate team profile under each section with section-specific names \u2014 e.g., **\`Alex NC Team 1\`** under *New Connection* and **\`Alex Civil Team 1\`** under *Civil*.

**3. 0 In-Hand Stock Rule to Change a Team's Section ("Section Locked"):**
\u2022 An existing team's **Project Section cannot be changed** while it holds any unconsumed or unreturned In-Hand Stock (**> 0 units**).
\u2022 Balance all In-Hand Stock to **0** first via **Material Usage** or **Team Returns**, and the section selector unlocks automatically!

**4. Strict Section-Filtered Team Dropdown in Material Usage:**
\u2022 Inside **Material Usage / Daily Progress Entry**, selecting any Project Section strictly filters **Executing Field Team *** to show **ONLY** teams registered under that section \u2014 completely eliminating accidental NC/Cable/Civil team mix-ups.`,
    answerSi: () => `**Team \u0DBD\u0DD2\u0DBA\u0DCF\u0DB4\u0DAF\u0DD2\u0D82\u0DA0\u0DD2\u0DBA\u0DDA\u0DAF\u0DD3 Project Section \u0D85\u0DB1\u0DD2\u0DC0\u0DCF\u0DBB\u0DCA\u0DBA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8, \u0DC0\u0DD9\u0DB1\u0DB8 \u0DB1\u0DB8\u0DCA \u0DB7\u0DCF\u0DC0\u0DD2\u0DAD\u0DBA \u0DC3\u0DC4 Section \u0DB8\u0DCF\u0DBB\u0DD4 \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DDA 0 Balance \u0DB1\u0DD3\u0DAD\u0DD2\u0DBA:**

**1. Team Register \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DDA\u0DAF\u0DD3 \u0D85\u0DB1\u0DD2\u0DC0\u0DCF\u0DBB\u0DCA\u0DBA Project Section \u0D91\u0D9A:**
\u2022 **Master Registrations -> Field Teams** \u0DC4\u0DD2 \u0DC3\u0DD1\u0DB8 Team \u0D91\u0D9A\u0D9A\u0DCA\u0DB8 Register \u0DC4\u0DDD Edit \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DDA\u0DAF\u0DD3 \u0D91\u0DB8 Team \u0D91\u0D9A\u0DA7 \u0D85\u0DAF\u0DCF\u0DC5 **Assigned Project Section / Department *** (\u0D8B\u0DAF\u0DCF: New Connection, Cable, Civil) \u0DAD\u0DDA\u0DBB\u0DD3\u0DB8 **\u0D85\u0DB1\u0DD2\u0DC0\u0DCF\u0DBB\u0DCA\u0DBA** \u0DC0\u0DDA.
\u2022 Section \u0D91\u0D9A\u0D9A\u0DCA \u0DB1\u0DDC\u0DB8\u0DD0\u0DAD\u0DD2 \u0DB4\u0DD0\u0DBB\u0DAB\u0DD2 Teams \u0DB8\u0DAD **"Assign Project Section"** \u0DB6\u0DA7\u0DB1\u0DCA \u0D91\u0D9A \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DBA\u0DD2.

**2. \u0D91\u0D9A\u0DB8 \u0D9A\u0DAB\u0DCA\u0DA9\u0DCF\u0DBA\u0DB8 \u0DC0\u0DD9\u0DB1\u0DAD\u0DCA Section \u0DC0\u0DBD \u0DC0\u0DD0\u0DA9\u0DA7 \u0DBA\u0DD0\u0DC0\u0DD3\u0DB8:**
\u2022 \u0D91\u0D9A\u0DB8 \u0D9A\u0DAB\u0DCA\u0DA9\u0DCF\u0DBA\u0DB8 Section \u0D9A\u0DD2\u0DC4\u0DD2\u0DB4\u0DBA\u0D9A \u0DC0\u0DD0\u0DA9\u0DA7 \u0DBA\u0DD0\u0DC0\u0DD3\u0DB8\u0DA7 \u0D85\u0DC0\u0DC1\u0DCA\u200D\u0DBA \u0DB1\u0DB8\u0DCA \u0D85\u0DBD\u0DD4\u0DAD\u0DCA Team \u0DB1\u0DB8\u0D9A\u0DD2\u0DB1\u0DCA \u0D85\u0DAF\u0DCF\u0DC5 Section \u0D91\u0D9A \u0DBA\u0DA7\u0DAD\u0DDA \u0DC0\u0DD9\u0DB1\u0DB8 Register \u0D9A\u0DC5 \u0DBA\u0DD4\u0DAD\u0DD4\u0DBA \u2014 \u0D8B\u0DAF\u0DCF\u0DC4\u0DBB\u0DAB\u0DBA\u0D9A\u0DCA \u0DBD\u0DD9\u0DC3 **\`Alex NC Team 1\`** (*New Connection* \u0DBA\u0DA7\u0DAD\u0DDA) \u0DC3\u0DC4 **\`Alex Civil Team 1\`** (*Civil* \u0DBA\u0DA7\u0DAD\u0DDA).

**3. \u0DC0\u0DD0\u0DA9 \u0D9A\u0DBB\u0DB1 Team \u0D91\u0D9A\u0D9A Section \u0DB8\u0DCF\u0DBB\u0DD4 \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DDA \u0DB1\u0DD3\u0DAD\u0DD2\u0DBA (Section Locked):**
\u2022 \u0DAF\u0DD0\u0DB1\u0DA7 \u0DC0\u0DD0\u0DA9 \u0D9A\u0DBB\u0DB1 Team \u0D91\u0D9A\u0D9A\u0DCA \u0D85\u0DAD\u0DDA \u0DB6\u0DA9\u0DD4 (**In-Hand Stock > 0**) \u0DAD\u0DD2\u0DB6\u0DDA \u0DB1\u0DB8\u0DCA \u0D91\u0DB8 Team \u0D91\u0D9A\u0DDA Project Section \u0D91\u0D9A **\u0DC0\u0DD9\u0DB1\u0DC3\u0DCA \u0D9A\u0DC5 \u0DB1\u0DDC\u0DC4\u0DD0\u0D9A**.
\u2022 \u0D9A\u0DBD\u0DD2\u0DB1\u0DCA Section \u0D91\u0D9A\u0DDA \u0DB6\u0DA9\u0DD4 **Material Usage** \u0DC4\u0DDD **Team Returns** \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA **0 \u0DAF\u0D9A\u0DCA\u0DC0\u0DCF Balance \u0D9A\u0DC5 \u0DB4\u0DC3\u0DD4\u0DC0 \u0DB4\u0DB8\u0DAB\u0D9A\u0DCA** Section \u0DB8\u0DCF\u0DBB\u0DD4 \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8 Unlock \u0DC0\u0DDA!

**4. Material Usage \u0DC4\u0DD2 Teams Filter \u0DC0\u0DD3\u0DB8:**
\u2022 **Material Usage / Daily Progress Entry** \u0DC4\u0DD2 \u0D85\u0DAF\u0DCF\u0DC5 Project Section \u0D91\u0D9A Select \u0D9A\u0DC5 \u0DC0\u0DD2\u0DA7 **Executing Field Team *** \u0DAD\u0DD4\u0DC5 \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DB1\u0DCA\u0DB1\u0DDA **\u0D91\u0DB8 Section \u0D91\u0D9A \u0DBA\u0DA7\u0DAD\u0DDA Register \u0DC0\u0DD6 Teams \u0DB4\u0DB8\u0DAB\u0DD2** (NC, Cable, Civil \u0D9A\u0DAB\u0DCA\u0DA9\u0DCF\u0DBA\u0DB8\u0DCA \u0D9A\u0DD2\u0DC3\u0DD2\u0DC0\u0DD2\u0DA7\u0DD9\u0D9A \u0DB8\u0DCF\u0DBB\u0DD4 \u0DB1\u0DDC\u0DC0\u0DDA).`
  },
  {
    id: "item-lifecycle-traceability-summary",
    suggestedTab: "main-stock",
    keywords: [
      "item summary",
      "lifecycle",
      "traceability",
      "forward summary",
      "central stock summary",
      "in hand summary",
      "bedila giye",
      "kocharak"
    ],
    phrases: [
      "item lifecycle",
      "traceability summary",
      "forward summary",
      "select item summary",
      "item ekak select",
      "central stock eke item",
      "site branch stock eken item"
    ],
    answerEn: () => `**Theme-Synced Adaptive 3-Tier Item Lifecycle & Forward Traceability Summaries:**

**1. Central Stock Item Summary \u2014 Synchronized Frosted Glass UI:**
\u2022 Open **Main Central Stock** and click **Summary** (or any item row) to expand its frosted glass lifecycle panel styled automatically to your active **Glass Tone** theme:
  - **With Sub-Sites:** **1. Main Central -> 2. Regional -> 3. Sub-Site -> 4. Team -> 5. Usage & Waste -> 6. Total Balance**.
  - **Without Sub-Sites:** **1. Main -> 2. Regional -> 3. Team -> 4. Usage & Waste -> 5. Total Balance**.
\u2022 **Muted Gray Zero Wastage:** Across Sub-Project Distribution, Team Breakdown, Usage Vouchers, and Reconciliation tables, **\`0\` Wastage / Scrap** stays calm muted gray so only real wastage (**\`> 0\`**) highlights in red.
\u2022 Includes single-line row buttons (**Summary** / **Hide Trace** / **+ Inbound**), segmented step filter tabs, **Print with Image**, **Off Digital Signature**, **Print A4 Item Report**, and **Download PDF**.

**2. Site Branch Stock \u2014 Color-Matched SELECT SITE Clusters & Forward Summary:**
\u2022 Inside **Site Branch Stock**, Regional yards connect to their child Sub-Sites via **color-matched multi-chevron gradient flow arrows** (both horizontal and vertical).
\u2022 Clicking any item opens its branch-forward trace (HQ/Parent receipts -> Sub-Site dispatch -> Field Teams -> Usage & Wastage -> Site & Team In-Hand).`,
    answerSi: () => `**Theme-Synced Item Summary (3-Tier Flow), \u0D85\u0DC5\u0DD4 \u0DB4\u0DD0\u0DC4\u0DD0\u0DAD\u0DD2 0 Wastage \u0DC3\u0DC4 Printable A4/PDF:**

**1. Central Stock Item Summary \u2014 \u0DB1\u0DC0\u0DD3\u0DB1 Theme-Synced Frosted \u0DB4\u0DD9\u0DB1\u0DD4\u0DB8:**
\u2022 **"Main Central Stock"** \u0DC4\u0DD2 \u0D95\u0DB1\u0DD1\u0DB8 Item \u0DB4\u0DDA\u0DC5\u0DD2\u0DBA\u0D9A\u0DCA \u0DC4\u0DDD **"Summary"** \u0D9A\u0DCA\u0DBD\u0DD2\u0D9A\u0DCA \u0D9A\u0DC5 \u0DC0\u0DD2\u0DA7 \u0D94\u0DB6 \u0DAD\u0DDD\u0DBB\u0DCF\u0D9C\u0DAD\u0DCA **Glass Tone Theme** \u0D91\u0D9A\u0DA7\u0DB8 \u0D9C\u0DD0\u0DC5\u0DB4\u0DD9\u0DB1 frosted glass \u0DB4\u0DD0\u0DB1\u0DBD\u0DBA\u0D9A\u0DCA \u0DC0\u0DD2\u0DC0\u0DD8\u0DAD \u0DC0\u0DDA:
  - **Sub-Sites \u0D87\u0DAD\u0DCA\u0DB1\u0DB8\u0DCA:** **1. Main Central -> 2. Regional -> 3. Sub-Site -> 4. Team -> 5. Usage & Waste -> 6. Total Balance**.
  - **Sub-Site \u0DB1\u0DDC\u0DB8\u0DD0\u0DAD\u0DD2 \u0DB1\u0DB8\u0DCA:** **1. Main -> 2. Regional -> 3. Team -> 4. Usage & Waste -> 5. Total Balance**.
\u2022 **0 Wastage \u0D85\u0DC5\u0DD4 (Gray) \u0DB4\u0DD0\u0DC4\u0DD0\u0DBA\u0DD9\u0DB1\u0DCA:** Sub-Project Distribution, Team Breakdown, Usage Vouchers \u0DC3\u0DC4 Reconciliation \u0DC0\u0DBD Wastage/Scrap \u0D85\u0D9C\u0DBA **\`0\`** \u0DB1\u0DB8\u0DCA \u0D85\u0DC5\u0DD4 \u0DB4\u0DD0\u0DC4\u0DD0\u0DBA\u0DD9\u0DB1\u0DCA \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DB1 \u0D85\u0DAD\u0DBB **\`0\` \u0DA7 \u0DC0\u0DD0\u0DA9\u0DD2** \u0D85\u0D9C\u0DBA\u0DB1\u0DCA \u0DB4\u0DB8\u0DAB\u0D9A\u0DCA \u0DBB\u0DAD\u0DD4 \u0DB4\u0DD0\u0DC4\u0DD0\u0DBA\u0DD9\u0DB1\u0DCA highlight \u0DC0\u0DDA.
\u2022 **Print A4 Item Report** \u0DC3\u0DC4 **Download PDF** \u0DB4\u0DC4\u0DC3\u0DD4\u0D9A\u0DB8\u0DCA\u0DAF \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA\u0DBA.

**2. Site Branch Stock \u2014 Multi-Chevron SELECT SITE Arrows \u0DC3\u0DC4 Forward Summary:**
\u2022 **SELECT SITE** \u0DAD\u0DD4\u0DC5 Regional \u0DC3\u0DC4 Sub-Sites \u0D92 \u0D92 cluster \u0DB4\u0DCF\u0DA7\u0DA7 \u0D9C\u0DD0\u0DC5\u0DB4\u0DD9\u0DB1 **Multi-Chevron Gradient Arrows** \u0DC0\u0DBD\u0DD2\u0DB1\u0DCA \u0DC3\u0DB8\u0DCA\u0DB6\u0DB1\u0DCA\u0DB0 \u0D9A\u0DBB \u0D87\u0DAD.`
  },
  {
    id: "project-sections-and-templates",
    suggestedTab: "projects",
    keywords: [
      "section",
      "sections",
      "template",
      "templates",
      "bom",
      "new section",
      "section registry",
      "project type",
      "suggested qty",
      "default material",
      "water",
      "electric",
      "solar",
      "add field",
      "11",
      "joinery",
      "ceiling",
      "landscaping",
      "aluminum",
      "hvac",
      "cctv",
      "civil"
    ],
    phrases: [
      "new section registry",
      "project section",
      "project sections",
      "material template",
      "material templates",
      "bom template",
      "create new section",
      "create section",
      "configure material template",
      "11 contracting",
      "11 trade",
      "11 industries",
      "11 industry",
      "section hadala",
      "sections hadala",
      "template hadana",
      "templates hadana",
      "aluth project section",
      "add field"
    ],
    answerEn: (ctx) => `**How to Create Project Sections Across All 11 Contracting Industries, Add Custom Fields ("+ Add Field") & Configure Material Templates (BOM):**

**Part 1 \u2014 Create a Project Section Across 11 Ready-Made Contracting Industries:**
1. Open **Project & New Section Registry -> New Section Registry & Material Templates** tab and click any uniform template card across **all 11 contracting industries** (or **+ Create New Section / Load Template**):
   \u2022 **Utility & Energy (4):** Telecom New Connection, Water Supply, Electrical Power, Solar PV & Renewable Energy
   \u2022 **Specialty Contracting & Civil (7):** Pantry Cupboards & Joinery, Ceiling Installation, Landscaping & Irrigation, Aluminum & Glazing, HVAC & Refrigeration, CCTV/Security/Fire, Civil, Road & Municipal
2. Loading any card auto-populates Section Name, Code, Theme Color, 6 Core Field Labels & International Technical Fields. Add unlimited custom fields via **+ Add Field**.

**Part 2 \u2014 Configure a Default Material Template (BOM) for that Section:**
1. Click **Configure Material Template** on your section card, pick standard items + optional **Suggested Qty**, and click **Save Material Template**.${ctx.activeProjectSectionsCount ? `

\u{1F4CC} *Current Workspace Status:* **${ctx.activeProjectSectionsCount} project section(s)** configured${ctx.projectSectionNames && ctx.projectSectionNames.length > 0 ? ` (${ctx.projectSectionNames.slice(0, 5).join(", ")})` : ""}.` : ""}`,
    answerSi: (ctx) => `**\u0D9A\u0DBB\u0DCA\u0DB8\u0DCF\u0DB1\u0DCA\u0DAD 11\u0DB8 \u0DC3\u0DB3\u0DC4\u0DCF Uniform Section Templates, "+ Add Field" \u0DC3\u0DC4 Material Template (BOM) \u0DC3\u0D9A\u0DC3\u0DCA \u0D9A\u0DBB\u0DB1 \u0D86\u0D9A\u0DCF\u0DBB\u0DBA:**

**1 \u0DC0\u0DB1 \u0DB4\u0DD2\u0DBA\u0DC0\u0DBB \u2014 \u0D9A\u0DBB\u0DCA\u0DB8\u0DCF\u0DB1\u0DCA\u0DAD 11 Section Template \u0D91\u0D9A\u0D9A\u0DCA \u0DAD\u0DDD\u0DBB\u0DCF "+ Add Field" \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA Fields \u0D91\u0D9A\u0DAD\u0DD4 \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8:**
1. **"Project & New Section Registry -> New Section Registry & Material Templates"** \u0DA7\u0DD0\u0DB6\u0DCA \u0D91\u0D9A\u0DD9\u0DC4\u0DD2 **\u0D9A\u0DBB\u0DCA\u0DB8\u0DCF\u0DB1\u0DCA\u0DAD 11** \u0DC3\u0DB3\u0DC4\u0DCF\u0DB8 Uniform Cards \u0D87\u0DAD:
   \u2022 Telecom, Water, Electrical Power, Solar PV, Pantry/Joinery, Ceilings, Landscaping, Aluminum & Glazing, HVAC, CCTV/Fire, \u0DC3\u0DC4 Civil/Road
2. \u0D95\u0DB1\u0DD1\u0DB8 Card \u0D91\u0D9A\u0D9A\u0DCA \u0D9A\u0DCA\u0DBD\u0DD2\u0D9A\u0DCA \u0D9A\u0DC5 \u0DC0\u0DD2\u0DA7 \u0D85\u0DAF\u0DCF\u0DC5 Core Fields \u0DC3\u0DC4 Technical Fields \u0DC3\u0DCA\u0DC0\u0DBA\u0D82\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA\u0DC0 Load \u0DC0\u0DB1 \u0D85\u0DAD\u0DBB **"+ Add Field"** \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA \u0D85\u0DB8\u0DAD\u0DBB Fields \u0D91\u0D9A\u0DAD\u0DD4 \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A.

**2 \u0DC0\u0DB1 \u0DB4\u0DD2\u0DBA\u0DC0\u0DBB \u2014 Default Material Template (BOM) \u0D91\u0D9A\u0D9A\u0DCA \u0DC3\u0DD1\u0DAF\u0DD3\u0DB8:**
\u2022 Section Card \u0D91\u0D9A \u0DB8\u0DAD **"Configure Material Template"** \u0D9A\u0DCA\u0DBD\u0DD2\u0D9A\u0DCA \u0D9A\u0DBB \u0DB1\u0DD2\u0DAD\u0DBB \u0DC0\u0DD0\u0DBA \u0DC0\u0DB1 Items \u0DC3\u0DC4 **Suggested Qty** Save \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1.${ctx.activeProjectSectionsCount ? `

\u{1F4CC} *\u0DAF\u0DD0\u0DB1\u0DA7 \u0DB4\u0DAF\u0DCA\u0DB0\u0DAD\u0DD2\u0DBA\u0DDA Project Sections **${ctx.activeProjectSectionsCount}\u0D9A\u0DCA** \u0DC3\u0D9A\u0DC3\u0DCA \u0D9A\u0DBB \u0D87\u0DAD.*` : ""}`
  },
  {
    id: "main-sub-individual-projects-foc-reconciliation",
    suggestedTab: "projects",
    keywords: [
      "main project",
      "major project",
      "sub project",
      "sub-project",
      "sub projects",
      "sub-projects",
      "individual project",
      "under main project",
      "reconciliation",
      "reconcile",
      "umbrella",
      "parent project",
      "all areas",
      "returnable",
      "completion"
    ],
    phrases: [
      "major project",
      "main project",
      "sub project",
      "sub-project",
      "under main project",
      "individual project",
      "project reconciliation",
      "sub project hadanne",
      "main project eken adu",
      "free stock reconciliation",
      "all areas",
      "reconciliation flow"
    ],
    answerEn: (ctx) => `**5-Stage Standard Free Stock (FOC) Reconciliation Flow, Main/Sub-Projects & "ALL AREAS" Multi-Site Support:**

**1. Register Projects with Branch OR "\u{1F310} ALL AREAS (All Site Branches)":**
\u2022 In **Project & New Section Registry -> Register Project**, select **Major/Main Project**, **Sub-Project**, **Individual Project**, or **New Connection**.
\u2022 Pick a specific **Assigned Site Branch *** OR choose **\u{1F310} ALL AREAS (All Site Branches)** for island-wide contracts (e.g., *"ISLAND WIDE FTTH NEW CONNECTION"*) so **any Site Branch** can request its FOC stock and log material usage without a branch lock.

**2. Clear 5-Stage Standard FOC Reconciliation Flow:**
All Client FOC summaries and reports follow one clear, chronological sequence:
   1) **Initial FOC Receipt at Central** (Total received at HQ Central Stock)
   2) **Site Issue** (Dispatched from Central HQ to Site Branches)
   3) **Team Issue** (Issued from Site Branches to Field Teams)
   4) **Usage & Wastage** (Installed Qty & Wastage logged on site/connections)
   5) **Balance / Returnable Stock on Project Completion** (Central + Site + Team In-Hand returnable to Client)

**3. Color-Coded Main Project Cards, Sub-Project Flows & Central A4/PDF Reports:**
\u2022 Selecting a **Sub-Project** shows its dedicated flow. Selecting a **Main Project** displays **color-coded Main Project cards**, each linked **Sub-Project (e.g., KT-RGL-0505, KT-ABK-0506)** in its own flow section below, and a **Full Usage & Client Balance Summary Report** at the bottom.
\u2022 In **Client Free Stock / Central Stock**, print clean A4/PDF reports either **per individual issued item** OR as **one consolidated report for all items in a project**.${ctx.activeProjectsCount ? `

\u{1F4CC} *Currently **${ctx.activeProjectsCount} active project(s)** are registered.*` : ""}`,
    answerSi: (ctx) => `**\u0DB4\u0DD2\u0DBA\u0DC0\u0DBB 5 Client Free Stock (FOC) Reconciliation Flow, Main/Sub-Projects \u0DC3\u0DC4 "ALL AREAS" \u0DB4\u0DC4\u0DC3\u0DD4\u0D9A\u0DB8:**

**1. Project \u0DBD\u0DD2\u0DBA\u0DCF\u0DB4\u0DAF\u0DD2\u0D82\u0DA0\u0DD2\u0DBA \u2014 Site Branch \u0DC4\u0DDD "\u{1F310} ALL AREAS (All Site Branches)":**
\u2022 **Project & New Section Registry -> Register Project** \u0DAD\u0DD4\u0DC5 Project \u0D91\u0D9A \u0D85\u0DAF\u0DCF\u0DC5 Site Branch \u0D91\u0D9A\u0DA7 \u0DC4\u0DDD **\u{1F310} ALL AREAS (All Site Branches)** \u0DBD\u0DD9\u0DC3 Register \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A.
\u2022 **ALL AREAS** \u0DBD\u0DD9\u0DC3 Register \u0D9A\u0DC5 \u0DC0\u0DD2\u0DA7 \u0D91\u0DB8 Project \u0D91\u0D9A\u0DA7 \u0DBD\u0DD0\u0DB6\u0DD9\u0DB1 FOC \u0DB6\u0DA9\u0DD4 **\u0D95\u0DB1\u0DD1\u0DB8 Site Branch \u0D91\u0D9A\u0D9A\u0DD2\u0DB1\u0DCA** Request \u0D9A\u0DBB \u0DB7\u0DCF\u0DC0\u0DD2\u0DAD \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A (Site Lock \u0DB6\u0DCF\u0DB0\u0DCF\u0DC0\u0D9A\u0DCA \u0DB1\u0DD0\u0DAD).

**2. \u0DB4\u0DD0\u0DC4\u0DD0\u0DAF\u0DD2\u0DBD\u0DD2 \u0DB4\u0DD2\u0DBA\u0DC0\u0DBB 5 Standard FOC Reconciliation Flow \u0D91\u0D9A:**
   1) **Initial FOC Receipt at Central:** \u0DB8\u0DD4\u0DBD\u0DD2\u0DB1\u0DCA\u0DB8 Central Stock \u0D91\u0D9A\u0DA7 \u0DBD\u0DD0\u0DB6\u0DD4\u0DAB\u0DD4 FOC \u0DB4\u0DCA\u200D\u0DBB\u0DB8\u0DCF\u0DAB\u0DBA.
   2) **Site Issue:** Central \u0D91\u0D9A\u0DD9\u0DB1\u0DCA \u0D85\u0DAF\u0DCF\u0DC5 Site \u0D91\u0D9A\u0DA7 (\u0DC4\u0DDD Sites \u0DC0\u0DBD\u0DA7) \u0DB1\u0DD2\u0D9A\u0DD4\u0DAD\u0DCA \u0D9A\u0DC5 \u0DB4\u0DCA\u200D\u0DBB\u0DB8\u0DCF\u0DAB\u0DBA.
   3) **Team Issue:** Site \u0D91\u0D9A\u0DD9\u0DB1\u0DCA Field Teams \u0DC0\u0DBD\u0DA7 \u0DB1\u0DD2\u0D9A\u0DD4\u0DAD\u0DCA \u0D9A\u0DC5 \u0DB4\u0DCA\u200D\u0DBB\u0DB8\u0DCF\u0DAB\u0DBA.
   4) **Usage & Wastage:** \u0DC0\u0DD0\u0DA9\u0DB6\u0DD2\u0DB8\u0DDA\u0DAF\u0DD3 \u0DC3\u0DD2\u0DAF\u0DD4 \u0DC0\u0DD6 \u0DB7\u0DCF\u0DC0\u0DD2\u0DAD\u0DBA (Usage) \u0DC3\u0DC4 \u0DB1\u0DCF\u0DC3\u0DCA\u0DAD\u0DD2\u0DBA (Wastage).
   5) **Balance / Returnable Stock on Project Completion:** Project \u0D85\u0DC0\u0DC3\u0DB1\u0DCA \u0DC0\u0DD6 \u0DB4\u0DC3\u0DD4 Client \u0DC0\u0DD9\u0DAD \u0D86\u0DB4\u0DC3\u0DD4 \u0DB7\u0DCF\u0DBB \u0DAF\u0DD2\u0DBA \u0DC4\u0DD0\u0D9A\u0DD2 \u0D89\u0DAD\u0DD2\u0DBB\u0DD2 \u0DB4\u0DCA\u200D\u0DBB\u0DB8\u0DCF\u0DAB\u0DBA.

**3. \u0DC0\u0DBB\u0DCA\u0DAB \u0D9C\u0DD0\u0DB1\u0DCA\u0DC0\u0DD6 Main Project Cards, Sub-Project Flow \u0DC3\u0DC4 Central Reports:**
\u2022 **Sub-Project** \u0D91\u0D9A\u0D9A\u0DCA \u0DAD\u0DDA\u0DBB\u0DD6 \u0DC0\u0DD2\u0DA7 \u0D91\u0DB8 Sub-Project \u0D91\u0D9A\u0DDA Usage Flow \u0D91\u0D9A \u0DC0\u0DD9\u0DB1\u0DB8 \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DBA\u0DD2. **Main Project** \u0D91\u0D9A\u0D9A\u0DCA \u0DAD\u0DDA\u0DBB\u0DD6 \u0DC0\u0DD2\u0DA7 \u0DC0\u0DD9\u0DB1\u0DC3\u0DCA \u0DC0\u0DBB\u0DCA\u0DAB Cards \u0DBA\u0DA7\u0DAD\u0DDA \u0D92 \u0DBA\u0DA7\u0DAD\u0DDA \u0D87\u0DAD\u0DD2 \u0DC4\u0DD0\u0DB8 **Sub-Project (\u0D8B\u0DAF\u0DCF: KT-RGL-0505, KT-ABK-0506)** \u0D91\u0D9A\u0D9A\u0DB8 Flow \u0D91\u0D9A \u0DB4\u0DC4\u0DC5\u0DA7 \u0DC0\u0DD9\u0DB1 \u0DC0\u0DD9\u0DB1\u0DB8 \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DCF \u0D85\u0DC0\u0DC3\u0DCF\u0DB1\u0DBA\u0DDA **Full Usage & Client Balance Summary Report** \u0D91\u0D9A \u0DBD\u0DB6\u0DCF\u0DAF\u0DD9\u0DBA\u0DD2.
\u2022 Central Stock \u0DC4\u0DBB\u0DC4\u0DCF \u0DC3\u0DD1\u0DB8 Issued Item \u0D91\u0D9A\u0D9A\u0DA7\u0DB8 **\u0DC0\u0DD9\u0DB1 \u0DC0\u0DD9\u0DB1\u0DB8 Report** \u0DB8\u0DD9\u0DB1\u0DCA\u0DB8 Project \u0D91\u0D9A\u0DDA **\u0DC3\u0DD2\u0DBA\u0DBD\u0DD4 Items \u0D91\u0D9A\u0DA7 \u0D9C\u0DAD\u0DCA Consolidated A4/PDF Report** \u0D91\u0D9A\u0D9A\u0DCA\u0DAF \u0DBD\u0DB6\u0DCF\u0D9C\u0DAD \u0DC4\u0DD0\u0D9A.${ctx.activeProjectsCount ? `

\u{1F4CC} *\u0DAF\u0DD0\u0DB1\u0DA7 \u0DC3\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA Projects **${ctx.activeProjectsCount}\u0D9A\u0DCA** \u0DBD\u0DD2\u0DBA\u0DCF\u0DB4\u0DAF\u0DD2\u0D82\u0DA0\u0DD2 \u0D9A\u0DBB \u0D87\u0DAD.*` : ""}`
  },
  {
    id: "project-registry-management",
    suggestedTab: "projects",
    keywords: [
      "project registry",
      "register project",
      "customer phone",
      "site id",
      "connection id",
      "import csv",
      "sample csv",
      "district",
      "sub area",
      "assigned site branch",
      "all areas",
      "select section"
    ],
    phrases: [
      "how to register a project",
      "register new project",
      "select section first",
      "import projects",
      "project master list",
      "project ekak hadanne",
      "project register karanne",
      "all areas branch"
    ],
    answerEn: (ctx) => `**How to Register Projects ("-- Select Section --" First Guard, Main / Sub / Individual & "ALL AREAS"):**

1. **Open Project Registry:** Click **Project & New Section Registry -> Register Project**.
2. **Choose "-- Select Section --" First:** The highlighted **Project Section / Type *** selector at the very top starts on **\`-- Select Section --\`** (replacing any generic default) and unlocks the rest of the project form once a real Section is picked.
3. **Choose Structure Type & Branch / "\u{1F310} ALL AREAS":** Select **Major / Main Project**, **Sub-Project**, or **Individual**, then pick an **Assigned Site Branch *** (or **\u{1F310} ALL AREAS** for island-wide contracts), Project ID, Name, Client, District & Sub Area.${ctx.activeProjectsCount ? `

\u{1F4CC} *Currently **${ctx.activeProjectsCount} active project(s)** are registered.*` : ""}`,
    answerSi: (ctx) => `**\u0D85\u0DBD\u0DD4\u0DAD\u0DCA Project \u0D91\u0D9A\u0D9A\u0DCA ("-- Select Section --" \u0DB8\u0DD4\u0DBD\u0DD2\u0DB1\u0DCA \u0DAD\u0DDD\u0DBB\u0DCF Main / Sub / Individual / "ALL AREAS") \u0DBD\u0DD2\u0DBA\u0DCF\u0DB4\u0DAF\u0DD2\u0D82\u0DA0\u0DD2 \u0D9A\u0DBB\u0DB1 \u0D86\u0D9A\u0DCF\u0DBB\u0DBA:**

1. **"Project & New Section Registry" -> "Register Project"** \u0D9A\u0DCA\u0DBD\u0DD2\u0D9A\u0DCA \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1.
2. **\u0DB8\u0DD4\u0DBD\u0DD2\u0DB1\u0DCA\u0DB8 "-- Select Section --" \u0DAD\u0DDD\u0DBB\u0DB1\u0DCA\u0DB1:** Form \u0D91\u0D9A\u0DDA \u0D89\u0DC4\u0DC5\u0DD2\u0DB1\u0DCA\u0DB8 \u0D9A\u0DD0\u0DB4\u0DD3 \u0DB4\u0DD9\u0DB1\u0DD9\u0DB1 **Project Section / Type *** Dropdown \u0D91\u0D9A\u0DD9\u0DB1\u0DCA \u0D85\u0DAF\u0DCF\u0DC5 Section \u0D91\u0D9A \u0DAD\u0DDA\u0DBB\u0DD6 \u0DB4\u0DC3\u0DD4\u0DC0\u0DB8 \u0DB4\u0DC4\u0DC5 Project \u0DC0\u0DD2\u0DC3\u0DCA\u0DAD\u0DBB Unlock \u0DC0\u0DDA.
3. **\u0DC0\u0DBB\u0DCA\u0D9C\u0DBA \u0DC4\u0DCF Branch / "\u{1F310} ALL AREAS":** Main, Sub, \u0DC4\u0DDD Individual \u0DAD\u0DDD\u0DBB\u0DCF Branch (\u0DC4\u0DDD **\u{1F310} ALL AREAS**), Project ID, \u0DB1\u0DB8, Client, District & Sub Area \u0DB4\u0DD4\u0DBB\u0DC0\u0DCF Save \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1.${ctx.activeProjectsCount ? `

\u{1F4CC} *\u0DAF\u0DD0\u0DB1\u0DA7 \u0DC3\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA Projects **${ctx.activeProjectsCount}\u0D9A\u0DCA** \u0DBD\u0DD2\u0DBA\u0DCF\u0DB4\u0DAF\u0DD2\u0D82\u0DA0\u0DD2 \u0D9A\u0DBB \u0D87\u0DAD.*` : ""}`
  },
  {
    id: "project-usage",
    suggestedTab: "project-usage",
    keywords: [
      "usage",
      "daily progress",
      "consume",
      "consumption",
      "boq",
      "bill of quantities",
      "project material",
      "override",
      "reserved project",
      "waya",
      "section filter",
      "site lock",
      "branch lock",
      "locked"
    ],
    phrases: [
      "record project usage",
      "project material usage",
      "material usage / daily progress entry",
      "daily progress entry",
      "log material usage",
      "cross project override",
      "project ekata",
      "material usage danne",
      "section eka maru karama",
      "site ekakata newei"
    ],
    answerEn: () => `**How to Record Material Usage / Daily Progress Entry (Section-Filtered Teams & Per-Item Pole No./Remarks):**

1. **Select Project Section (Strict Team Filter):** Open **Material Usage / Daily Progress Entry** and select your **Project Section**. **Executing Field Team *** immediately filters strictly to **ONLY Field Teams registered under that section**.
2. **Utility New Connection Sections (1-2-3 Workflow):** Lock Site, Team & Area -> Pick/Register Connection -> Enter **Qty Used**, **Wastage Qty**, plus optional **Item Remark / Pole No. / Serial (Optional)** per item.
3. **Standard Sections (Main / Sub / Individual):** Enter **Qty Used (Installed)**, **Wastage Qty**, and **Item Remark / Pole No. / Serial (Optional)** per material row (validated live against **Team In-Hand**). Remarks/pole numbers display in Usage History, Voucher Edit, Site Branch Usage Vouchers, Printable PU Vouchers, Full Site Reports & Excel/CSV.
4. **Usage Vouchers History -> "Full Report for This Site (Project)":** Print/export Team-by-Team Subtotals + Consolidated Grand Total.`,
    answerSi: () => `**Material Usage / Daily Progress Entry \u0DC4\u0DBB\u0DC4\u0DCF \u0DB7\u0DCF\u0DC0\u0DD2\u0DAD\u0DBA \u0DC3\u0DC4 Pole No. / Remarks \u0DC3\u0DA7\u0DC4\u0DB1\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8:**

1. **Project Section \u0DAD\u0DDA\u0DBB\u0DD3\u0DB8:** **"Material Usage / Daily Progress Entry"** \u0DC4\u0DD2 Section \u0D91\u0D9A \u0DAD\u0DDA\u0DBB\u0DD6 \u0DC0\u0DD2\u0DA7 **Executing Field Team *** \u0DAD\u0DD4\u0DC5 \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DB1\u0DCA\u0DB1\u0DDA **\u0D91\u0DB8 Section \u0D91\u0D9A\u0DDA Teams \u0DB4\u0DB8\u0DAB\u0DD2**.
2. **Qty Used, Wastage Qty \u0DC3\u0DC4 Item Remark / Pole No.:** \u0DC3\u0DD1\u0DB8 \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9\u0DBA\u0D9A\u0DA7\u0DB8 \u0DB7\u0DCF\u0DC0\u0DD2\u0DAD \u0DB4\u0DCA\u200D\u0DBB\u0DB8\u0DCF\u0DAB\u0DBA, Wastage \u0DC3\u0DC4 **Item Remark / Pole No. / Serial (Optional)** (\u0D9A\u0DAB\u0DD4 \u0D85\u0D82\u0D9A/\u0DC3\u0DA7\u0DC4\u0DB1\u0DCA) \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A. \u0D91\u0DBA Edit, Site Usage Vouchers, Printable PU \u0DC0\u0DC0\u0DD4\u0DA0\u0DBB\u0DCA, Full Site Report \u0DC4\u0DCF Excel/CSV \u0DC3\u0DD2\u0DBA\u0DBD\u0DCA\u0DBD\u0DD9\u0DC4\u0DD2\u0DB8 \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DBA\u0DD2.
3. **Full Report for This Site (Project):** **"Usage Vouchers History"** \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA Teams \u0DC0\u0DD9\u0DB1 \u0DC0\u0DD9\u0DB1\u0DB8 \u0DB7\u0DCF\u0DC0\u0DD2\u0DAD\u0DBA \u0DC3\u0DC4 \u0DC3\u0DB8\u0DCA\u0DB4\u0DD6\u0DBB\u0DCA\u0DAB Grand Total \u0DBD\u0DB6\u0DCF\u0D9C\u0DB1\u0DCA\u0DB1.`
  },
  {
    id: "wastage-and-full-site-report",
    suggestedTab: "project-usage",
    keywords: [
      "wastage",
      "waste",
      "full report",
      "site report",
      "grand total",
      "team total",
      "vouchers history",
      "apate",
      "wadipura",
      "siyalu teams"
    ],
    phrases: [
      "wastage qty",
      "enter wastage",
      "full report for this site",
      "full site report",
      "usage vouchers history",
      "team by team",
      "wastage danne",
      "wastage enter karanne",
      "full report balanne",
      "teams wena wenama"
    ],
    answerEn: () => `**How Wastage Qty Tracking & "Full Report for This Site (Project)" Work:**

**Part 1 \u2014 Recording Wastage Qty (Used + Wastage):**
1. Open **Material Usage / Daily Progress Entry** -> Step 4 (**4. Materials Consumed**) or click **Edit** on any existing PU voucher.
2. Alongside **Qty Used (Installed)**, enter the **Wastage Qty** for each material.
3. The form calculates **Total Deduct = Used + Wastage** in real time, checks that total deduction does not exceed **Team In-Hand** stock, and automatically updates **Team In-Hand Stock** (**Used** & **Wastage** columns + CSV), **Reconciliation**, **Site Branch Stock**, and printable **PU Vouchers**.

**Part 2 \u2014 Viewing "Full Report for This Site (Project)" (All Teams Consolidated):**
1. Open **Material Usage / Daily Progress Entry -> Usage Vouchers History** tab.
2. Filter/select a **Project / Site** from the project selector \u2014 a project summary bar appears with the **Full Report for This Site (Project)** button.
3. The report shows:
   \u2022 **Part 1 \u2014 Team-by-Team Breakdown & Subtotals:** Every team's voucher details, Installed Qty, Wastage Qty, Total Consumed, and **individual Team Subtotal**.
   \u2022 **Part 2 \u2014 Full Site Consolidated Grand Total:** Combined totals across all teams working on that project.
4. Click **Print / Save PDF** or **Export Excel / CSV** anytime.`,
    answerSi: () => `**Wastage Qty (\u0D85\u0DB4\u0DAD\u0DDA \u0DBA\u0DCF\u0DB8\u0DCA) \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8 \u0DC3\u0DC4 "Full Report for This Site (Project)" \u0DBD\u0DB6\u0DCF\u0D9C\u0DB1\u0DCA\u0DB1\u0DCF \u0D86\u0D9A\u0DCF\u0DBB\u0DBA:**

**1 \u0DC0\u0DB1 \u0D9A\u0DDC\u0DA7\u0DC3 \u2014 Wastage Qty \u0DC3\u0DA7\u0DC4\u0DB1\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8 \u0DC3\u0DC4 \u0DC3\u0DCA\u0DC0\u0DBA\u0D82\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA \u0D9C\u0DAB\u0DB1\u0DBA:**
1. **"Material Usage / Daily Progress Entry"** \u0DC4\u0DD2 4 \u0DC0\u0DB1 \u0DB4\u0DD2\u0DBA\u0DC0\u0DBB\u0DDA\u0DAF\u0DD3 (\u0DC4\u0DDD \u0DB4\u0DD0\u0DBB\u0DAB\u0DD2 PU \u0DC0\u0DC0\u0DD4\u0DA0\u0DBB\u0DBA\u0D9A\u0DCA **Edit** \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DDA\u0DAF\u0DD3) \u0D91\u0D9A\u0DCA \u0D91\u0D9A\u0DCA \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9\u0DBA \u0DC3\u0DB3\u0DC4\u0DCF **Qty Used** \u0DB8\u0DD9\u0DB1\u0DCA\u0DB8 **Wastage Qty** \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1.
2. \u0DB4\u0DAF\u0DCA\u0DB0\u0DAD\u0DD2\u0DBA \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA **Used + Wastage = Total Deduct** \u0DB4\u0DCA\u200D\u0DBB\u0DB8\u0DCF\u0DAB\u0DBA Team In-Hand \u0DAD\u0DDC\u0D9C\u0DBA \u0DC3\u0DB8\u0D9F \u0DC3\u0DA2\u0DD3\u0DC0\u0DD3\u0DC0 \u0DB4\u0DBB\u0DD3\u0D9A\u0DCA\u0DC2\u0DCF \u0D9A\u0DBB\u0DB1 \u0D85\u0DAD\u0DBB **Team In-Hand Stock** (Used \u0DC3\u0DC4 Wastage \u0DAD\u0DD3\u0DBB\u0DD4), **Reconciliation**, **Site Stock** \u0DC3\u0DC4 **PU \u0DC0\u0DC0\u0DD4\u0DA0\u0DBB\u0DCA** \u0DC3\u0DCA\u0DC0\u0DBA\u0D82\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA\u0DC0 \u0DB1\u0DD2\u0DC0\u0DD0\u0DBB\u0DAF\u0DD2\u0DC0 \u0DBA\u0DCF\u0DC0\u0DAD\u0DCA\u0D9A\u0DCF\u0DBD\u0DD3\u0DB1 \u0D9A\u0DBB\u0DBA\u0DD2.

**2 \u0DC0\u0DB1 \u0D9A\u0DDC\u0DA7\u0DC3 \u2014 \u0DC3\u0DD2\u0DBA\u0DBD\u0DD4\u0DB8 Teams \u0DC3\u0DB3\u0DC4\u0DCF "Full Report for This Site (Project)" \u0DC0\u0DCF\u0DBB\u0DCA\u0DAD\u0DCF\u0DC0 \u0DB6\u0DD0\u0DBD\u0DD3\u0DB8:**
1. **"Material Usage / Daily Progress Entry -> Usage Vouchers History"** \u0DA7\u0DD0\u0DB6\u0DCA \u0D91\u0D9A\u0DA7 \u0DBA\u0DB1\u0DCA\u0DB1.
2. \u0D85\u0DAF\u0DCF\u0DC5 **Project / Site** \u0D91\u0D9A \u0DAD\u0DDD\u0DBB\u0DCF **"Full Report for This Site (Project)"** \u0DB6\u0DA7\u0DB1\u0DCA \u0D91\u0D9A \u0D9A\u0DCA\u0DBD\u0DD2\u0D9A\u0DCA \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1.
3. \u0D91\u0DC4\u0DD2\u0DAF\u0DD3 \u0DC0\u0DCF\u0DBB\u0DCA\u0DAD\u0DCF\u0DC0 \u0D9A\u0DDC\u0DA7\u0DC3\u0DCA 2\u0D9A\u0DD2\u0DB1\u0DCA \u0DBD\u0DD0\u0DB6\u0DDA:
   \u2022 **Part 1 (Team-by-Team Breakdown):** \u0D91\u0D9A\u0DCA \u0D91\u0D9A\u0DCA Team \u0D91\u0D9A \u0DC0\u0DD9\u0DB1 \u0DC0\u0DD9\u0DB1\u0DB8 \u0DB7\u0DCF\u0DC0\u0DD2\u0DAD \u0D9A\u0DC5 \u0DC3\u0DC4 Wastage \u0D9A\u0DC5 \u0DB6\u0DA9\u0DD4 \u0DB4\u0DCA\u200D\u0DBB\u0DB8\u0DCF\u0DAB\u0DBA\u0DB1\u0DCA + **\u0D91\u0D9A\u0DCA \u0D91\u0D9A\u0DCA Team \u0D91\u0D9A\u0DA7 \u0D85\u0DAF\u0DCF\u0DC5 Total \u0D91\u0D9A (Team Subtotal)**.
   \u2022 **Part 2 (Full Site Consolidated Grand Total):** \u0D91\u0DB8 Project \u0D91\u0D9A\u0DA7 \u0DC3\u0DD2\u0DBA\u0DBD\u0DD4\u0DB8 Teams \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA \u0DC0\u0DD0\u0DBA \u0D9A\u0DC5 **\u0DC3\u0DB8\u0DCA\u0DB4\u0DD6\u0DBB\u0DCA\u0DAB \u0DB8\u0DD4\u0DC5\u0DD4 \u0D91\u0D9A\u0DAD\u0DD4\u0DC0 (Grand Total)**.
4. \u0D89\u0DC4\u0DC5\u0DD2\u0DB1\u0DCA \u0D87\u0DAD\u0DD2 **Print / Save PDF** \u0DC4\u0DDD **Export Excel / CSV** \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA \u0DC0\u0DCF\u0DBB\u0DCA\u0DAD\u0DCF\u0DC0 \u0DB6\u0DCF\u0D9C\u0DAD \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A.`
  },
  {
    id: "site-transfer",
    suggestedTab: "requests",
    keywords: ["transfer", "request", "requisition", "dispatch", "branch yard", "send stock", "yawanne", "illanne", "select request branch"],
    phrases: [
      "request and transfer",
      "transfer stock",
      "main warehouse to a branch",
      "stock request",
      "stock requisitions",
      "new stock requirement",
      "select request branch",
      "site ekata badu",
      "branch ekata badu"
    ],
    answerEn: (ctx) => `**How to Request & Transfer Stock ("-- Select Request Branch --" Default + Normal vs. Client FOC):**

1. **Open Stock Requisitions & Pick Branch:** Go to **Stock Requisitions -> + New Stock Requirement Form**. For multi-site/admin users, **Requesting Site Branch *** safely defaults to **\`-- Select Request Branch --\`** so a branch is never accidentally mis-selected.
2. **Choose Request Mode:**
   \u2022 **Tab 1 \u2014 1. Normal Stock Request:** Low-stock items at your site sort to the top (**\u26A0\uFE0F Site Low**) with live **Site Avl:** + **Main:** / **Parent Avl:** balances.
   \u2022 **Tab 2 \u2014 2. Client Free Stock for Assigned Project Request:** Shows Major/Main Projects and Individual Projects assigned to your selected Site Branch **PLUS any "\u{1F310} ALL AREAS (All Site Branches)" projects**.
3. **Approve, Dispatch & "Central FOC" Badge in Site Branch Stock:** Approved FOC transfers show a highlighted **\u{1F381} Central FOC** tag inside **Site Branch Stock** (Sub-Site requisitions automatically route upstream to their Parent Regional Branch).${ctx.pendingRequestsCount ? `

\u{1F4CC} *Live Status:* **${ctx.pendingRequestsCount} pending stock request(s)** waiting for action.` : ""}`,
    answerSi: (ctx) => `**Main Warehouse \u0DC3\u0DD2\u0DA7 Branch / Site \u0D91\u0D9A\u0D9A\u0DA7 \u0DB6\u0DA9\u0DD4 Request \u0D9A\u0DBB Transfer \u0D9A\u0DBB\u0D9C\u0DB1\u0DCA\u0DB1\u0DCF \u0D86\u0D9A\u0DCF\u0DBB\u0DBA ("-- Select Request Branch --" Default \u0DC3\u0DC4 Normal / FOC):**

1. **Requesting Site Branch \u0DAD\u0DDA\u0DBB\u0DD3\u0DB8:** **"Stock Requisitions" -> "+ New Stock Requirement Form"** \u0DC0\u0DD2\u0DC0\u0DD8\u0DAD \u0D9A\u0DC5 \u0DC0\u0DD2\u0DA7 Default \u0DBD\u0DD9\u0DC3 **\`-- Select Request Branch --\`** \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DB1 \u0D85\u0DAD\u0DBB \u0D94\u0DB6\u0DDA \u0DB1\u0DD2\u0DC0\u0DD0\u0DBB\u0DAF\u0DD2 Branch \u0D91\u0D9A \u0DAD\u0DDD\u0DBB\u0DB1\u0DCA\u0DB1.
2. **\u0DA7\u0DD0\u0DB6\u0DCA \u0DAF\u0DD9\u0D9A\u0DD9\u0DB1\u0DCA \u0D85\u0DAF\u0DCF\u0DC5 \u0DC0\u0DBB\u0DCA\u0D9C\u0DBA \u0DAD\u0DDA\u0DBB\u0DD3\u0DB8:**
   \u2022 **1. Normal Stock Request:** \u0DC3\u0DCF\u0DB8\u0DCF\u0DB1\u0DCA\u200D\u0DBA \u0D9C\u0DB6\u0DA9\u0DCF \u0DAD\u0DDC\u0D9C \u0D89\u0DBD\u0DCA\u0DBD\u0DD4\u0DB8\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DA7 (**"\u26A0\uFE0F Site Low"** \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9 \u0D8B\u0DA9\u0DD2\u0DB1\u0DCA\u0DB8 \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DBA\u0DD2).
   \u2022 **2. Client Free Stock for Assigned Project Request:** \u0DAD\u0DDD\u0DBB\u0DCF\u0D9C\u0DAD\u0DCA Site Branch \u0D91\u0D9A\u0DA7 \u0D85\u0DAF\u0DCF\u0DC5 Projects \u0DB8\u0DD9\u0DB1\u0DCA\u0DB8 **"\u{1F310} ALL AREAS"** \u0DB4\u0DDC\u0DAF\u0DD4 Projects \u0DAF \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DBA\u0DD2.
3. **Site Branch Stock \u0DC4\u0DD2 "Central FOC" \u0DC4\u0DCF Sub-Site Routing:** Sub-Site \u0D89\u0DBD\u0DCA\u0DBD\u0DD4\u0DB8\u0DCA \u0D89\u0DB6\u0DDA\u0DB8 Parent Regional \u0DC0\u0DD9\u0DAD \u0DBA\u0DDC\u0DB8\u0DD4 \u0DC0\u0DB1 \u0D85\u0DAD\u0DBB FOC \u0DB6\u0DA9\u0DD4 **"\u{1F381} Central FOC"** Badge \u0D91\u0D9A\u0D9A\u0DD2\u0DB1\u0DCA \u0DC0\u0DD9\u0DB1\u0DCA \u0D9A\u0DBB \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DBA\u0DD2.${ctx.pendingRequestsCount ? `

\u{1F4CC} *\u0DAF\u0DD0\u0DB1\u0DA7 \u0DB4\u0DAF\u0DCA\u0DB0\u0DAD\u0DD2\u0DBA\u0DDA Pending Requests **${ctx.pendingRequestsCount}\u0D9A\u0DCA** \u0D87\u0DAD.*` : ""}`
  },
  {
    id: "main-stock-grn",
    suggestedTab: "main-stock",
    keywords: ["grn", "main stock", "main central stock", "central warehouse", "receive stock", "add stock", "damaged restoration"],
    phrases: [
      "add main stock",
      "add new stock",
      "create grn",
      "restore damaged stock",
      "main stock ekata",
      "badu danne kohomada"
    ],
    answerEn: () => `**How to Manage Main Central Stock, 1-by-1 Serialized GRN Entries & Damaged Stock Restoration:**

1. **Open Main Central Stock:** Click **Main Central Stock** in the left sidebar.
2. **Add Stock (GRN) + 1-by-1 Serial Entry:** Click **+ Add Stock (GRN)** (or **Receive GRN** on a Supplier PO), enter Supplier/Invoice details, items and quantities. For serialized **Machinery, Tools, or Vehicles** (\`isSerialized === true\`), enter exact **1-by-1 unique Serial Numbers / Asset IDs** using **Scan** (Camera/USB), **Manual Typing**, or **"Auto-Generate Serials"** (duplicate serials are automatically blocked).
3. **Expandable Serials & Direct Transfer:** Expand any serialized row to view individual Serials, Location, Status, **Send to Service**, and **Repair History**, or transfer stock directly to any Site Branch Yard.
4. **Damaged Stock Restoration & Service/Repairs:** Restore repaired damaged items to Main Stock, or dispatch machinery/tools via **Send to Service / Repair** and track them under **Service & Repairs**.`,
    answerSi: () => `**\u0DB4\u0DCA\u200D\u0DBB\u0DB0\u0DCF\u0DB1 \u0D9C\u0DB6\u0DA9\u0DCF\u0DC0\u0DA7 (Main Central Stock) \u0DB6\u0DA9\u0DD4 (GRN) \u0DC3\u0DC4 1-by-1 Serial Numbers \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8:**

1. \u0DC0\u0DB8\u0DCA \u0DB4\u0DC3 \u0DB8\u0DD9\u0DB1\u0DD4\u0DC0\u0DD9\u0DB1\u0DCA **"Main Central Stock"** \u0DB4\u0DD2\u0DA7\u0DD4\u0DC0\u0DA7 \u0DBA\u0DB1\u0DCA\u0DB1.
2. **\u0D85\u0DBD\u0DD4\u0DAD\u0DCA \u0DB6\u0DA9\u0DD4 (GRN) \u0DC3\u0DC4 1-by-1 Serials:** **"+ Add Stock (GRN)"** (\u0DC4\u0DDD PO \u0D91\u0D9A\u0DDA **"Receive GRN"**) \u0D9A\u0DCA\u0DBD\u0DD2\u0D9A\u0DCA \u0D9A\u0DBB Supplier, Invoice \u0DC3\u0DC4 Items \u0DB4\u0DCA\u200D\u0DBB\u0DB8\u0DCF\u0DAB \u0DAF\u0DB8\u0DB1\u0DCA\u0DB1. **Machinery, Tools \u0DC4\u0DDD Vehicles** (\`isSerialized === true\`) \u0DC3\u0DB3\u0DC4\u0DCF GRN Save \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DA7 \u0DB4\u0DD9\u0DBB **Scan** (Camera/USB), **Manual Typing**, \u0DC4\u0DDD **"Auto-Generate Serials"** \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA \u0D91\u0D9A\u0DD2\u0DB1\u0DCA \u0D91\u0D9A \u0D85\u0DB1\u0DB1\u0DCA\u200D\u0DBA Serial Numbers \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DC5 \u0DBA\u0DD4\u0DAD\u0DD4\u0DBA (Duplicate Serials \u0D85\u0DC0\u0DC4\u0DD2\u0DBB \u0DC0\u0DDA).
3. **Expandable Serials & Direct Transfer:** Serialized Item \u0DB4\u0DDA\u0DC5\u0DD2\u0DBA Expand \u0D9A\u0DBB \u0D91\u0D9A\u0DCA \u0D91\u0D9A\u0DCA Serial \u0D91\u0D9A, \u0DC3\u0DCA\u0DAE\u0DCF\u0DB1\u0DBA, **Send to Service** \u0DC3\u0DC4 **Repair History** \u0DB6\u0DD0\u0DBD\u0DD2\u0DBA \u0DC4\u0DD0\u0D9A.
4. **Damaged Restoration & Service/Repair:** \u0D85\u0DBD\u0DD4\u0DAD\u0DCA\u0DC0\u0DD0\u0DA9\u0DD2\u0DBA\u0DCF \u0D9A\u0DC5 Damaged \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9 \u0DB1\u0DD0\u0DC0\u0DAD \u0DAD\u0DDC\u0D9C\u0DBA\u0DA7 \u0D9C\u0DD0\u0DB1\u0DD3\u0DB8\u0DA7 \u0DC4\u0DDD **"Service & Repairs"** \u0DC4\u0DBB\u0DC4\u0DCF \u0D85\u0DBD\u0DD4\u0DAD\u0DCA\u0DC0\u0DD0\u0DA9\u0DD2\u0DBA\u0DCF \u0D9A\u0DC5\u0DB8\u0DB1\u0DCF\u0D9A\u0DBB\u0DAB\u0DBA \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A.`
  },
  {
    id: "issue-to-teams",
    suggestedTab: "dispatch",
    keywords: ["issue", "dispatch", "field team", "squad", "gate pass", "team in-hand", "hand over"],
    phrases: [
      "issue items to a team",
      "issue materials",
      "issue to teams",
      "team in-hand stock",
      "team ekakata badu",
      "team ekata issue"
    ],
    answerEn: (ctx) => `**How to Issue Materials to Field Teams & Track Site-Separated Team In-Hand Custody:**

1. **Check Branch Inventory:** Ensure the required items have available stock (> 0) in **Site Branch Stock**.
2. **Open Issue to Teams:** Click **Issue to Teams** in the left sidebar.
3. **Select Branch & Team:** Choose the **Branch Yard** and the **Field Team** receiving the items.
4. **Select Items & Print Gate Pass:** Pick the items and quantities, click **Issue Material to Team**, and print the official **Gate Pass / Issue Voucher** (with optional **"Print with Image"** thumbnail toggle).
5. **Site-Separated Team In-Hand Stock:** Open **Team In-Hand Stock** to monitor the live balance held by each team. For transferred teams, stock is **never summed across sites**: unreturned items from a previous site appear separately under **"Stock to Return - [Previous Site Name]"** (and cannot be used on the new site), while current-site items appear under **"[Current Site Name] \u2014 Active Site Stock"**.${ctx.activeTeamsCount ? `

\u{1F4CC} *Currently **${ctx.activeTeamsCount} active field team(s)** are registered.*` : ""}`,
    answerSi: (ctx) => `**Branch \u0D91\u0D9A\u0DDA \u0DC3\u0DD2\u0DA7 Field Team \u0D91\u0D9A\u0D9A\u0DA7 \u0DB6\u0DA9\u0DD4 \u0DB1\u0DD2\u0D9A\u0DD4\u0DAD\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8 (Issue to Teams) \u0DC3\u0DC4 Site \u0D85\u0DB1\u0DD4\u0DC0 \u0DC0\u0DD9\u0DB1\u0DCA \u0D9A\u0DC5 Team In-Hand \u0DB6\u0DD0\u0DBD\u0DD3\u0DB8:**

1. \u0DB4\u0DC5\u0DB8\u0DD4\u0DC0 \u0D85\u0DAF\u0DCF\u0DC5 Branch \u0D91\u0D9A\u0DDA (**Site Branch Stock**) \u0DB1\u0DD2\u0D9A\u0DD4\u0DAD\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DA7 \u0D85\u0DC0\u0DC1\u0DCA\u200D\u0DBA \u0DB6\u0DA9\u0DD4 \u0DAD\u0DDC\u0D9C\u0DBA \u0DAD\u0DD2\u0DB6\u0DD2\u0DBA \u0DBA\u0DD4\u0DAD\u0DD4\u0DBA.
2. \u0DC0\u0DB8\u0DCA \u0DB4\u0DC3 \u0DB8\u0DD9\u0DB1\u0DD4\u0DC0\u0DD9\u0DB1\u0DCA **"Issue to Teams"** \u0DAD\u0DDD\u0DBB\u0DB1\u0DCA\u0DB1.
3. \u0DB6\u0DA9\u0DD4 \u0DB1\u0DD2\u0D9A\u0DD4\u0DAD\u0DCA \u0D9A\u0DBB\u0DB1 **Branch Yard \u0D91\u0D9A** \u0DC3\u0DC4 **Field Team \u0D91\u0D9A** \u0DAD\u0DDD\u0DBB\u0DCF, Items \u0DC3\u0DC4 \u0DB4\u0DCA\u200D\u0DBB\u0DB8\u0DCF\u0DAB\u0DBA\u0DB1\u0DCA \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DBB **"Issue Material to Team"** \u0D9A\u0DCA\u0DBD\u0DD2\u0D9A\u0DCA \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1.
4. **Site \u0D85\u0DB1\u0DD4\u0DC0 \u0DC0\u0DD9\u0DB1\u0DCA \u0DC0\u0DD6 Team In-Hand Stock:** **"Team In-Hand Stock"** \u0DB4\u0DD2\u0DA7\u0DD4\u0DC0\u0DDA\u0DAF\u0DD3 Transfer \u0D9A\u0DBB\u0DB4\u0DD4 Team \u0DC0\u0DBD \u0DB6\u0DA9\u0DD4 \u0D94\u0D9A\u0DCA\u0D9A\u0DDC\u0DB8 \u0D91\u0D9A\u0DA7 \u0D91\u0D9A\u0DAD\u0DD4 \u0D9A\u0DBB \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DB1\u0DCA\u0DB1\u0DDA \u0DB1\u0DD0\u0DAD. \u0D9A\u0DBD\u0DD2\u0DB1\u0DCA \u0DC4\u0DD2\u0DA7\u0DB4\u0DD4 Site \u0D91\u0D9A\u0DA7 \u0DB7\u0DCF\u0DBB \u0DB1\u0DDC\u0DAF\u0DD4\u0DB1\u0DCA \u0DB6\u0DA9\u0DD4 **"Stock to Return - [\u0DB4\u0DBB\u0DAB Site \u0DB1\u0DB8]"** \u0DBA\u0DA7\u0DAD\u0DDA \u0DC0\u0DD9\u0DB1\u0DB8\u0DAD\u0DCA, \u0D85\u0DBD\u0DD4\u0DAD\u0DD2\u0DB1\u0DCA \u0D9C\u0DD2\u0DBA Site \u0D91\u0D9A\u0DDA \u0DB6\u0DA9\u0DD4 \u0D91\u0DB8 \u0D85\u0DBD\u0DD4\u0DAD\u0DCA Site \u0D91\u0D9A\u0DDA \u0DB1\u0DB8 \u0DBA\u0DA7\u0DAD\u0DDA\u0DAD\u0DCA \u0DC0\u0DD9\u0DB1 \u0DC0\u0DD9\u0DB1\u0DB8 \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DBA\u0DD2.${ctx.activeTeamsCount ? `

\u{1F4CC} *\u0DAF\u0DD0\u0DB1\u0DA7 \u0DC3\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA Teams **${ctx.activeTeamsCount}\u0D9A\u0DCA** \u0DBD\u0DD2\u0DBA\u0DCF\u0DB4\u0DAF\u0DD2\u0D82\u0DA0\u0DD2 \u0D9A\u0DBB \u0D87\u0DAD.*` : ""}`
  },
  {
    id: "returns",
    suggestedTab: "returns",
    keywords: ["return", "unused", "damaged", "surplus", "hand back", "branch return", "team return", "ithiri", "multiple items", "batch return", "eka sare"],
    phrases: [
      "return unused stock",
      "team returns",
      "branch returns",
      "return materials",
      "badu return karanne",
      "multiple items return",
      "godak item add karala",
      "eka sare return"
    ],
    answerEn: () => `**How to Return Items in Team Returns (RV), "Need to be Repaired" Queue, Site "Damaged Returns" & Branch Returns (BRM):**

\u2022 **Option A \u2014 Multi-Item Team Returns to Branch Yard ("Team Returns"):**
  1. Open **Team Returns**, select **Receiving Site Branch** & **Field Team**, and add items (**+ Add Item** / **+ Add All Held** / barcode).
  2. Choose the exact condition per item:
     - **Good / Restock:** Restores directly to usable Branch Stock.
     - **Need to be Repaired:** Immediately releases the Field Team's custody and places the item into the parent Site's separate **Needs Repair** queue (never mixed with normal usable stock or re-issuable until repaired) so the Site can dispatch it to Head Office or Region for repair.
     - **Damaged / Scrap:** Enters that Branch's dedicated **Damaged Returns** quarantine.

\u2022 **Option B \u2014 Site Branch Stock -> Dedicated "Damaged Returns" Tab (Direct Upstream Return):**
  1. Open **Site Branch Stock -> Damaged Returns** tab to view all quarantined **Damaged / Scrap** items returned from Field Teams (and child Sub-Sites on Regional branches) separately from usable yard stock.
  2. Click **Return Selected** or **Return All Damaged** right inside the tab to dispatch printable **BRM** damaged return vouchers upstream: **Sub-Site Branches** automatically return to their **Parent Regional Branch**, and **Regional Site Branches** return directly to **Central Main Warehouse (Damaged / Scrap Yard)**.

\u2022 **Option C \u2014 Multi-Item Upstream Branch Return ("Branch Returns"):**
  1. Open **Branch Returns**, select your **Returning Site Branch**, and add surplus Good or Damaged items (**+ Add Item** / **+ Add All Available**) to submit one batch **BRM** voucher upstream to Parent Site or Central HQ.`,
    answerSi: () => `**Team Returns (RV), "Need to be Repaired" \u0DB4\u0DDD\u0DBD\u0DD2\u0DB8, Site "Damaged Returns" \u0DA7\u0DD0\u0DB6\u0DCA \u0DC3\u0DC4 Branch Returns (BRM):**

\u2022 **1. Team \u0D91\u0D9A\u0D9A \u0DC3\u0DD2\u0DA7 Site Branch \u0DC0\u0DD9\u0DAD Return \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8 ("Team Returns"):**
  - **Team Returns** \u0DC4\u0DD2 **"+ Add Item"** / **"+ Add All Held"** \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9 \u0D9A\u0DD2\u0DC4\u0DD2\u0DB4\u0DBA\u0D9A\u0DCA \u0D91\u0D9A\u0DC0\u0DBB Return \u0D9A\u0DBB \u0D91\u0D9A\u0DCA \u0D91\u0D9A\u0DCA \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9\u0DBA\u0DDA \u0DAD\u0DAD\u0DCA\u0DAD\u0DCA\u0DC0\u0DBA \u0DAD\u0DDD\u0DBB\u0DB1\u0DCA\u0DB1:
    - **Good / Restock:** \u0DC3\u0DCF\u0DB8\u0DCF\u0DB1\u0DCA\u200D\u0DBA \u0DB7\u0DCF\u0DC0\u0DD2\u0DAD \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A\u0DD2 Site \u0DAD\u0DDC\u0D9C\u0DBA\u0DA7 \u0D91\u0D9A\u0DAD\u0DD4 \u0DC0\u0DDA.
    - **Need to be Repaired:** Team \u0D91\u0D9A\u0DDA \u0DC0\u0D9C\u0D9A\u0DD3\u0DB8 \u0D91\u0DC0\u0DD9\u0DBD\u0DDA\u0DB8 \u0D89\u0DC0\u0DAD\u0DCA \u0DC0\u0DD3, \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9\u0DBA \u0DC3\u0DCF\u0DB8\u0DCF\u0DB1\u0DCA\u200D\u0DBA \u0DAD\u0DDC\u0D9C\u0DBA\u0DA7 \u0DB8\u0DD2\u0DC1\u0DCA\u200D\u0DBB \u0DB1\u0DDC\u0DC0\u0DD3 Site \u0D91\u0D9A\u0DDA \u0DC0\u0DD9\u0DB1\u0DB8 **Needs Repair** \u0DB4\u0DDD\u0DBD\u0DD2\u0DB8\u0DA7 \u0D91\u0D9A\u0DAD\u0DD4 \u0DC0\u0DDA (Head Office \u0DC4\u0DDD Region \u0DC0\u0DD9\u0DAD Repair \u0DBA\u0DC0\u0DB1 \u0DAD\u0DD4\u0DBB\u0DD4 \u0DB1\u0DD0\u0DC0\u0DAD Team \u0DC0\u0DBD\u0DA7 Issue \u0D9A\u0DC5 \u0DB1\u0DDC\u0DC4\u0DD0\u0D9A).
    - **Damaged / Scrap:** Site \u0D91\u0D9A\u0DDA **Damaged Returns** \u0D9A\u0DDC\u0DA7\u0DC3\u0DDA \u0DC0\u0DD9\u0DB1\u0DCA\u0DC0 \u0DAD\u0DD0\u0DB1\u0DCA\u0DB4\u0DAD\u0DCA \u0DC0\u0DDA.

\u2022 **2. Site Branch Stock -> "Damaged Returns" \u0DA7\u0DD0\u0DB6\u0DCA \u0D91\u0D9A (\u0DC3\u0DD8\u0DA2\u0DD4\u0DC0\u0DB8 Parent / Main \u0DC0\u0DD9\u0DAD \u0DBA\u0DD0\u0DC0\u0DD3\u0DB8):**
  - **Site Branch Stock** \u0D87\u0DAD\u0DD4\u0DC5\u0DAD **Damaged Returns** \u0DA7\u0DD0\u0DB6\u0DCA \u0D91\u0D9A \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA Teams \u0DC4\u0DCF Sub-Sites \u0DC0\u0DD9\u0DAD\u0DD2\u0DB1\u0DCA \u0D86 **Damaged** \u0DB6\u0DA9\u0DD4 \u0DC3\u0DCF\u0DB8\u0DCF\u0DB1\u0DCA\u200D\u0DBA \u0DAD\u0DDC\u0D9C\u0DBA\u0DD9\u0DB1\u0DCA \u0DC0\u0DD9\u0DB1\u0DCA\u0DC0 \u0DB6\u0DBD\u0DCF\u0D9C\u0DAD \u0DC4\u0DD0\u0D9A.
  - \u0D91\u0DB8 \u0DA7\u0DD0\u0DB6\u0DCA \u0D91\u0D9A \u0DAD\u0DD4\u0DC5\u0DD2\u0DB1\u0DCA\u0DB8 **Return Selected** / **Return All Damaged** \u0D9A\u0DCA\u0DBD\u0DD2\u0D9A\u0DCA \u0D9A\u0DBB **Sub-Site** \u0DB6\u0DA9\u0DD4 \u0D91\u0DC4\u0DD2 **Parent Regional Branch** \u0DC0\u0DD9\u0DAD\u0DAD\u0DCA, **Regional Site** \u0DB6\u0DA9\u0DD4 **Central Main Warehouse** \u0DC0\u0DD9\u0DAD\u0DAD\u0DCA **BRM** \u0DC0\u0DC0\u0DD4\u0DA0\u0DBB \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA \u0DC3\u0DD8\u0DA2\u0DD4\u0DC0\u0DB8 \u0D86\u0DB4\u0DC3\u0DD4 \u0DBA\u0DD0\u0DC0\u0DD2\u0DBA \u0DC4\u0DD0\u0D9A!

\u2022 **3. \u0DC3\u0DCF\u0DB8\u0DCF\u0DB1\u0DCA\u200D\u0DBA Branch Returns (BRM):**
  - **Branch Returns** \u0DC4\u0DBB\u0DC4\u0DCF **"+ Add Item"** / **"+ Add All Available"** \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA \u0D85\u0DAD\u0DD2\u0DBB\u0DD2\u0D9A\u0DCA\u0DAD \u0DC4\u0DDD Damaged \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9 \u0D9C\u0DAB\u0DB1\u0DCF\u0DC0\u0D9A\u0DCA \u0DAD\u0DB1\u0DD2 **BRM** \u0DC0\u0DC0\u0DD4\u0DA0\u0DBB\u0DBA\u0D9A\u0DD2\u0DB1\u0DCA Parent Site / Central HQ \u0DC0\u0DD9\u0DAD \u0D86\u0DB4\u0DC3\u0DD4 \u0DBA\u0DD0\u0DC0\u0DD2\u0DBA \u0DC4\u0DD0\u0D9A.`
  },
  {
    id: "procurement-po",
    suggestedTab: "procurement",
    keywords: ["procurement", "supplier", "purchase order", "po", "debit note", "rtv", "settlement", "vendor"],
    phrases: [
      "create purchase order",
      "supplier orders",
      "supplier return",
      "debit note",
      "supplier po"
    ],
    answerEn: () => `**How to Manage Supplier Orders (Bulk PO), Serialized GRN Batches, Supplier Returns (RTV) & Debit Notes:**

1. **Create a Purchase Order (Normal Bulk Qty):** Open **Supplier Orders (PO)** and click **+ New Purchase Order**. Order materials OR machinery/tools/vehicles in normal bulk quantities (e.g., *Drill \u2014 Qty: 10*) \u2014 no serial numbers are entered on POs.
2. **Full or Partial Multi-Item GRN Receipt (1-by-1 Serials at GRN):** When goods arrive, click **Receive GRN** on the PO. For any serialized item (\`Machinery / Tools / Vehicles\`), enter exact 1-by-1 unique Serial Numbers via **Scan**, **Manual Typing**, or **"Auto-Generate Serials"** before saving into **Main Central Stock**.
3. **Supplier Returns (RTV) & Debit Notes:** For defective or damaged deliveries, create a **Supplier Return**, dispatch with Gate Pass & vehicle details, print an official **Debit Note**, and record supplier settlement (Replacement, Credit Note, or Refund).`,
    answerSi: () => `**Supplier Orders (Bulk PO), Serialized GRN \u0DB7\u0DCF\u0DBB\u0D9C\u0DD0\u0DB1\u0DD3\u0DB8, Supplier Returns (RTV) \u0DC3\u0DC4 Debit Notes:**

1. **Purchase Order \u0DC3\u0DD1\u0DAF\u0DD3\u0DB8 (\u0DC3\u0DCF\u0DB8\u0DCF\u0DB1\u0DCA\u200D\u0DBA Bulk \u0DB4\u0DCA\u200D\u0DBB\u0DB8\u0DCF\u0DAB\u0DBA\u0DD9\u0DB1\u0DCA):** **"Supplier Orders (PO)"** \u0DC0\u0DD9\u0DAD \u0D9C\u0DDC\u0DC3\u0DCA \u0DC3\u0DCF\u0DB8\u0DCF\u0DB1\u0DCA\u200D\u0DBA Bulk \u0DB4\u0DCA\u200D\u0DBB\u0DB8\u0DCF\u0DAB\u0DBA\u0DD9\u0DB1\u0DCA PO \u0DC3\u0DCF\u0DAF\u0DB1\u0DCA\u0DB1 (PO \u0DC4\u0DD2 Serial Numbers \u0DAF\u0DD0\u0DB8\u0DD2\u0DBA \u0DBA\u0DD4\u0DAD\u0DD4 \u0DB1\u0DD0\u0DAD).
2. **PO \u0D91\u0D9A\u0DA7 \u0DB6\u0DA9\u0DD4 \u0DB7\u0DCF\u0DBB\u0D9C\u0DD0\u0DB1\u0DD3\u0DB8 (GRN \u0DC4\u0DD2 1-by-1 Serials):** Supplier \u0DB6\u0DA9\u0DD4 \u0D91\u0DC0\u0DD6 \u0DB4\u0DC3\u0DD4 **"Receive GRN"** \u0D9A\u0DCA\u0DBD\u0DD2\u0D9A\u0DCA \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1. Serialized \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9 (**Machinery / Tools / Vehicles**) \u0DC3\u0DB3\u0DC4\u0DCF **Scan**, **Manual Typing**, \u0DC4\u0DDD **"Auto-Generate Serials"** \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA \u0D91\u0D9A\u0DD2\u0DB1\u0DCA \u0D91\u0D9A \u0D85\u0DB1\u0DB1\u0DCA\u200D\u0DBA Serial Numbers \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DBB Main Central Stock \u0DC0\u0DD9\u0DAD \u0DB7\u0DCF\u0DBB\u0D9C\u0DB1\u0DCA\u0DB1.
3. **Supplier Return & Debit Note:** \u0DC4\u0DCF\u0DB1\u0DD2 \u0DC0\u0DD6 \u0DB6\u0DA9\u0DD4 Gate Pass \u0DC3\u0DC4 **Debit Note** \u0DC3\u0DB8\u0D9F Supplier \u0DC0\u0DD9\u0DAD \u0D86\u0DB4\u0DC3\u0DD4 \u0DBA\u0DD0\u0DC0\u0DD3\u0DB8\u0DA7 Supplier Return \u0DB7\u0DCF\u0DC0\u0DD2\u0DAD\u0DCF \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1.`
  },
  {
    id: "client-foc-balance-slt-annex1-stages",
    suggestedTab: "client-foc-balance",
    keywords: [
      "slt",
      "slt-mobitel",
      "slt mobitel",
      "annex 1",
      "annex1",
      "slt reconciliation",
      "foc balance",
      "client foc balance",
      "pat pending",
      "pat completed",
      "invoice hq",
      "invoiced",
      "closed",
      "stage stepper",
      "4-step",
      "4 step",
      "reconciliation stage",
      "pre-export",
      "verify project stages",
      "4-day",
      "4 day",
      "overdue",
      "aging",
      "deviation",
      "offline",
      "drum",
      "dialog",
      "hutch",
      "client preset",
      "industry lock",
      "non-foc"
    ],
    phrases: [
      "slt reconciliation format",
      "slt annex 1",
      "client foc balance",
      "4-step foc stage",
      "4 step foc",
      "foc stage stepper",
      "wip - pat pending",
      "wip-pat pending",
      "pat completed",
      "invoice hq submission pending",
      "invoiced / closed",
      "mark pat completed",
      "mark invoiced",
      "verify project stages before export",
      "pre-export review gate",
      "looks good \u2014 download excel now",
      "4-day overdue",
      "overdue 4+ days",
      "non-foc project",
      "slt excel",
      "slt format",
      "annex 1 excel",
      "pat iwara",
      "dina 4",
      "4 days overdue",
      "client register",
      "new client register"
    ],
    answerEn: () => `**Client FOC Balance, Official 5-Sheet SLT Reconciliation Format (Annex 1), 4-Step FOC Stage Workflow & 4-Day Overdue Reminders:**

1. **SLT Reconciliation Format (Default) vs. Standard FOC Balance ("Client FOC Balance"):**
   \u2022 **"SLT Reconciliation Format"** is shown first and selected by default, organizing live FOC data into all 5 official Annex 1 tabs: **(1) Store Location Details**, **(2) Physical Stock details** (with Drum/Serial No.; blank SLT Item Code displays **"OFFLINE"**), **(3) WIP-PAT pending**, **(4) PAT Completed (Invoice HQ Submission Pending)**, and **(5) Summary** (enter \`Quantity (SLT system Qty) [a]\` inline to see live \`Deviation [a-b]\` + auto-generated \`SUMIF\`/\`SUMIFS\` formulas in \`.xlsx\`).
   \u2022 Switch to **"Standard FOC Balance"** anytime for multi-client reconciliation with inline Client Statement Qty & Variance. The unified filter bar (Scope: All Island-wide / Area-Store / Project, Store, Project, Client, Manager, Stage / Overdue 4+ Days, Search) applies identically to screen tables and exports.

2. **4-Step FOC Reconciliation Stage Workflow (FOC-Triggered Only & Strict No-Downgrade Rule):**
   \u2022 **Strict Non-FOC Project Isolation:** New projects start with NO reconciliation stage assigned. Projects with no linked Client FOC records NEVER show the 4-step stepper, NEVER trigger aging alerts, and remain strictly excluded from **Client FOC Balance** and **SLT Annex 1**.
   \u2022 **Stage 1 \u2014 In Stock / Store:** Auto-activates **ONLY** when Client FOC Stock-In is logged against that project (recording \`stageUpdatedAt\`).
   \u2022 **Stage 2 \u2014 WIP - PAT Pending:** Auto-promotes the moment any FOC requisition/issue or FOC usage is saved (strict **No-Downgrade Rule**: never overwrites Stage 3 or Stage 4).
   \u2022 **Stage 3 \u2014 PAT Completed (Invoice HQ Submission Pending):** Strictly manual via 1-click **"Mark PAT Completed ->"** button (or the quick inline prompt when changing an FOC project's general \`Status\` to **Completed**).
   \u2022 **Stage 4 \u2014 Invoiced / Closed:** Strictly manual via 1-click **"Mark Invoiced / Closed \u2713"** with confirmation (excluded from active Annex 1 open stock while preserved in Standard FOC history).

3. **Pre-Export Review Gate ("Verify Project Stages Before Export"):**
   \u2022 Clicking **Export Official SLT Annex 1 (.xlsx)** first opens the **"Verify Project Stages Before Export"** modal listing all active \`WIP - PAT Pending\` and \`PAT Completed - Inv Pending\` projects with 1-click advance buttons, followed by **"Looks Good \u2014 Download Excel Now"**.

4. **4-Day Overdue Stage Reminders & Industry-Locked Client Presets:**
   \u2022 FOC projects staying in \`WIP - PAT Pending\` or \`PAT Completed - Inv Pending\` for **4+ days** trigger an amber reminder banner on **Client FOC Balance** and a subtle indicator on the **Dashboard** with a 1-click **Overdue 4+ Days** filter.
   \u2022 Under **Master Registrations -> New Client Register**, presets list **SLT-Mobitel** first (plus **Dialog Axiata**, **Hutch**, and **Custom**). Preset client names lock against editing (editable only for **Custom**), and Client Industry automatically locks to your tenant's registered industry.`,
    answerSi: () => `**Client FOC Balance, \u0DB1\u0DD2\u0DBD \u0DB4\u0DD2\u0DA7\u0DD4 5 SLT Reconciliation Format (Annex 1), \u0DB4\u0DD2\u0DBA\u0DC0\u0DBB 4 FOC \u0D85\u0DAF\u0DD2\u0DBA\u0DBB \u0DC3\u0DC4 \u0DAF\u0DD2\u0DB1 4+ \u0DB4\u0DCA\u200D\u0DBB\u0DB8\u0DCF\u0DAF \u0DB8\u0DAD\u0D9A\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DCA:**

1. **SLT Reconciliation Format (Default \u0DB4\u0DD2\u0DA7\u0DD4 5 Annex 1) \u0DC3\u0DC4 Standard FOC Balance ("Client FOC Balance"):**
   \u2022 \u0DB4\u0DCA\u200D\u0DBB\u0DAE\u0DB8\u0DBA\u0DD9\u0DB1\u0DCA \u0DC3\u0DC4 Default \u0DBD\u0DD9\u0DC3 **"SLT Reconciliation Format"** \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DB1 \u0D85\u0DAD\u0DBB \u0D91\u0DC4\u0DD2 \u0DB1\u0DD2\u0DBD Annex 1 \u0DB4\u0DD2\u0DA7\u0DD4 5\u0DB8 \u0D87\u0DAD: **(1) Store Location Details**, **(2) Physical Stock details** (Drum/Serial No. \u0DC3\u0DB8\u0D9F; SLT Item Code \u0DB1\u0DD0\u0DAD\u0DD2 \u0D85\u0DBA\u0DD2\u0DAD\u0DB8 **"OFFLINE"** \u0DBD\u0DD9\u0DC3 \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DBA\u0DD2), **(3) WIP-PAT pending**, **(4) PAT Completed (Invoice HQ Submission Pending)**, \u0DC3\u0DC4 **(5) Summary** (\`SLT system Qty [a]\` \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DBB \u0DC3\u0DA2\u0DD3\u0DC0\u0DD3 \`Deviation [a-b]\` \u0DC4\u0DCF \u0DC3\u0DCA\u0DC0\u0DBA\u0D82\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA \`SUMIF\`/\`SUMIFS\` Excel \u0DC3\u0DD6\u0DAD\u0DCA\u200D\u0DBB \u0DBD\u0DB6\u0DCF\u0D9C\u0DB1\u0DCA\u0DB1).
   \u2022 \u0DC0\u0DD9\u0DB1\u0DAD\u0DCA Clients \u0DC3\u0DB3\u0DC4\u0DCF **"Standard FOC Balance"** \u0DA7\u0DD0\u0DB6\u0DCA \u0D91\u0D9A \u0DB7\u0DCF\u0DC0\u0DD2\u0DAD \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A. \u0D89\u0DC4\u0DC5 Filter \u0DAD\u0DD3\u0DBB\u0DD4\u0DC0 (All Island-wide / Area-Store / Project, Store, Project, Client, Manager, Stage / Overdue 4+ Days) \u0DAD\u0DD2\u0DBB\u0DBA\u0DA7 \u0DC4\u0DCF Excel \u0DC0\u0DCF\u0DBB\u0DCA\u0DAD\u0DCF\u0DC0\u0DA7 \u0D91\u0D9A \u0DBD\u0DD9\u0DC3 \u0D9A\u0DCA\u200D\u0DBB\u0DD2\u0DBA\u0DCF\u0DAD\u0DCA\u0DB8\u0D9A \u0DC0\u0DDA.

2. **\u0DC3\u0DCA\u0DC0\u0DBA\u0D82\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA \u0DB4\u0DD2\u0DBA\u0DC0\u0DBB 4 FOC \u0D85\u0DAF\u0DD2\u0DBA\u0DBB (FOC \u0D87\u0DAD\u0DD2 Projects \u0DC3\u0DB3\u0DC4\u0DCF \u0DB4\u0DB8\u0DAB\u0DD2 & No-Downgrade \u0DB1\u0DD3\u0DAD\u0DD2\u0DBA):**
   \u2022 **FOC-\u0DB1\u0DDC\u0DC0\u0DB1 Projects \u0DC0\u0DD9\u0DB1\u0DCA\u0D9A\u0DD2\u0DBB\u0DD3\u0DB8:** \u0D85\u0DBD\u0DD4\u0DAD\u0DCA Project \u0D91\u0D9A\u0D9A\u0DCA Register \u0D9A\u0DBB\u0DAF\u0DCA\u0DAF\u0DD3 FOC Stage \u0D91\u0D9A\u0D9A\u0DCA \u0DB1\u0DDC\u0DC0\u0DD0\u0DA7\u0DDA. Client FOC \u0DC0\u0DCF\u0DBB\u0DCA\u0DAD\u0DCF \u0DB1\u0DDC\u0DB8\u0DD0\u0DAD\u0DD2 Projects \u0DC0\u0DBD 4-Step Stepper \u0DC4\u0DDD Alerts \u0D9A\u0DD2\u0DC3\u0DD2\u0DC0\u0DD2\u0DA7\u0DD9\u0D9A \u0DB1\u0DDC\u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DB1 \u0D85\u0DAD\u0DBB Client FOC Balance \u0DC3\u0DC4 SLT Annex 1 \u0DC0\u0DBD\u0DD2\u0DB1\u0DCA \u0DC0\u0DD9\u0DB1\u0DCA\u0DC0 \u0DB4\u0DC0\u0DAD\u0DD3.
   \u2022 **\u0DB4\u0DD2\u0DBA\u0DC0\u0DBB 1 \u2014 In Stock / Store:** Project \u0D91\u0D9A\u0DA7 Client FOC Stock-In \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DC5 \u0DC0\u0DD2\u0DA7 **\u0DB4\u0DB8\u0DAB\u0D9A\u0DCA** \u0DC3\u0DCA\u0DC0\u0DBA\u0D82\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA\u0DC0 \u0DC3\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA \u0DC0\u0DDA.
   \u2022 **\u0DB4\u0DD2\u0DBA\u0DC0\u0DBB 2 \u2014 WIP - PAT Pending:** FOC \u0DB6\u0DA9\u0DD4 \u0D89\u0DBD\u0DCA\u0DBD\u0DD4\u0DB8\u0DCA/\u0DB1\u0DD2\u0D9A\u0DD4\u0DAD\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0D9A\u0DCA \u0DC4\u0DDD FOC Usage \u0DC3\u0DA7\u0DC4\u0DB1\u0DCA \u0D9A\u0DC5 \u0DC3\u0DD0\u0DAB\u0DD2\u0DB1\u0DCA \u0D89\u0DB6\u0DDA\u0DB8 \u0D89\u0DAF\u0DD2\u0DBB\u0DD2\u0DBA\u0DA7 \u0DBA\u0DBA\u0DD2 (\u0DAF\u0DD0\u0DA9\u0DD2 **No-Downgrade \u0DB1\u0DD3\u0DAD\u0DD2\u0DBA**: \u0DAF\u0DD0\u0DB1\u0DA7\u0DB8\u0DAD\u0DCA \u0DB4\u0DD2\u0DBA\u0DC0\u0DBB 3 \u0DC4\u0DDD 4 \u0DC4\u0DD2 \u0D87\u0DAD\u0DD2 Projects \u0D86\u0DB4\u0DC3\u0DD4 \u0DB4\u0DC4\u0DC5\u0DA7 \u0DB1\u0DDC\u0DC0\u0DD0\u0DA7\u0DDA).
   \u2022 **\u0DB4\u0DD2\u0DBA\u0DC0\u0DBB 3 \u2014 PAT Completed (Invoice HQ Submission Pending):** 1-Click **"Mark PAT Completed ->"** \u0DB6\u0DA7\u0DB1\u0DCA \u0D91\u0D9A\u0DD9\u0DB1\u0DCA \u0DC4\u0DDD Project \`Status\` \u0D91\u0D9A **Completed** \u0D9A\u0DC5 \u0DC0\u0DD2\u0DA7 \u0D91\u0DB1 Smart Prompt \u0D91\u0D9A\u0DD9\u0DB1\u0DCA Manually \u0DC3\u0D9A\u0DC3\u0DB1\u0DCA\u0DB1.
   \u2022 **\u0DB4\u0DD2\u0DBA\u0DC0\u0DBB 4 \u2014 Invoiced / Closed:** \u0DAD\u0DC4\u0DC0\u0DD4\u0DBB\u0DD4 \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0D9A\u0DD2\u0DB1\u0DCA \u0DB4\u0DC3\u0DD4 **"Mark Invoiced / Closed \u2713"** \u0DBD\u0DD9\u0DC3 Manually \u0DC0\u0DC3\u0DCF \u0DAF\u0DB8\u0DB1\u0DCA\u0DB1 (\u0DC3\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA Annex 1 \u0DC0\u0DBD\u0DD2\u0DB1\u0DCA \u0D89\u0DC0\u0DAD\u0DCA \u0DC0\u0DD3 Standard FOC \u0D89\u0DAD\u0DD2\u0DC4\u0DCF\u0DC3\u0DBA\u0DDA \u0DC3\u0DD4\u0DBB\u0DD0\u0D9A\u0DDA).

3. **Export \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DA7 \u0DB4\u0DD9\u0DBB \u0D85\u0DAF\u0DD2\u0DBA\u0DBB \u0DB4\u0DBB\u0DD3\u0D9A\u0DCA\u0DC2\u0DCF\u0DC0 ("Verify Project Stages Before Export"):**
   \u2022 **"Export Official SLT Annex 1 (.xlsx)"** \u0D9A\u0DCA\u0DBD\u0DD2\u0D9A\u0DCA \u0D9A\u0DC5 \u0DC0\u0DD2\u0DA7 \u0DB8\u0DD4\u0DBD\u0DD2\u0DB1\u0DCA\u0DB8 **"Verify Project Stages Before Export"** \u0D9A\u0DC0\u0DD4\u0DC5\u0DD4\u0DC0 \u0DC0\u0DD2\u0DC0\u0DD8\u0DAD \u0DC0\u0DD3 \u0DC3\u0DD2\u0DBA\u0DBD\u0DD4\u0DB8 \`WIP - PAT Pending\` \u0DC3\u0DC4 \`PAT Completed - Inv Pending\` Projects 1-Click Advance \u0DB6\u0DA7\u0DB1\u0DCA \u0DC3\u0DB8\u0D9F \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DBA\u0DD2. \u0DC3\u0DD2\u0DBA\u0DBD\u0DCA\u0DBD \u0DB1\u0DD2\u0DC0\u0DD0\u0DBB\u0DAF\u0DD2 \u0DB1\u0DB8\u0DCA **"Looks Good \u2014 Download Excel Now"** \u0D9A\u0DCA\u0DBD\u0DD2\u0D9A\u0DCA \u0D9A\u0DBB Excel \u0D9C\u0DDC\u0DB1\u0DD4\u0DC0 \u0DB6\u0DCF\u0D9C\u0DB1\u0DCA\u0DB1.

4. **\u0DAF\u0DD2\u0DB1 4+ \u0DB4\u0DCA\u200D\u0DBB\u0DB8\u0DCF\u0DAF \u0DB8\u0DAD\u0D9A\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DCA \u0DC3\u0DC4 Industry-Locked Client Presets:**
   \u2022 FOC Project \u0D91\u0D9A\u0D9A\u0DCA \u0DAF\u0DD2\u0DB1 4\u0D9A\u0DA7 \u0DC0\u0DA9\u0DCF \`WIP - PAT Pending\` \u0DC4\u0DDD \`PAT Completed - Inv Pending\` \u0D85\u0DAF\u0DD2\u0DBA\u0DBB\u0DDA \u0DB4\u0DC0\u0DAD\u0DD3 \u0DB1\u0DB8\u0DCA **Client FOC Balance** \u0D89\u0DC4\u0DC5\u0DD2\u0DB1\u0DCA Amber \u0DAD\u0DD3\u0DBB\u0DD4\u0DC0\u0D9A\u0DCA \u0DC3\u0DC4 **Dashboard** \u0DC4\u0DD2 \u0DAF\u0DD0\u0DB1\u0DCA\u0DC0\u0DD3\u0DB8\u0D9A\u0DCA \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DCF 1-Click \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA **Overdue 4+ Days** Filter \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A.
   \u2022 **Master Registrations -> New Client Register** \u0DC4\u0DD2 **SLT-Mobitel** \u0DB8\u0DD4\u0DBD\u0DD2\u0DB1\u0DCA\u0DB8 (\u0DC3\u0DC4 **Dialog Axiata**, **Hutch**, **Custom**) \u0D87\u0DAD. Preset \u0DAD\u0DDA\u0DBB\u0DD6 \u0DC0\u0DD2\u0DA7 Client \u0DB1\u0DB8 Lock \u0DC0\u0DB1 \u0D85\u0DAD\u0DBB **Custom** \u0DC3\u0DB3\u0DC4\u0DCF \u0DB4\u0DB8\u0DAB\u0D9A\u0DCA Edit \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A; Client Industry \u0D91\u0D9A \u0D86\u0DBA\u0DAD\u0DB1\u0DBA\u0DDA Industry \u0D91\u0D9A\u0DA7 \u0DC3\u0DCA\u0DC0\u0DBA\u0D82\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA\u0DC0 Lock \u0DC0\u0DDA.`
  },
  {
    id: "client-foc",
    suggestedTab: "client-free-stock",
    keywords: [
      "client free",
      "foc",
      "free issue",
      "customer supplied",
      "principal",
      "client stock",
      "free stock",
      "allocated site branch",
      "reassign",
      "edit foc",
      "waradila",
      "central foc",
      "returnable",
      "all areas"
    ],
    phrases: [
      "client free stock",
      "free of charge",
      "client material",
      "under main project",
      "wrong project foc",
      "correct foc",
      "foc waradila",
      "central foc",
      "free stock report"
    ],
    answerEn: () => `**How Client Free Stock (FOC) Stock-In, Auto Stage 1 Activation, Central FOC Badges & Reconciliation Work:**

1. **Log Client FOC (+ Log Client Free Stock):** Select **\u{1F3E2} Under Main Project** (including **Main Project for New Connections**) or **\u{1F4C4} Individual Project** and enter optional **Drum / Serial No.** Physical stock enters **Main Central Warehouse**, while **Allocated Site Branch** automatically locks to the project's branch \u2014 or choose **\u{1F310} ALL AREAS** so any branch can draw from it.
2. **Automatic FOC Stage 1 -> Stage 2 Progression:** Logging Client FOC Stock-In automatically activates **Stage 1 (In Stock / Store)** on that project (non-FOC projects stay completely unset and isolated). The moment FOC items are requisitioned/issued or consumed, the project auto-promotes to **Stage 2 (WIP - PAT Pending)** without ever downgrading manual **PAT Completed** or **Invoiced / Closed** stages.
3. **Site Branch Stock "Central FOC" Badge & Client FOC Balance / SLT Annex 1:** Inside **Site Branch Stock**, stock sourced from Central FOC displays a highlighted **\u{1F381} Central FOC** tag. Open **Client FOC Balance** for the default 5-Sheet **SLT Reconciliation Format (Annex 1)** Excel export (with Pre-Export Review Gate & 4-day overdue reminders) or **Standard FOC Balance**.
4. **Color-Coded Main/Sub-Project Cards & Central Printable Reports:** Color-coded Main Project cards show each Sub-Project below with a consolidated completion balance, and Admins can reassign mis-logged FOC vouchers anytime.`,
    answerSi: () => `**Client Free Stock (FOC) \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8, \u0DC3\u0DCA\u0DC0\u0DBA\u0D82\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA Stage 1 \u0DC3\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA \u0DC0\u0DD3\u0DB8, "Central FOC" Badge \u0DC3\u0DC4 \u0DC0\u0DCF\u0DBB\u0DCA\u0DAD\u0DCF:**

1. **Client FOC \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8 (+ Log Client Free Stock):** Project \u0D91\u0D9A \u0DAD\u0DDA\u0DBB\u0DD6 \u0DC0\u0DD2\u0DA7 **Allocated Site Branch** \u0D91\u0D9A \u0D91\u0DB8 Project \u0D91\u0D9A\u0DDA \u0DC1\u0DCF\u0D9B\u0DCF\u0DC0\u0DA7 Lock \u0DC0\u0DDA (\u0DB1\u0DD0\u0DAD\u0DD2\u0DB1\u0DB8\u0DCA **\u{1F310} ALL AREAS** \u0DBD\u0DD9\u0DC3 **\u0D95\u0DB1\u0DD1\u0DB8 Site \u0D91\u0D9A\u0D9A\u0DA7** \u0DB1\u0DD2\u0D9A\u0DD4\u0DAD\u0DCA \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A). \u0D85\u0DC0\u0DC1\u0DCA\u200D\u0DBA \u0DB1\u0DB8\u0DCA **Drum / Serial No.** \u0DAF \u0DC3\u0DA7\u0DC4\u0DB1\u0DCA \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A.
2. **\u0DC3\u0DCA\u0DC0\u0DBA\u0D82\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA Stage 1 -> Stage 2 \u0D89\u0DAF\u0DD2\u0DBB\u0DD2 \u0D9C\u0DB8\u0DB1:** Client FOC Stock-In \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DC5 \u0DC3\u0DD0\u0DAB\u0DD2\u0DB1\u0DCA \u0D91\u0DB8 Project \u0D91\u0D9A\u0DA7 **Stage 1 (In Stock / Store)** \u0D89\u0DB6\u0DDA\u0DB8 \u0DC3\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA \u0DC0\u0DDA (FOC \u0DB1\u0DDC\u0DB8\u0DD0\u0DAD\u0DD2 Projects \u0DC0\u0DBD\u0DA7 Stage \u0DB1\u0DDC\u0DC0\u0DD0\u0DA7\u0DDA). FOC \u0DB6\u0DA9\u0DD4 \u0D89\u0DBD\u0DCA\u0DBD\u0DD4\u0DB8\u0DCA/\u0DB1\u0DD2\u0D9A\u0DD4\u0DAD\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0D9A\u0DCA \u0DC4\u0DDD Usage \u0DC3\u0DA7\u0DC4\u0DB1\u0DCA \u0D9A\u0DC5 \u0DC3\u0DD0\u0DAB\u0DD2\u0DB1\u0DCA **Stage 2 (WIP - PAT Pending)** \u0DC0\u0DD9\u0DAD \u0D89\u0DB6\u0DDA\u0DB8 \u0DBA\u0DB1 \u0D85\u0DAD\u0DBB Manually \u0DC3\u0DD0\u0D9A\u0DC3\u0DD6 **PAT Completed** / **Invoiced** \u0D85\u0DAF\u0DD2\u0DBA\u0DBB \u0DB4\u0DC4\u0DC5\u0DA7 \u0DB1\u0DDC\u0DC0\u0DD0\u0DA7\u0DDA.
3. **Site Branch Stock "Central FOC" & Client FOC Balance (SLT Annex 1):** Site Branch Stock \u0DC4\u0DD2 FOC \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9 **"\u{1F381} Central FOC"** Badge \u0D91\u0D9A\u0DD9\u0DB1\u0DCA \u0DC0\u0DD9\u0DB1\u0DCA \u0D9A\u0DBB \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DBA\u0DD2. \u0DB1\u0DD2\u0DBD \u0DB4\u0DD2\u0DA7\u0DD4 5 **SLT Reconciliation Format (Annex 1)** Excel export (Pre-Export \u0DB4\u0DBB\u0DD3\u0D9A\u0DCA\u0DC2\u0DCF\u0DC0 \u0DC3\u0DC4 \u0DAF\u0DD2\u0DB1 4+ \u0DB8\u0DAD\u0D9A\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DCA \u0DC3\u0DB8\u0D9F) \u0DC3\u0DB3\u0DC4\u0DCF **Client FOC Balance** \u0DB4\u0DD2\u0DA7\u0DD4\u0DC0\u0DA7 \u0DBA\u0DB1\u0DCA\u0DB1.
4. **Main/Sub-Project Cards & Central Reports:** \u0DC3\u0DD1\u0DB8 Item \u0D91\u0D9A\u0D9A\u0DA7\u0DB8 \u0DC0\u0DD9\u0DB1 \u0DC0\u0DD9\u0DB1\u0DB8 \u0DC4\u0DDD \u0DB8\u0DD4\u0DC5\u0DD4 Project \u0D91\u0D9A\u0DA7\u0DB8 A4/PDF Report \u0DBD\u0DB6\u0DCF\u0D9C\u0DAD \u0DC4\u0DD0\u0D9A\u0DD2 \u0D85\u0DAD\u0DBB \u0DC0\u0DD0\u0DBB\u0DAF\u0DD2 Project \u0D91\u0D9A\u0D9A\u0DA7 \u0DC0\u0DD0\u0DA7\u0DD4\u0DAB\u0DD4 FOC \u0DC0\u0DC0\u0DD4\u0DA0\u0DBB Admin \u0DC4\u0DA7 Edit \u0D9A\u0DBB \u0DB8\u0DCF\u0DBB\u0DD4 \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A.`
  },
  {
    id: "items-barcodes-machinery",
    suggestedTab: "items",
    keywords: ["barcode", "qr", "scanner", "usb scanner", "camera scan", "machinery", "plant", "equipment", "excel import", "item catalog", "scan now", "image", "photo", "200kb", "print with image"],
    phrases: [
      "item catalog",
      "plant & equipment",
      "print barcode",
      "barcode scanner",
      "import items excel",
      "scan now",
      "item image",
      "print with image",
      "200kb"
    ],
    answerEn: (ctx) => `**Item Catalog, Auto-Compressed Item Photos (<200KB) in PO & Return Dropdowns, "Print with Image" & Single-Shot Scanner:**

\u2022 **Item Catalog & Plant/Equipment:** Open **Item Catalog** or **Plant & Equipment** (sequential **ITM-0001** / **MCH-0001** codes).
\u2022 **Item Photos (<200KB) Across Dropdowns & "Print with Image":** Attach an optional Item Photo (auto-compressed under 200KB). Item thumbnails automatically display inside dropdown lists when creating **Purchase Orders (PO)**, **Stock Requisitions (RN)**, **Team Returns (RV)**, and **Branch Returns (BRM)**, and vouchers include a **"Print with Image"** toggle.
\u2022 **Excel Bulk Import / Export:** Import via **Sync**, **Append Only**, or **Replace** modes.
\u2022 **Single-Shot Barcode Scanner ("Scan Now"):** Detects once and auto-hides the camera to prevent duplicate scans.

\u{1F4CC} *Current Catalog:* **${ctx.activeItemsCount ?? 0}** active items (**${ctx.lowStockItemsCount ?? 0}** low-stock alerts).`,
    answerSi: (ctx) => `**Item Catalog, PO \u0DC4\u0DCF Return Dropdown \u0DC0\u0DBD \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DB1 Item Images (<200KB), "Print with Image" \u0DC3\u0DC4 Single-Shot Scanner:**

\u2022 **Item Catalog & Plant/Equipment:** 0001 \u0DC3\u0DD2\u0DA7 \u0D85\u0D82\u0D9A\u0DB1\u0DBA \u0DC0\u0DB1 \u0DC3\u0DD2\u0DBA\u0DBD\u0DD4\u0DB8 \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9 \u0DC3\u0DC4 \u0DBA\u0DB1\u0DCA\u0DAD\u0DCA\u200D\u0DBB\u0DDD\u0DB4\u0D9A\u0DBB\u0DAB.
\u2022 **Dropdown \u0DC0\u0DBD Item Photo \u0DC3\u0DC4 "Print with Image":** \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9\u0DBA\u0D9A\u0DA7 Photo \u0D91\u0D9A\u0D9A\u0DCA \u0D91\u0D9A\u0DCA \u0D9A\u0DC5 \u0DC0\u0DD2\u0DA7 (200KB \u0DA7 \u0D85\u0DA9\u0DD4\u0DC0\u0DD9\u0DB1\u0DCA Auto-Compress \u0DC0\u0DDA) **Purchase Orders (PO)**, **Requisitions (RN)**, **Team Returns (RV)** \u0DC3\u0DC4 **Branch Returns (BRM)** \u0DAF\u0DB8\u0DB1 Dropdown \u0DBD\u0DD0\u0DBA\u0DD2\u0DC3\u0DCA\u0DAD\u0DD4 \u0DAD\u0DD4\u0DC5\u0DAF \u0D91\u0DB8 \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9\u0DBA\u0DDA \u0DBB\u0DD6\u0DB4\u0DBA \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DBA\u0DD2. Print \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DDA\u0DAF\u0DD3 **"Print with Image"** \u0DB7\u0DCF\u0DC0\u0DD2\u0DAD \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A.
\u2022 **Single-Shot Barcode Scanner ("Scan Now"):** \u0D91\u0D9A \u0DC0\u0DBB\u0D9A\u0DCA Detect \u0DC0\u0DD6 \u0DC3\u0DD0\u0DAB\u0DD2\u0DB1\u0DCA Camera \u0D91\u0D9A \u0D89\u0DB6\u0DDA\u0DB8 \u0DB1\u0DAD\u0DBB \u0DC0\u0DDA.

\u{1F4CC} *\u0DAF\u0DD0\u0DB1\u0DA7 \u0DB4\u0DAF\u0DCA\u0DB0\u0DAD\u0DD2\u0DBA\u0DDA:* \u0DC3\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA Items **${ctx.activeItemsCount ?? 0}**\u0D9A\u0DCA \u0D87\u0DAD.`
  },
  {
    id: "registrations-setup",
    suggestedTab: "registrations",
    keywords: ["register", "master setup", "master registrations", "new branch", "new site", "new team", "crew member", "team member", "add new category", "11 categories", "client register"],
    phrases: [
      "how to register",
      "master registrations",
      "register a branch",
      "register a team",
      "add team members",
      "add new category",
      "new client register",
      "add items",
      "site ekak hadanne",
      "team ekak hadanne"
    ],
    answerEn: (ctx) => `**Master Registrations Split-Pill Tabs, 11 Contracting Categories (+ Add New Category) & Tenant Governance:**

\u2022 **Glossy Split-Pill Tabs in Master Registrations:** Switch cleanly between **Add Items**, **Add Site Branches**, **Add System Users**, **Add Field Working Teams**, and **New Client Register**.
\u2022 **11 Contracting Categories + Custom Category Builder:** The Master Item Creation Form & Item Catalog include all **11 Contracting Industry Categories** (*Electrical & Power, Telecom/FTTH, Solar PV, Water Supply, Pantry Cupboards & Joinery, Ceilings, Landscaping, Aluminum & Glazing, HVAC, CCTV/Fire, Civil & Road*) plus **"+ Add New Category..."** to create your own anytime.
\u2022 **Sites / Branches (3-Tier \xB7 20 Included + HQ):** Create **Regional Site Branches** or child **Sub-Site Branches** (Sub-Sites lock once stock or FOC is issued). Entering any **Custom / Unregistered Supervisor Name** automatically creates a linked **Branch Admin** System User (default pass \`pass123\`) editable later under **System Users**.
\u2022 **Field Teams & Users:** Main Admin controls Teams (View-Only for staff + Own-Site Team Transfers) and tracks User/Supervisor **Previous Sites, Start Dates & End Dates**.

\u{1F4CC} *Workspace Summary:* **${ctx.activeItemsCount ?? 0}** Items \xB7 **${ctx.activeSitesCount ?? 0}** Branches \xB7 **${ctx.activeTeamsCount ?? 0}** Teams.`,
    answerSi: (ctx) => `**Master Registrations Split-Pill \u0DB6\u0DA7\u0DB1\u0DCA, \u0D9A\u0DBB\u0DCA\u0DB8\u0DCF\u0DB1\u0DCA\u0DAD \u0D9A\u0DCF\u0DAB\u0DCA\u0DA9 11 (+ Add New Category) \u0DC3\u0DC4 Governance:**

\u2022 **Master Registrations Split-Pill \u0DB6\u0DA7\u0DB1\u0DCA:** **Add Items**, **Add Site Branches**, **Add System Users**, **Add Field Working Teams**, \u0DC3\u0DC4 **New Client Register** \u0DBD\u0DD9\u0DC3 \u0DB4\u0DD0\u0DC4\u0DD0\u0DAF\u0DD2\u0DBD\u0DD2\u0DC0 \u0DC0\u0DD9\u0DB1\u0DCA \u0D9A\u0DBB \u0D87\u0DAD.
\u2022 **\u0D9A\u0DBB\u0DCA\u0DB8\u0DCF\u0DB1\u0DCA\u0DAD \u0D9A\u0DCF\u0DAB\u0DCA\u0DA9 11 + Add New Category:** Item Form \u0DC4\u0DCF Catalog \u0DC4\u0DD2 \u0DB4\u0DCA\u200D\u0DBB\u0DB0\u0DCF\u0DB1 \u0D9A\u0DBB\u0DCA\u0DB8\u0DCF\u0DB1\u0DCA\u0DAD \u0D9A\u0DCF\u0DAB\u0DCA\u0DA9 11\u0DB8 \u0DB8\u0DD9\u0DB1\u0DCA\u0DB8 **\`+ Add New Category...\`** \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA \u0D85\u0DBD\u0DD4\u0DAD\u0DCA \u0D9A\u0DCF\u0DAB\u0DCA\u0DA9 \u0DC3\u0DD1\u0DAF\u0DD3\u0DB8\u0DA7\u0DAF \u0DB4\u0DD4\u0DC5\u0DD4\u0DC0\u0DB1.
\u2022 **Sites / Branches & Custom Supervisor Auto-Sync:** Regional / Sub-Site \u0DC1\u0DCF\u0D9B\u0DCF \u0DC3\u0DD1\u0DAF\u0DD3\u0DB8\u0DDA\u0DAF\u0DD3 **Custom Supervisor Name** \u0D91\u0D9A\u0D9A\u0DCA \u0DAF\u0DD4\u0DB1\u0DCA \u0DC0\u0DD2\u0DA7 \u0D91\u0DBA\u0DCF \u0DC3\u0DCA\u0DC0\u0DBA\u0D82\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA\u0DC0 **Branch Admin** User \u0D9A\u0DD9\u0DB1\u0DD9\u0D9A\u0DCA \u0DBD\u0DD9\u0DC3 Register \u0DC0\u0DD3 **System Users** \u0DAD\u0DD4\u0DC5\u0DD2\u0DB1\u0DCA Username/Email/Password Edit \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DA7 \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DBA\u0DD2.

\u{1F4CC} *\u0DAF\u0DD0\u0DB1\u0DA7 \u0DB4\u0DAF\u0DCA\u0DB0\u0DAD\u0DD2\u0DBA\u0DDA:* Items **${ctx.activeItemsCount ?? 0}**\u0D9A\u0DCA \xB7 Branches **${ctx.activeSitesCount ?? 0}**\u0D9A\u0DCA \xB7 Teams **${ctx.activeTeamsCount ?? 0}**\u0D9A\u0DCA \u0D87\u0DAD.`
  },
  {
    id: "users-roles-permissions",
    suggestedTab: "manage-users",
    keywords: ["role", "permission", "access", "user", "password", "login", "supervisor", "storekeeper", "admin", "view as", "first name", "super admin", "site history", "start date", "end date", "custom supervisor"],
    phrases: [
      "what permissions",
      "my role",
      "create user",
      "user management",
      "cannot see",
      "user kenek",
      "mage role",
      "super admin login",
      "site assignment history",
      "previous sites",
      "custom supervisor"
    ],
    answerEn: (ctx) => `**User Roles, Custom Supervisor Auto-Sync, Site Assignment History & Super Admin Login:**

You are logged in as **${ctx.userName || "User"}** with role **${ctx.userRole || "Staff"}** (Branch: **${ctx.branchName || "All Branches"}**).

\u2022 **Custom Supervisor Auto-Registration:** Adding or editing a Site Branch with a Custom Supervisor name automatically creates a linked **Branch Admin** account (default password \`pass123\`). Open **System Users** (or click **Complete User Details** on the Branch card) anytime to customize their Username, Email, Password, Role, or Sites.
\u2022 **User / Supervisor Site Assignment History:** Reassigning any User or Supervisor to a different Site Branch automatically records an **Assigned Sites History** log displaying **Previous Sites, Start Dates, and End Dates**.
\u2022 **Teams Governance:** **Main Admin** holds full Teams create/edit/delete control. All other roles see Teams as **View-Only** and can only execute **Own-Site Team Transfers** (with officer accountability logged in Team History).
\u2022 **Super Admin Central (First-Name Verified):** Full control across HQ, Regional/Sub-Sites, POs, Templates, Audit Trail & Backups; verifies First Name on login and stamps **[Name] (as Super Admin)**.`,
    answerSi: (ctx) => `**User Roles, Custom Supervisor Auto-Sync, Site Assignment History \u0DC3\u0DC4 Super Admin Login:**

\u0D94\u0DB6 \u0DAF\u0DD0\u0DB1\u0DA7 \u0DBD\u0DDC\u0D9C\u0DCA \u0DC0\u0DD3 \u0DC3\u0DD2\u0DA7\u0DD2\u0DB1\u0DCA\u0DB1\u0DDA **${ctx.userName || "User"}** \u0DBD\u0DD9\u0DC3 **${ctx.userRole || "Staff"}** \u0DAD\u0DB1\u0DAD\u0DD4\u0DBB\u0DD9\u0DB1\u0DCA (Branch: **${ctx.branchName || "All Branches"}**).

\u2022 **Custom Supervisor Auto-Sync:** Site Branch \u0D91\u0D9A\u0D9A\u0DCA \u0DC4\u0DAF\u0DAF\u0DCA\u0DAF\u0DD3 \u0DC4\u0DDD edit \u0D9A\u0DBB\u0DAF\u0DCA\u0DAF\u0DD3 Custom Supervisor \u0DB1\u0DB8\u0D9A\u0DCA \u0DAF\u0DD4\u0DB1\u0DCA \u0DC0\u0DD2\u0DA7 \u0DC3\u0DCA\u0DC0\u0DBA\u0D82\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA\u0DC0 **Branch Admin** User account \u0D91\u0D9A\u0D9A\u0DCA \u0DC4\u0DD0\u0DAF\u0DD3 Site \u0D91\u0D9A\u0DA7 link \u0DC0\u0DDA (\u0DB8\u0DD4\u0DBD\u0DCA password: \`pass123\`). \u0DB4\u0DC3\u0DD4\u0DC0 **System Users** \u0DAD\u0DD4\u0DC5 Edit \u0D9A\u0DBB Username, Email \u0DC3\u0DC4 Password \u0DC0\u0DD9\u0DB1\u0DC3\u0DCA \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A.
\u2022 **User / Supervisor Site Assignment History:** \u0D95\u0DB1\u0DD1\u0DB8 User \u0DC4\u0DDD Supervisor \u0D9A\u0DD9\u0DB1\u0DD9\u0D9A\u0DD4 \u0DC0\u0DD9\u0DB1\u0DAD\u0DCA Site \u0D91\u0D9A\u0D9A\u0DA7 Assign \u0D9A\u0DBB\u0DB1 \u0DC0\u0DD2\u0DA7 **Previous Sites, Start Dates \u0DC3\u0DC4 End Dates** \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DB1 \u0DC3\u0DB8\u0DCA\u0DB4\u0DD6\u0DBB\u0DCA\u0DAB Site History \u0DC0\u0DCF\u0DBB\u0DCA\u0DAD\u0DCF\u0DC0\u0D9A\u0DCA \u0DB4\u0DC0\u0DAD\u0DCA\u0DC0\u0DCF\u0D9C\u0DD9\u0DB1 \u0DBA\u0DBA\u0DD2.
\u2022 **Teams \u0DB4\u0DCF\u0DBD\u0DB1\u0DBA:** **Main Admin** \u0DC4\u0DD0\u0DBB \u0D85\u0DB1\u0DD2\u0DAD\u0DCA \u0DC3\u0DD2\u0DBA\u0DBD\u0DD4 Users \u0DBD\u0DA7 Teams **View-Only** \u0DC0\u0DB1 \u0D85\u0DAD\u0DBB \u0DAD\u0DB8 Site \u0D91\u0D9A\u0DDA Team Transfer \u0DB4\u0DB8\u0DAB\u0D9A\u0DCA \u0D9A\u0DBB **Team History** \u0DC4\u0DD2 \u0DC0\u0D9C\u0D9A\u0DD3\u0DB8 \u0DC3\u0DA7\u0DC4\u0DB1\u0DCA \u0D9A\u0DBB\u0DBA\u0DD2.
\u2022 **Super Admin Central (First-Name Verified):** \u0DB4\u0DD6\u0DBB\u0DCA\u0DAB \u0DB6\u0DBD\u0DAD\u0DBD \u0DC4\u0DD2\u0DB8\u0DD2 \u0D85\u0DAD\u0DBB \u0DBD\u0DDC\u0D9C\u0DCA \u0DC0\u0DD3\u0DB8\u0DDA\u0DAF\u0DD3 First Name \u0DB4\u0DBB\u0DD3\u0D9A\u0DCA\u0DC2\u0DCF \u0D9A\u0DBB **[\u0DB1\u0DB8] (as Super Admin)** \u0DBD\u0DD9\u0DC3 \u0DC3\u0DA7\u0DC4\u0DB1\u0DCA \u0DC0\u0DDA.`
  },
  {
    id: "recycle-bin-delete",
    suggestedTab: "recycle-bin",
    keywords: ["delete", "deleted", "recycle bin", "restore", "recover", "remove permanently", "makuna"],
    phrases: [
      "restore deleted",
      "accidentally deleted",
      "recycle bin",
      "delete permanently"
    ],
    answerEn: () => `**Admin Password Protection for Deletions & How to Restore Records (Recycle Bin):**

1. **Mandatory Admin Password Verification on Delete:** Whenever any record or transaction is deleted across the system, the confirmation dialog requires entering the **Admin Password** before the deletion can proceed.
2. **Open Recycle Bin:** Click **Recycle Bin** from the left sidebar (or top header trash icon).
3. **Restore or Permanently Delete:** Browse deleted **Items, Sites, Teams, Users, Projects, or Stock Transactions**. Click **Restore** to bring a record back immediately, or **Delete Permanently** (with Admin Password) to erase it forever.`,
    answerSi: () => `**\u0DAF\u0DAD\u0DCA\u0DAD \u0DB8\u0DD0\u0D9A\u0DD3\u0DB8\u0DDA\u0DAF\u0DD3 Admin Password \u0D86\u0DBB\u0D9A\u0DCA\u0DC2\u0DCF\u0DC0 \u0DC3\u0DC4 \u0DB8\u0DD0\u0D9A\u0DD4\u0DAB\u0DD4 \u0DAF\u0DAD\u0DCA\u0DAD \u0DB1\u0DD0\u0DC0\u0DAD \u0D9C\u0DD0\u0DB1\u0DD3\u0DB8 (Recycle Bin):**

1. **Delete \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DDA\u0DAF\u0DD3 Admin Password \u0D85\u0DB1\u0DD2\u0DC0\u0DCF\u0DBB\u0DCA\u0DBA \u0DC0\u0DD3\u0DB8:** \u0DB4\u0DAF\u0DCA\u0DB0\u0DAD\u0DD2\u0DBA\u0DDA \u0D95\u0DB1\u0DD1\u0DB8 \u0DAF\u0DD9\u0DBA\u0D9A\u0DCA Delete \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DDA\u0DAF\u0DD3 \u0DB1\u0DD2\u0D9A\u0DB1\u0DCA\u0DB8 Confirm \u0DC0\u0DD3\u0DB8 \u0DC0\u0DD9\u0DB1\u0DD4\u0DC0\u0DA7 **Admin Password** \u0D91\u0D9A \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8 \u0D85\u0DB1\u0DD2\u0DC0\u0DCF\u0DBB\u0DCA\u0DBA \u0D9A\u0DBB \u0D87\u0DAD.
2. **Recycle Bin \u0DC0\u0DD2\u0DC0\u0DD8\u0DAD \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8:** \u0DC0\u0DB8\u0DCA \u0DB4\u0DC3 \u0DB8\u0DD9\u0DB1\u0DD4\u0DC0\u0DD9\u0DB1\u0DCA **"Recycle Bin"** \u0DC0\u0DD9\u0DAD \u0DBA\u0DB1\u0DCA\u0DB1.
3. **Restore \u0DC4\u0DDD Delete Permanently:** \u0DB8\u0DD0\u0D9A\u0DD4\u0DAB\u0DD4 Items, Sites, Teams, Users, Projects \u0DC4\u0DDD \u0D9C\u0DB1\u0DD4\u0DAF\u0DD9\u0DB1\u0DD4 \u0DB1\u0DD0\u0DC0\u0DAD \u0DB4\u0DAF\u0DCA\u0DB0\u0DAD\u0DD2\u0DBA\u0DA7 \u0D9C\u0DD0\u0DB1\u0DD3\u0DB8\u0DA7 **"Restore"** \u0DB6\u0DA7\u0DB1\u0DCA \u0D91\u0D9A\u0DAD\u0DCA, \u0DC3\u0DCA\u0DAE\u0DD2\u0DBB\u0DC0\u0DB8 \u0D89\u0DC0\u0DAD\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DA7 **"Delete Permanently"** \u0DB6\u0DA7\u0DB1\u0DCA \u0D91\u0D9A\u0DAD\u0DCA \u0DB7\u0DCF\u0DC0\u0DD2\u0DAD\u0DCF \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1.`
  },
  {
    id: "low-stock-inventory",
    suggestedTab: "site-stock",
    keywords: ["low stock", "out of stock", "reorder", "shortage", "balance", "site branch stock", "adu"],
    phrases: ["low stock items", "check stock balance", "stock level", "branch stock"],
    answerEn: (ctx) => `**How to Check Stock Balances & Low-Stock Alerts:**

\u2022 **Main Central Stock:** View central warehouse quantities, total received, dispatched, and low-stock indicators.
\u2022 **Site Branch Stock:** Inspect inventory held at each individual branch yard (*Received \u2212 Issued to Teams \u2212 Direct Project Usage + Team Returns \u2212 Branch Returns*).
\u2022 **Team In-Hand Stock:** View materials currently held by each field squad.

\u{1F4CC} *Live Workspace Status:* Out of **${ctx.activeItemsCount ?? 0}** active items, **${ctx.lowStockItemsCount ?? 0}** item(s) are currently at or below their low-stock threshold${ctx.lowStockItemNames && ctx.lowStockItemNames.length > 0 ? ` (${ctx.lowStockItemNames.slice(0, 4).join(", ")})` : ""}.`,
    answerSi: (ctx) => `**\u0DB6\u0DA9\u0DD4 \u0DAD\u0DDC\u0D9C (Stock Balances) \u0DC3\u0DC4 Low Stock \u0DB4\u0DBB\u0DD3\u0D9A\u0DCA\u0DC2\u0DCF \u0D9A\u0DBB\u0DB1 \u0D86\u0D9A\u0DCF\u0DBB\u0DBA:**

\u2022 **Main Central Stock:** \u0DB4\u0DCA\u200D\u0DBB\u0DB0\u0DCF\u0DB1 \u0D9C\u0DB6\u0DA9\u0DCF\u0DC0\u0DDA \u0DAF\u0DD0\u0DB1\u0DA7 \u0DB4\u0DC0\u0DAD\u0DD2\u0DB1 \u0DAD\u0DDC\u0D9C \u0DB4\u0DCA\u200D\u0DBB\u0DB8\u0DCF\u0DAB\u0DBA\u0DB1\u0DCA \u0DB6\u0DBD\u0DCF\u0D9C\u0DD0\u0DB1\u0DD3\u0DB8\u0DA7.
\u2022 **Site Branch Stock:** \u0D91\u0D9A\u0DCA \u0D91\u0D9A\u0DCA Branch / Site \u0D91\u0D9A\u0DD9\u0DC4\u0DD2 \u0DB4\u0DC0\u0DAD\u0DD2\u0DB1 \u0DB6\u0DA9\u0DD4 \u0DAD\u0DDC\u0D9C \u0DC0\u0DD9\u0DB1 \u0DC0\u0DD9\u0DB1\u0DB8 \u0DB6\u0DBD\u0DCF\u0D9C\u0DD0\u0DB1\u0DD3\u0DB8\u0DA7.
\u2022 **Team In-Hand Stock:** \u0D91\u0D9A\u0DCA \u0D91\u0D9A\u0DCA Team \u0D91\u0D9A \u0D85\u0DAD\u0DDA \u0DAF\u0DD0\u0DB1\u0DA7 \u0DB4\u0DC0\u0DAD\u0DD2\u0DB1 \u0DB6\u0DA9\u0DD4 \u0DB6\u0DBD\u0DCF\u0D9C\u0DD0\u0DB1\u0DD3\u0DB8\u0DA7.

\u{1F4CC} *\u0DAF\u0DD0\u0DB1\u0DA7 \u0DB4\u0DAF\u0DCA\u0DB0\u0DAD\u0DD2\u0DBA\u0DDA:* \u0DC3\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA Items **${ctx.activeItemsCount ?? 0}** \u0D85\u0DAD\u0DBB\u0DD2\u0DB1\u0DCA Items **${ctx.lowStockItemsCount ?? 0}**\u0D9A\u0DCA Low Stock \u0DC3\u0DD3\u0DB8\u0DCF\u0DC0\u0DDA \u0DB4\u0DC0\u0DAD\u0DD3.`
  },
  {
    id: "format-settings-signers-digital-signatures",
    suggestedTab: "templates",
    keywords: [
      "format",
      "formats",
      "iso",
      "9001",
      "signer",
      "signers",
      "signature",
      "signatures",
      "digital signature",
      "letterhead",
      "tenant header",
      "prepared by",
      "approved by",
      "reviewed by",
      "athsana",
      "athsan"
    ],
    phrases: [
      "format settings",
      "document templates",
      "digital signature",
      "digital signatures",
      "iso format",
      "auto tenant header",
      "signers",
      "add digital signature",
      "draw signature",
      "upload signature",
      "prepared by",
      "approved by",
      "format hadanne",
      "signature danne",
      "signers hadanne",
      "digital signature"
    ],
    answerEn: () => `**How to Configure ISO 9001:2015 Format Settings, Auto Tenant Header, Signers & Digital Signatures ("Document Templates"):**

Open **Document Templates** from the left sidebar \u2014 it is organized into **3 clear tabs**:

**Tab 1 \u2014 "1. Section Formats (ISO Standard & Upload PDF/Image)":**
1. **Default ISO 9001:2015 Standard:** All 4 format groups (**FORMAT-01** to **FORMAT-04**) automatically default to the **ISO 9001:2015 Controlled Document Format** with your logged-in **Tenant Company Name**, Phone, Email, and Address auto-populated in the header.
` + `2. **Upload Custom PDF / Image Format (Optional):** Click **Upload PDF or Image Format** on any card to upload your company's `.concat(
      `own PDF or Image layout. Check **"Use FORMAT-01 across all GRN, FOC & Stock Return sections too"** to unify Format-01 & 02 in 1 click.
3. **Format Settings & Live A4 Studio:** Click **Customize Format Settings & Preview** on any card to adjust **Render Mode** (*Header Banner + System Table*, *Full Page Watermark*, or *Smart Grid*), **Header Crop %**, **Table Column Labels**, and **Sign-Off Titles**, then click **Save Format Settings**.

**Tab 2 \u2014 "2. Auto Tenant Header & Signers":**
1. **Company Identity & Logo:** Review your auto-loaded **Tenant Registered Company Name**, Scope Subtitle, Phone, Email, Address, and choose **Logo Monogram Text** or **Logo Image (Upload)** (click **Sync from Tenant Account** anytime to re-sync).
2. **ISO Signer Names, Designations & Department Matrix:** Enter the **Signer Full Name**, **Designation**, and **Department** for:
   \u2022 **Prepared & Checked By** (Field / Site / Store Officer)
   \u2022 **Authorized & Approved By** (Central Management / Logistics Controller)
   \u2022 **Reviewed By**, **ISO Issue Number**, and **ISO Revision Number**
3. Click **Save ISO Header & Signers**.

**Tab 3 \u2014 "3. Digital Signatures" (Draw or Upload) & Default Print Mode:**
1. Click **+ Add Digital Signature**, enter the **Signer Full Name**, **Designation / Role**, and **Department**, then either **Draw Signature** on the pad or **Upload Signature Image** (PNG/JPG) and click **Save Signature**.
2. **Off Digital Signature (Default for Printing):** Enable this checkbox in Tab 3 if you want all printed vouchers and reports to hide digital signature images by default and leave clean dashed **Hand Signature & Stamp** spaces for wet-ink pen signing.
3. **Per-Print Toggle & Auto-Match:** Saved signatures auto-match signers by name. Inside any Voucher/Report print window, you can toggle **"Off Digital Signature"** right in the top toolbar OR select **"\u270D\uFE0F Off Digital Signature (Blank Hand-Sign Space)"** per signer inside **Edit Signers & Designations** before clicking **Print** or **Save PDF**!`
    ),
    answerSi: () => `**Document Templates \u0DC4\u0DD2 ISO 9001:2015 Format Settings, Auto Tenant Header, Signers, Digital Signatures \u0DC3\u0DC4 "Off Digital Signature" \u0DC3\u0D9A\u0DC3\u0DCA \u0D9A\u0DBB\u0D9C\u0DB1\u0DCA\u0DB1\u0DCF \u0D86\u0D9A\u0DCF\u0DBB\u0DBA:**

\u0DC0\u0DB8\u0DCA \u0DB4\u0DC3 \u0DB8\u0DD9\u0DB1\u0DD4\u0DC0\u0DD9\u0DB1\u0DCA **"Document Templates"** \u0DC0\u0DD9\u0DAD \u0DB4\u0DD2\u0DC0\u0DD2\u0DC3\u0DD9\u0DB1\u0DCA\u0DB1. \u0D91\u0DC4\u0DD2 \u0DB4\u0DD0\u0DC4\u0DD0\u0DAF\u0DD2\u0DBD\u0DD2 **\u0DA7\u0DD0\u0DB6\u0DCA 3\u0D9A\u0DCA** \u0D87\u0DAD:

**1 \u0DC0\u0DB1 \u0DA7\u0DD0\u0DB6\u0DCA \u0D91\u0D9A \u2014 "1. Section Formats (ISO Standard & Upload PDF/Image)":**
1. **Default ISO 9001:2015 Format:** \u0D9A\u0DD2\u0DC3\u0DD2\u0DAF\u0DD4 \u0D9C\u0DDC\u0DB1\u0DD4\u0DC0\u0D9A\u0DCA Upload \u0DB1\u0DDC\u0D9A\u0DC5\u0DAF, \u0D9A\u0DCF\u0DAB\u0DCA\u0DA9 4\u0DB8 (**FORMAT-01** \u0DC3\u0DD2\u0DA7 **FORMAT-04**) \u0DA2\u0DCF\u0DAD\u0DCA\u200D\u0DBA\u0DB1\u0DCA\u0DAD\u0DBB **ISO 9001:2015 Controlled Document Format** \u0D91\u0D9A\u0DD9\u0DB1\u0DCA \u0DC3\u0DC4 \u0D94\u0DB6\u0DDA \u0D86\u0DBA\u0DAD\u0DB1\u0DBA\u0DDA \u0DB1\u0DB8 (**Tenant Company Name**), \u0DAF\u0DD4\u0DBB\u0D9A\u0DAE\u0DB1, Email \u0DC4\u0DCF \u0DBD\u0DD2\u0DB4\u0DD2\u0DB1\u0DBA \u0DC3\u0DCA\u0DC0\u0DBA\u0D82\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA\u0DC0 Header \u0D91\u0D9A\u0DA7 \u0DBA\u0DDC\u0DAF\u0DCF\u0D9C\u0DD9\u0DB1 \u0D9A\u0DCA\u200D\u0DBB\u0DD2\u0DBA\u0DCF\u0DAD\u0DCA\u0DB8\u0D9A \u0DC0\u0DDA.
2. **PDF / Image Upload \u0DC3\u0DC4 Unified Format:** \u0D94\u0DB6\u0DDA\u0DB8 PDF (.pdf) \u0DC4\u0DDD Image (.png/.jpg) \u0D86\u0D9A\u0DD8\u0DAD\u0DD2\u0DBA\u0D9A\u0DCA Upload \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DA7\u0DAD\u0DCA, **"Use FORMAT-01 across all GRN, FOC & Stock Return sections too"** \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA Format-01 \u0DC4\u0DCF 02 \u0D91\u0D9A\u0DC0\u0DBB \u0D92\u0D9A\u0DCF\u0DB6\u0DAF\u0DCA\u0DB0 \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DA7\u0DAD\u0DCA \u0DB4\u0DD4\u0DC5\u0DD4\u0DC0\u0DB1.
3. **Format Settings \u0DC0\u0DD9\u0DB1\u0DC3\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8:** \u0D95\u0DB1\u0DD1\u0DB8 \u0D9A\u0DCF\u0DAB\u0DCA\u0DA9\u0DBA\u0D9A **"Customize Format Settings & Preview"** \u0D9A\u0DCA\u0DBD\u0DD2\u0D9A\u0DCA \u0D9A\u0DBB \u0DAF\u0D9A\u0DD4\u0DAB\u0DD4 \u0DB4\u0DC3 Live A4 Studio \u0D91\u0D9A\u0DD9\u0DB1\u0DCA **Render Mode**, **Header Crop %**, **Table Column Names** \u0DC3\u0DC4 **Sign-Off Titles** \u0DC0\u0DD9\u0DB1\u0DC3\u0DCA \u0D9A\u0DBB Save \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A.

**2 \u0DC0\u0DB1 \u0DA7\u0DD0\u0DB6\u0DCA \u0D91\u0D9A \u2014 "2. Auto Tenant Header & Signers" (Signers \u0DC3\u0DC4 Logo \u0DC3\u0DD0\u0D9A\u0DC3\u0DD3\u0DB8):**
1. **Tenant Header & Logo:** \u0DC3\u0DCA\u0DC0\u0DBA\u0D82\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA\u0DC0 \u0DBD\u0DD0\u0DB6\u0DD3 \u0D87\u0DAD\u0DD2 \u0D86\u0DBA\u0DAD\u0DB1\u0DBA\u0DDA \u0DB1\u0DB8, \u0DAF\u0DD4\u0DBB\u0D9A\u0DAE\u0DB1, Email, \u0DBD\u0DD2\u0DB4\u0DD2\u0DB1\u0DBA \u0DB4\u0DBB\u0DD3\u0D9A\u0DCA\u0DC2\u0DCF \u0D9A\u0DBB **"Logo Monogram Text"** \u0DC4\u0DDD **"Logo Image (Upload)"** \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA \u0D86\u0DBA\u0DAD\u0DB1\u0DD2\u0D9A \u0DBD\u0DCF\u0D82\u0DA1\u0DB1\u0DBA \u0D91\u0D9A\u0DCA \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1 (**"Sync from Tenant Account"** \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA \u0DB1\u0DD0\u0DC0\u0DAD Auto-fill \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A).
2. **Signers (\u0D85\u0DAD\u0DCA\u0DC3\u0DB1\u0DCA \u0D9A\u0DBB\u0DB1 \u0DB1\u0DD2\u0DBD\u0DB0\u0DCF\u0DBB\u0DD3\u0DB1\u0DCA\u0D9C\u0DDA \u0DB1\u0DB8\u0DCA \u0DC3\u0DC4 \u0DAD\u0DB1\u0DAD\u0DD4\u0DBB\u0DD4):** **"2. ISO Signer Names, Designations & Department Matrix"** \u0DBA\u0DA7\u0DAD\u0DDA:
   \u2022 **Prepared & Checked By:** \u0DC3\u0D9A\u0DC3\u0DCA \u0D9A\u0DBB\u0DB1 \u0DB1\u0DD2\u0DBD\u0DB0\u0DCF\u0DBB\u0DD2\u0DBA\u0DCF\u0D9C\u0DDA \u0DB1\u0DB8 (Signer Full Name), \u0DAD\u0DB1\u0DAD\u0DD4\u0DBB (Designation) \u0DC3\u0DC4 \u0D85\u0D82\u0DC1\u0DBA (Department)
   \u2022 **Authorized & Approved By:** \u0D85\u0DB1\u0DD4\u0DB8\u0DAD \u0D9A\u0DBB\u0DB1 \u0DB1\u0DD2\u0DBD\u0DB0\u0DCF\u0DBB\u0DD2\u0DBA\u0DCF\u0D9C\u0DDA \u0DB1\u0DB8, \u0DAD\u0DB1\u0DAD\u0DD4\u0DBB \u0DC3\u0DC4 \u0D85\u0D82\u0DC1\u0DBA
   \u2022 **Reviewed By** \u0DC3\u0DC4 **ISO Issue / Revision Numbers** \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DBB **"Save ISO Header & Signers"** \u0D9A\u0DCA\u0DBD\u0DD2\u0D9A\u0DCA \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1.

**3 \u0DC0\u0DB1 \u0DA7\u0DD0\u0DB6\u0DCA \u0D91\u0D9A \u2014 "3. Digital Signatures" \u0DC3\u0DC4 "Off Digital Signature (Default for Printing)":**
1. **"+ Add Digital Signature"** \u0D9A\u0DCA\u0DBD\u0DD2\u0D9A\u0DCA \u0D9A\u0DBB \u0DB1\u0DD2\u0DBD\u0DB0\u0DCF\u0DBB\u0DD2\u0DBA\u0DCF\u0D9C\u0DDA \u0DB1\u0DB8, \u0DAD\u0DB1\u0DAD\u0DD4\u0DBB \u0DC3\u0DC4 \u0D85\u0D82\u0DC1\u0DBA \u0D87\u0DAD\u0DD4\u0DC5\u0DAD\u0DCA \u0D9A\u0DBB \u0DAD\u0DD2\u0DBB\u0DBA \u0DB8\u0DAD \u0D85\u0DAD\u0DCA\u0DC3\u0DB1 \u0D85\u0DB3\u0DD2\u0DB1\u0DCA\u0DB1 (**Draw Signature**) \u0DB1\u0DD0\u0DAD\u0DD2\u0DB1\u0DB8\u0DCA Image \u0D91\u0D9A\u0D9A\u0DCA **Upload** \u0D9A\u0DBB **"Save Signature"** \u0D9A\u0DCA\u0DBD\u0DD2\u0D9A\u0DCA \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1.
2. **"Off Digital Signature (Default for Printing)":** \u0D9A\u0DA9\u0DAF\u0DCF\u0DC3\u0DD2 \u0DB8\u0DAD \u0DB4\u0DD1\u0DB1\u0DD9\u0DB1\u0DCA \u0D85\u0DAD\u0DCA\u0DC3\u0DB1\u0DCA (Hand Sign) \u0DAD\u0DD0\u0DB6\u0DD3\u0DB8\u0DA7 \u0D85\u0DC0\u0DC1\u0DCA\u200D\u0DBA \u0DB1\u0DB8\u0DCA \u0DB8\u0DD9\u0DB8 Checkbox \u0D91\u0D9A On \u0D9A\u0DBB \u0DC3\u0DD2\u0DBA\u0DBD\u0DD4\u0DB8 \u0DB8\u0DD4\u0DAF\u0DCA\u200D\u0DBB\u0DAB \u0DC3\u0DB3\u0DC4\u0DCF \u0DC3\u0DCA\u0DAE\u0DD2\u0DBB Default \u0DBD\u0DD9\u0DC3 Digital Signatures \u0DB1\u0DD2\u0DC0\u0DCF \u0DAF\u0DB8\u0DCF \u0DC4\u0DD2\u0DC3\u0DCA **Hand Signature & Stamp** \u0D89\u0DA9 \u0DAD\u0DB6\u0DCF\u0D9C\u0DAD \u0DC4\u0DD0\u0D9A.
3. **\u0DC0\u0DC0\u0DD4\u0DA0\u0DBB\u0DCA \u0DC0\u0DBD\u0DA7 \u0DBA\u0DD9\u0DAF\u0DD3\u0DB8 \u0DC3\u0DC4 Per-Print Toggle:** \u0D95\u0DB1\u0DD1\u0DB8 \u0DC0\u0DC0\u0DD4\u0DA0\u0DBB\u0DBA\u0D9A\u0DCA \u0DC4\u0DDD \u0DC0\u0DCF\u0DBB\u0DCA\u0DAD\u0DCF\u0DC0\u0D9A\u0DCA Print \u0D9A\u0DBB\u0DB1 \u0DC0\u0DD2\u0DA7 \u0D89\u0DC4\u0DC5 \u0DAD\u0DD3\u0DBB\u0DD4\u0DC0\u0DDA \u0D87\u0DAD\u0DD2 **"Off Digital Signature"** Checkbox \u0D91\u0D9A \u0DC4\u0DDD **"Customize Voucher Header, Signers & Digital Signatures"** \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA \u0D91\u0DB8 \u0DB8\u0DD4\u0DAF\u0DCA\u200D\u0DBB\u0DAB\u0DBA\u0DA7 \u0DB4\u0DB8\u0DAB\u0D9A\u0DCA Hand-Sign \u0DC4\u0DD2\u0DC3\u0DCA \u0D89\u0DA9 \u0DAD\u0DB6\u0DCF Print / PDF \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A!`
  },
  {
    id: "off-digital-signature-hand-sign",
    suggestedTab: "templates",
    keywords: [
      "off digital",
      "hand sign",
      "hand signature",
      "pen sign",
      "manual sign",
      "ink sign",
      "rubber stamp",
      "athsan",
      "athsin",
      "panen",
      "blank sign"
    ],
    phrases: [
      "off digital signature",
      "hand sign",
      "hand signature",
      "blank hand-sign",
      "print without signature",
      "sign karanna ida",
      "athsan gahanna",
      "hand sign gahanda",
      "off digital"
    ],
    answerEn: () => `**How to Use "Off Digital Signature" Mode for Physical Pen Signing & Rubber Stamping:**

Whenever you need to print physical copies for wet-ink pen signatures and official stamps, you have **3 convenient ways** to turn off Digital Signatures and open generous blank signing spaces:

1. **Quick Per-Print Toggle (Any Voucher or Report):** Open any Print / PDF modal across **All Vouchers (RN, IN, PU, TSR, GRN, FOC, RV, BRM, PO, RTV/Debit Note)**, **Client FOC Item/Project Reports**, **Full Report for This Site (Project)**, **Item Lifecycle / Forward Summaries**, or **Branch Staff & Teams Directory**, and check **"Off Digital Signature"** right in the top toolbar.
2. **Per-Signer Override ("Edit Signers & Designations"):** Inside any Voucher Print Preview, click **Customize Voucher Header, Signers & Digital Signatures** and pick **"\u270D\uFE0F Off Digital Signature (Blank Hand-Sign Space)"** individually for *Prepared By* or *Approved By*.
3. **Organization-Wide Default ("Document Templates -> 3. Digital Signatures"):** Check **"Off Digital Signature (Default for Printing)"** in Tab 3 if your company prefers hand-signed printouts by default across all reports.

When active, digital signature images are hidden and generous dashed signing zones (**Hand Signature & Date** / **Hand Signature & Stamp**) appear cleanly above each officer's name & designation.`,
    answerSi: () => `**\u0DC0\u0DC0\u0DD4\u0DA0\u0DBB\u0DCA \u0DC3\u0DC4 \u0DC0\u0DCF\u0DBB\u0DCA\u0DAD\u0DCF Print \u0D9A\u0DBB\u0DAF\u0DCA\u0DAF\u0DD3 \u0DB4\u0DD1\u0DB1\u0DD9\u0DB1\u0DCA \u0D85\u0DAD\u0DCA\u0DC3\u0DB1\u0DCA (Hand Sign) \u0DAD\u0DD0\u0DB6\u0DD3\u0DB8\u0DA7 "Off Digital Signature" \u0DB7\u0DCF\u0DC0\u0DD2\u0DAD \u0D9A\u0DBB\u0DB1 \u0D86\u0D9A\u0DCF\u0DBB\u0DBA:**

\u0DB8\u0DD4\u0DAF\u0DCA\u200D\u0DBB\u0DD2\u0DAD \u0DB4\u0DD2\u0DA7\u0DB4\u0DAD\u0DCA \u0DB8\u0DAD \u0DB4\u0DD1\u0DB1\u0DD9\u0DB1\u0DCA \u0D85\u0DAD\u0DCA\u0DC3\u0DB1\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DA7 \u0DC3\u0DC4 \u0DBB\u0DB6\u0DBB\u0DCA \u0DB8\u0DD4\u0DAF\u0DCA\u200D\u0DBB\u0DCF (Stamp) \u0DAD\u0DD0\u0DB6\u0DD3\u0DB8\u0DA7 Digital \u0D85\u0DAD\u0DCA\u0DC3\u0DB1\u0DCA \u0DC3\u0D9F\u0DC0\u0DCF \u0DB4\u0DCA\u200D\u0DBB\u0DB8\u0DCF\u0DAB\u0DC0\u0DAD\u0DCA \u0DC4\u0DD2\u0DC3\u0DCA \u0D89\u0DA9\u0D9A\u0DCA \u0DBD\u0DB6\u0DCF\u0D9C\u0DD0\u0DB1\u0DD3\u0DB8\u0DA7 **\u0D9A\u0DCA\u200D\u0DBB\u0DB8 3\u0D9A\u0DCA** \u0D87\u0DAD:

1. **Print \u0D9A\u0DBB\u0DB1 \u0DB8\u0DDC\u0DC4\u0DDC\u0DAD\u0DDA\u0DAF\u0DD3\u0DB8 (\u0D95\u0DB1\u0DD1\u0DB8 Voucher \u0DC4\u0DDD Report \u0D91\u0D9A\u0D9A):** \u0DC3\u0DD2\u0DBA\u0DBD\u0DD4\u0DB8 \u0DC0\u0DC0\u0DD4\u0DA0\u0DBB\u0DCA (**RN, IN, PU, TSR, GRN, FOC, RV, BRM, PO, RTV/Debit Note**), **Client FOC \u0DC0\u0DCF\u0DBB\u0DCA\u0DAD\u0DCF**, **Full Report for This Site (Project)**, **Item Lifecycle Summaries** \u0DC3\u0DC4 **Branch Directory** \u0DC0\u0DBD Print \u0DAD\u0DD2\u0DBB\u0DBA\u0DDA \u0D89\u0DC4\u0DC5 \u0DAD\u0DD3\u0DBB\u0DD4\u0DC0\u0DDA \u0D87\u0DAD\u0DD2 **"Off Digital Signature"** Checkbox \u0D91\u0D9A On \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1.
2. **\u0D91\u0D9A\u0DCA \u0DB1\u0DD2\u0DBD\u0DB0\u0DCF\u0DBB\u0DD2\u0DBA\u0DD9\u0D9A\u0DD4 \u0DC3\u0DB3\u0DC4\u0DCF \u0DB4\u0DB8\u0DAB\u0D9A\u0DCA ("Edit Signers"):** \u0DC0\u0DC0\u0DD4\u0DA0\u0DBB\u0DBA Print Preview \u0D9A\u0DBB **"Customize Voucher Header, Signers & Digital Signatures"** \u0D9A\u0DCA\u0DBD\u0DD2\u0D9A\u0DCA \u0D9A\u0DBB *Prepared By* \u0DC4\u0DDD *Approved By* Dropdown \u0DC0\u0DD9\u0DAD\u0DD2\u0DB1\u0DCA **"\u270D\uFE0F Off Digital Signature (Blank Hand-Sign Space)"** \u0DAD\u0DDD\u0DBB\u0DB1\u0DCA\u0DB1.
3. **\u0D86\u0DBA\u0DAD\u0DB1\u0DBA\u0DDA \u0DC3\u0DCA\u0DAE\u0DD2\u0DBB Default \u0D9A\u0DCA\u200D\u0DBB\u0DB8\u0DBA \u0DBD\u0DD9\u0DC3 ("Document Templates -> 3. Digital Signatures"):** \u0DC3\u0DD1\u0DB8 \u0DB8\u0DD4\u0DAF\u0DCA\u200D\u0DBB\u0DAB\u0DBA\u0D9A\u0DCA\u0DB8 Hand-Sign \u0D9A\u0DCA\u200D\u0DBB\u0DB8\u0DBA\u0DA7 \u0DAD\u0DD0\u0DB6\u0DD3\u0DB8\u0DA7 \u0D85\u0DC0\u0DC1\u0DCA\u200D\u0DBA \u0DB1\u0DB8\u0DCA Tab 3 \u0DC4\u0DD2 **"Off Digital Signature (Default for Printing)"** Checkbox \u0D91\u0D9A On \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1.

\u0D91\u0DC0\u0DD2\u0DA7 Digital Signature \u0DBB\u0DD6\u0DB4 \u0DC3\u0DD0\u0D9F\u0DC0\u0DD3, \u0DB1\u0DD2\u0DBD\u0DB0\u0DCF\u0DBB\u0DD2\u0DBA\u0DCF\u0D9C\u0DDA \u0DB1\u0DB8 \u0DC3\u0DC4 \u0DAD\u0DB1\u0DAD\u0DD4\u0DBB\u0DA7 \u0D89\u0DC4\u0DC5\u0DD2\u0DB1\u0DCA \u0DB4\u0DD1\u0DB1\u0DD9\u0DB1\u0DCA \u0D85\u0DAD\u0DCA\u0DC3\u0DB1\u0DCA \u0DAD\u0DD0\u0DB6\u0DD3\u0DB8\u0DA7 \u0DC3\u0DC4 \u0DB8\u0DD4\u0DAF\u0DCA\u200D\u0DBB\u0DCF \u0DAD\u0DD0\u0DB6\u0DD3\u0DB8\u0DA7 \u0D89\u0DAD\u0DCF \u0DB4\u0DD0\u0DC4\u0DD0\u0DAF\u0DD2\u0DBD\u0DD2 \u0DC4\u0DD2\u0DC3\u0DCA \u0D9A\u0DDC\u0DA7\u0DD4\u0DC0\u0D9A\u0DCA (**Hand Signature & Date / Stamp**) \u0DBD\u0DD0\u0DB6\u0DDA!`
  },
  {
    id: "glass-tone-themes-ui-subscriptions",
    suggestedTab: "dashboard",
    keywords: [
      "glass tone",
      "theme",
      "themes",
      "sapphire",
      "gold",
      "midnight obsidian",
      "forest moss",
      "velvet plum",
      "espresso",
      "waterfall",
      "mobile button",
      "select site",
      "chevron",
      "arrow",
      "color",
      "colors",
      "palette",
      "font",
      "typography",
      "subscription",
      "payments.lk",
      "payable",
      "stripe",
      "usd",
      "lkr",
      "eur",
      "gbp",
      "aud",
      "sgd",
      "currency",
      "fx",
      "exchange rate",
      "billing",
      "inbound"
    ],
    phrases: [
      "glass tone",
      "sapphire & gold",
      "sapphire and gold",
      "midnight obsidian",
      "forest moss",
      "velvet plum",
      "dark espresso",
      "waterfall menu",
      "change theme",
      "theme color",
      "mobile button",
      "select site arrow",
      "wagu wala akuru",
      "akuru size",
      "font size",
      "payments.lk",
      "usd to lkr",
      "select currency",
      "multi currency",
      "auto renew",
      "card subscription"
    ],
    answerEn: () => `**10 Eye-Calm "Glass Tone" Waterfall Themes, Modern UI & Multi-Currency FX:**

1. **10 Live "Glass Tone" Themes (Default: Sapphire & Gold):**
   \u2022 Click the **"Glass Tone"** dropdown in the sticky Header bar to switch live across 10 eye-calm themes (now including deep dark matte glare-free options replacing bright glare themes):
     - **Sapphire & Gold** (Default), **Midnight Obsidian**, **Deep Forest Moss**, **Deep Velvet Plum**, **Dark Espresso Bronze**, **Deep Emerald**, **Abyssal Teal**, **Deep Indigo**, **Deep Burgundy**, and **Liquid Titanium**.

2. **60fps Liquid Glass Waterfall Navigation & Synchronized Item Summaries:**
   \u2022 Cascading color-coded **Waterfall Menu** groups + matching **Item Summary** banners, frosted 6-step cards, and compact row pills (**Summary / Hide Trace / + Inbound**).
   \u2022 **SELECT SITE** clusters connect Regional -> Sub-Sites with **color-matched multi-chevron gradient arrows**.
   \u2022 **Mobile Uniform Action Toolbars:** Multi-button toolbars stack cleanly full-width on mobile phones and 2-column on tablets.

3. **Multi-Currency Subscription Checkout (LKR + USD, EUR, GBP, AUD, SGD with Real-Time FX):**
   \u2022 Pay via **Payments.lk / PAYable** (live **LKR** FX conversion) or **Stripe**, with Customer Billing Portal auto-renewal management.`,
    answerSi: () => `**\u0D87\u0DC3\u0DA7 \u0DB4\u0DC4\u0DC3\u0DD4 "Glass Tone" Theme 10, Liquid Glass Waterfall Menu, Mobile UI \u0DC3\u0DC4 FX Subscriptions:**

1. **\u0D87\u0DC3\u0DA7 \u0DB4\u0DC4\u0DC3\u0DD4 \u0DC3\u0DA2\u0DD3\u0DC0\u0DD3 "Glass Tone" Theme 10 ("Sapphire & Gold" Default):**
   \u2022 \u0D89\u0DC4\u0DC5 sticky Header \u0DAD\u0DD3\u0DBB\u0DD4\u0DC0\u0DDA **"Glass Tone"** Dropdown \u0D91\u0D9A\u0DD9\u0DB1\u0DCA glare \u0D85\u0DA9\u0DD4 \u0DAD\u0DAF \u0DB4\u0DD0\u0DC4\u0DD0\u0DAD\u0DD2 Dark Matte themes \u0D87\u0DAD\u0DD4\u0DC5\u0DD4 Theme 10\u0D9A\u0DCA \u0D85\u0DAD\u0DBB \u0DB8\u0DCF\u0DBB\u0DD4 \u0DC0\u0DD2\u0DBA \u0DC4\u0DD0\u0D9A:
     - **Sapphire & Gold** (Default), **Midnight Obsidian**, **Deep Forest Moss**, **Deep Velvet Plum**, **Dark Espresso Bronze**, **Deep Emerald**, **Abyssal Teal**, **Deep Indigo**, **Deep Burgundy**, \u0DC3\u0DC4 **Liquid Titanium**.

2. **\u0DB1\u0DC0\u0DD3\u0DB1 60fps Waterfall Menu, Theme-Synced Item Summary & Mobile Buttons:**
   \u2022 \u0DC0\u0DB8\u0DCA \u0DB4\u0DC3 **Waterfall Menu** \u0D91\u0D9A\u0DA7 \u0DC4\u0DCF active theme \u0D91\u0D9A\u0DA7 \u0D9C\u0DD0\u0DC5\u0DB4\u0DD9\u0DB1 frosted glass **Item Summary** \u0DB4\u0DD0\u0DB1\u0DBD, \u0D85\u0DC5\u0DD4 (Gray) \u0DB4\u0DD0\u0DC4\u0DD0\u0DAD\u0DD2 \`0\` Wastage \u0DC3\u0DA7\u0DC4\u0DB1\u0DCA, **SELECT SITE** \u0DC4\u0DD2 \u0DB4\u0DCF\u0DA7\u0DA7 \u0D9C\u0DD0\u0DC5\u0DB4\u0DD9\u0DB1 **Multi-Chevron Gradient Arrows**, \u0DC3\u0DC4 **Mobile** \u0DAF\u0DD4\u0DBB\u0D9A\u0DAE\u0DB1 \u0DC0\u0DBD\u0DAF\u0DD3 \u0D91\u0D9A\u0DB8 \u0DB4\u0DCA\u200D\u0DBB\u0DB8\u0DCF\u0DAB\u0DBA\u0DA7 full-width align \u0DC0\u0DB1 Hero Action Buttons.

3. **LKR \u0DC3\u0DC4 \u0DB4\u0DCA\u200D\u0DBB\u0DB0\u0DCF\u0DB1 \u0DB8\u0DD4\u0DAF\u0DBD\u0DCA \u0D92\u0D9A\u0D9A 5 (USD, EUR, GBP, AUD, SGD) Real-Time FX \u0D9C\u0DD9\u0DC0\u0DD3\u0DB8\u0DCA:**
   \u2022 **Payments.lk / PAYable** (\u0DC3\u0DA2\u0DD3\u0DC0\u0DD3 **LKR** FX \u0D85\u0DB1\u0DD4\u0DB4\u0DCF\u0DAD) \u0DC4\u0DDD **Stripe** \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA \u0D9C\u0DD9\u0DC0\u0DD3\u0DB8\u0DCA \u0DC3\u0DC4 auto-renewal \u0D9A\u0DC5\u0DB8\u0DB1\u0DCF\u0D9A\u0DBB\u0DAB\u0DBA \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A.`
  },
  {
    id: "directory-audit-letterhead-backup",
    suggestedTab: "branch-directory",
    keywords: ["directory", "audit", "report", "print", "backup", "flush", "config"],
    phrases: [
      "branch staff & teams",
      "audit trail",
      "system backup",
      "system config"
    ],
    answerEn: () => `**Branch Directory, Printed Serial Numbers, Audit Trail & Cloud-Protected System Backups:**

\u2022 **Branch Staff & Teams:** View, filter, export to Excel (**Export Members**), and print the complete hierarchy of branches, supervisors, field teams, and crew members (including **"Off Digital Signature"** toggle).
\u2022 **Isolated Single-Click A4 Print & Printed Serial Numbers:** Every Print button across all Vouchers (including exact **Machinery / Tool Serial Numbers** on Requisition, Sub-Site Transfer & Issue Vouchers), Full Site Reports, Barcode Labels, Team In-Hand, Branch Directory, and Audit Trail opens a clean A4 print preview with optional **"Off Digital Signature"** hand-sign spaces.
\u2022 **Audit Trail:** Inspect chronological logs of every transaction (including Team Returns \`Need to be Repaired\`, \`Repair Done & Ready\`, and \`Receive to Stock\`) with PDF/CSV export.
\u2022 **Cloud-Protected System Backups & Config (Top Header):** Create and restore named backups safely persisted in the cloud (they remain intact even after logging out or performing a **Full System Flush**), open the **Offline Backup Viewer**, or switch across **10 Eye-Calm Glass Tone** themes.`,
    answerSi: () => `**Branch Directory, \u0DC0\u0DC0\u0DD4\u0DA0\u0DBB\u0DCA\u0DC0\u0DBD Serial Numbers \u0DB8\u0DD4\u0DAF\u0DCA\u200D\u0DBB\u0DAB\u0DBA, Audit Trail \u0DC3\u0DC4 Cloud-\u0D86\u0DBB\u0D9A\u0DCA\u0DC2\u0DD2\u0DAD Backups:**

\u2022 **Branch Staff & Teams:** \u0DC3\u0DD2\u0DBA\u0DBD\u0DD4\u0DB8 Branches, Supervisors, Teams \u0DC3\u0DC4 \u0DC3\u0DCF\u0DB8\u0DCF\u0DA2\u0DD2\u0D9A\u0DBA\u0DD2\u0DB1\u0DCA\u0D9C\u0DDA \u0DC0\u0DD2\u0DC3\u0DCA\u0DAD\u0DBB \u0DB6\u0DBD\u0DCF\u0D9C\u0DD0\u0DB1\u0DD3\u0DB8\u0DA7 \u0DC3\u0DC4 **"Off Digital Signature"** \u0DC3\u0DC4\u0DD2\u0DAD\u0DC0 Print / Excel Export \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DA7.
\u2022 **Isolated Single-Click A4 Print & Serial Numbers:** Machinery / Tools \u0DB1\u0DD2\u0D9A\u0DD4\u0DAD\u0DCA \u0D9A\u0DBB\u0DB1 \u0DC3\u0DD2\u0DBA\u0DBD\u0DD4\u0DB8 \u0DC0\u0DC0\u0DD4\u0DA0\u0DBB\u0DCA\u0DC0\u0DBD **Serial Numbers** \u0DC3\u0DCA\u0DC0\u0DBA\u0D82\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA\u0DC0 \u0DB8\u0DD4\u0DAF\u0DCA\u200D\u0DBB\u0DAB\u0DBA \u0DC0\u0DB1 \u0D85\u0DAD\u0DBB, \u0D85\u0DC0\u0DC1\u0DCA\u200D\u0DBA \u0DB1\u0DB8\u0DCA **"Off Digital Signature"** \u0DB8\u0D9C\u0DD2\u0DB1\u0DCA \u0DB4\u0DD1\u0DB1\u0DD9\u0DB1\u0DCA \u0D85\u0DAD\u0DCA\u0DC3\u0DB1\u0DCA \u0DAD\u0DD0\u0DB6\u0DD3\u0DB8\u0DA7 \u0D89\u0DA9 \u0DAD\u0DD0\u0DB6\u0DD2\u0DBA \u0DC4\u0DD0\u0D9A.
\u2022 **Audit Trail:** Team Return (\`Need to be Repaired\`), \`Repair Done & Ready\`, \`Receive to Stock\` \u0D87\u0DAD\u0DD4\u0DC5\u0DD4 \u0DC3\u0DD2\u0DBA\u0DBD\u0DD4\u0DB8 \u0D9C\u0DB1\u0DD4\u0DAF\u0DD9\u0DB1\u0DD4 \u0DC0\u0DCF\u0DBB\u0DCA\u0DAD\u0DCF \u0DB4\u0DBB\u0DD3\u0D9A\u0DCA\u0DC2\u0DCF \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DA7.
\u2022 **Cloud-\u0D86\u0DBB\u0D9A\u0DCA\u0DC2\u0DD2\u0DAD System Backups & Config (\u0D89\u0DC4\u0DC5 Header \u0DAD\u0DD3\u0DBB\u0DD4\u0DC0):** Save \u0D9A\u0DBB\u0DB1 Backups Cloud \u0DC4\u0DD2 \u0DC3\u0DD4\u0DBB\u0DD0\u0D9A\u0DD9\u0DB1 \u0DB6\u0DD0\u0DC0\u0DD2\u0DB1\u0DCA Logout \u0DC0\u0DD4\u0DC0\u0DAD\u0DCA \u0DC4\u0DDD **Full System Flush** \u0D91\u0D9A\u0D9A\u0DD2\u0DB1\u0DCA \u0DB4\u0DC3\u0DD4\u0DC0\u0DAD\u0DCA Restore \u0D9A\u0DC5 \u0DC4\u0DD0\u0D9A.`
  },
  {
    id: "email-verification-branding",
    suggestedTab: "dashboard",
    keywords: [
      "email",
      "verify",
      "verification",
      "apexstox",
      "support@apexstox.com",
      "domain",
      "inbox",
      "link"
    ],
    phrases: [
      "email verification",
      "send verification email",
      "verify email",
      "verify account",
      "email link",
      "verify karanne"
    ],
    answerEn: () => `**Automatic Email Verification & Official Support Contact (apexstox.com):**

1. **1-Click Send Verification Email:** In the email verification screen, click **Send Verification Email**.
2. **Instant Verification on Link Click:** Open your inbox (check Spam/Promotions if needed) and click the verification link from **apexstox.com** \u2014 your account automatically completes verification as soon as the link is clicked without extra confirmation buttons.
3. **Official Support Contact:** Need account or workspace help? Contact **support@apexstox.com** (Website: **apexstox.com**).`,
    answerSi: () => `**\u0DC3\u0DCA\u0DC0\u0DBA\u0D82\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA Email Verification \u0DC3\u0DC4 \u0DB1\u0DD2\u0DBD \u0DC3\u0DC4\u0DCF\u0DBA \u0DC3\u0DDA\u0DC0\u0DCF\u0DC0 (apexstox.com):**

1. **Send Verification Email:** Verification \u0DB4\u0DAB\u0DD2\u0DC0\u0DD2\u0DA9\u0DBA\u0DDA \u0D87\u0DAD\u0DD2 **"Send Verification Email"** \u0DB6\u0DA7\u0DB1\u0DCA \u0D91\u0D9A \u0D9A\u0DCA\u0DBD\u0DD2\u0D9A\u0DCA \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1.
2. **\u0DBD\u0DD2\u0DB1\u0DCA\u0D9A\u0DCA \u0D91\u0D9A \u0D9A\u0DCA\u0DBD\u0DD2\u0D9A\u0DCA \u0D9A\u0DC5 \u0DC3\u0DD0\u0DAB\u0DD2\u0DB1\u0DCA Verify \u0DC0\u0DD3\u0DB8:** \u0D94\u0DB6\u0DDA Email Inbox \u0D91\u0D9A\u0DA7 (\u0DB1\u0DD0\u0DAD\u0DD2\u0DB1\u0DB8\u0DCA Spam folder \u0D91\u0D9A\u0DA7) **apexstox.com** \u0DC0\u0DD9\u0DAD\u0DD2\u0DB1\u0DCA \u0DBD\u0DD0\u0DB6\u0DD9\u0DB1 Email \u0D91\u0D9A\u0DDA Verification Link \u0D91\u0D9A \u0D9A\u0DCA\u0DBD\u0DD2\u0D9A\u0DCA \u0D9A\u0DC5 \u0DC3\u0DD0\u0DAB\u0DD2\u0DB1\u0DCA \u0D85\u0DB8\u0DAD\u0DBB \u0DB6\u0DA7\u0DB1\u0DCA \u0D91\u0DB6\u0DD3\u0DB8\u0D9A\u0DD2\u0DB1\u0DCA \u0DAD\u0DDC\u0DBB\u0DC0 \u0D9C\u0DD2\u0DAB\u0DD4\u0DB8 \u0DC3\u0DCA\u0DC0\u0DBA\u0D82\u0D9A\u0DCA\u200D\u0DBB\u0DD3\u0DBA\u0DC0 Verify \u0DC0\u0DDA.
3. **\u0DB1\u0DD2\u0DBD \u0DC3\u0DB8\u0DCA\u0DB6\u0DB1\u0DCA\u0DB0\u0DAD\u0DCF \u0DC0\u0DD2\u0DC3\u0DCA\u0DAD\u0DBB:** \u0D95\u0DB1\u0DD1\u0DB8 \u0DAD\u0DCF\u0D9A\u0DCA\u0DC2\u0DAB\u0DD2\u0D9A \u0DC3\u0DC4\u0DCF\u0DBA\u0D9A\u0DCA \u0DC3\u0DB3\u0DC4\u0DCF **support@apexstox.com** \u0DC4\u0DDD **apexstox.com** \u0DC0\u0DD9\u0DAD \u0DB4\u0DD2\u0DC0\u0DD2\u0DC3\u0DD9\u0DB1\u0DCA\u0DB1.`
  }
];
function resolveSmartSystemSupportAnswer(userQuestion, ctx) {
  const q = userQuestion.trim().toLowerCase();
  const useSinhala = ctx.language === "si" || detectSinhalaOrSinglishInput(userQuestion);
  let bestTopic = null;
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
      suggestedTab: bestTopic.suggestedTab
    };
  }
  if (useSinhala) {
    return {
      suggestedTab: ctx.currentTab || "dashboard",
      reply: `**ApexStox (Apex Stock) Enterprise \u2014 \u0DC3\u0DB8\u0DCA\u0DB4\u0DD6\u0DBB\u0DCA\u0DAB \u0DB8\u0D9C\u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DD3\u0DB8:**

\u0D94\u0DB6 \u0DAF\u0DD0\u0DB1\u0DA7 **${ctx.userRole || "Staff"}** \u0DBD\u0DD9\u0DC3 **${ctx.branchName || "All Branches"}** \u0DC4\u0DD2 \u0DC3\u0DD2\u0DA7\u0DD3. \u0DB4\u0DAF\u0DCA\u0DB0\u0DAD\u0DD2\u0DBA\u0DDA \u0DB4\u0DCA\u200D\u0DBB\u0DB0\u0DCF\u0DB1 \u0DC3\u0DC4 \u0DB1\u0DC0\u0DAD\u0DB8 \u0DC0\u0DD2\u0DC1\u0DDA\u0DC2\u0DCF\u0D82\u0D9C:
1. **Machinery / Tools / Vehicles & Printed Serial Numbers:** Catalog \u0DC4\u0DD2 \u0DB4\u0DDC\u0DAF\u0DD4 Model \u0D91\u0D9A \u0DB4\u0DB8\u0DAB\u0D9A\u0DCA -> Bulk PO -> GRN \u0DB7\u0DCF\u0DBB\u0D9C\u0DD0\u0DB1\u0DD3\u0DB8\u0DDA\u0DAF\u0DD3 1-by-1 Serials + Site/Team \u0DC0\u0DD9\u0DAD Issue \u0D9A\u0DBB\u0DB1 Print \u0DC0\u0DC0\u0DD4\u0DA0\u0DBB\u0DCA\u0DC0\u0DBD Serial Numbers \u0DB4\u0DD9\u0DB1\u0DCA\u0DC0\u0DD3\u0DB8.
2. **\u0DB4\u0DD2\u0DBA\u0DC0\u0DBB 5 Service & Repairs, Dashboard Priority Queue & Team Return \u0DB1\u0DD3\u0DAD\u0DD2\u0DBA:** Team \u0DB7\u0DCF\u0DAB\u0DCA\u0DA9 \u0DB8\u0DD4\u0DBD\u0DD2\u0DB1\u0DCA **"Need to be Repaired"** \u0DBD\u0DD9\u0DC3 Site \u0DC0\u0DD9\u0DAD Return \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8, Sub-Site -> Regional \u0D85\u0DB1\u0DD4\u0DB8\u0DD0\u0DAD\u0DD2\u0DBA, Head Office/Region \u0DC0\u0DD2\u0DC3\u0DD2\u0DB1\u0DCA **"Repair Done & Ready"** \u0D9A\u0DC5 \u0DB4\u0DC3\u0DD4 \u0DB4\u0DB8\u0DAB\u0D9A\u0DCA Site Stock \u0DC0\u0DD9\u0DAD **"Receive to Stock"** \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8.
3. **\u0DC0\u0DD9\u0DB1\u0DB8 "Issue to Sub-Sites" \u0DA7\u0DD0\u0DB6\u0DCA & Direct Redirect:** Site Branch Stock \u0DBA\u0DA7\u0DAD\u0DDA \u0D87\u0DAD\u0DD2 \u0DA7\u0DD0\u0DB6\u0DCA \u0D91\u0D9A\u0DD9\u0DB1\u0DCA Regional \u0DC3\u0DD2\u0DA7 Sub-Sites \u0DC0\u0DD9\u0DAD Barcode Scanner \u0DC3\u0DC4 Transfer Notes \u0DC3\u0DB8\u0D9F \u0D9A\u0DD9\u0DBD\u0DD2\u0DB1\u0DCA\u0DB8 \u0DB6\u0DA9\u0DD4 \u0DB1\u0DD2\u0D9A\u0DD4\u0DAD\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8.
4. **Client FOC Balance, SLT Reconciliation Format (\u0DB4\u0DD2\u0DA7\u0DD4 5 Annex 1), \u0DB4\u0DD2\u0DBA\u0DC0\u0DBB 4 FOC \u0D85\u0DAF\u0DD2\u0DBA\u0DBB & \u0DAF\u0DD2\u0DB1 4+ \u0DB8\u0DAD\u0D9A\u0DCA \u0D9A\u0DD2\u0DBB\u0DD3\u0DB8\u0DCA:** Default SLT Reconciliation Format Excel Export, Pre-Export \u0DB4\u0DBB\u0DD3\u0D9A\u0DCA\u0DC2\u0DCF\u0DC0, FOC-\u0DB1\u0DDC\u0DC0\u0DB1 Projects \u0DC0\u0DD9\u0DB1\u0DCA\u0D9A\u0DD2\u0DBB\u0DD3\u0DB8, \u0DC3\u0DC4 Industry-Locked Client Presets (SLT-Mobitel, Dialog Axiata, Hutch, Custom).
5. **Material Usage Pole No./Remarks, Returns (RV / BRM / RTV), Cloud-\u0D86\u0DBB\u0D9A\u0DCA\u0DC2\u0DD2\u0DAD Backups & "Off Digital Signature":** \u0DC3\u0DD1\u0DB8 Item \u0D91\u0D9A\u0D9A\u0DA7\u0DB8 \u0D9A\u0DAB\u0DD4 \u0D85\u0D82\u0D9A/\u0DC3\u0DA7\u0DC4\u0DB1\u0DCA \u0DAF\u0DD0\u0DB8\u0DD3\u0DB8, Logout/Flush \u0DC0\u0DBD\u0DD2\u0DB1\u0DCA \u0DB4\u0DC3\u0DD4\u0DC0\u0DAD\u0DCA \u0DC3\u0DD4\u0DBB\u0DD0\u0D9A\u0DD9\u0DB1 Backups \u0DC3\u0DC4 \u0DB4\u0DD1\u0DB1\u0DD9\u0DB1\u0DCA \u0D85\u0DAD\u0DCA\u0DC3\u0DB1\u0DCA \u0DAD\u0DD0\u0DB6\u0DD3\u0DB8\u0DDA \u0DB4\u0DC4\u0DC3\u0DD4\u0D9A\u0DB8.

\u0D89\u0DC4\u0DAD Quick Help \u0DB6\u0DA7\u0DB1\u0DCA \u0D91\u0D9A\u0D9A\u0DCA \u0DAD\u0DDD\u0DBB\u0DB1\u0DCA\u0DB1 \u0DC4\u0DDD \u0D94\u0DB6\u0DA7 \u0DAF\u0DD0\u0DB1\u0D9C\u0DD0\u0DB1\u0DD3\u0DB8\u0DA7 \u0D85\u0DC0\u0DC1\u0DCA\u200D\u0DBA \u0D95\u0DB1\u0DD1\u0DB8 \u0D9A\u0DDC\u0DA7\u0DC3\u0D9A\u0DCA \u0D9C\u0DD0\u0DB1 \u0D85\u0DC4\u0DB1\u0DCA\u0DB1!`
    };
  }
  return {
    suggestedTab: ctx.currentTab || "dashboard",
    reply: `**ApexStox (Apex Stock) Enterprise \u2014 Complete Feature Guide:**

You are logged in as **${ctx.userRole || "Staff"}** (${ctx.branchName || "All Branches"}). Key modules & latest updates:
1. **Client FOC Balance, SLT Reconciliation Format (5-Sheet Annex 1), 4-Step FOC Stages & 4-Day Overdue Reminders:** Default 5-sheet Annex 1 Excel export, Pre-Export Review Gate ("Verify Project Stages Before Export"), automatic FOC-only Stage 1->2 progression with strict No-Downgrade & Non-FOC project isolation, 4-day aging banners, and Industry-Locked Client Presets (SLT-Mobitel, Dialog Axiata, Hutch, Custom).
2. **Machinery / Tools / Vehicles & Printed Serial Numbers:** Register generic models -> Bulk PO -> 1-by-1 Serial Entry at GRN, with exact Serial Numbers printed automatically on Site & Team Issue Vouchers.
3. **5-Stage Service / Repair, Priority Queue & Team Return Rule:** Team-held items must first return to Site with **"Need to be Repaired"**, follow Sub-Site -> Regional approval, require Head Office or Region sign-off for **"Repair Done & Ready to Release Back"**, and then **"Receive to Stock"** into Site Stock only.
4. **Dedicated "Issue to Sub-Sites" Tab & Per-Item Pole No. / Remarks in Material Usage:** Direct Regional -> Sub-Site dispatch, Full Site Reports, Excel/CSV exports, and strict Section-Filtered Teams.
5. **Returns (RV/BRM/RTV), Cloud-Protected Backups & "Off Digital Signature":** Safe backup restore across logout/flush, wet-ink signing mode & multi-currency FX billing.

Click any **Quick Help** topic above or ask about any specific feature!`
  };
}

// src/utils/passwordCrypto.ts
var PBKDF2_PREFIX = "$pbkdf2$";
var LEGACY_SHA256_PREFIX = "$sha256$";
var PBKDF2_ITERATIONS = 6e5;
var PBKDF2_MIN_ITERATIONS = 1e5;
var PBKDF2_KEY_BITS = 256;
var SALT_BYTES = 16;
function bytesToHex(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}
function hexToBytes(hex) {
  const clean = hex.trim().toLowerCase();
  if (!clean || clean.length % 2 !== 0 || !/^[0-9a-f]+$/.test(clean)) return null;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}
function constantTimeEqualStrings(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
function getSubtleCrypto() {
  if (typeof globalThis === "undefined" || !globalThis.crypto?.subtle) {
    throw new Error("Web Crypto API (crypto.subtle) is required for password cryptography.");
  }
  return globalThis.crypto.subtle;
}
async function derivePbkdf2Hex(plainPassword, saltBytes, iterations) {
  const subtle = getSubtleCrypto();
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    "raw",
    encoder.encode(plainPassword),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const derivedBits = await subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: saltBytes,
      iterations,
      hash: "SHA-256"
    },
    keyMaterial,
    PBKDF2_KEY_BITS
  );
  return bytesToHex(new Uint8Array(derivedBits));
}
async function legacySha256Hex(input) {
  const subtle = getSubtleCrypto();
  const data = new TextEncoder().encode(input);
  const digest = await subtle.digest("SHA-256", data);
  return bytesToHex(new Uint8Array(digest));
}
function isStrongPbkdf2Hash(value) {
  if (typeof value !== "string") return false;
  if (!value.startsWith(PBKDF2_PREFIX)) return false;
  const parts = value.slice(PBKDF2_PREFIX.length).split("$");
  if (parts.length !== 3) return false;
  const iterations = Number(parts[0]);
  return Number.isInteger(iterations) && iterations >= PBKDF2_MIN_ITERATIONS && parts[1].length >= 16 && parts[2].length === 64;
}
async function hashPasswordPbkdf2(plainPassword) {
  const clean = (plainPassword || "").trim();
  if (!clean) return "";
  if (isStrongPbkdf2Hash(clean)) return clean;
  const saltBytes = new Uint8Array(SALT_BYTES);
  globalThis.crypto.getRandomValues(saltBytes);
  const derivedHex = await derivePbkdf2Hex(clean, saltBytes, PBKDF2_ITERATIONS);
  return `${PBKDF2_PREFIX}${PBKDF2_ITERATIONS}$${bytesToHex(saltBytes)}$${derivedHex}`;
}
async function verifyPasswordHash(inputPassword, storedValue) {
  const cleanInput = (inputPassword || "").trim();
  const cleanStored = (storedValue || "").trim();
  if (!cleanInput || !cleanStored) return false;
  if (cleanStored.startsWith(PBKDF2_PREFIX)) {
    const parts = cleanStored.slice(PBKDF2_PREFIX.length).split("$");
    if (parts.length !== 3) return false;
    const [iterStr, saltHex, expectedHex] = parts;
    const iterations = Number(iterStr);
    if (!Number.isInteger(iterations) || iterations < PBKDF2_MIN_ITERATIONS || iterations > 2e6) {
      return false;
    }
    const saltBytes = hexToBytes(saltHex);
    if (!saltBytes || saltBytes.length < 8 || !expectedHex || expectedHex.length !== 64) {
      return false;
    }
    try {
      const actualHex = await derivePbkdf2Hex(cleanInput, saltBytes, iterations);
      return constantTimeEqualStrings(actualHex, expectedHex.toLowerCase());
    } catch {
      return false;
    }
  }
  if (cleanStored.startsWith(LEGACY_SHA256_PREFIX)) {
    const parts = cleanStored.slice(LEGACY_SHA256_PREFIX.length).split("$");
    if (parts.length !== 2) return false;
    const [salt, expectedDigest] = parts;
    if (!salt || !expectedDigest) return false;
    try {
      const actualDigest = await legacySha256Hex(`${salt}:${cleanInput}`);
      return constantTimeEqualStrings(actualDigest, expectedDigest.toLowerCase());
    } catch {
      return false;
    }
  }
  return false;
}

// server/supportShared.ts
var SYSTEM_KNOWLEDGE_PROMPT = `You are the official Chat System Support Assistant for the "Apex Stock & Site Management System" (Enterprise Warehouse, Branch Yard, Field Team Dispatch, Project & New Section Registry, and Material Usage ERP).

Your job is to help system users solve problems, understand every feature and workflow inside the system, and troubleshoot issues clearly, accurately, and politely.

LANGUAGE RULES:
1. If LanguagePreference is "en" (English Section) and the user writes in English:
   - Reply 100% in clear, structured English. Do NOT include any Sinhala words.
2. If LanguagePreference is "si" (Sinhala Section) OR if the user writes in Sinhala script or Singlish (e.g., "kohomada aluth project section ekak hadala template hadanne"):
   - Reply clearly in natural, easy-to-understand Sinhala (keeping exact English menu/button names in quotes so they can find them on screen).
3. Keep answers structured with numbered steps (1, 2, 3) and mention the exact sidebar menu names and button labels.

COMPLETE SYSTEM FEATURES & WORKFLOW GUIDE:
1. **Master Registrations ("Master Registrations" -> Add Items, Add Site Branches, Add System Users, Add Field Working Teams, New Client Register)**:
   - **Glossy Split-Pill Tabs, 11 Contracting Industry Item Categories & "+ Add New Category..."**: Master Registrations uses glossy split-pill tabs (**Add Items**, **Add Site Branches**, **Add System Users**, **Add Field Working Teams**, **New Client Register**). The Master Item Creation Form & Catalog cover all **11 core contracting industries** (*Electrical & Power, Telecom, FTTH & Fiber, Solar PV & Net-Metering, Water Supply & Pipeline, Pantry Cupboards & Joinery, Ceiling Installation, Landscaping, Hardscaping & Irrigation, Aluminum Fabrication & Glazing, HVAC, AC & Refrigeration, CCTV, Security & Fire Alarm, Civil, Road & Municipal*) plus **"+ Add New Category..."** to create custom categories on the fly.
   - **CRITICAL RULE \u2014 Machinery, Tools & Vehicles Catalog Registration (NO Serial Numbers in Catalog)**: When registering **Consumable Materials** OR **\u{1F69C} Machinery / Tools / Vehicles** in **Master Registrations -> Add Items** (or Item Catalog), register **ONLY generic Item / Model details** (Item Name, Auto Code ITM-0001 / MCH-0001, Category, Unit, Unit Price, Low Stock Threshold, optional Project Reservation, Barcode, and optional **Item Photo <200KB auto-compressed**). **NEVER enter Serial Numbers in the Item Catalog!** Instead, the item carries an **\`isSerialized\` (Serialized Asset Tracking)** toggle that automatically defaults to **\`true\` (ON)** for **Machinery**, **Tools**, and **Vehicles**, and **\`false\` (OFF)** for bulk consumables/materials. Supports Excel Import (Sync, Append, Replace), Excel Export, Barcode Stickers, USB HID Scanner, and Mobile Camera Scanner ("Scan Now").
   - **3-Tier Sites / Branches Hierarchy (Central Main Warehouse -> Regional Site Branch -> Optional Sub-Site Branch)**:
     1) Every tenant workspace includes **1 Central Main Warehouse + 20 Site Branches** by default (expandable anytime for **+$10/mo per extra site branch**) along with **Unlimited Users** and **Unlimited Field Teams**.
     2) **Regional Site Branches**: Registered directly under Central Main Warehouse. They receive stock from Central HQ, create/manage Field Teams normally, AND can optionally own child **Sub-Site Branches**. (Parent Regional Branches with active Sub-Sites cannot be deleted until Sub-Sites are reassigned or removed.)
     3) **Optional Sub-Site Branches ("\u21B3 Sub-Site") & Sub-Site Stock/FOC Lock**: Nested under a Parent Regional Site Branch. Sub-Sites receive stock from their **Parent Regional Site Branch**, return surplus/damaged stock upstream to their Parent Regional Branch, and run **Field Teams** identically to regular branches. **CRITICAL PROTECTION RULE**: Once any stock dispatch, Client FOC allocation, team issue, usage, or return exists for a Sub-Site, **deleting that Sub-Site OR changing its Parent Regional Branch / hierarchy tier is strictly LOCKED** so Client FOC and branch custody records never break.
   - **Field Teams \u2014 Governance (View-Only Except Main Admin), Mandatory Project Section, 0-Balance Section Switch Lock & Own-Site Transfer Accountability**:
     1) **Main Admin Governance & Own-Site Transfer Permission**: Creating, renaming, editing, or deleting Field Teams is exclusive to **Main Admin (Super Admin)**. All other user roles see the Teams registry as **View-Only**; however, Site Officers can execute Team Transfers (**Transfer** / **Return** / **Confirm Permanent**) **ONLY** for teams stationed at their own assigned site(s), and **Team History** records the exact acting officer's name, role, and site responsibility ("Transferred By").
     2) **Mandatory Project Section Assignment**: When registering or editing ANY Field Team (inside Regional or Sub-Site branches), selecting an **Assigned Project Section / Department *** (e.g., New Connection, Cable, Civil, Water, Electrical, Solar) is **mandatory**. Legacy unassigned teams show an **"Assign Project Section"** button, and assigned teams display their **"[CODE] Section Name"** badge across Master Registrations and Branch Staff Directory.
     3) **Deploying Same Crew Across Multiple Sections**: A crew working in different sections MUST be registered separately under each section with section-specific names \u2014 e.g., **"Alex NC Team 1"** (New Connection) and **"Alex Civil Team 1"** (Civil).
     4) **0 In-Hand Stock Lock on Changing Section ("Section Locked")**: An existing team's Project Section **cannot** be changed while the team holds any unconsumed/unreturned In-Hand Stock (> 0 units); once balanced to **0** via Material Usage or Team Returns, section switching unlocks automatically.
     5) **Team Name Lock & Site Transfer Workflow**: Once a team has received stock, its **Team Name** locks against renaming. Transfers start as **"Temporary Assigned to - [New Site Name]"** and promote to **Permanent "[Team Name] (Ref: [Previous Site Name])"** once old-site stock clears (or via Admin Confirm if zero stock), with full **Assigned Sites History** & officer accountability.
   - **Suppliers & Industry-Locked Clients ("New Client Register")**: Register Suppliers with flexible **Payment Terms** (*Net 30 Days*, *Net 15 Days*, *Net 60 Days*, *Advance 50% / Balance on Delivery*, *Cash on Delivery (COD)*, *Immediate Bank Transfer*), issue Purchase Orders & Debit Notes. Under **New Client Register**, Sri Lanka Telecom presets list **SLT-Mobitel** first (plus **Dialog Axiata**, **Hutch**, and **Custom**). Selecting a preset client automatically **locks the Client Name field** against accidental edits (editable only when **Custom** is chosen), and the **Client Industry Category** automatically locks to the tenant's registered industry.
   - **New Tenant Registration & User Management ("User Management") \u2014 View-Only Slug, All Countries & Site Assignment History**:
     1) **Tenant Registry (Auto View-Only Slug & Searchable All Countries)**: In the **New Tenant Registration** form, the **Workspace Slug / Identifier** ("app/...") is auto-generated from the Company Name and strictly **View-Only** (non-editable). The **Operating Country** selector includes **all ~197 countries of the world** with live **Search & Select** (by name, ISO code, or "+dialCode"), auto-syncing currency & phone rules.
     2) **Mandatory Super Admin Name & First-Name Login Verification**: Entering the administrator's real Full Name is mandatory on signup (generic names like "Admin" or "Super Admin" are rejected). At login, Super Admin credentials verify the acting person's **First Name** against the registered administrator, stamping Audit Trail & Vouchers as **"[Name] (as Super Admin)"**.
     3) **Staff Logins & User / Supervisor Site Assignment History**: Create unlimited staff accounts ("Super Admin Central", "All Site Branch Admin", "Branch Admin", "Branch System User") with single or multi-branch assignment (Regional and Sub-Site). Whenever a User or Site Supervisor is reassigned to another site, the system records an **Assigned Sites History** tracking **Previous Sites, Start Dates, and End Dates**.

2. **Main Central Stock ("Main Central Stock"), Supplier Orders ("Supplier Orders (PO)"), 1-by-1 Serialized GRN Receiving & Client Free Stock ("Client Free Stock (FOC)")**:
   - **Supplier Orders (PO) \u2014 Normal Bulk Ordering**: Create Purchase Orders in normal bulk quantities (e.g., *Bosch Impact Drill \u2014 Qty: 10*) with **Item Images** shown in dropdowns, tax/discounts & payment terms. **No serial numbers are entered at the PO stage.** Also supports Full/Partial multi-item GRN receiving, closing PO remainders, **Supplier Returns (RTV)** with Gate Pass & **Debit Notes**, and supplier settlements (Replacement, Credit Note, Refund).
   - **1-by-1 Serial Number / Asset ID Entry Happens STRICTLY at Inbound / GRN Receiving**: Whenever receiving any item where **\`isSerialized === true\`** (**Machinery, Tools, or Vehicles**) via **PO -> Receive (GRN)**, **Main Central Stock -> + Add Stock (GRN)** Manual Stock-In, or **Client Free Stock (FOC)**:
     1) If Qty **N** arrives (e.g., 10 drills), the **Serial Entry Panel** requires entering **exact N unique Serial Numbers / Asset IDs** before the GRN can be saved.
     2) Supports 3 fast entry methods: **Scan** (Camera QR/Barcode or USB scanner Enter-key), rapid **Manual Typing**, and **"Auto-Generate Serials"** (e.g., \`DRL-2026-001\`, \`DRL-2026-002\`...) for tools without factory serial numbers.
     3) **Duplicate Validation**: Automatically blocks any Serial Number that already exists anywhere in the system or is repeated in the same GRN batch.
     4) **Grouped Summary + Expandable Serials & Material/Machinery Filter**: Main Stock and Site Branch Stock display one clean grouped summary row per item \u2014 click to expand its individual **Serial Numbers sub-table** (showing Serial, Location, Status, **Send to Service**, and **Repair History**). In **Site Branch Stock**, use the **"Materials"** vs. **"Machinery"** filter buttons to view live In-Hand consumables and machinery/tools separately.
   - **Main Central Stock & Adaptive 3-Tier Item Lifecycle Summary**: Add stock via **"+ Add Stock (GRN)"**, perform **Direct Transfer to Site**, or manage the **Damaged Stock Ledger & Restoration**. Clicking any item row (or **"Summary"**) opens the **End-to-End Material Lifecycle & Custody Summary** (Main Central -> Regional -> [Sub-Site ->] Team -> Usage -> Service/Repairs -> Total Balance), plus **"Print A4 Summary"** / **"Download PDF"**.
   - **Client Free Stock (FOC) \u2014 Standard 5-Stage Reconciliation Flow, Color-Coded Project Cards, Individual & Full Reports, and "ALL AREAS" Branch Support**:
     1) Open **"Client Free Stock (FOC)"** and click **"+ Log Client Free Stock"**. Choose Target Project Mode (**"\u{1F3E2} Under Main Project"**, **"Main Project (For New Connections)"**, or **"\u{1F4C4} Individual Project"**). Selecting a project automatically **LOCKS** the **"Allocated Site Branch"** \u2014 unless the project is registered under **"\u{1F310} ALL AREAS (All Site Branches)"**, which allows any site branch to request and consume its FOC stock.
     2) **Standard 5-Stage FOC Reconciliation Flow**: All Client FOC summaries and reconciliation reports follow a clear chronological order: **(1) Initial FOC Receipt at Central -> (2) Site Issue -> (3) Team Issue -> (4) Usage & Wastage -> (5) Balance / Returnable Stock on Project Completion**.
     3) **Main Project & Sub-Project Flow + Color-Coded Cards**: Selecting a **Sub-Project** shows that Sub-Project's dedicated Usage Flow. Selecting a **Main Project** displays **distinct color-coded Main Project cards**, followed by each linked **Sub-Project (e.g., KT-RGL-0505, KT-ABK-0506)** in its own flow section below, and concludes at the bottom with a **Full Usage & Client Completion Returnable Balance Report**.
     4) **Central FOC Individual & Consolidated A4/PDF Reports + Admin Reassignment**: From Central Stock / Client Free Stock, users can generate clean printable reports both **per individual issued item** AND as **one full consolidated report for all items in a project**. Admins can also edit and reassign mis-logged FOC vouchers anytime.
   - **Client FOC Balance & Official 5-Sheet SLT Reconciliation Format (Annex 1) ("Client FOC Balance"), 4-Step FOC Stage Workflow, Pre-Export Review Gate & 4-Day Overdue Reminders**:
     1) **Two Reconciliation Tabs (SLT Reconciliation Format First & Default)**: Open **"Client FOC Balance"** in the sidebar. **"SLT Reconciliation Format"** is shown first and selected by default, rendering all 5 official Annex 1 sheets: **(1) Store Location Details**, **(2) Physical Stock details** (with Drum/Serial No.; items without an SLT Item Code show **"OFFLINE"**), **(3) WIP-PAT pending**, **(4) PAT Completed (Invoice HQ Submission Pending)** (exact Annex 1 column order), and **(5) Summary** (editable \`Quantity (SLT system Qty) [a]\` + live \`Deviation [a-b]\` + auto-generated \`SUMIF\`/\`SUMIFS\` formulas in \`.xlsx\`). Switch to **"Standard FOC Balance"** for universal multi-client reconciliation with inline Client Statement Qty & Variance. Unified filters (Scope: All Island-wide / Area-Store / Project, Store, Project, Client, Project Manager, Stage / Overdue 4+ Days, Search) filter both live tables and exports identically.
     2) **Automatic 4-Step FOC Stage Progression (FOC-Triggered Only, Strict No-Downgrade & Strict Non-FOC Isolation)**:
        - **Strict Non-FOC Project Isolation**: Newly registered projects start with NO \`reconciliationStage\` (\`undefined\`). Projects with no linked Client FOC records NEVER display the 4-step FOC progress stepper, NEVER trigger aging reminders, and stay strictly excluded from **Client FOC Balance** and **SLT Annex 1**.
        - **Stage 1 (\`UNISSUED_STORE\` \u2014 "In Stock / Store")**: Auto-activates **ONLY** when Client FOC Stock-In (\`clientFreeIssues\`) is logged against that project (recording \`stageUpdatedAt\`).
        - **Stage 2 (\`WIP_PAT_PENDING\` \u2014 "WIP - PAT Pending")**: Auto-promotes the moment any FOC material requisition/issue or FOC usage is saved for that project. **Strict No-Downgrade Rule**: Never overwrites a project already manually set to Stage 3 or Stage 4.
        - **Stage 3 (\`PAT_COMPLETED_INV_PENDING\` \u2014 "PAT Completed (Invoice HQ Submission Pending)")**: Strictly manual via 1-click **"Mark PAT Completed ->"** button (or via the quick inline confirmation prompt when changing an FOC project's general \`status\` to **Completed**).
        - **Stage 4 (\`INVOICED_CLOSED\` \u2014 "Invoiced / Closed")**: Strictly manual via 1-click **"Mark Invoiced / Closed \u2713"** button with confirmation dialog (excluded from active Annex 1 open stock while preserved in Standard FOC history).
     3) **Pre-Export Review Gate ("Verify Project Stages Before Export")**: Clicking **"Export Official SLT Annex 1 (.xlsx)"** first opens a lightweight review modal listing every active \`WIP - PAT Pending\` and \`PAT Completed - Inv Pending\` project included in the export with 1-click advance buttons and a primary **"Looks Good \u2014 Download Excel Now"** button.
     4) **4-Day Overdue Stage Reminders**: Any FOC-linked project remaining in \`WIP_PAT_PENDING\` or \`PAT_COMPLETED_INV_PENDING\` for more than **4 days** (from \`stageUpdatedAt\`, falling back to creation date) triggers an amber reminder banner at the top of **Client FOC Balance** and a subtle indicator on the main **Dashboard**, both with a 1-click **Overdue 4+ Days** filter/jump.

3. **Stock Requisitions ("Stock Requisitions"), Site Branch Stock ("Site Branch Stock") & Dedicated "Issue to Sub-Sites" ("Issue to Sub-Sites")**:
   - **How a Regional Branch gets items from Main Stock ("-- Select Request Branch --" Default Safety Guard)**:
     1) Open **"Stock Requisitions"** -> click **"+ New Stock Requirement Form"**. For multi-site / admin users, the **Requesting Site Branch *** dropdown defaults safely to **"-- Select Request Branch --"** so requisitions are never accidentally filed under the wrong branch. Choose the branch and switch between **Tab 1 ("1. Normal Stock Request")** or **Tab 2 ("2. Client Free Stock for Assigned Project Request")** \u2014 Tab 2 displays projects assigned to that Site Branch PLUS any **"\u{1F310} ALL AREAS (All Site Branches)"** island-wide projects.
     2) HQ Super Admin / Storekeeper clicks **"Approve & Dispatch"**. Branch Admin / Supervisor clicks **"Confirm Receipt (GRN)"** to add the items into **"Site Branch Stock"**.
   - **How a Sub-Site Branch gets stock from its Parent Regional Site Branch (2 Ways + Dedicated "Issue to Sub-Sites" Tab)**:
     1) **Dedicated "Issue to Sub-Sites" Sidebar Tab & Direct Redirect**: Under **Site Operations** right below **Site Branch Stock**, open **"Issue to Sub-Sites"** (or click **"Issue Stock to Sub-Site (...)"** inside **Site Branch Stock**, which redirects straight into **"Issue to Sub-Sites"** with that Regional Branch pre-selected \u2014 no popup window). Select the Parent Regional Branch and Target Sub-Site, add items via barcode scan or available inventory **"+"** buttons, set Priority or **Immediate Receive**, submit, and print/download the official Sub-Site Transfer Note.
     2) **Sub-Site Requisition (Upstream Approval)**: When a **Sub-Site Branch** creates a Stock Requisition, the request automatically routes to its **Parent Regional Site Branch** (showing **Parent Avl:** balance instead of Central HQ). The **Parent Regional Branch Admin** (or Central Admin) approves and dispatches from the Parent Regional Branch's own available yard stock!
   - **Site Branch Stock \u2014 "Central FOC" Badge, 5-Stage Forward Summary & Dedicated "Damaged Returns" Quarantine Tab**:
     1) Inside **Site Branch Stock**, stock received from Central FOC is highlighted with **"\u{1F381} Central FOC"**, the table keeps the **5-Stage Summary** column cleanly visible on the right, and clicking any item opens its 5-Stage Forward Traceability Summary with **Print A4 Summary** and **Download PDF**.
     2) **Dedicated "Damaged Returns" Tab**: All **Damaged / Scrap** returns sent back by Field Teams (and child Sub-Sites on Regional sites) are quarantined cleanly inside the **Damaged Returns** tab separately from usable yard stock. Users can dispatch printable **BRM** damaged return vouchers directly from that tab (**Return Selected** / **Return All Damaged**): Sub-Sites automatically route damaged items to their **Parent Regional Branch**, while Regional Sites route directly to **Central Main Warehouse (Damaged / Scrap Yard)**.

4. **Issue to Field Teams ("Issue to Teams"), Site-Separated Team In-Hand ("Team In-Hand Stock"), & Branch Directory ("Branch Staff & Teams")**:
   - **Issue to Teams**: Available on both **Regional Site Branches** and **Sub-Site Branches**. Select Branch / Sub-Site Yard and Field Team -> pick items from available yard stock -> click **"Issue Material to Team"** and print the **Gate Pass / Issue Voucher**.
   - **Site-Separated Team In-Hand Stock ("Stock to Return - [Previous Site Name]")**:
     In **"Team In-Hand Stock"**, stock held by transferred teams is **NEVER combined or summed across sites**:
     \u2022 Any unreturned balance from a previous site is displayed separately in an amber section titled **"Stock to Return - [Previous Site Name]"** \u2014 those items must be returned to that previous site and cannot be used on the new site.
     \u2022 Stock issued at the team's new site is displayed separately under **"[Current Site Name] \u2014 Active Site Stock"**.
   - **Branch Staff & Teams**: Organizational directory showing the complete hierarchy (**Regional Site Branches** and nested **\u21B3 Sub-Site Branches**), supervisors, system staff, field teams, and verified team members with NIC numbers. Supports **Export Members (Excel)** and **Print Directory Report**.

5. **Project & New Section Registry ("Project & New Section Registry") \u2014 11 Uniform Contracting Trade Templates, "-- Select Section --" First Guard, "Main Project -> Under New Connections" & "+ Add Field"**:
   - **Uniform 11 Contracting Trade Section Templates (1-Click Auto-Load) & "+ Add Field" Custom Field Builder**:
     1) Open **"Project & New Section Registry"** -> **"New Section Registry & Material Templates"** tab and click **"+ Create New Section / Load Template"** (or click any of the **11 uniform industry cards** across *Telecom New Connection, Water Supply, Electrical Power, Solar PV, Pantry Cupboards & Joinery, Ceiling Installation, Landscaping & Irrigation, Aluminum & Glazing, HVAC & Refrigeration, CCTV & Security/Fire, Civil/Road/Municipal*), plus unlimited **"+ Add Field"** custom fields and **Default Material Template (BOM)**.
   - **"-- Select Section --" First Rule, "Main Project -> Under New Connections" & "ALL AREAS" Branch Option**:
     1) Inside **"Register Project"**, **"PROJECT SECTION / TYPE *"** stands out clearly at the top and defaults to **"-- Select Section --"** (no generic "General Project" fallback). You **must select a Project Section first** before structure mode, branch, and project details unlock.
     2) Projects can be registered in 3 modes: **Individual Project** (or New Connection), **\u{1F3E2} Major / Main Project** (umbrella project receiving bulk Client FOC), or **\u21B3 Sub-Project** (operating under a Main Project). Users select a specific **Assigned Site Branch *** (Regional or Sub-Site) OR choose **"\u{1F310} ALL AREAS (All Site Branches)"** for island-wide projects so **any Site Branch** can request its Client FOC and log daily usage without branch locks.

6. **Material Usage / Daily Progress Entry ("Material Usage / Daily Progress Entry") \u2014 Per-Item "Remark / Pole No." Tracking**:
   - **Strict Section-Filtered "Executing Field Team *" & Active-Site Stock Rules**: Choosing any Project Section (e.g., New Connection, Cable, Civil, Water, Electrical, Solar) in **Material Usage / Daily Progress Entry** (or Edit Voucher / History filter) strictly filters **Executing Field Team *** to **ONLY** teams registered under that selected Project Section \u2014 preventing cross-section mix-ups. Teams only consume materials issued under the project's own Site/Sub-Site Branch (unless **"\u{1F310} ALL AREAS"**).
   - **Connection & Utility Sections \u2014 Simple 1, 2, 3 Workflow & Smart Section-Filtered FOC**:
     1) **Step 1 \u2014 Team & Area Selection (Locked Until Refresh)**: Select Site Branch, Section-Filtered Field Team, and Working Area at the top and click **"Confirm & Lock Team / Area"**.
     2) **Step 2 \u2014 Select Connection or "+ Register New Connection" + Smart Section-Filtered FOC**: When linking a New Connection to a Main Project FOC pool, FOC dropdowns **ONLY appear if Client FOC stock exists AND filter strictly to Main Projects registered under the active section**.
     3) **Step 3 \u2014 Material Usage + Per-Item "Item Remark / Pole No. / Serial (Optional)"**: Enter **Qty Used**, **Wastage Qty**, and an optional per-item **"Item Remark / Pole No. / Serial (Optional)"** note (ideal for pole numbers, span IDs, DP/FAT numbers, or joint serials). Every item's remark/pole number is editable in **Edit Voucher**, searchable in **Usage Vouchers History**, shown in **Site Branch Stock -> Site Material Usage Vouchers ("Remark / Pole No." column)**, included in **Printable PU Vouchers**, **Full Site Reports**, and **Excel/CSV** exports.
   - **Full Site Reports & Reconciliation**: In **Usage Vouchers History**, select any project and click **"Full Report for This Site (Project)"** for **Part 1 (Team-by-Team Subtotals)** and **Part 2 (Consolidated Grand Total)** including all per-item remarks/pole numbers.

7. **Multi-Item Batch Returns (RV / BRM / RTV) & Asset Maintenance ("Service & Repairs" \u2014 Send to Service / Repair, Sub-Site Approval Gate & Repair History)**:
   - **Team Returns (RV) & Branch Returns (BRM) with Item Photos in Dropdowns**: Item thumbnail images display inside return item dropdowns. Users can add **multiple items at once** (**"+ Add Item"**, **"+ Add All Held / Available"**, or barcode scan), set per-item quantity and condition (**Good** / **Damaged**), and submit the entire batch on a single **RV** or **BRM** voucher. Sub-Site **BRM** returns automatically route upstream to their **Parent Regional Site Branch**, while Regional Branches return to **Central Main Warehouse**.
   - **Complete "Send to Service / Repair" Asset Maintenance Lifecycle ("Service & Repairs" Sidebar Tab & Site Stock Tab)**:
     1) **Entry Points & Required Unique Asset ID / Serial**: Click **"Send to Service / Repair"** from Machinery/Tools/Vehicles catalog, Main Central Stock, Site Branch Stock (or directly from an expanded Serial row via **"Send to Service"**), or the dedicated **"Service & Repairs"** sidebar page. Select the Item, unique **Asset ID / Serial Number** (e.g., \`GEN-004\`, \`DRL-012\`, \`VEH-WP-1234\`), and **Fault / Service Reason**. Origin Location is auto-detected.
     2) **Strict Sub-Site -> Regional Approval Gate vs. Direct HQ / Regional Dispatch**: From **HQ or Regional Branch**, choose destination (**Head Office** or **External Service Center**), optional Workshop name & Sent Date, and release immediately (\`Sent to Service / Repair\`). From a **Sub-Site**, requests save strictly as **\`Pending Regional Approval\`** \u2014 the **Parent Regional Branch Manager** (or Main Admin) approves the destination (**Head Office**, **Region**, or **External Service Center**) -> \`Approved - Ready to Release\` -> dispatched as \`Sent to Service / Repair\`.
     3) **Owning Site Retention ("Sent to Service / Repair" + "Currently In") & Tracking Path**: Assets sent for repair are **NEVER removed from their owning Site Branch catalog**! They stay visible in **Site Branch Stock** and its **"Sent to Service / Repair"** tab showing status **\`Sent to Service / Repair\`** and **\`Currently In: [Head Office / Region / Service Center]\`**. Track every active and past repair end-to-end in the sidebar **"Service & Repairs"** page or in an item's **Traceability Summary -> Service & Repairs** tab.
     4) **Return to Stock (\`Active\`) & Per-Item Repair History**: When repaired and returned, click **"Mark Repaired / Return to Stock"** with **Repaired Date**, **Returned Date**, **Repair Notes** (work performed / parts replaced), optional **Repair Cost**, and **Job Card Ref**. The asset automatically returns to **\`Active\`** usable stock at its owning site, and all repair records stay permanently visible via **"Repair History"** per Serial Number and in the **Audit Trail**.

8. **Document Templates ("Document Templates"), "Off Digital Signature" Hand-Sign Mode, Admin Password Delete Protection & Enterprise Controls**:
   - **Document Templates (3 Tabs)**:
     \u2022 **Tab 1 ("1. Section Formats")**: ISO 9001:2015 Controlled Formats (**FORMAT-01** to **FORMAT-04**) with auto-populated Tenant Company Header, optional **PDF/Image Format Upload (limited to max 1MB file size)**, 1-click Format-01/02 unification, and Live A4 Studio settings.
     \u2022 **Tab 2 ("2. Auto Tenant Header & Signers")**: Company Logo & **ISO Signer Names, Designations & Department Matrix** (**Prepared & Checked By**, **Authorized & Approved By**, **Reviewed By**).
     \u2022 **Tab 3 ("3. Digital Signatures")**: Draw on the interactive signature pad or upload a PNG/JPG signature image; includes **"Off Digital Signature (Default for Printing)"** global checkbox to suppress digital signatures by default and leave generous dashed blank boxes for wet-ink pen signatures & stamps.
   - **"Off Digital Signature" Per-Print Hand-Sign Mode Across All Reports & Vouchers**:
     \u2022 Every print/PDF toolbar (across Vouchers RN/IN/PU/TSR/GRN/FOC/RV/BRM/PO/RTV, **Full Report for This Site (Project)**, **Client FOC Item/Project Reports**, **Item Lifecycle / Forward Summaries**, and **Branch Staff & Teams Directory**) includes an **"Off Digital Signature"** checkbox to switch that print to generous blank **Hand Signature & Stamp** spaces above officer names. Inside Voucher **Edit Signers & Designations**, individual signers can also be set to **"Off Digital Signature (Blank Hand-Sign Space)"**.
   - **Uniform Crisp Typography & Main Stock UI**: All ledgers (including compact **Inbound Receipts History** & cleanly separated **Main Central Stock** filter buttons) and printable A4 reports use standardized **13.5px body / 12px header** typography.
   - **Live "Glass Tone" Theme Switcher ("Sapphire & Gold" Default) & System Config**: Opens by default in **Sapphire & Gold** (Royal Navy & Amber Gold). The Header sub-bar **"Glass Tone"** color-swatch dropdown (and **System Config**) switches live across **9 Apple Liquid Glass themes** (*Sapphire & Gold, Liquid Emerald, Oceanic Teal, Cobalt Azure, Liquid Indigo, Liquid Amethyst, Obsidian Amber, Liquid Crimson, Liquid Titanium*), dynamically updating the Header, Workspace Navigation Sidebar, Canvas, Hero Banners, and Mobile Dock.
   - **Multi-Currency Subscriptions (LKR + USD, EUR, GBP, AUD, SGD) with Live FX Rates & Card Auto-Renewal**: From **Subscription** in the Header, Billing Invoices, Bank Slips, and Trial Lock screen, users can switch live between **LKR** and **5 major currencies (USD, EUR, GBP, AUD, SGD)** showing **real-time exchange rates**. Every workspace includes **1 Central HQ + 20 Site Branches**, **Unlimited Users**, and **Unlimited Field Teams** (+**$10/mo** per extra site branch). Activate auto-renewing **Pro Monthly** or **Pro Annual** card subscriptions via **Payments.lk / PAYable** (settling cards accurately in **LKR** at the live FX rate) or **Stripe**, and manage billing via the Customer Billing Portal.
   - **Mandatory Admin Password Verification for Any Deletion**: Deleting any record or transaction across the entire system requires entering the **Admin Password** in the confirmation modal (never deletes on a simple click).
   - **Audit Trail & Recycle Bin**: Filterable chronological history (logging Super Admin actions with personal identity "[Name] (as Super Admin)") with isolated A4 Print & CSV export; restore or permanently delete soft-deleted records.
   - **Automatic Email Verification & Support**: Clicking **"Send Verification Email"** sends a Firebase link from **apexstox.com**; clicking the email link verifies the account automatically. Official domain: **apexstox.com** | Support email: **support@apexstox.com**.
   - **System Backups & Config (Top Header)**: Create/restore backups, open the **Offline Backup Viewer**, run **Admin System Flush**, change Glass Tone theme/company settings, or use **Admin View-As Mode**.`;
function detectSuggestedModule(text) {
  const lower = text.toLowerCase();
  if (lower.includes("send to service") || lower.includes("sent to service") || lower.includes("service / repair") || lower.includes("service & repair") || lower.includes("repair history") || lower.includes("pending regional approval") || lower.includes("currently in") || lower.includes("repair ekata") || lower.includes("service ekata") || lower.includes("aluthwadiya") || lower.includes("maintenance") || lower.includes("repair")) {
    return "service-repairs";
  }
  if (lower.includes("slt reconciliation") || lower.includes("annex 1") || lower.includes("annex1") || lower.includes("foc balance") || lower.includes("client foc balance") || lower.includes("pat pending") || lower.includes("pat completed") || lower.includes("invoice hq") || lower.includes("invoiced / closed") || lower.includes("mark pat") || lower.includes("mark invoiced") || lower.includes("stage stepper") || lower.includes("4-step") || lower.includes("reconciliation stage") || lower.includes("verify project stages") || lower.includes("pre-export") || lower.includes("overdue 4") || lower.includes("4-day") || lower.includes("4 day")) {
    return "client-foc-balance";
  }
  if (lower.includes("serial") || lower.includes("seriel") || lower.includes("auto-generate serial") || lower.includes("isserialized") || lower.includes("grn serial")) {
    return "main-stock";
  }
  if (lower.includes("issue to sub-site") || lower.includes("issue to sub site") || lower.includes("issue stock to sub-site") || lower.includes("sub-site transfer") || lower.includes("redirect to issue to sub-sites")) {
    return "issue-sub-sites";
  }
  if (lower.includes("damaged return") || lower.includes("damaged returns tab") || lower.includes("sub-site") || lower.includes("subsite") || lower.includes("sub site") || lower.includes("parent regional")) {
    return "site-stock";
  }
  if (lower.includes("assign project section") || lower.includes("section locked") || lower.includes("alex nc team") || lower.includes("alex civil team") || lower.includes("project section") && lower.includes("team")) {
    return "teams";
  }
  if (lower.includes("off digital") || lower.includes("hand sign") || lower.includes("hand signature") || lower.includes("format setting") || lower.includes("document template") || lower.includes("letterhead") || lower.includes("digital signature") || lower.includes("signature") || lower.includes("signer") || lower.includes("iso 9001") || lower.includes("section format")) {
    return "templates";
  }
  if (lower.includes("stock to return") || lower.includes("temporary assigned") || lower.includes("team transfer") || lower.includes("transfer team") || lower.includes("team in-hand") || lower.includes("team inhand")) {
    return "team-stock";
  }
  if (lower.includes("section registry") || lower.includes("project section") || lower.includes("material template") || lower.includes("bom") || lower.includes("register project") || lower.includes("project registry") || lower.includes("main project") || lower.includes("major project") || lower.includes("sub project") || lower.includes("sub-project") || lower.includes("individual project")) {
    return "projects";
  }
  if (lower.includes("material usage") || lower.includes("daily progress") || lower.includes("project usage") || lower.includes("wastage") || lower.includes("pole no") || lower.includes("pole number") || lower.includes("item remark") || lower.includes("full report") || lower.includes("full site") || lower.includes("usage vouchers") || lower.includes("reconciliation") || lower.includes("reconcile") || lower.includes("boq")) {
    return "project-usage";
  }
  if (lower.includes("client free") || lower.includes("free stock") || lower.includes("foc")) return "client-free-stock";
  if (lower.includes("transfer") || lower.includes("request") || lower.includes("requisition")) return "requests";
  if (lower.includes("grn") || lower.includes("main stock") || lower.includes("main central stock")) return "main-stock";
  if (lower.includes("supplier") || lower.includes("purchase order") || lower.includes("debit note")) return "procurement";
  if (lower.includes("issue to team") || lower.includes("dispatch")) return "dispatch";
  if (lower.includes("team return")) return "returns";
  if (lower.includes("branch return")) return "branch-returns";
  if (lower.includes("user") || lower.includes("login") || lower.includes("password") || lower.includes("role") || lower.includes("as super admin") || lower.includes("first name")) return "manage-users";
  if (lower.includes("team")) return "teams";
  if (lower.includes("site") || lower.includes("branch")) return "site-stock";
  if (lower.includes("recycle") || lower.includes("delete")) return "recycle-bin";
  if (lower.includes("item") || lower.includes("barcode") || lower.includes("excel") || lower.includes("print with image")) return "items";
  return void 0;
}

// server/firebaseWorkerAuth.ts
function getNodeRuntimeEnv() {
  if (typeof process !== "undefined" && process.env) {
    return process.env;
  }
  return {};
}
function isProductionRuntime(env) {
  const nodeEnv = String(env.NODE_ENV || "").trim().toLowerCase();
  const cfEnv = String(env.ENVIRONMENT || "").trim().toLowerCase();
  if (nodeEnv === "development" || nodeEnv === "test" || cfEnv === "development") {
    return false;
  }
  if (nodeEnv === "production" || cfEnv === "production") {
    return true;
  }
  if (env.ASSETS) {
    return true;
  }
  return false;
}
function resolveFirebaseDatabaseUrl(env) {
  const raw = String(env.FIREBASE_DATABASE_URL || "").trim().replace(/\/+$/, "");
  if (!raw) {
    if (isProductionRuntime(env)) {
      throw new Error("FIREBASE_DATABASE_URL runtime secret is not configured.");
    }
    return "";
  }
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("FIREBASE_DATABASE_URL is not a valid URL.");
  }
  const host = parsed.hostname.toLowerCase();
  if (parsed.protocol !== "https:" || !host.endsWith(".firebaseio.com") && !host.endsWith(".firebasedatabase.app")) {
    throw new Error("FIREBASE_DATABASE_URL must be an HTTPS Firebase Realtime Database URL.");
  }
  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
}
function hasFirebaseServiceAccountCredentials(env) {
  return Boolean(
    String(env.FIREBASE_CLIENT_EMAIL || "").trim() && String(env.FIREBASE_PRIVATE_KEY || "").trim()
  );
}
function bytesToBase64Url(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function stringToBase64Url(input) {
  return bytesToBase64Url(new TextEncoder().encode(input));
}
function base64UrlToBytes(b64url) {
  const padded = b64url.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - b64url.length % 4) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}
function base64ToBytes(b64) {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}
function normalizePrivateKeyPem(rawKey) {
  return rawKey.trim().replace(/^["']|["']$/g, "").replace(/\\r\\n/g, "\n").replace(/\\n/g, "\n");
}
function pemToPkcs8Bytes(rawKey) {
  const normalized = normalizePrivateKeyPem(rawKey);
  const base64Body = normalized.replace(/-----BEGIN [A-Z ]+-----/g, "").replace(/-----END [A-Z ]+-----/g, "").replace(/\s+/g, "");
  if (!base64Body) {
    throw new Error("FIREBASE_PRIVATE_KEY PEM body is empty.");
  }
  return base64ToBytes(base64Body);
}
var cachedSigningKey = null;
async function importServiceAccountSigningKey(rawPrivateKey) {
  const normalized = normalizePrivateKeyPem(rawPrivateKey);
  const fingerprint = `${normalized.length}:${normalized.slice(26, 58)}:${normalized.slice(-48, -24)}`;
  if (cachedSigningKey && cachedSigningKey.keyFingerprint === fingerprint) {
    return cachedSigningKey.cryptoKey;
  }
  const pkcs8Bytes = pemToPkcs8Bytes(normalized);
  const cryptoKey = await globalThis.crypto.subtle.importKey(
    "pkcs8",
    pkcs8Bytes,
    {
      name: "RSASSA-PKCS1-v1_5",
      hash: "SHA-256"
    },
    false,
    ["sign"]
  );
  cachedSigningKey = { keyFingerprint: fingerprint, cryptoKey };
  return cryptoKey;
}
async function signJwtRs256(payload, rawPrivateKey) {
  const headerB64 = stringToBase64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payloadB64 = stringToBase64Url(JSON.stringify(payload));
  const signingInput = `${headerB64}.${payloadB64}`;
  const cryptoKey = await importServiceAccountSigningKey(rawPrivateKey);
  const signatureBuffer = await globalThis.crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    new TextEncoder().encode(signingInput)
  );
  const signatureB64 = bytesToBase64Url(new Uint8Array(signatureBuffer));
  return `${signingInput}.${signatureB64}`;
}
var cachedOAuthToken = null;
var GOOGLE_OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
var FIREBASE_RTDB_SCOPES = "https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email";
var FIREBASE_CUSTOM_TOKEN_AUD = "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit";
async function getGoogleAccessToken(env) {
  const clientEmail = String(env.FIREBASE_CLIENT_EMAIL || "").trim();
  const privateKey = String(env.FIREBASE_PRIVATE_KEY || "").trim();
  if (!clientEmail || !privateKey) {
    throw new Error(
      "Firebase Service Account credentials (FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY) are not configured."
    );
  }
  const nowMs = Date.now();
  if (cachedOAuthToken && cachedOAuthToken.clientEmail === clientEmail && cachedOAuthToken.expiresAtMs - nowMs > 12e4) {
    return cachedOAuthToken.accessToken;
  }
  const nowSec = Math.floor(nowMs / 1e3);
  const assertion = await signJwtRs256(
    {
      iss: clientEmail,
      scope: FIREBASE_RTDB_SCOPES,
      aud: GOOGLE_OAUTH_TOKEN_URL,
      iat: nowSec,
      exp: nowSec + 3600
    },
    privateKey
  );
  const formBody = new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion
  });
  const tokenRes = await fetch(GOOGLE_OAUTH_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: formBody.toString(),
    signal: AbortSignal.timeout(8e3)
  });
  if (!tokenRes.ok) {
    const errText = await tokenRes.text().catch(() => "");
    throw new Error(
      `Failed to obtain Google OAuth2 access token (HTTP ${tokenRes.status}): ${errText.slice(0, 200)}`
    );
  }
  const json = await tokenRes.json();
  if (!json?.access_token) {
    throw new Error("Google OAuth2 token response did not include access_token.");
  }
  const expiresInSec = Math.max(300, Number(json.expires_in || 3600));
  cachedOAuthToken = {
    clientEmail,
    accessToken: json.access_token,
    expiresAtMs: nowMs + expiresInSec * 1e3
  };
  return json.access_token;
}
async function mintFirebaseCustomToken(env, uid, claims) {
  const clientEmail = String(env.FIREBASE_CLIENT_EMAIL || "").trim();
  const privateKey = String(env.FIREBASE_PRIVATE_KEY || "").trim();
  if (!clientEmail || !privateKey) {
    return null;
  }
  const cleanUid = String(uid || "").trim().slice(0, 128);
  if (!cleanUid) {
    throw new Error("A non-empty uid is required to mint a Firebase Custom Auth Token.");
  }
  const nowSec = Math.floor(Date.now() / 1e3);
  const payload = {
    iss: clientEmail,
    sub: clientEmail,
    aud: FIREBASE_CUSTOM_TOKEN_AUD,
    iat: nowSec,
    exp: nowSec + 3600,
    uid: cleanUid,
    claims: {
      tenantId: String(claims.tenantId || "").trim(),
      role: String(claims.role || "Staff").trim(),
      isMasterOwner: Boolean(claims.isMasterOwner)
    }
  };
  return signJwtRs256(payload, privateKey);
}
async function firebaseRtdbFetch(env, relativePath, options) {
  const baseUrl = resolveFirebaseDatabaseUrl(env);
  if (!baseUrl) {
    return { ok: false, status: 503, data: null };
  }
  const cleanPath = relativePath.replace(/^\/+/, "").replace(/\.json$/, "");
  const method = options?.method || "GET";
  const timeoutMs = options?.timeoutMs ?? 5e3;
  let accessToken = null;
  if (hasFirebaseServiceAccountCredentials(env)) {
    accessToken = await getGoogleAccessToken(env);
  } else if (isProductionRuntime(env)) {
    throw new Error(
      "FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY must be configured in production for backend RTDB access."
    );
  }
  const url = accessToken ? `${baseUrl}/${cleanPath}.json?access_token=${encodeURIComponent(accessToken)}` : `${baseUrl}/${cleanPath}.json`;
  const init = {
    method,
    signal: AbortSignal.timeout(timeoutMs)
  };
  if (options?.body !== void 0 && method !== "GET") {
    init.headers = { "Content-Type": "application/json" };
    init.body = JSON.stringify(options.body);
  }
  const res = await fetch(url, init);
  if (!res.ok) {
    return { ok: false, status: res.status, data: null };
  }
  const text = await res.text().catch(() => "");
  if (!text) {
    return { ok: true, status: res.status, data: null };
  }
  try {
    return { ok: true, status: res.status, data: JSON.parse(text) };
  } catch {
    return { ok: true, status: res.status, data: null };
  }
}
var cachedSecureTokenJwks = null;
var GOOGLE_SECURETOKEN_JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
async function getFirebaseIdTokenJwks() {
  const now = Date.now();
  if (cachedSecureTokenJwks && cachedSecureTokenJwks.expiresAtMs > now) {
    return cachedSecureTokenJwks.keys;
  }
  const res = await fetch(GOOGLE_SECURETOKEN_JWKS_URL, {
    method: "GET",
    signal: AbortSignal.timeout(5e3)
  });
  if (!res.ok) {
    throw new Error(`Unable to fetch Google Firebase public JWKs (HTTP ${res.status}).`);
  }
  const cacheControl = res.headers.get("cache-control") || "";
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlSec = maxAgeMatch ? Math.min(21600, Math.max(300, Number(maxAgeMatch[1]))) : 3600;
  const body = await res.json();
  const map = /* @__PURE__ */ new Map();
  if (Array.isArray(body?.keys)) {
    for (const k of body.keys) {
      if (k && typeof k.kid === "string") {
        map.set(k.kid, k);
      }
    }
  }
  cachedSecureTokenJwks = {
    keys: map,
    expiresAtMs: now + ttlSec * 1e3
  };
  return map;
}
function resolveFirebaseProjectId(env) {
  const explicit = String(env.FIREBASE_PROJECT_ID || "").trim();
  if (explicit) return explicit;
  const clientEmail = String(env.FIREBASE_CLIENT_EMAIL || "").trim();
  const match = clientEmail.match(/@([a-z0-9-]+)\.iam\.gserviceaccount\.com$/i);
  if (match && match[1]) return match[1];
  const dbUrl = String(env.FIREBASE_DATABASE_URL || "").trim();
  const dbMatch = dbUrl.match(/^https:\/\/([a-z0-9-]+)-default-rtdb\./i);
  if (dbMatch && dbMatch[1]) return dbMatch[1];
  return "";
}
async function verifyFirebaseIdToken(env, idToken) {
  if (!idToken || typeof idToken !== "string") return null;
  const parts = idToken.trim().split(".");
  if (parts.length !== 3) return null;
  const projectId = resolveFirebaseProjectId(env);
  if (!projectId) return null;
  try {
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(new TextDecoder().decode(base64UrlToBytes(headerB64)));
    if (header.alg !== "RS256" || !header.kid) return null;
    const payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(payloadB64)));
    const nowSec = Math.floor(Date.now() / 1e3);
    if (payload.aud !== projectId || payload.iss !== `https://securetoken.google.com/${projectId}` || !payload.sub || typeof payload.exp !== "number" || payload.exp <= nowSec || typeof payload.iat !== "number" || payload.iat > nowSec + 300) {
      return null;
    }
    const jwks = await getFirebaseIdTokenJwks();
    const jwk = jwks.get(header.kid);
    if (!jwk) return null;
    const publicKey = await globalThis.crypto.subtle.importKey(
      "jwk",
      {
        kty: jwk.kty,
        n: jwk.n,
        e: jwk.e,
        alg: "RS256",
        ext: true
      },
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const sigBytes = base64UrlToBytes(sigB64);
    const signedData = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
    const valid = await globalThis.crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      publicKey,
      sigBytes,
      signedData
    );
    if (!valid) return null;
    return {
      uid: payload.sub,
      email: typeof payload.email === "string" ? payload.email.trim().toLowerCase() : void 0,
      emailVerified: Boolean(payload.email_verified),
      tenantId: typeof payload.tenantId === "string" ? payload.tenantId : void 0,
      isMasterOwner: Boolean(payload.isMasterOwner)
    };
  } catch {
    return null;
  }
}

// server/paymentsLkService.ts
import {
  PaymentsLk,
  ApiError,
  ValidationError,
  WebhookSignatureError
} from "@payments-lk/node";

// src/types.ts
var DEFAULT_LANDING_VIDEOS = [
  {
    id: "vid-introduction",
    tabName: "Introduction",
    youtubeUrl: "https://www.youtube.com/watch?v=XlwzxdTIwjQ",
    subtitle: "Complete Walkthrough of ApexStox & Site Operations"
  },
  {
    id: "vid-workflow",
    tabName: "Work Flow",
    youtubeUrl: "",
    subtitle: "Step-by-Step Stock Issue, Field Usage & Branch Return Flow"
  }
];
var DEFAULT_PLATFORM_PRICING = {
  monthlyPrice: 19.9,
  annualPrice: 189,
  trialDays: 7,
  includedSiteBranches: 20,
  extraSiteMonthlyPrice: 10,
  currency: "USD",
  currencySymbol: "$",
  monthlyPlanName: "Pro Monthly",
  annualPlanName: "Pro Annual",
  trialPlanName: "7-Day Free Trial",
  landingVideos: DEFAULT_LANDING_VIDEOS,
  tutorialVideos: []
};
function computePlatformPricingMetrics(raw) {
  const monthlyPrice = typeof raw?.monthlyPrice === "number" && !Number.isNaN(raw.monthlyPrice) && raw.monthlyPrice > 0 ? Number(raw.monthlyPrice) : DEFAULT_PLATFORM_PRICING.monthlyPrice;
  const annualPrice = typeof raw?.annualPrice === "number" && !Number.isNaN(raw.annualPrice) && raw.annualPrice > 0 ? Number(raw.annualPrice) : DEFAULT_PLATFORM_PRICING.annualPrice;
  const trialDays = typeof raw?.trialDays === "number" && !Number.isNaN(raw.trialDays) && raw.trialDays >= 1 ? Math.round(raw.trialDays) : DEFAULT_PLATFORM_PRICING.trialDays;
  const includedSiteBranches = typeof raw?.includedSiteBranches === "number" && !Number.isNaN(raw.includedSiteBranches) && raw.includedSiteBranches >= 1 ? Math.min(500, Math.max(1, Math.round(raw.includedSiteBranches))) : DEFAULT_PLATFORM_PRICING.includedSiteBranches || 20;
  const extraSiteMonthlyPrice = typeof raw?.extraSiteMonthlyPrice === "number" && !Number.isNaN(raw.extraSiteMonthlyPrice) && raw.extraSiteMonthlyPrice >= 0 ? Number(Number(raw.extraSiteMonthlyPrice).toFixed(2)) : DEFAULT_PLATFORM_PRICING.extraSiteMonthlyPrice ?? 10;
  const extraSiteAnnualPrice = Number((extraSiteMonthlyPrice * 12).toFixed(2));
  const currency = raw?.currency || DEFAULT_PLATFORM_PRICING.currency;
  const currencySymbol = raw?.currencySymbol || DEFAULT_PLATFORM_PRICING.currencySymbol;
  const monthlyPlanName = raw?.monthlyPlanName || DEFAULT_PLATFORM_PRICING.monthlyPlanName || "Pro Monthly";
  const annualPlanName = raw?.annualPlanName || DEFAULT_PLATFORM_PRICING.annualPlanName || "Pro Annual";
  const trialPlanName = raw?.trialPlanName || `${trialDays}-Day Free Trial`;
  const annualMonthlyEquivalent = Number((annualPrice / 12).toFixed(2));
  const fullYearAtMonthlyRate = Number((monthlyPrice * 12).toFixed(2));
  const annualSavingsAmount = Math.max(0, Number((fullYearAtMonthlyRate - annualPrice).toFixed(2)));
  const annualSavingsPercent = fullYearAtMonthlyRate > 0 ? Math.max(0, Math.round((fullYearAtMonthlyRate - annualPrice) / fullYearAtMonthlyRate * 100)) : 0;
  const formatPrice = (val, forceDecimals = true) => {
    if (!forceDecimals && Number.isInteger(val)) {
      return val.toString();
    }
    return val.toFixed(2);
  };
  return {
    monthlyPrice,
    annualPrice,
    trialDays,
    includedSiteBranches,
    extraSiteMonthlyPrice,
    extraSiteAnnualPrice,
    currency,
    currencySymbol,
    monthlyPlanName,
    annualPlanName,
    trialPlanName,
    annualMonthlyEquivalent,
    fullYearAtMonthlyRate,
    annualSavingsAmount,
    annualSavingsPercent,
    monthlyPriceFormatted: formatPrice(monthlyPrice, true),
    annualPriceFormatted: formatPrice(annualPrice, true),
    annualPriceClean: formatPrice(annualPrice, false),
    annualMonthlyEquivalentFormatted: formatPrice(annualMonthlyEquivalent, true),
    annualSavingsFormatted: formatPrice(annualSavingsAmount, true),
    extraSiteMonthlyPriceFormatted: formatPrice(extraSiteMonthlyPrice, true),
    extraSiteMonthlyPriceClean: formatPrice(extraSiteMonthlyPrice, false),
    extraSiteAnnualPriceFormatted: formatPrice(extraSiteAnnualPrice, true),
    extraSiteAnnualPriceClean: formatPrice(extraSiteAnnualPrice, false)
  };
}
function computeProratedExtraSiteAddon(sub, pricing, targetBillingCycle, targetExtraSlots, nowMs = Date.now()) {
  const metrics = computePlatformPricingMetrics(pricing);
  const currentCycle = sub?.plan === "pro_annual" || sub?.billingCycle === "annual" ? "annual" : "monthly";
  const currentExtraSlots = Math.max(0, Math.round(Number(sub?.extraSiteSlots || 0)));
  const resolvedTargetSlots = Math.max(0, Math.min(500, Math.round(Number(targetExtraSlots || 0))));
  const addedSlots = Math.max(0, resolvedTargetSlots - currentExtraSlots);
  const fullCyclePerSlotUsd = targetBillingCycle === "annual" ? metrics.extraSiteAnnualPrice : metrics.extraSiteMonthlyPrice;
  const baseUsd = targetBillingCycle === "annual" ? metrics.annualPrice : metrics.monthlyPrice;
  const fullCycleTotalWithNewSlotsUsd = Number(
    (baseUsd + resolvedTargetSlots * fullCyclePerSlotUsd).toFixed(2)
  );
  const isActivePaidPlan = Boolean(sub) && sub?.status === "active" && (sub?.plan === "pro_monthly" || sub?.plan === "pro_annual");
  const endIso = sub?.nextBillingDate || sub?.trialEndsAt || "";
  const endMs = endIso ? new Date(endIso).getTime() : NaN;
  const isPeriodActive = Number.isFinite(endMs) && endMs > nowMs;
  const isSameCycle = targetBillingCycle === currentCycle;
  if (!isActivePaidPlan || !isPeriodActive || !isSameCycle || addedSlots <= 0) {
    const defaultDays2 = targetBillingCycle === "annual" ? 365 : 30;
    return {
      isEligible: false,
      billingCycle: targetBillingCycle,
      currentExtraSlots,
      targetExtraSlots: resolvedTargetSlots,
      addedSlots,
      periodStartIso: sub?.lastBillingDate || "",
      periodEndIso: endIso,
      totalPeriodDays: defaultDays2,
      remainingDays: 0,
      remainingMonthsApprox: 0,
      remainingRatio: 1,
      fullCyclePerSlotUsd,
      proratedPerSlotUsd: fullCyclePerSlotUsd,
      proratedTotalUsd: Number((addedSlots * fullCyclePerSlotUsd).toFixed(2)),
      fullCycleTotalWithNewSlotsUsd
    };
  }
  const defaultDays = currentCycle === "annual" ? 365 : 30;
  const startIso = sub?.lastBillingDate || "";
  const startMs = startIso ? new Date(startIso).getTime() : NaN;
  let totalPeriodDays = defaultDays;
  if (Number.isFinite(startMs) && endMs > startMs) {
    const diffDays = Math.round((endMs - startMs) / 864e5);
    if (currentCycle === "annual" && diffDays >= 360 && diffDays <= 366) {
      totalPeriodDays = diffDays;
    } else if (currentCycle === "monthly" && diffDays >= 28 && diffDays <= 32) {
      totalPeriodDays = diffDays;
    }
  }
  const remainingDays = Math.min(
    totalPeriodDays,
    Math.max(1, Math.ceil((endMs - nowMs) / 864e5))
  );
  const remainingRatio = Math.min(1, Math.max(1 / totalPeriodDays, remainingDays / totalPeriodDays));
  const remainingMonthsApprox = currentCycle === "annual" ? Number((remainingDays / totalPeriodDays * 12).toFixed(1)) : Number((remainingDays / totalPeriodDays).toFixed(2));
  const rawProratedPerSlot = fullCyclePerSlotUsd * remainingRatio;
  const proratedPerSlotUsd = Number(rawProratedPerSlot.toFixed(2));
  const rawProratedTotal = addedSlots * fullCyclePerSlotUsd * remainingRatio;
  const proratedTotalUsd = Number(
    Math.max(fullCyclePerSlotUsd > 0 ? 0.1 : 0, rawProratedTotal).toFixed(2)
  );
  return {
    isEligible: true,
    billingCycle: currentCycle,
    currentExtraSlots,
    targetExtraSlots: resolvedTargetSlots,
    addedSlots,
    periodStartIso: startIso || new Date(endMs - totalPeriodDays * 864e5).toISOString(),
    periodEndIso: new Date(endMs).toISOString(),
    totalPeriodDays,
    remainingDays,
    remainingMonthsApprox,
    remainingRatio,
    fullCyclePerSlotUsd,
    proratedPerSlotUsd,
    proratedTotalUsd,
    fullCycleTotalWithNewSlotsUsd
  };
}

// server/paymentsLkService.ts
var PLATFORM_PRICING_PATH = "tenantsData/tenant-apex-main/platformPricing";
var MASTER_CONFIG_PATH = "tenantsData/tenant-apex-main/config";
var SAAS_TENANTS_PATH = "saasTenants";
var DEFAULT_SERVER_FX_RATES = {
  USD: 1,
  LKR: 300,
  EUR: 0.92,
  GBP: 0.79,
  AUD: 1.53,
  SGD: 1.34
};
var cachedUsdRate = null;
var RATE_CACHE_TTL_MS = 15 * 60 * 1e3;
var processedEventIds = /* @__PURE__ */ new Map();
var MAX_TRACKED_EVENTS = 1e3;
function isSecretKeyConfigured(env = getNodeRuntimeEnv()) {
  return Boolean(String(env.PAYMENTS_LK_SECRET_KEY || "").trim());
}
function isWebhookSecretConfigured(env = getNodeRuntimeEnv()) {
  return Boolean(String(env.PAYMENTS_LK_WEBHOOK_SECRET || "").trim());
}
function getConfiguredMode(env = getNodeRuntimeEnv()) {
  const key = String(env.PAYMENTS_LK_SECRET_KEY || "").trim();
  if (!key) return "unconfigured";
  if (key.startsWith("sk_live_")) return "live";
  return "test";
}
function createPaymentsLkClient(env = getNodeRuntimeEnv()) {
  const secretKey = String(env.PAYMENTS_LK_SECRET_KEY || "").trim();
  if (!secretKey) return null;
  return new PaymentsLk(secretKey, {
    timeoutMs: 25e3,
    maxRetries: 2
  });
}
function stripUndefinedDeep(val) {
  if (Array.isArray(val)) {
    return val.map((item) => stripUndefinedDeep(item));
  }
  if (val && typeof val === "object") {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== void 0) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out;
  }
  return val;
}
async function fetchJsonWithTimeout(url, timeoutMs = 4500) {
  try {
    const res = await fetch(url, {
      method: "GET",
      signal: AbortSignal.timeout(timeoutMs)
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}
function normalizeServerPaymentCurrency(raw) {
  const upper = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  if (upper === "LKR" || upper === "USD" || upper === "EUR" || upper === "GBP" || upper === "AUD" || upper === "SGD") {
    return upper;
  }
  return "LKR";
}
async function getLiveMultiCurrencyRates(env = getNodeRuntimeEnv()) {
  if (cachedUsdRate && Date.now() - cachedUsdRate.fetchedAt < RATE_CACHE_TTL_MS) {
    return {
      usdToLkrRate: cachedUsdRate.rate,
      rates: cachedUsdRate.rates,
      isLive: cachedUsdRate.isLive,
      updatedAt: cachedUsdRate.updatedAtIso
    };
  }
  const fx = await fetchJsonWithTimeout("https://open.er-api.com/v6/latest/USD", 4500);
  const liveLkr = fx?.result === "success" ? Number(fx?.rates?.LKR) : NaN;
  if (Number.isFinite(liveLkr) && liveLkr > 50 && liveLkr < 2e3) {
    const roundedLkr = parseFloat(liveLkr.toFixed(2));
    const pick = (code) => {
      const val = Number(fx?.rates?.[code]);
      return Number.isFinite(val) && val > 0.01 && val < 1e3 ? parseFloat(val.toFixed(4)) : DEFAULT_SERVER_FX_RATES[code];
    };
    const rates = {
      USD: 1,
      LKR: roundedLkr,
      EUR: pick("EUR"),
      GBP: pick("GBP"),
      AUD: pick("AUD"),
      SGD: pick("SGD")
    };
    const updatedAtIso = fx?.time_last_update_utc || (/* @__PURE__ */ new Date()).toISOString();
    cachedUsdRate = {
      rate: roundedLkr,
      rates,
      fetchedAt: Date.now(),
      updatedAtIso,
      isLive: true
    };
    return { usdToLkrRate: roundedLkr, rates, isLive: true, updatedAt: updatedAtIso };
  }
  const cfgRes = await firebaseRtdbFetch(env, MASTER_CONFIG_PATH, {
    timeoutMs: 3500
  }).catch(() => ({ ok: false, status: 0, data: null }));
  const cfg = cfgRes.data;
  const cfgRate = Number(cfg?.usdToLkrRate);
  if (Number.isFinite(cfgRate) && cfgRate > 50 && cfgRate < 2e3) {
    const roundedLkr = parseFloat(cfgRate.toFixed(2));
    return {
      usdToLkrRate: roundedLkr,
      rates: { ...DEFAULT_SERVER_FX_RATES, LKR: roundedLkr },
      isLive: false,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  return {
    usdToLkrRate: DEFAULT_SERVER_FX_RATES.LKR,
    rates: { ...DEFAULT_SERVER_FX_RATES },
    isLive: false,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
async function getAuthoritativeUsdPricing(env = getNodeRuntimeEnv()) {
  const remoteRes = await firebaseRtdbFetch(env, PLATFORM_PRICING_PATH, { timeoutMs: 3500 }).catch(() => ({ ok: false, status: 0, data: null }));
  const remote = remoteRes.data;
  const monthly = Number(remote?.monthlyPrice);
  const annual = Number(remote?.annualPrice);
  const includedBranches = Number(remote?.includedSiteBranches);
  const extraSiteMonthly = Number(remote?.extraSiteMonthlyPrice);
  return {
    monthlyPrice: Number.isFinite(monthly) && monthly >= 1 ? monthly : 19.9,
    annualPrice: Number.isFinite(annual) && annual >= 10 ? annual : 189,
    includedSiteBranches: Number.isFinite(includedBranches) && includedBranches >= 1 ? Math.min(500, Math.round(includedBranches)) : 20,
    extraSiteMonthlyPrice: Number.isFinite(extraSiteMonthly) && extraSiteMonthly >= 0 ? Number(extraSiteMonthly.toFixed(2)) : 10
  };
}
async function loadFirebaseTenants(env) {
  const res = await firebaseRtdbFetch(env, SAAS_TENANTS_PATH, {
    timeoutMs: 5e3
  }).catch(() => ({ ok: false, status: 0, data: null }));
  const raw = res.data;
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((t, idx) => t && t.id ? { key: String(idx), tenant: t } : null).filter((x) => Boolean(x));
  }
  if (typeof raw === "object") {
    return Object.entries(raw).map(([key, t]) => t && t.id ? { key, tenant: t } : null).filter((x) => Boolean(x));
  }
  return [];
}
async function findTenantEntry(opts, env) {
  const entries = await loadFirebaseTenants(env);
  if (opts.tenantId) {
    const byId = entries.find((e) => e.tenant.id === opts.tenantId);
    if (byId) return byId;
  }
  if (opts.subscriptionId) {
    const bySub = entries.find(
      (e) => e.tenant.subscription?.paymentsLkSubscriptionId === opts.subscriptionId
    );
    if (bySub) return bySub;
  }
  if (opts.customerId) {
    const byCust = entries.find(
      (e) => e.tenant.subscription?.paymentsLkCustomerId === opts.customerId
    );
    if (byCust) return byCust;
  }
  return null;
}
function parseReference(reference) {
  if (!reference || typeof reference !== "string") return {};
  const parts = reference.split(":");
  if (parts.length >= 2 && parts[0] === "apex") {
    const cycle = parts[2] === "monthly" || parts[2] === "annual" ? parts[2] : void 0;
    let extraSiteSlots;
    if (parts[3] && parts[3].startsWith("xs-")) {
      const parsed = Number(parts[3].slice(3));
      if (Number.isFinite(parsed) && parsed >= 0) {
        extraSiteSlots = Math.min(500, Math.round(parsed));
      }
    }
    return { tenantId: parts[1], billingCycle: cycle, extraSiteSlots };
  }
  return {};
}
function parseAddonReference(reference) {
  if (!reference || typeof reference !== "string") return {};
  const parts = reference.split(":");
  if (parts.length >= 2 && parts[0] === "apex-addon") {
    const cycle = parts[2] === "monthly" || parts[2] === "annual" ? parts[2] : void 0;
    let extraSiteSlots;
    if (parts[3] && parts[3].startsWith("xs-")) {
      const parsed = Number(parts[3].slice(3));
      if (Number.isFinite(parsed) && parsed >= 0) {
        extraSiteSlots = Math.min(500, Math.round(parsed));
      }
    }
    return { tenantId: parts[1], billingCycle: cycle, extraSiteSlots };
  }
  return {};
}
async function patchTenantSubscriptionInRtdb(tenantId, subPatch, clearPendingBankPayment = false, env = getNodeRuntimeEnv()) {
  const entry = await findTenantEntry(
    {
      tenantId,
      subscriptionId: subPatch.paymentsLkSubscriptionId,
      customerId: subPatch.paymentsLkCustomerId
    },
    env
  );
  if (!entry) return null;
  const existingSub = entry.tenant.subscription || {
    plan: "trial",
    status: "trialing",
    trialStartedAt: (/* @__PURE__ */ new Date()).toISOString(),
    trialEndsAt: (/* @__PURE__ */ new Date()).toISOString(),
    monthlyPrice: 19.9,
    currency: "USD"
  };
  const mergedRaw = {
    ...existingSub,
    ...subPatch
  };
  if (clearPendingBankPayment) {
    delete mergedRaw.pendingBankPayment;
  }
  const cleanSub = stripUndefinedDeep(mergedRaw);
  const safeKey = encodeURIComponent(entry.key);
  await firebaseRtdbFetch(env, `saasTenants/${safeKey}/subscription`, {
    method: "PUT",
    body: cleanSub,
    timeoutMs: 5e3
  }).catch((err) => {
    console.warn("[Payments.lk] Failed updating saasTenants subscription:", err);
  });
  const mirrorRes = await firebaseRtdbFetch(
    env,
    `tenantsData/tenant-apex-main/tenants/${safeKey}`,
    { timeoutMs: 3500 }
  ).catch(() => ({ ok: false, status: 0, data: null }));
  if (mirrorRes.data?.id === entry.tenant.id) {
    await firebaseRtdbFetch(
      env,
      `tenantsData/tenant-apex-main/tenants/${safeKey}/subscription`,
      {
        method: "PUT",
        body: cleanSub,
        timeoutMs: 4500
      }
    ).catch(() => void 0);
  }
  return cleanSub;
}
function normalizeSriLankanPhone(rawPhone) {
  if (!rawPhone || typeof rawPhone !== "string") return void 0;
  const cleaned = rawPhone.trim().replace(/[^\d+]/g, "");
  if (!cleaned) return void 0;
  const normalized = cleaned.startsWith("00") ? `+${cleaned.slice(2)}` : cleaned;
  if (/^\+947\d{8}$/.test(normalized)) return normalized;
  if (/^947\d{8}$/.test(normalized)) return `+${normalized}`;
  if (/^07\d{8}$/.test(normalized)) return normalized;
  if (/^\+[1-9]\d{6,14}$/.test(normalized)) return normalized;
  return void 0;
}
async function findOrCreateRecurringPrice(lk, billingCycle, lkrAmountCents) {
  const targetInterval = billingCycle === "annual" ? "year" : "month";
  const clampedCents = Math.min(1e8, Math.max(1e3, Math.round(lkrAmountCents)));
  try {
    const pricesPage = await lk.prices.list({ active: "true", limit: 100 });
    const existing = pricesPage.data.find(
      (p) => p.active && p.interval === targetInterval && p.intervalCount === 1 && p.usageType === "licensed" && p.billingScheme === "per_unit" && p.unitAmountCents === clampedCents && p.product?.name?.startsWith("Apex Stock")
    );
    if (existing) return existing;
  } catch {
  }
  const labelCycle = billingCycle === "annual" ? "Annual" : "Monthly";
  const lkrDisplay = Math.round(clampedCents / 100).toLocaleString("en-US");
  return lk.prices.create(
    {
      product: {
        name: "Apex Stock Pro SaaS",
        description: "Apex Stock & Site Management Enterprise Cloud Subscription"
      },
      unitAmountCents: clampedCents,
      interval: targetInterval,
      intervalCount: 1,
      nickname: `Apex Pro ${labelCycle} (LKR ${lkrDisplay})`,
      usageType: "licensed"
    },
    {
      idempotencyKey: `price-apex-${targetInterval}-${clampedCents}`
    }
  );
}
function mapGatewaySubscriptionToPatch(sub, fallbackBillingCycle, fxContext) {
  const interval = sub.price?.interval || sub.items?.[0]?.price?.interval;
  const billingCycle = interval === "year" ? "annual" : interval === "month" ? "monthly" : fallbackBillingCycle || "annual";
  const plan = billingCycle === "annual" ? "pro_annual" : "pro_monthly";
  const unitCents = sub.price?.unitAmountCents || sub.items?.[0]?.price?.unitAmountCents;
  let localStatus = "trialing";
  if (sub.status === "active" || sub.status === "trialing") {
    localStatus = "active";
  } else if (sub.status === "past_due" || sub.status === "unpaid") {
    localStatus = "past_due";
  } else if (sub.status === "canceled" || sub.status === "incomplete_expired") {
    localStatus = "canceled";
  }
  const isPaid = sub.status === "active";
  const patch = {
    paymentsLkSubscriptionId: sub.id,
    paymentsLkCustomerId: sub.customerId,
    paymentsLkPriceId: sub.price?.id || sub.items?.[0]?.price?.id,
    paymentsLkMode: sub.mode,
    paymentsLkStatus: sub.status,
    autoRenew: sub.status === "active" && !sub.cancelAtPeriodEnd,
    cancelAtPeriodEnd: Boolean(sub.cancelAtPeriodEnd),
    lastInvoiceId: sub.latestInvoiceId || void 0
  };
  if (fxContext?.usdToLkrRate) {
    patch.lastUsdToLkrRate = fxContext.usdToLkrRate;
  }
  if (fxContext?.selectedCurrency) {
    patch.preferredPaymentCurrency = fxContext.selectedCurrency;
    patch.lastPaymentCurrency = fxContext.selectedCurrency;
  }
  if (typeof fxContext?.selectedCurrencyAmount === "number") {
    patch.lastPaymentCurrencyAmount = fxContext.selectedCurrencyAmount;
  }
  if (typeof fxContext?.fxRateToSelectedCurrency === "number") {
    patch.lastPaymentFxRate = fxContext.fxRateToSelectedCurrency;
  }
  if (unitCents) {
    patch.lastLkrAmountCharged = Math.round(unitCents / 100);
  } else if (fxContext?.lkrAmountCents) {
    patch.lastLkrAmountCharged = Math.round(fxContext.lkrAmountCents / 100);
  }
  if (isPaid) {
    patch.plan = plan;
    patch.status = "active";
    patch.billingCycle = billingCycle;
    patch.paymentMethodStatus = "active";
    patch.lastBillingDate = sub.currentPeriodStart || (/* @__PURE__ */ new Date()).toISOString();
    patch.nextBillingDate = sub.currentPeriodEnd;
    if (typeof fxContext?.extraSiteSlots === "number" && fxContext.extraSiteSlots >= 0) {
      patch.extraSiteSlots = fxContext.extraSiteSlots;
    }
  } else if (localStatus === "past_due") {
    patch.status = "past_due";
  } else if (localStatus === "canceled") {
    patch.status = "canceled";
  }
  return patch;
}
async function finalizeProratedAddonCheckout(lk, tenant, opts, env) {
  const existingSub = tenant.subscription;
  if (opts.checkoutId && existingSub?.lastProcessedAddonCheckoutId && existingSub.lastProcessedAddonCheckoutId === opts.checkoutId) {
    return {
      alreadyProcessed: true,
      patch: {},
      updatedSub: existingSub
    };
  }
  const pending = existingSub?.pendingProratedAddon;
  const resolvedExtraSlots = Math.max(
    Math.round(Number(existingSub?.extraSiteSlots || 0)),
    Math.min(500, Math.max(0, Math.round(opts.targetExtraSiteSlots)))
  );
  const resolvedCycle = opts.billingCycle || pending?.billingCycle || (existingSub?.plan === "pro_annual" || existingSub?.billingCycle === "annual" ? "annual" : "monthly");
  const patch = {
    extraSiteSlots: resolvedExtraSlots,
    pendingProratedAddon: void 0,
    ...opts.checkoutId ? { lastProcessedAddonCheckoutId: opts.checkoutId } : {},
    ...opts.webhookEventId ? { lastWebhookEventId: opts.webhookEventId } : {}
  };
  if (pending && (!opts.checkoutId || pending.checkoutId === opts.checkoutId)) {
    patch.lastUsdToLkrRate = pending.usdToLkrRate;
    patch.preferredPaymentCurrency = pending.selectedCurrency;
    patch.lastPaymentCurrency = pending.selectedCurrency;
    patch.lastPaymentCurrencyAmount = pending.selectedCurrencyAmount;
    patch.lastPaymentFxRate = pending.fxRateToSelectedCurrency;
    patch.lastLkrAmountCharged = pending.lkrAmount;
  } else if (typeof opts.amountPaidCents === "number" && opts.amountPaidCents > 0) {
    patch.lastLkrAmountCharged = Math.round(opts.amountPaidCents / 100);
  }
  const gatewaySubId = existingSub?.paymentsLkSubscriptionId;
  if (gatewaySubId) {
    try {
      const liveSub = await lk.subscriptions.retrieve(gatewaySubId);
      if (liveSub.status === "active" || liveSub.status === "trialing") {
        const [pricing, fxMulti] = await Promise.all([
          getAuthoritativeUsdPricing(env),
          getLiveMultiCurrencyRates(env)
        ]);
        const baseUsd = resolvedCycle === "annual" ? pricing.annualPrice : pricing.monthlyPrice;
        const extraUsd = resolvedExtraSlots * pricing.extraSiteMonthlyPrice * (resolvedCycle === "annual" ? 12 : 1);
        const newRenewalUsd = Number((baseUsd + extraUsd).toFixed(2));
        const newRenewalLkr = Math.max(10, Math.round(newRenewalUsd * fxMulti.usdToLkrRate));
        const newRenewalLkrCents = Math.min(1e8, Math.max(1e3, newRenewalLkr * 100));
        const newPrice = await findOrCreateRecurringPrice(lk, resolvedCycle, newRenewalLkrCents);
        const updatedGatewaySub = await lk.subscriptions.update(liveSub.id, {
          priceId: newPrice.id,
          quantity: 1,
          prorationBehavior: "none",
          reference: `apex:${tenant.id}:${resolvedCycle}:xs-${resolvedExtraSlots}`
        });
        patch.paymentsLkPriceId = updatedGatewaySub.price?.id || newPrice.id;
      }
    } catch (err) {
      console.warn("[Payments.lk] Future renewal price sync after prorated addon failed:", err);
    }
  }
  const updatedSub = await patchTenantSubscriptionInRtdb(tenant.id, patch, false, env);
  return { alreadyProcessed: false, patch, updatedSub };
}
async function createRecurringSubscriptionForTenant(params, env = getNodeRuntimeEnv()) {
  const lk = createPaymentsLkClient(env);
  if (!lk) {
    throw new Error("Payments.lk API key (PAYMENTS_LK_SECRET_KEY) is not configured on this server.");
  }
  const entry = await findTenantEntry({ tenantId: params.tenantId }, env);
  const tenant = entry?.tenant;
  const email = (tenant?.contactEmail || params.fallbackCustomerEmail || "").trim();
  if (!email || !email.includes("@")) {
    throw new Error("Valid company contact email is required before starting Payments.lk subscription.");
  }
  const name = (tenant?.companyName || params.fallbackCustomerName || "Apex Client Workspace").trim().slice(0, 120);
  const phone = normalizeSriLankanPhone(tenant?.contactPhone);
  const [pricing, fxMulti] = await Promise.all([
    getAuthoritativeUsdPricing(env),
    getLiveMultiCurrencyRates(env)
  ]);
  const selectedCurrency = normalizeServerPaymentCurrency(
    params.selectedCurrency || tenant?.subscription?.preferredPaymentCurrency || "LKR"
  );
  const fxRateToSelectedCurrency = fxMulti.rates[selectedCurrency] || 1;
  const rawExtraSlots = typeof params.extraSiteSlots === "number" && !Number.isNaN(params.extraSiteSlots) ? params.extraSiteSlots : Number(tenant?.subscription?.extraSiteSlots || 0);
  const extraSiteSlots = Math.min(500, Math.max(0, Math.round(rawExtraSlots)));
  const cleanOrigin = params.baseReturnUrl.replace(/\/+$/, "");
  let effectiveSubForProration = tenant?.subscription;
  if (tenant?.subscription?.paymentsLkSubscriptionId) {
    try {
      const liveSub = await lk.subscriptions.retrieve(tenant.subscription.paymentsLkSubscriptionId);
      if (liveSub.status === "active") {
        effectiveSubForProration = {
          ...tenant.subscription,
          status: "active",
          lastBillingDate: liveSub.currentPeriodStart || tenant.subscription.lastBillingDate,
          nextBillingDate: liveSub.currentPeriodEnd || tenant.subscription.nextBillingDate
        };
      }
    } catch {
    }
  }
  const proration = computeProratedExtraSiteAddon(
    effectiveSubForProration,
    pricing,
    params.billingCycle,
    extraSiteSlots,
    Date.now()
  );
  if (proration.isEligible && tenant) {
    const usdAmount2 = proration.proratedTotalUsd;
    const lkrAmount2 = Math.max(10, Math.round(usdAmount2 * fxMulti.usdToLkrRate));
    const lkrAmountCents2 = Math.min(1e8, Math.max(1e3, lkrAmount2 * 100));
    const selectedCurrencyAmount2 = selectedCurrency === "LKR" ? lkrAmount2 : Number((usdAmount2 * fxRateToSelectedCurrency).toFixed(2));
    const successUrl2 = `${cleanOrigin}/?payments_lk=addon_success&billing_cycle=${params.billingCycle}`;
    const cancelUrl2 = `${cleanOrigin}/?payments_lk=cancel&billing_cycle=${params.billingCycle}`;
    const bucket2 = Math.floor(Date.now() / 3e4);
    const periodUnitLabel = proration.billingCycle === "annual" ? `${proration.remainingDays}/${proration.totalPeriodDays} days (~${proration.remainingMonthsApprox} mos)` : `${proration.remainingDays}/${proration.totalPeriodDays} days`;
    const checkout = await lk.checkouts.create(
      {
        amountCents: lkrAmountCents2,
        description: `ApexStox +${proration.addedSlots} Extra Site Branch(es) \xB7 Prorated (${periodUnitLabel})`,
        reference: `apex-addon:${params.tenantId}:${params.billingCycle}:xs-${extraSiteSlots}`,
        customer: {
          name,
          email,
          ...phone ? { phone } : {}
        },
        successUrl: successUrl2,
        cancelUrl: cancelUrl2,
        locale: "en"
      },
      {
        idempotencyKey: `apex-addon-${params.tenantId}-${params.billingCycle}-xs${extraSiteSlots}-${lkrAmountCents2}-${bucket2}`
      }
    );
    const pendingAddonRecord = {
      checkoutId: checkout.id,
      targetExtraSiteSlots: extraSiteSlots,
      addedExtraSiteSlots: proration.addedSlots,
      billingCycle: params.billingCycle,
      proratedDays: proration.remainingDays,
      totalPeriodDays: proration.totalPeriodDays,
      usdAmount: usdAmount2,
      lkrAmount: lkrAmount2,
      selectedCurrency,
      selectedCurrencyAmount: selectedCurrencyAmount2,
      fxRateToSelectedCurrency,
      usdToLkrRate: fxMulti.usdToLkrRate,
      checkoutUrl: checkout.url,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    const subscriptionPatch2 = {
      preferredPaymentCurrency: selectedCurrency,
      pendingProratedAddon: pendingAddonRecord
    };
    await patchTenantSubscriptionInRtdb(params.tenantId, subscriptionPatch2, false, env);
    return {
      subscriptionId: tenant.subscription?.paymentsLkSubscriptionId || checkout.id,
      customerId: tenant.subscription?.paymentsLkCustomerId || "",
      status: checkout.status,
      mode: checkout.mode,
      checkoutUrl: checkout.url,
      lkrAmountCents: lkrAmountCents2,
      lkrAmount: lkrAmount2,
      usdAmount: usdAmount2,
      usdToLkrRate: fxMulti.usdToLkrRate,
      selectedCurrency,
      selectedCurrencyAmount: selectedCurrencyAmount2,
      fxRateToSelectedCurrency,
      fxRates: fxMulti.rates,
      fxUpdatedAt: fxMulti.updatedAt,
      isLiveFxRate: fxMulti.isLive,
      billingCycle: params.billingCycle,
      extraSiteSlots,
      subscriptionPatch: subscriptionPatch2,
      isProratedAddon: true,
      checkoutId: checkout.id,
      proration
    };
  }
  const baseUsdAmount = params.billingCycle === "annual" ? pricing.annualPrice : pricing.monthlyPrice;
  const extraUsdAmount = extraSiteSlots * pricing.extraSiteMonthlyPrice * (params.billingCycle === "annual" ? 12 : 1);
  const usdAmount = Number((baseUsdAmount + extraUsdAmount).toFixed(2));
  const lkrAmount = Math.max(10, Math.round(usdAmount * fxMulti.usdToLkrRate));
  const lkrAmountCents = Math.min(1e8, Math.max(1e3, lkrAmount * 100));
  const selectedCurrencyAmount = selectedCurrency === "LKR" ? lkrAmount : Number((usdAmount * fxRateToSelectedCurrency).toFixed(2));
  const customer = await lk.customers.create({
    email,
    name,
    phone,
    locale: "en"
  });
  const price = await findOrCreateRecurringPrice(lk, params.billingCycle, lkrAmountCents);
  const successUrl = `${cleanOrigin}/?payments_lk=success&billing_cycle=${params.billingCycle}`;
  const cancelUrl = `${cleanOrigin}/?payments_lk=cancel&billing_cycle=${params.billingCycle}`;
  const bucket = Math.floor(Date.now() / 3e4);
  const subscription = await lk.subscriptions.create(
    {
      customerId: customer.id,
      priceId: price.id,
      reference: `apex:${params.tenantId}:${params.billingCycle}:xs-${extraSiteSlots}`,
      successUrl,
      cancelUrl
    },
    {
      idempotencyKey: `apex-sub-${params.tenantId}-${params.billingCycle}-xs${extraSiteSlots}-${lkrAmountCents}-${bucket}`
    }
  );
  const subscriptionPatch = mapGatewaySubscriptionToPatch(subscription, params.billingCycle, {
    usdToLkrRate: fxMulti.usdToLkrRate,
    lkrAmountCents,
    extraSiteSlots,
    selectedCurrency,
    selectedCurrencyAmount,
    fxRateToSelectedCurrency
  });
  subscriptionPatch.pendingProratedAddon = void 0;
  await patchTenantSubscriptionInRtdb(
    params.tenantId,
    subscriptionPatch,
    subscription.status === "active",
    env
  );
  return {
    subscriptionId: subscription.id,
    customerId: customer.id,
    status: subscription.status,
    mode: subscription.mode,
    checkoutUrl: subscription.checkoutUrl,
    lkrAmountCents,
    lkrAmount: Math.round(lkrAmountCents / 100),
    usdAmount,
    usdToLkrRate: fxMulti.usdToLkrRate,
    selectedCurrency,
    selectedCurrencyAmount,
    fxRateToSelectedCurrency,
    fxRates: fxMulti.rates,
    fxUpdatedAt: fxMulti.updatedAt,
    isLiveFxRate: fxMulti.isLive,
    billingCycle: params.billingCycle,
    extraSiteSlots,
    subscriptionPatch
  };
}
async function verifyAndSyncTenantSubscription(params, env = getNodeRuntimeEnv()) {
  const lk = createPaymentsLkClient(env);
  if (!lk) {
    throw new Error("Payments.lk API key is not configured on the server.");
  }
  const entry = await findTenantEntry(
    {
      tenantId: params.tenantId,
      subscriptionId: params.subscriptionId
    },
    env
  );
  const pendingAddon = entry?.tenant?.subscription?.pendingProratedAddon;
  if (entry?.tenant && pendingAddon?.checkoutId) {
    try {
      const checkout = await lk.checkouts.retrieve(pendingAddon.checkoutId);
      const isPaid = checkout.status === "completed" || checkout.payment?.status === "succeeded";
      if (isPaid) {
        const finalized = await finalizeProratedAddonCheckout(
          lk,
          entry.tenant,
          {
            checkoutId: checkout.id,
            targetExtraSiteSlots: pendingAddon.targetExtraSiteSlots,
            billingCycle: pendingAddon.billingCycle,
            amountPaidCents: checkout.payment?.amountCents
          },
          env
        );
        return {
          verified: true,
          status: "completed",
          isProratedAddon: true,
          clearPendingProratedAddon: true,
          subscriptionPatch: finalized.patch,
          updatedSubscription: finalized.updatedSub,
          message: `Prorated +${pendingAddon.addedExtraSiteSlots} Extra Site Branch(es) verified & unlocked! Renewal date preserved.`
        };
      }
      if (checkout.status === "expired" || checkout.status === "canceled") {
        await patchTenantSubscriptionInRtdb(
          params.tenantId,
          { pendingProratedAddon: void 0 },
          false,
          env
        );
        return {
          verified: false,
          status: checkout.status,
          isProratedAddon: true,
          clearPendingProratedAddon: true,
          message: `Prorated Extra Branch checkout ${checkout.status}. You can start a fresh checkout anytime.`
        };
      }
      return {
        verified: false,
        status: checkout.status,
        isProratedAddon: true,
        checkoutUrl: checkout.url,
        message: `Prorated Extra Branch checkout is currently "${checkout.status}". Complete payment and click Verify Status.`
      };
    } catch (err) {
      console.warn("[Payments.lk] Failed retrieving pending prorated addon checkout:", err);
    }
  }
  const subId = (params.subscriptionId || entry?.tenant?.subscription?.paymentsLkSubscriptionId || "").trim();
  if (!subId) {
    return {
      verified: false,
      status: "not_found",
      message: "No pending or active Payments.lk subscription ID found for this workspace."
    };
  }
  const sub = await lk.subscriptions.retrieve(subId);
  const refParsed = parseReference(sub.reference);
  if (refParsed.tenantId && refParsed.tenantId !== params.tenantId) {
    throw new Error("Subscription ownership mismatch.");
  }
  if (!refParsed.tenantId && entry?.tenant?.subscription?.paymentsLkSubscriptionId && entry.tenant.subscription.paymentsLkSubscriptionId !== sub.id) {
    throw new Error("Subscription does not belong to this workspace.");
  }
  let effectiveSub = sub;
  if (sub.status === "incomplete" && sub.latestInvoiceId) {
    try {
      const inv = await lk.invoices.retrieve(sub.latestInvoiceId);
      if (inv.status === "paid") {
        effectiveSub = await lk.subscriptions.retrieve(subId);
      }
    } catch {
    }
  }
  const patch = mapGatewaySubscriptionToPatch(effectiveSub, refParsed.billingCycle, {
    extraSiteSlots: refParsed.extraSiteSlots
  });
  const isNowActive = effectiveSub.status === "active";
  const updatedSub = await patchTenantSubscriptionInRtdb(params.tenantId, patch, isNowActive, env);
  return {
    verified: isNowActive,
    status: effectiveSub.status,
    subscriptionPatch: patch,
    updatedSubscription: updatedSub,
    checkoutUrl: effectiveSub.checkoutUrl,
    message: isNowActive ? "Payments.lk auto-renewing subscription verified and activated!" : `Subscription status is currently "${effectiveSub.status}". Payment confirmation pending.`
  };
}
async function createBillingPortalForTenant(params, env = getNodeRuntimeEnv()) {
  const lk = createPaymentsLkClient(env);
  if (!lk) {
    throw new Error("Payments.lk API key is not configured on the server.");
  }
  const entry = await findTenantEntry({ tenantId: params.tenantId }, env);
  const customerId = entry?.tenant?.subscription?.paymentsLkCustomerId;
  if (!customerId) {
    throw new Error("No Payments.lk billing customer linked to this workspace yet.");
  }
  const portal = await lk.billingPortal.sessions.create({
    customerId,
    returnUrl: params.returnUrl
  });
  return { url: portal.url };
}
async function updateAutoRenewForTenant(params, env = getNodeRuntimeEnv()) {
  const lk = createPaymentsLkClient(env);
  if (!lk) {
    throw new Error("Payments.lk API key is not configured on the server.");
  }
  const entry = await findTenantEntry({ tenantId: params.tenantId }, env);
  const subId = entry?.tenant?.subscription?.paymentsLkSubscriptionId;
  if (!subId) {
    throw new Error("No Payments.lk subscription found for this workspace.");
  }
  const updated = params.action === "cancel" ? await lk.subscriptions.cancel(subId, { atPeriodEnd: true }) : await lk.subscriptions.resume(subId);
  const patch = mapGatewaySubscriptionToPatch(updated);
  await patchTenantSubscriptionInRtdb(params.tenantId, patch, false, env);
  return {
    status: updated.status,
    autoRenew: updated.status === "active" && !updated.cancelAtPeriodEnd,
    cancelAtPeriodEnd: Boolean(updated.cancelAtPeriodEnd),
    subscriptionPatch: patch
  };
}
async function markEventProcessedIfNew(eventId, eventType, tenantId, env) {
  if (processedEventIds.has(eventId)) return false;
  const safeId = encodeURIComponent(eventId.replace(/[.#$[\]/]/g, "_"));
  const rtdbRes = await firebaseRtdbFetch(
    env,
    `tenantsData/tenant-apex-main/paymentWebhookEvents/${safeId}`,
    { timeoutMs: 2500 }
  ).catch(() => ({ ok: false, status: 0, data: null }));
  if (rtdbRes.data?.processedAt) {
    processedEventIds.set(eventId, Date.now());
    return false;
  }
  if (processedEventIds.size >= MAX_TRACKED_EVENTS) {
    const oldest = processedEventIds.keys().next().value;
    if (oldest) processedEventIds.delete(oldest);
  }
  processedEventIds.set(eventId, Date.now());
  await firebaseRtdbFetch(env, `tenantsData/tenant-apex-main/paymentWebhookEvents/${safeId}`, {
    method: "PUT",
    body: {
      eventId,
      eventType,
      tenantId: tenantId || null,
      processedAt: (/* @__PURE__ */ new Date()).toISOString()
    },
    timeoutMs: 3e3
  }).catch(() => void 0);
  return true;
}
async function processPaymentsLkWebhook(rawBody, signatureHeader, env = getNodeRuntimeEnv()) {
  const lk = createPaymentsLkClient(env);
  const webhookSecret = String(env.PAYMENTS_LK_WEBHOOK_SECRET || "").trim();
  if (!lk || !webhookSecret) {
    throw new Error("Payments.lk credentials or webhook secret are not configured.");
  }
  const event = lk.webhooks.constructEvent(rawBody, signatureHeader, webhookSecret);
  if (event.type === "test.ping") {
    return { received: true, eventType: event.type, testPing: true };
  }
  const isFirst = await markEventProcessedIfNew(event.id, event.type, void 0, env);
  if (!isFirst) {
    return { received: true, eventType: event.type, duplicate: true };
  }
  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
    case "customer.subscription.trial_will_end": {
      const sub = event.data;
      const refParsed = parseReference(sub.reference);
      const entry = await findTenantEntry(
        {
          tenantId: refParsed.tenantId,
          subscriptionId: sub.id,
          customerId: sub.customerId
        },
        env
      );
      if (entry) {
        const patch = mapGatewaySubscriptionToPatch(sub, refParsed.billingCycle, {
          extraSiteSlots: refParsed.extraSiteSlots
        });
        patch.lastWebhookEventId = event.id;
        await patchTenantSubscriptionInRtdb(
          entry.tenant.id,
          patch,
          sub.status === "active",
          env
        );
      }
      break;
    }
    case "invoice.paid": {
      const inv = event.data;
      if (inv.subscriptionId) {
        const sub = await lk.subscriptions.retrieve(inv.subscriptionId);
        const refParsed = parseReference(sub.reference);
        const entry = await findTenantEntry(
          {
            tenantId: refParsed.tenantId,
            subscriptionId: sub.id,
            customerId: inv.customerId
          },
          env
        );
        if (entry) {
          const patch = mapGatewaySubscriptionToPatch(sub, refParsed.billingCycle, {
            lkrAmountCents: inv.amountPaidCents || inv.totalCents,
            extraSiteSlots: refParsed.extraSiteSlots
          });
          patch.lastBillingDate = inv.paidAt || sub.currentPeriodStart || (/* @__PURE__ */ new Date()).toISOString();
          patch.lastInvoiceId = inv.id;
          patch.lastWebhookEventId = event.id;
          await patchTenantSubscriptionInRtdb(entry.tenant.id, patch, true, env);
        }
      }
      break;
    }
    case "invoice.payment_failed": {
      const inv = event.data;
      const entry = await findTenantEntry(
        {
          subscriptionId: inv.subscriptionId,
          customerId: inv.customerId
        },
        env
      );
      if (entry) {
        await patchTenantSubscriptionInRtdb(
          entry.tenant.id,
          {
            paymentsLkStatus: "past_due",
            status: "past_due",
            lastInvoiceId: inv.id,
            lastWebhookEventId: event.id
          },
          false,
          env
        );
      }
      break;
    }
    case "payment.succeeded": {
      const payment = event.data;
      const addonRef = parseAddonReference(payment.reference);
      if (addonRef.tenantId && typeof addonRef.extraSiteSlots === "number") {
        const entry = await findTenantEntry({ tenantId: addonRef.tenantId }, env);
        if (entry) {
          await finalizeProratedAddonCheckout(
            lk,
            entry.tenant,
            {
              checkoutId: payment.checkoutId || void 0,
              targetExtraSiteSlots: addonRef.extraSiteSlots,
              billingCycle: addonRef.billingCycle || (entry.tenant.subscription?.plan === "pro_annual" || entry.tenant.subscription?.billingCycle === "annual" ? "annual" : "monthly"),
              amountPaidCents: payment.amountCents,
              webhookEventId: event.id
            },
            env
          );
        }
        break;
      }
      if (payment.invoiceId) {
        try {
          const inv = await lk.invoices.retrieve(payment.invoiceId);
          if (inv.subscriptionId) {
            const sub = await lk.subscriptions.retrieve(inv.subscriptionId);
            const refParsed = parseReference(sub.reference);
            const entry = await findTenantEntry(
              {
                tenantId: refParsed.tenantId,
                subscriptionId: sub.id,
                customerId: inv.customerId
              },
              env
            );
            if (entry) {
              const patch = mapGatewaySubscriptionToPatch(sub, refParsed.billingCycle, {
                lkrAmountCents: payment.amountCents,
                extraSiteSlots: refParsed.extraSiteSlots
              });
              patch.lastBillingDate = payment.succeededAt || (/* @__PURE__ */ new Date()).toISOString();
              patch.lastInvoiceId = inv.id;
              patch.lastWebhookEventId = event.id;
              await patchTenantSubscriptionInRtdb(entry.tenant.id, patch, true, env);
            }
          }
        } catch {
        }
      }
      break;
    }
    default:
      break;
  }
  return { received: true, eventType: event.type };
}
function formatPaymentsLkApiError(err) {
  if (err instanceof WebhookSignatureError) {
    return { status: 400, code: "INVALID_SIGNATURE", message: "Invalid webhook signature." };
  }
  if (err instanceof ValidationError) {
    return { status: 400, code: err.code || "VALIDATION_ERROR", message: err.apiMessage || err.message };
  }
  if (err instanceof ApiError) {
    return {
      status: err.status || 400,
      code: err.code || "PAYMENTS_LK_API_ERROR",
      message: err.apiMessage || err.message
    };
  }
  if (err instanceof Error) {
    return { status: 500, code: "SERVER_ERROR", message: err.message };
  }
  return { status: 500, code: "UNKNOWN_ERROR", message: "Unexpected payment gateway error." };
}

// src/config/industryProfiles.ts
var VALID_INDUSTRY_TYPES = [
  "telecom",
  "electrical_mep",
  "solar",
  "water_pipeline",
  "construction",
  "ceiling_systems",
  "landscaping_irrigation",
  "aluminum_glazing",
  "hvac_refrigeration",
  "cctv_security",
  "pantry_joinery",
  "general_trading",
  "custom"
];
var INDUSTRY_OPTIONS = [
  // 1–5: Core Utility & Infrastructure (Matches Landing Page 01–05)
  {
    value: "telecom",
    label: "Telecom FTTH, OSP & Tower Projects",
    description: "FTTH New Connections, OSP fiber rollouts, ONT serial tracking, and Client FOC stock.",
    group: "core_utility"
  },
  {
    value: "electrical_mep",
    label: "Electrical & Power Distribution (MEP)",
    description: "Electrical power installations, switchgear/cable tracking, and utility service connections.",
    group: "core_utility"
  },
  {
    value: "solar",
    label: "Solar PV & Net-Metering Installations",
    description: "Solar PV projects, panel/inverter/battery serial tracking, and net-metering workflows.",
    group: "core_utility"
  },
  {
    value: "water_pipeline",
    label: "Water Supply, Pipeline & Utility Projects",
    description: "HDPE/DI pipeline laying, brass valves, water meters, and municipal utility connections.",
    group: "core_utility"
  },
  {
    value: "construction",
    label: "Civil, Road & Building Construction",
    description: "Civil works, road/highway infrastructure, concrete/steel tracking, and multi-site yard stock.",
    group: "core_utility"
  },
  // 6–11: Building, Interior & Specialty Contracting Trades (Matches Landing Page 06–11)
  {
    value: "ceiling_systems",
    label: "Ceiling Installation \u2014 Gypsum, PVC, T-Grid & Acoustic",
    description: "Gypsum board, PVC panels, T-grid channels, acoustic tiles, and site wastage tracking.",
    group: "specialty_trades"
  },
  {
    value: "landscaping_irrigation",
    label: "Landscaping, Hardscaping & Irrigation",
    description: "Interlock paving, turfing, drip/sprinkler irrigation networks, and outdoor garden works.",
    group: "specialty_trades"
  },
  {
    value: "aluminum_glazing",
    label: "Aluminum Fabrication & Curtain Wall Glazing",
    description: "Aluminum extrusions, tempered glass, structural silicone, and curtain wall offcut tracking.",
    group: "specialty_trades"
  },
  {
    value: "hvac_refrigeration",
    label: "HVAC, Air Conditioning & Chiller Systems",
    description: "VRF/VRV units, copper piping, refrigerant cylinders, ducting, and compressor serial control.",
    group: "specialty_trades"
  },
  {
    value: "cctv_security",
    label: "CCTV, Access Control & Fire Alarm Systems",
    description: "IP cameras, NVR/DVR serials, fire detection panels, Cat6 cabling, and ELV commissioning.",
    group: "specialty_trades"
  },
  {
    value: "pantry_joinery",
    label: "Pantry Cupboards & Interior Joinery",
    description: "Plywood/MDF boards, quartz/granite tops, soft-close hardware, and custom kitchen cabinetry.",
    group: "specialty_trades"
  },
  // General & Custom
  {
    value: "general_trading",
    label: "General Inventory / Retail / Wholesale",
    description: "Clean universal inventory, warehouse transfers, supplier POs, and stock audits.",
    group: "general_custom"
  },
  {
    value: "custom",
    label: "+ Add Your Industry (Other)",
    description: "Specify your own industry with clean universal templates and custom categories.",
    group: "general_custom"
  }
];
var INDUSTRY_OPTION_GROUPS = [
  {
    id: "core_utility",
    label: "Core Utility, Energy & Civil Infrastructure (5)",
    options: INDUSTRY_OPTIONS.filter((o) => o.group === "core_utility")
  },
  {
    id: "specialty_trades",
    label: "Building, Interior & Specialty Trades (6)",
    options: INDUSTRY_OPTIONS.filter((o) => o.group === "specialty_trades")
  },
  {
    id: "general_custom",
    label: "General Business & Custom Industry",
    options: INDUSTRY_OPTIONS.filter((o) => o.group === "general_custom")
  }
];
var UNIVERSAL_ISO_LETTERHEAD = {
  id: "starter-iso-universal",
  templateName: "ISO 9001:2015 Standard Controlled Format",
  subtitle: "ISO 9001:2015 Quality Management System \u2014 Official Inventory, Warehouse & Operations Controlled Document",
  designeePrepared: "Storekeeper / Inventory Officer",
  designeeApproved: "Authorized Manager / Head of Operations",
  departmentPrepared: "Warehouse & Logistics",
  departmentApproved: "Central Operations & Quality Control"
};
var INDUSTRY_PROFILES = {
  telecom: {
    id: "telecom",
    label: "Telecom FTTH, OSP & Tower Projects",
    shortLabel: "Telecom & FTTH",
    description: "Tailored for Telecom FTTH New Connections, OSP fiber projects, ONT/ONU serial control, and Client FOC material reconciliation.",
    badgeClasses: "bg-emerald-100 text-emerald-800 border-emerald-300",
    allowedSectionPresets: ["telecom_nc", "standard"],
    defaultSectionPreset: "telecom_nc",
    primaryItemCategories: ["Telecom, FTTH & Fiber", "Telecom & Signal"],
    generalItemCategories: ["Safety & PPE", "Hardware & Fasteners", "Equipment & Tools"],
    allowedClientCategories: [
      "Telecommunications & Fiber Network",
      "Main EPC Contractor / Developer",
      "Commercial Project Owner",
      "Government & Municipal Body"
    ],
    terminology: {
      sectionLibraryHeading: "Telecom & FTTH Section Templates",
      sectionLibrarySubtitle: "Pre-configured for FTTH New Connections, OSP Fiber rollouts, ONT serial tracking, and Client FOC reconciliation.",
      projectUnitLabel: "FTTH / OSP Project",
      letterheadSubtitle: "ISO 9001:2015 Quality Management System \u2014 Telecom, FTTH & OSP Operations Controlled Document"
    },
    letterheadStarterPresets: [
      UNIVERSAL_ISO_LETTERHEAD,
      {
        id: "starter-telecom-osp",
        templateName: "Telecom FTTH & OSP Controlled Voucher Format",
        subtitle: "ISO 9001:2015 Telecom Network Rollout \u2014 FTTH Subscriber Connection, OSP Fiber & Client FOC Controlled Document",
        designeePrepared: "Telecom Storekeeper / OSP Coordinator",
        designeeApproved: "Project Engineer / Telecom Operations Manager",
        departmentPrepared: "FTTH & OSP Logistics Yard",
        departmentApproved: "Telecom Network Engineering & QA"
      }
    ],
    featureFlags: {
      enableClientFoc: true,
      enableClientReconciliation: true,
      enableConnectionWorkflows: true
    }
  },
  electrical_mep: {
    id: "electrical_mep",
    label: "Electrical & Power Distribution (MEP)",
    shortLabel: "Electrical & MEP",
    description: "Tailored for electrical power contracting, distribution panels, cabling, earthing, and utility service installations.",
    badgeClasses: "bg-indigo-100 text-indigo-900 border-indigo-300",
    allowedSectionPresets: ["electric_project", "standard"],
    defaultSectionPreset: "electric_project",
    primaryItemCategories: ["Electrical & Power"],
    generalItemCategories: ["Safety & PPE", "Hardware & Fasteners", "Equipment & Tools"],
    allowedClientCategories: [
      "Power & Energy Utility Board",
      "Main EPC Contractor / Developer",
      "Commercial Project Owner",
      "Government & Municipal Body"
    ],
    terminology: {
      sectionLibraryHeading: "Electrical & Power Distribution Templates",
      sectionLibrarySubtitle: "Pre-configured for Electrical power distribution, service connections, panel installations, and IEC 60364 field workflows.",
      projectUnitLabel: "Electrical Project / Service",
      letterheadSubtitle: "ISO 9001:2015 Quality Management System \u2014 Electrical & Power Distribution Operations Controlled Document"
    },
    letterheadStarterPresets: [
      UNIVERSAL_ISO_LETTERHEAD,
      {
        id: "starter-electrical-mep",
        templateName: "Electrical & Power Engineering Controlled Format",
        subtitle: "ISO 9001:2015 Electrical QMS \u2014 Power Distribution, Switchgear & Cable Material Dispatch Controlled Document",
        designeePrepared: "Electrical Storekeeper / Site Coordinator",
        designeeApproved: "Electrical Project Engineer / Technical Manager",
        departmentPrepared: "Electrical Central Stores & Tools",
        departmentApproved: "Electrical Engineering & Commissioning"
      }
    ],
    featureFlags: {
      enableClientFoc: true,
      enableClientReconciliation: false,
      enableConnectionWorkflows: true
    }
  },
  solar: {
    id: "solar",
    label: "Solar PV & Net-Metering Installations",
    shortLabel: "Solar PV & Energy",
    description: "Tailored for Solar PV installations, panel/inverter/battery serial tracking, mounting rails, and net-metering commissioning.",
    badgeClasses: "bg-amber-100 text-amber-900 border-amber-300",
    allowedSectionPresets: ["solar_project", "standard"],
    defaultSectionPreset: "solar_project",
    primaryItemCategories: ["Solar PV & Net-Metering", "Electrical & Power"],
    generalItemCategories: ["Safety & PPE", "Hardware & Fasteners", "Equipment & Tools"],
    allowedClientCategories: [
      "Renewable Energy & Solar EPC",
      "Power & Energy Utility Board",
      "Commercial Project Owner",
      "Main EPC Contractor / Developer",
      "Government & Municipal Body"
    ],
    terminology: {
      sectionLibraryHeading: "Solar PV & Energy Section Templates",
      sectionLibrarySubtitle: "Pre-configured for Solar PV installations, Inverter/Battery serial tracking, and IEC 62446 net-metering workflows.",
      projectUnitLabel: "Solar PV Project",
      letterheadSubtitle: "ISO 9001:2015 Quality Management System \u2014 Solar PV & Renewable Energy Operations Controlled Document"
    },
    letterheadStarterPresets: [
      UNIVERSAL_ISO_LETTERHEAD,
      {
        id: "starter-solar-pv",
        templateName: "Solar PV Installation & Commissioning Format",
        subtitle: "ISO 9001:2015 Renewable Energy QMS \u2014 Solar PV Array, Inverter & Battery Material Dispatch Controlled Document",
        designeePrepared: "Solar Logistics Officer / Storekeeper",
        designeeApproved: "Solar Electrical Engineer / Operations Head",
        departmentPrepared: "Solar PV Warehouse & Dispatch",
        departmentApproved: "Renewable Energy Engineering & QA"
      }
    ],
    featureFlags: {
      enableClientFoc: true,
      enableClientReconciliation: false,
      enableConnectionWorkflows: true
    }
  },
  water_pipeline: {
    id: "water_pipeline",
    label: "Water Supply, Pipeline & Utility Projects",
    shortLabel: "Water & Pipelines",
    description: "Tailored for water supply pipelines, HDPE/DI pipes, valves, water meter installations, and municipal utility connections.",
    badgeClasses: "bg-blue-100 text-blue-900 border-blue-300",
    allowedSectionPresets: ["water_project", "standard"],
    defaultSectionPreset: "water_project",
    primaryItemCategories: ["Water Supply & Pipeline", "Civil & Concrete"],
    generalItemCategories: ["Safety & PPE", "Hardware & Fasteners", "Equipment & Tools"],
    allowedClientCategories: [
      "Water & Sewage Utility",
      "Government & Municipal Body",
      "Civil Infrastructure Authority",
      "Main EPC Contractor / Developer",
      "Commercial Project Owner"
    ],
    terminology: {
      sectionLibraryHeading: "Water Supply & Pipeline Templates",
      sectionLibrarySubtitle: "Pre-configured for ISO 4064 / AWWA water supply lines, pipeline laying, meter installations, and municipal utility works.",
      projectUnitLabel: "Water Pipeline Project",
      letterheadSubtitle: "ISO 9001:2015 Quality Management System \u2014 Water Supply & Pipeline Utility Operations Controlled Document"
    },
    letterheadStarterPresets: [
      UNIVERSAL_ISO_LETTERHEAD,
      {
        id: "starter-water-utility",
        templateName: "Water Utility & Pipeline Control Format",
        subtitle: "ISO 9001:2015 Water Utility QMS \u2014 Pipeline Material Requisition, Valve & Meter Issue Controlled Document",
        designeePrepared: "Water Yard Storekeeper / Utility Officer",
        designeeApproved: "Water Supply Engineer / Project Manager",
        departmentPrepared: "Pipeline Stores & Distribution Yard",
        departmentApproved: "Water Utility Engineering & QA"
      }
    ],
    featureFlags: {
      enableClientFoc: true,
      enableClientReconciliation: false,
      enableConnectionWorkflows: true
    }
  },
  construction: {
    id: "construction",
    label: "Civil, Road & Building Construction",
    shortLabel: "Civil & Road Works",
    description: "Tailored for civil construction, road/highway works, structural steel, concrete, and multi-site yard stock management.",
    badgeClasses: "bg-stone-100 text-stone-900 border-stone-300",
    allowedSectionPresets: ["civil_road", "standard"],
    defaultSectionPreset: "civil_road",
    primaryItemCategories: ["Civil, Road & Municipal", "Structural Steel", "Civil & Concrete"],
    generalItemCategories: ["Safety & PPE", "Hardware & Fasteners", "Equipment & Tools"],
    allowedClientCategories: [
      "Civil Infrastructure Authority",
      "Main EPC Contractor / Developer",
      "Commercial Project Owner",
      "Government & Municipal Body",
      "Transportation & Ports Authority"
    ],
    terminology: {
      sectionLibraryHeading: "Civil, Road & Building Construction Templates",
      sectionLibrarySubtitle: "Pre-configured for Civil & Road works, structural concrete, municipal infrastructure, and multi-site construction yards.",
      projectUnitLabel: "Construction Site / Work Package",
      letterheadSubtitle: "ISO 9001:2015 Quality Management System \u2014 Civil Construction & Road Infrastructure Controlled Document"
    },
    letterheadStarterPresets: [
      UNIVERSAL_ISO_LETTERHEAD,
      {
        id: "starter-civil-site",
        templateName: "Civil & Construction Site Material Control Format",
        subtitle: "ISO 9001:2015 Construction QMS \u2014 Site Material Requisition, Sub-Contractor Issue & Yard Control Document",
        designeePrepared: "Site Storekeeper / Quantity Officer",
        designeeApproved: "Resident Engineer / Project Manager",
        departmentPrepared: "Site Yard & Material Control",
        departmentApproved: "Civil Engineering & Project Management"
      }
    ],
    featureFlags: {
      enableClientFoc: true,
      enableClientReconciliation: false,
      enableConnectionWorkflows: true
    }
  },
  ceiling_systems: {
    id: "ceiling_systems",
    label: "Ceiling Installation \u2014 Gypsum, PVC, T-Grid & Acoustic",
    shortLabel: "Ceiling Systems",
    description: "Tailored for gypsum board ceilings, PVC panels, suspended T-grid systems, acoustic tiles, and site wastage tracking.",
    badgeClasses: "bg-violet-100 text-violet-900 border-violet-300",
    allowedSectionPresets: ["ceiling_installation", "standard"],
    defaultSectionPreset: "ceiling_installation",
    primaryItemCategories: ["Ceiling Installation (Gypsum, PVC & T-Grid)"],
    generalItemCategories: ["Hardware & Fasteners", "Safety & PPE", "Equipment & Tools"],
    allowedClientCategories: [
      "Commercial Project Owner",
      "Main EPC Contractor / Developer",
      "Interior Design & Fit-Out Client",
      "Government & Municipal Body"
    ],
    terminology: {
      sectionLibraryHeading: "Ceiling Systems & Interior Partition Templates",
      sectionLibrarySubtitle: "Pre-configured for Gypsum, PVC, T-Grid & Acoustic ceiling installations with board/channel wastage control.",
      projectUnitLabel: "Ceiling Installation Job",
      letterheadSubtitle: "ISO 9001:2015 Quality Management System \u2014 Ceiling Installation & Interior Fit-Out Controlled Document"
    },
    letterheadStarterPresets: [
      UNIVERSAL_ISO_LETTERHEAD,
      {
        id: "starter-ceiling-fitout",
        templateName: "Ceiling & Interior Fit-Out Dispatch Format",
        subtitle: "ISO 9001:2015 Interior Contracting QMS \u2014 Gypsum, PVC & Acoustic Ceiling Material Control Document",
        designeePrepared: "Fit-Out Storekeeper / Site Supervisor",
        designeeApproved: "Interior Project Manager / Operations Head",
        departmentPrepared: "Ceiling & Interior Stores",
        departmentApproved: "Interior Fit-Out Engineering"
      }
    ],
    featureFlags: {
      enableClientFoc: true,
      enableClientReconciliation: false,
      enableConnectionWorkflows: false
    }
  },
  landscaping_irrigation: {
    id: "landscaping_irrigation",
    label: "Landscaping, Hardscaping & Irrigation",
    shortLabel: "Landscaping & Irrigation",
    description: "Tailored for landscaping, interlock hardscaping, turfing, drip/sprinkler irrigation networks, and garden lighting works.",
    badgeClasses: "bg-lime-100 text-lime-900 border-lime-300",
    allowedSectionPresets: ["landscaping_irrigation", "standard"],
    defaultSectionPreset: "landscaping_irrigation",
    primaryItemCategories: ["Landscaping, Hardscaping & Irrigation", "Water Supply & Pipeline"],
    generalItemCategories: ["Hardware & Fasteners", "Safety & PPE", "Equipment & Tools"],
    allowedClientCategories: [
      "Commercial Project Owner",
      "Main EPC Contractor / Developer",
      "Hospitality / Resort Developer",
      "Government & Municipal Body"
    ],
    terminology: {
      sectionLibraryHeading: "Landscaping, Hardscaping & Irrigation Templates",
      sectionLibrarySubtitle: "Pre-configured for garden landscaping, hardscape paving, automated drip/sprinkler irrigation, and site maintenance.",
      projectUnitLabel: "Landscaping Site / Zone",
      letterheadSubtitle: "ISO 9001:2015 Quality Management System \u2014 Landscaping, Hardscaping & Irrigation Operations Controlled Document"
    },
    letterheadStarterPresets: [
      UNIVERSAL_ISO_LETTERHEAD,
      {
        id: "starter-landscaping",
        templateName: "Landscaping & Irrigation Material Voucher Format",
        subtitle: "ISO 9001:2015 Landscaping QMS \u2014 Hardscaping, Irrigation Piping & Site Material Control Document",
        designeePrepared: "Nursery & Yard Storekeeper",
        designeeApproved: "Landscape Architect / Project Manager",
        departmentPrepared: "Landscape Stores & Nursery Yard",
        departmentApproved: "Landscaping & Irrigation Operations"
      }
    ],
    featureFlags: {
      enableClientFoc: true,
      enableClientReconciliation: false,
      enableConnectionWorkflows: false
    }
  },
  aluminum_glazing: {
    id: "aluminum_glazing",
    label: "Aluminum Fabrication & Curtain Wall Glazing",
    shortLabel: "Aluminum & Glazing",
    description: "Tailored for aluminum extrusions, curtain walls, tempered glass panels, structural silicone, and fabrication offcut control.",
    badgeClasses: "bg-cyan-100 text-cyan-900 border-cyan-300",
    allowedSectionPresets: ["aluminum_glazing", "standard"],
    defaultSectionPreset: "aluminum_glazing",
    primaryItemCategories: ["Aluminum Fabrication & Glazing"],
    generalItemCategories: ["Hardware & Fasteners", "Safety & PPE", "Equipment & Tools"],
    allowedClientCategories: [
      "Commercial Project Owner",
      "Main EPC Contractor / Developer",
      "Facade & Architectural Client",
      "Government & Municipal Body"
    ],
    terminology: {
      sectionLibraryHeading: "Aluminum Fabrication & Glazing Templates",
      sectionLibrarySubtitle: "Pre-configured for aluminum doors/windows, curtain wall glazing, tempered glass tracking, and profile offcut control.",
      projectUnitLabel: "Fabrication / Facade Project",
      letterheadSubtitle: "ISO 9001:2015 Quality Management System \u2014 Aluminum Fabrication & Architectural Glazing Controlled Document"
    },
    letterheadStarterPresets: [
      UNIVERSAL_ISO_LETTERHEAD,
      {
        id: "starter-aluminum-glazing",
        templateName: "Aluminum & Glazing Fabrication Control Format",
        subtitle: "ISO 9001:2015 Facade QMS \u2014 Aluminum Extrusion, Tempered Glass & Hardware Dispatch Controlled Document",
        designeePrepared: "Fabrication Storekeeper / Cutting Officer",
        designeeApproved: "Facade Engineer / Production Manager",
        departmentPrepared: "Aluminum & Glass Fabrication Yard",
        departmentApproved: "Architectural Glazing & QA"
      }
    ],
    featureFlags: {
      enableClientFoc: true,
      enableClientReconciliation: false,
      enableConnectionWorkflows: false
    }
  },
  hvac_refrigeration: {
    id: "hvac_refrigeration",
    label: "HVAC, Air Conditioning & Chiller Systems",
    shortLabel: "HVAC & Refrigeration",
    description: "Tailored for HVAC installations, VRF/VRV air conditioning, chillers, copper piping, insulation, and refrigerant tracking.",
    badgeClasses: "bg-teal-100 text-teal-900 border-teal-300",
    allowedSectionPresets: ["hvac_cooling", "standard"],
    defaultSectionPreset: "hvac_cooling",
    primaryItemCategories: ["HVAC, AC & Refrigeration", "Electrical & Power"],
    generalItemCategories: ["Hardware & Fasteners", "Safety & PPE", "Equipment & Tools"],
    allowedClientCategories: [
      "Commercial Project Owner",
      "Main EPC Contractor / Developer",
      "Industrial / Cold-Chain Client",
      "Government & Municipal Body"
    ],
    terminology: {
      sectionLibraryHeading: "HVAC, AC & Refrigeration Templates",
      sectionLibrarySubtitle: "Pre-configured for VRF/VRV AC systems, chiller installations, copper piping, ducting, and compressor serial tracking.",
      projectUnitLabel: "HVAC Installation / Service Job",
      letterheadSubtitle: "ISO 9001:2015 Quality Management System \u2014 HVAC, Air Conditioning & Refrigeration Controlled Document"
    },
    letterheadStarterPresets: [
      UNIVERSAL_ISO_LETTERHEAD,
      {
        id: "starter-hvac-cooling",
        templateName: "HVAC & Refrigeration Commissioning Format",
        subtitle: "ISO 9001:2015 Mechanical QMS \u2014 Air Conditioning, Chiller Equipment & Refrigerant Control Document",
        designeePrepared: "HVAC Storekeeper / Logistics Coordinator",
        designeeApproved: "Mechanical / HVAC Project Engineer",
        departmentPrepared: "HVAC Central Stores & Spares",
        departmentApproved: "Mechanical Engineering & Commissioning"
      }
    ],
    featureFlags: {
      enableClientFoc: true,
      enableClientReconciliation: false,
      enableConnectionWorkflows: false
    }
  },
  cctv_security: {
    id: "cctv_security",
    label: "CCTV, Access Control & Fire Alarm Systems",
    shortLabel: "CCTV & Fire Systems",
    description: "Tailored for CCTV cameras, NVR/DVR serial tracking, biometric access control, fire alarm panels, and ELV security works.",
    badgeClasses: "bg-rose-100 text-rose-900 border-rose-300",
    allowedSectionPresets: ["cctv_security", "standard"],
    defaultSectionPreset: "cctv_security",
    primaryItemCategories: ["CCTV, Security & Fire Alarm", "Electrical & Power"],
    generalItemCategories: ["Hardware & Fasteners", "Safety & PPE", "Equipment & Tools"],
    allowedClientCategories: [
      "Commercial Project Owner",
      "Corporate / Banking Security Client",
      "Main EPC Contractor / Developer",
      "Government & Municipal Body"
    ],
    terminology: {
      sectionLibraryHeading: "CCTV, Access Control & Fire Alarm Templates",
      sectionLibrarySubtitle: "Pre-configured for ELV security systems, IP camera & NVR serial tracking, fire detection, and commissioning handovers.",
      projectUnitLabel: "ELV / Security Site",
      letterheadSubtitle: "ISO 9001:2015 Quality Management System \u2014 CCTV, Access Control & Fire Alarm Systems Controlled Document"
    },
    letterheadStarterPresets: [
      UNIVERSAL_ISO_LETTERHEAD,
      {
        id: "starter-cctv-elv",
        templateName: "ELV Security & Fire Systems Dispatch Format",
        subtitle: "ISO 9001:2015 ELV QMS \u2014 CCTV Camera, NVR Serialized Asset & Fire Detection Dispatch Document",
        designeePrepared: "ELV Storekeeper / Asset Controller",
        designeeApproved: "ELV Systems Engineer / Technical Manager",
        departmentPrepared: "ELV Security Stores & Serial Vault",
        departmentApproved: "Security & Fire Systems Engineering"
      }
    ],
    featureFlags: {
      enableClientFoc: true,
      enableClientReconciliation: false,
      enableConnectionWorkflows: false
    }
  },
  pantry_joinery: {
    id: "pantry_joinery",
    label: "Pantry Cupboards & Interior Joinery",
    shortLabel: "Pantry & Joinery",
    description: "Tailored for pantry cupboards, kitchen cabinetry, plywood/MDF boards, quartz/granite countertops, and joinery hardware.",
    badgeClasses: "bg-orange-100 text-orange-900 border-orange-300",
    allowedSectionPresets: ["pantry_joinery", "standard"],
    defaultSectionPreset: "pantry_joinery",
    primaryItemCategories: ["Pantry Cupboards & Joinery"],
    generalItemCategories: ["Hardware & Fasteners", "Safety & PPE", "Equipment & Tools"],
    allowedClientCategories: [
      "Residential / Villa Client",
      "Interior Design & Fit-Out Client",
      "Commercial Project Owner",
      "Main EPC Contractor / Developer"
    ],
    terminology: {
      sectionLibraryHeading: "Pantry Cupboards & Interior Joinery Templates",
      sectionLibrarySubtitle: "Pre-configured for custom pantry cupboards, wardrobes, board/laminate tracking, countertops, and cabinet hardware.",
      projectUnitLabel: "Joinery / Kitchen Project",
      letterheadSubtitle: "ISO 9001:2015 Quality Management System \u2014 Pantry Cupboards & Interior Joinery Controlled Document"
    },
    letterheadStarterPresets: [
      UNIVERSAL_ISO_LETTERHEAD,
      {
        id: "starter-pantry-joinery",
        templateName: "Joinery & Pantry Workshop Material Format",
        subtitle: "ISO 9001:2015 Woodwork QMS \u2014 Board, Laminate, Countertop & Cabinet Hardware Control Document",
        designeePrepared: "Workshop Storekeeper / Joinery Coordinator",
        designeeApproved: "Production Manager / Design Head",
        departmentPrepared: "Joinery Workshop & Board Stores",
        departmentApproved: "Interior Woodwork & Quality Control"
      }
    ],
    featureFlags: {
      enableClientFoc: true,
      enableClientReconciliation: false,
      enableConnectionWorkflows: false
    }
  },
  general_trading: {
    id: "general_trading",
    label: "General Inventory / Retail / Wholesale",
    shortLabel: "General Trading",
    description: "Clean, clutter-free workspace for retail, wholesale, distribution, and general warehouse stock control.",
    badgeClasses: "bg-slate-100 text-slate-800 border-slate-300",
    allowedSectionPresets: ["standard"],
    defaultSectionPreset: "standard",
    primaryItemCategories: [
      "General Stock & Consumables",
      "Retail & Wholesale Goods",
      "Packaging & Supplies"
    ],
    generalItemCategories: ["Hardware & Fasteners", "Safety & PPE", "Equipment & Tools"],
    allowedClientCategories: [
      "Wholesale / Retail Partner",
      "Corporate Account",
      "Commercial Project Owner",
      "Government & Municipal Body"
    ],
    terminology: {
      sectionLibraryHeading: "Universal Department & Project Sections",
      sectionLibrarySubtitle: "Clean universal templates for managing departments, warehouse cost centers, and distribution batches without contractor clutter.",
      projectUnitLabel: "Department / Cost Center",
      letterheadSubtitle: "ISO 9001:2015 Quality Management System \u2014 Inventory, Warehouse & Wholesale Operations Controlled Document"
    },
    letterheadStarterPresets: [UNIVERSAL_ISO_LETTERHEAD],
    featureFlags: {
      enableClientFoc: false,
      enableClientReconciliation: false,
      enableConnectionWorkflows: false
    }
  },
  custom: {
    id: "custom",
    label: "Custom Industry",
    shortLabel: "Custom Industry",
    description: "Clean universal workspace tailored to your custom business industry with flexible categories and templates.",
    badgeClasses: "bg-purple-100 text-purple-900 border-purple-300",
    allowedSectionPresets: ["standard"],
    defaultSectionPreset: "standard",
    primaryItemCategories: ["General Materials & Supplies", "Consumables & Spare Parts"],
    generalItemCategories: ["Hardware & Fasteners", "Safety & PPE", "Equipment & Tools"],
    allowedClientCategories: [
      "Corporate Account",
      "Commercial Project Owner",
      "Main Contractor / Partner",
      "Government & Municipal Body"
    ],
    terminology: {
      sectionLibraryHeading: "Universal Project & Section Templates",
      sectionLibrarySubtitle: "Clean universal templates tailored to your business \u2014 create custom sections, fields, and categories freely.",
      projectUnitLabel: "Project / Department",
      letterheadSubtitle: "ISO 9001:2015 Quality Management System \u2014 Official Inventory, Warehouse & Operations Controlled Document"
    },
    letterheadStarterPresets: [UNIVERSAL_ISO_LETTERHEAD],
    featureFlags: {
      enableClientFoc: false,
      enableClientReconciliation: false,
      enableConnectionWorkflows: false
    }
  }
};
function isValidIndustryType(value) {
  return typeof value === "string" && VALID_INDUSTRY_TYPES.includes(value);
}
function validateIndustrySelection(industryType, customLabel) {
  if (!industryType || !isValidIndustryType(industryType)) {
    return {
      valid: false,
      error: "Please select your business industry before continuing."
    };
  }
  if (industryType === "custom") {
    const trimmed = (customLabel || "").trim();
    if (trimmed.length < 2) {
      return {
        valid: false,
        error: "Please enter your industry name (at least 2 characters)."
      };
    }
    if (trimmed.length > 60) {
      return {
        valid: false,
        error: "Custom industry name must be 60 characters or fewer."
      };
    }
    return {
      valid: true,
      industryType: "custom",
      industryLabel: trimmed
    };
  }
  return {
    valid: true,
    industryType,
    industryLabel: INDUSTRY_PROFILES[industryType].label
  };
}

// server/apiCore.ts
var devEphemeralSigningSecret = null;
var devClaimedMasterHash = null;
function bytesToBase64Url2(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function stringToBase64Url2(input) {
  return bytesToBase64Url2(new TextEncoder().encode(input));
}
function base64UrlToString(b64url) {
  const padded = b64url.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - b64url.length % 4) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}
function bytesToHex2(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}
async function sha256Hex(input) {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return bytesToHex2(new Uint8Array(digest));
}
async function hmacSha256Base64Url(secret, data) {
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await globalThis.crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return bytesToBase64Url2(new Uint8Array(sig));
}
function resolveSessionSigningSecret(env) {
  const explicit = String(env.SESSION_SIGNING_SECRET || env.SESSION_SECRET || "").trim();
  if (explicit) return explicit;
  if (isProductionRuntime(env)) {
    return null;
  }
  if (!devEphemeralSigningSecret) {
    const rnd = new Uint8Array(32);
    globalThis.crypto.getRandomValues(rnd);
    devEphemeralSigningSecret = bytesToHex2(rnd);
  }
  return devEphemeralSigningSecret;
}
async function signSessionToken(env, payload, ttlMs = 24 * 60 * 60 * 1e3) {
  const secret = resolveSessionSigningSecret(env);
  if (!secret) return null;
  const fullPayload = {
    ...payload,
    exp: Date.now() + ttlMs
  };
  const encoded = stringToBase64Url2(JSON.stringify(fullPayload));
  const sig = await hmacSha256Base64Url(secret, encoded);
  return `${encoded}.${sig}`;
}
async function verifySessionToken(env, token) {
  if (!token || typeof token !== "string") return null;
  const secret = resolveSessionSigningSecret(env);
  if (!secret) return null;
  const parts = token.trim().split(".");
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;
  const expectedSig = await hmacSha256Base64Url(secret, encoded);
  if (!constantTimeEqualStrings(providedSig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(base64UrlToString(encoded));
    if (!parsed || typeof parsed.exp !== "number" || Date.now() > parsed.exp) return null;
    if (!parsed.sub || !parsed.tenantId) return null;
    return parsed;
  } catch {
    return null;
  }
}
function extractBearerToken(request) {
  const auth = request.headers.get("authorization");
  if (!auth || !auth.toLowerCase().startsWith("bearer ")) return void 0;
  return auth.slice(7).trim();
}
function getClientIp(request) {
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const xff = request.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return "unknown";
}
async function verifyEnvPasscode(plain, envPasscode) {
  const [a, b] = await Promise.all([sha256Hex(plain), sha256Hex(envPasscode)]);
  return constantTimeEqualStrings(a, b);
}
var authAttemptMap = /* @__PURE__ */ new Map();
function checkAuthRateLimit(ip) {
  const now = Date.now();
  const windowMs = 15 * 60 * 1e3;
  const rec = authAttemptMap.get(ip);
  if (!rec || now - rec.windowStart > windowMs) {
    return true;
  }
  return rec.failures < 12;
}
function recordAuthFailure(ip) {
  const now = Date.now();
  const windowMs = 15 * 60 * 1e3;
  const rec = authAttemptMap.get(ip);
  if (!rec || now - rec.windowStart > windowMs) {
    authAttemptMap.set(ip, { failures: 1, windowStart: now });
  } else {
    rec.failures += 1;
  }
}
function clearAuthFailures(ip) {
  authAttemptMap.delete(ip);
}
var TENANT_ID_REGEX = /^tenant-[a-zA-Z0-9_-]{1,100}$/;
function normalizeRtdbList(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter(Boolean);
  if (typeof raw === "object") return Object.values(raw).filter(Boolean);
  return [];
}
function sanitizePublicUser(u) {
  const { password: _omitted, ...safe } = u;
  return safe;
}
async function fetchTenantUsersFromRtdb(env, tenantId) {
  if (!TENANT_ID_REGEX.test(tenantId)) return [];
  const res = await firebaseRtdbFetch(
    env,
    `tenantsData/${tenantId}/users`,
    { timeoutMs: 4e3 }
  ).catch(() => ({ ok: false, status: 0, data: null }));
  if (!res.ok || !res.data) return [];
  return normalizeRtdbList(res.data);
}
async function fetchAllTenantsFromRtdb(env) {
  const [saasRes, fallbackRes, deletedRes] = await Promise.all([
    firebaseRtdbFetch(env, "saasTenants", {
      timeoutMs: 4500
    }).catch(() => ({ ok: false, status: 0, data: null })),
    firebaseRtdbFetch(
      env,
      "tenantsData/tenant-apex-main/tenants",
      { timeoutMs: 4e3 }
    ).catch(() => ({ ok: false, status: 0, data: null })),
    firebaseRtdbFetch(env, "saasDeletedTenants", {
      timeoutMs: 3500
    }).catch(() => ({ ok: false, status: 0, data: null }))
  ]);
  const deletedIds = /* @__PURE__ */ new Set();
  if (deletedRes.ok && deletedRes.data && typeof deletedRes.data === "object") {
    for (const [id, val] of Object.entries(deletedRes.data)) {
      if (val && id !== "tenant-apex-main") deletedIds.add(id);
    }
  }
  const map = /* @__PURE__ */ new Map();
  const addList = (raw) => {
    if (!raw) return;
    for (const t of normalizeRtdbList(raw)) {
      if (t && t.id && !deletedIds.has(t.id)) {
        map.set(t.id, t);
      }
    }
  };
  addList(fallbackRes.data);
  addList(saasRes.data);
  if (!map.has("tenant-apex-main")) {
    map.set("tenant-apex-main", {
      id: "tenant-apex-main",
      companyName: "Apex Developer",
      slug: "apex-developer",
      contactEmail: "support@apexstox.com",
      currencySymbol: "Rs.",
      createdAt: "2025-01-01T00:00:00.000Z",
      ownerUserId: "usr-admin-1",
      isActive: true,
      subscription: {
        plan: "pro_annual",
        status: "active",
        trialStartedAt: "2025-01-01T00:00:00.000Z",
        trialEndsAt: "2099-12-31T23:59:59.000Z",
        monthlyPrice: 0,
        currency: "USD"
      }
    });
  }
  return Array.from(map.values());
}
async function fetchSyncedMasterAdminRecord(env) {
  const list = await fetchTenantUsersFromRtdb(env, "tenant-apex-main");
  const adminRec = list.find(
    (u) => u && !u.isDeleted && (u.id === "usr-admin-1" || String(u.username || "").trim().toLowerCase() === "admin")
  );
  return adminRec || null;
}
function buildSecurityHeaders(request, env) {
  const headers = new Headers();
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(self), microphone=(), geolocation=()");
  const url = new URL(request.url);
  if (isProductionRuntime(env) || url.protocol === "https:") {
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  return headers;
}
function jsonResponse(request, env, data, status = 200) {
  const headers = buildSecurityHeaders(request, env);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  return new Response(JSON.stringify(data), { status, headers });
}
function isLocalOrPrivateHostname(hostname) {
  const clean = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!clean) return true;
  if (clean === "localhost" || clean.endsWith(".localhost") || clean === "127.0.0.1" || clean === "0.0.0.0" || clean === "::1") {
    return true;
  }
  if (/^10\./.test(clean) || /^192\.168\./.test(clean) || /^172\.(1[6-9]|2\d|3[01])\./.test(clean)) {
    return true;
  }
  return false;
}
function getAllowedHosts(request, env) {
  const url = new URL(request.url);
  const forwardedHost = (request.headers.get("x-forwarded-host") || request.headers.get("host") || url.host || "").split(",")[0].trim().toLowerCase();
  let appUrlHost = "";
  if (env.APP_URL) {
    try {
      appUrlHost = new URL(String(env.APP_URL)).host.toLowerCase();
    } catch {
      appUrlHost = "";
    }
  }
  const vercelHost = String(env.VERCEL_URL || "").trim().toLowerCase();
  return Array.from(new Set([forwardedHost, url.host.toLowerCase(), appUrlHost, vercelHost].filter(Boolean)));
}
function resolveTrustedAppOrigin(request, env) {
  const originHeader = (request.headers.get("origin") || "").trim();
  if (originHeader) {
    try {
      const parsed = new URL(originHeader);
      if (parsed.protocol === "https:" && !isLocalOrPrivateHostname(parsed.hostname)) {
        return parsed.origin;
      }
    } catch {
    }
  }
  const url = new URL(request.url);
  const forwardedHost = (request.headers.get("x-forwarded-host") || request.headers.get("host") || url.host || "").split(",")[0].trim();
  if (forwardedHost) {
    try {
      const parsed = new URL(`https://${forwardedHost}`);
      if (!isLocalOrPrivateHostname(parsed.hostname)) {
        return parsed.origin;
      }
    } catch {
    }
  }
  if (env.APP_URL) {
    try {
      const parsed = new URL(String(env.APP_URL));
      if (!isLocalOrPrivateHostname(parsed.hostname)) {
        return `https://${parsed.host}`;
      }
    } catch {
    }
  }
  const vercelHost = String(env.VERCEL_URL || "").trim();
  if (vercelHost && !isLocalOrPrivateHostname(vercelHost.split(":")[0])) {
    return `https://${vercelHost}`;
  }
  return "https://apexstox.com";
}
async function enforceMutatingCsrfPolicy(request, env, pathname) {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(request.method.toUpperCase())) {
    return null;
  }
  if (pathname === "/api/payments/webhook") {
    return null;
  }
  const allowedHosts = getAllowedHosts(request, env);
  const originHeader = (request.headers.get("origin") || "").trim();
  if (originHeader) {
    try {
      const originHost = new URL(originHeader).host.toLowerCase();
      if (allowedHosts.length > 0 && !allowedHosts.includes(originHost)) {
        return jsonResponse(request, env, { error: "Cross-origin request blocked." }, 403);
      }
      return null;
    } catch {
      return jsonResponse(request, env, { error: "Invalid Origin header." }, 403);
    }
  }
  const bearer = extractBearerToken(request);
  if (bearer) {
    const validSession = await verifySessionToken(env, bearer);
    if (validSession) {
      return null;
    }
    const validFirebase = await verifyFirebaseIdToken(env, bearer);
    if (validFirebase) {
      return null;
    }
  }
  const refererHeader = (request.headers.get("referer") || "").trim();
  const xRequestedWith = (request.headers.get("x-requested-with") || "").trim();
  if (refererHeader && xRequestedWith) {
    try {
      const refHost = new URL(refererHeader).host.toLowerCase();
      if (allowedHosts.length > 0 && allowedHosts.includes(refHost)) {
        return null;
      }
    } catch {
      return jsonResponse(request, env, { error: "Invalid Referer header." }, 403);
    }
  }
  return jsonResponse(
    request,
    env,
    { error: "Missing Origin header on mutating request. Valid Origin or Bearer authentication is required." },
    403
  );
}
var responseCache = /* @__PURE__ */ new Map();
var MAX_CACHE_ENTRIES = 300;
var CACHE_TTL_MS = 30 * 60 * 1e3;
var inFlightRequests = /* @__PURE__ */ new Map();
var activeAiCalls = 0;
var HIGH_LOAD_THRESHOLD = 4;
var clientBurstMap = /* @__PURE__ */ new Map();
function checkClientFairRate(clientId) {
  const now = Date.now();
  const windowMs = 1e4;
  const maxPerWindow = 12;
  const record = clientBurstMap.get(clientId);
  if (!record || now - record.windowStart > windowMs) {
    clientBurstMap.set(clientId, { count: 1, windowStart: now });
    return true;
  }
  if (record.count >= maxPerWindow) {
    return false;
  }
  record.count += 1;
  return true;
}
async function getNormalizedCacheKey(tenantId, userId, message, langPref, currentTab, userRole, workspaceContext) {
  const cleanMsg = message.trim().toLowerCase().replace(/\s+/g, " ");
  const ctxHash = workspaceContext ? (await sha256Hex(JSON.stringify(workspaceContext))).slice(0, 16) : "no-ctx";
  return `${tenantId}|${userId}|${ctxHash}|${langPref}|${userRole}|${currentTab}|${cleanMsg}`;
}
function hasLiveWorkspaceContext(rawContext) {
  if (!rawContext || typeof rawContext !== "object") return false;
  const c = rawContext;
  const hasNamedFields = Boolean(
    typeof c.userName === "string" && c.userName.trim() && c.userName.trim() !== "User" || typeof c.branchName === "string" && c.branchName.trim() && c.branchName.trim() !== "All Branches" || Array.isArray(c.lowStockItemNames) && c.lowStockItemNames.length > 0 || Array.isArray(c.siteNames) && c.siteNames.length > 0 || Array.isArray(c.teamNames) && c.teamNames.length > 0 || Array.isArray(c.projectSectionNames) && c.projectSectionNames.length > 0
  );
  const hasLiveCounts = Boolean(
    Number(c.activeItemsCount || 0) > 0 || Number(c.lowStockItemsCount || 0) > 0 || Number(c.activeSitesCount || 0) > 0 || Number(c.activeTeamsCount || 0) > 0 || Number(c.activeProjectsCount || 0) > 0 || Number(c.activeProjectSectionsCount || 0) > 0 || Number(c.pendingRequestsCount || 0) > 0
  );
  return hasNamedFields || hasLiveCounts;
}
function getCachedResponse(key) {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
    responseCache.delete(key);
    return null;
  }
  return entry;
}
function setCachedResponse(key, entry) {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(key, entry);
}
async function queryGeminiWithFallback(env, userMessage, history, context) {
  const apiKey = String(env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    const localAns2 = resolveSmartSystemSupportAnswer(userMessage, context);
    return { ...localAns2, modelUsed: "system-expert-kb" };
  }
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
  const recentHistory = Array.isArray(history) ? history.slice(-6) : [];
  const contextLine = `
[Current Live User Context: User="${context.userName || "User"}", Role="${context.userRole || "Staff"}", ActiveScreen="${context.currentTab || "dashboard"}", AssignedBranch="${context.branchName || "All Branches"}", LanguagePreference="${context.language || "en"}", ActiveItems=${context.activeItemsCount ?? 0}, LowStockItems=${context.lowStockItemsCount ?? 0}, ActiveBranches=${context.activeSitesCount ?? 0}, ActiveTeams=${context.activeTeamsCount ?? 0}, ActiveProjects=${context.activeProjectsCount ?? 0}, ActiveProjectSections=${context.activeProjectSectionsCount ?? 0}, PendingRequests=${context.pendingRequestsCount ?? 0}]`;
  const conversationTranscript = recentHistory.map((m) => `${m.role === "user" ? "User" : "Support Agent"}: ${m.text}`).join("\n");
  const fullPrompt = `${contextLine}
${conversationTranscript ? `Recent Chat:
${conversationTranscript}

` : ""}User Question: ${userMessage}`;
  const primaryModel = activeAiCalls >= HIGH_LOAD_THRESHOLD ? "gemini-3.1-flash-lite" : "gemini-4-hydrogen";
  const fallbackModel = primaryModel === "gemini-4-hydrogen" ? "gemini-3.1-flash-lite" : "gemini-4-hydrogen";
  const modelsToTry = [primaryModel, fallbackModel];
  activeAiCalls += 1;
  try {
    for (let i = 0; i < modelsToTry.length; i++) {
      const modelName = modelsToTry[i];
      try {
        const configObj = {
          systemInstruction: SYSTEM_KNOWLEDGE_PROMPT
        };
        if (modelName === "gemini-4-hydrogen") {
          configObj.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
        }
        const response = await ai.models.generateContent({
          model: modelName,
          contents: fullPrompt,
          config: configObj
        });
        const replyText = (response.text || "").trim();
        if (replyText) {
          return {
            reply: replyText,
            suggestedTab: detectSuggestedModule(`${userMessage} ${replyText}`),
            modelUsed: modelName
          };
        }
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        console.warn(`[Chat System Support] Model ${modelName} attempt failed:`, errMsg);
        if (i < modelsToTry.length - 1) {
          await new Promise((r) => setTimeout(r, 200));
        }
      }
    }
  } finally {
    activeAiCalls = Math.max(0, activeAiCalls - 1);
  }
  const localAns = resolveSmartSystemSupportAnswer(userMessage, context);
  return { ...localAns, modelUsed: "system-expert-kb" };
}
async function parseJsonBody(request) {
  try {
    const text = await request.text();
    if (!text.trim()) return {};
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}
async function handleApiRequest(request, env = getNodeRuntimeEnv()) {
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method.toUpperCase();
  const csrfBlocked = await enforceMutatingCsrfPolicy(request, env, pathname);
  if (csrfBlocked) return csrfBlocked;
  if (method === "GET" && pathname === "/api/health") {
    return jsonResponse(request, env, {
      status: "ok",
      runtime: env.ASSETS ? "cloudflare-worker" : "node",
      activeAiCalls,
      cacheSize: responseCache.size,
      paymentsLkConfigured: isSecretKeyConfigured(env),
      paymentsLkMode: getConfiguredMode(env),
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  }
  if (method === "GET" && pathname === "/api/auth/master/status") {
    const envPasscode = String(env.MASTER_ADMIN_PASSCODE || "").trim();
    if (envPasscode) {
      return jsonResponse(request, env, { configured: true, source: "env" });
    }
    if (isProductionRuntime(env)) {
      return jsonResponse(request, env, { configured: false, source: "unset", claimDisabled: true });
    }
    if (devClaimedMasterHash) {
      return jsonResponse(request, env, { configured: true, source: "claimed" });
    }
    return jsonResponse(request, env, { configured: false, source: "unset" });
  }
  if (method === "POST" && pathname === "/api/auth/master/claim") {
    if (isProductionRuntime(env)) {
      return jsonResponse(
        request,
        env,
        {
          success: false,
          message: "Master Admin claim endpoint is disabled in production. Configure MASTER_ADMIN_PASSCODE as a runtime secret."
        },
        403
      );
    }
    const envPasscode = String(env.MASTER_ADMIN_PASSCODE || "").trim();
    if (envPasscode || devClaimedMasterHash) {
      return jsonResponse(
        request,
        env,
        {
          success: false,
          message: "Master Admin passcode is already configured and locked."
        },
        409
      );
    }
    const body = await parseJsonBody(request);
    const passcode = typeof body?.passcode === "string" ? body.passcode.trim() : "";
    if (passcode.length < 8) {
      return jsonResponse(
        request,
        env,
        {
          success: false,
          message: "Master Admin passcode must be at least 8 characters long."
        },
        400
      );
    }
    devClaimedMasterHash = await hashPasswordPbkdf2(passcode);
    const token = await signSessionToken(env, {
      sub: "usr-admin-1",
      scope: "master",
      tenantId: "tenant-apex-main",
      role: "Super Admin Central",
      isMasterOwner: true
    });
    const firebaseCustomToken = await mintFirebaseCustomToken(env, "usr-admin-1", {
      tenantId: "tenant-apex-main",
      role: "Super Admin Central",
      isMasterOwner: true
    }).catch(() => null);
    return jsonResponse(request, env, {
      success: true,
      token,
      ...firebaseCustomToken ? { firebaseCustomToken } : {},
      message: "Master Admin security passcode claimed and PBKDF2-hashed in development memory."
    });
  }
  if (method === "POST" && pathname === "/api/auth/master/verify") {
    const ip = getClientIp(request);
    if (!checkAuthRateLimit(ip)) {
      return jsonResponse(
        request,
        env,
        {
          valid: false,
          message: "Too many failed authentication attempts. Please wait 15 minutes and try again."
        },
        429
      );
    }
    const isProd = isProductionRuntime(env);
    const signingSecret = resolveSessionSigningSecret(env);
    const envPasscode = String(env.MASTER_ADMIN_PASSCODE || "").trim();
    if (isProd && !signingSecret) {
      return jsonResponse(
        request,
        env,
        {
          valid: false,
          message: "Server configuration error: SESSION_SIGNING_SECRET is not configured."
        },
        500
      );
    }
    if (isProd && !envPasscode) {
      return jsonResponse(
        request,
        env,
        {
          valid: false,
          message: "Server configuration error: MASTER_ADMIN_PASSCODE is not configured."
        },
        500
      );
    }
    const body = await parseJsonBody(request);
    const passcode = typeof body?.passcode === "string" ? body.passcode.trim() : "";
    if (!passcode) {
      return jsonResponse(request, env, { valid: false, message: "Passcode is required." }, 400);
    }
    let isMatch = false;
    if (envPasscode) {
      isMatch = await verifyEnvPasscode(passcode, envPasscode);
    }
    if (!isMatch) {
      const syncedAdmin = await fetchSyncedMasterAdminRecord(env).catch(() => null);
      if (syncedAdmin?.password && syncedAdmin.password.trim()) {
        isMatch = await verifyPasswordHash(passcode, syncedAdmin.password);
      }
    }
    if (!isMatch && !isProd && devClaimedMasterHash) {
      isMatch = await verifyPasswordHash(passcode, devClaimedMasterHash);
    }
    if (!isMatch) {
      recordAuthFailure(ip);
      const needsSetup = !isProd && !envPasscode && !devClaimedMasterHash;
      return jsonResponse(
        request,
        env,
        {
          valid: false,
          needsSetup,
          message: needsSetup ? "Master Admin passcode is not configured yet. Please set MASTER_ADMIN_PASSCODE or claim a development passcode." : "Invalid Master Admin credentials."
        },
        401
      );
    }
    clearAuthFailures(ip);
    const token = await signSessionToken(env, {
      sub: "usr-admin-1",
      scope: "master",
      tenantId: "tenant-apex-main",
      role: "Super Admin Central",
      isMasterOwner: true
    });
    if (!token) {
      return jsonResponse(
        request,
        env,
        { valid: false, message: "Server configuration error: SESSION_SIGNING_SECRET is missing." },
        500
      );
    }
    const firebaseCustomToken = await mintFirebaseCustomToken(env, "usr-admin-1", {
      tenantId: "tenant-apex-main",
      role: "Super Admin Central",
      isMasterOwner: true
    }).catch((err) => {
      console.warn("[Master Auth] Failed minting Firebase Custom Token:", err instanceof Error ? err.message : err);
      return null;
    });
    return jsonResponse(request, env, {
      valid: true,
      token,
      ...firebaseCustomToken ? { firebaseCustomToken } : {}
    });
  }
  if (method === "POST" && pathname === "/api/auth/workspace-session") {
    const ip = getClientIp(request);
    if (!checkAuthRateLimit(ip)) {
      return jsonResponse(
        request,
        env,
        { error: "Too many failed authentication attempts. Please wait 15 minutes and try again." },
        429
      );
    }
    if (isProductionRuntime(env) && !resolveSessionSigningSecret(env)) {
      return jsonResponse(
        request,
        env,
        { error: "Server configuration error: SESSION_SIGNING_SECRET is not configured." },
        500
      );
    }
    const body = await parseJsonBody(request);
    const requestedTenantId = typeof body?.tenantId === "string" ? body.tenantId.trim() : "";
    const requestedWorkspaceSlug = typeof body?.workspaceSlug === "string" ? body.workspaceSlug.trim().toLowerCase() : "";
    const requestedUserId = typeof body?.userId === "string" ? body.userId.trim() : "";
    const requestedUsername = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password.trim() : "";
    const firebaseIdToken = typeof body?.firebaseIdToken === "string" ? body.firebaseIdToken.trim() : "";
    if (requestedUserId === "usr-admin-1") {
      return jsonResponse(
        request,
        env,
        { error: "Master administrator sessions must authenticate through /api/auth/master/verify." },
        403
      );
    }
    const existingBearer = extractBearerToken(request);
    const existingSession = existingBearer ? await verifySessionToken(env, existingBearer) : null;
    if (!password && !firebaseIdToken && !existingSession) {
      return jsonResponse(
        request,
        env,
        { error: "Valid user credentials (password) or verified Firebase ID token is required." },
        401
      );
    }
    let verifiedFbToken = null;
    if (firebaseIdToken) {
      verifiedFbToken = await verifyFirebaseIdToken(env, firebaseIdToken);
      if (!verifiedFbToken && !password && !existingSession) {
        recordAuthFailure(ip);
        return jsonResponse(request, env, { error: "Invalid or expired Firebase ID token." }, 401);
      }
    }
    const allTenants = await fetchAllTenantsFromRtdb(env);
    let candidateTenants = [];
    if (requestedTenantId) {
      if (!TENANT_ID_REGEX.test(requestedTenantId)) {
        return jsonResponse(request, env, { error: "Invalid tenantId format." }, 400);
      }
      const match = allTenants.find((t) => t.id === requestedTenantId);
      candidateTenants = match ? [match] : [
        {
          id: requestedTenantId,
          companyName: requestedTenantId,
          slug: requestedTenantId,
          contactEmail: "",
          currencySymbol: "$",
          createdAt: "",
          ownerUserId: "",
          isActive: true,
          subscription: {
            plan: "free_trial",
            status: "trialing",
            trialStartedAt: "",
            trialEndsAt: "",
            monthlyPrice: 0,
            currency: "USD"
          }
        }
      ];
    } else if (requestedWorkspaceSlug) {
      candidateTenants = allTenants.filter(
        (t) => t.isActive !== false && ((t.slug || "").trim().toLowerCase() === requestedWorkspaceSlug || (t.id || "").trim().toLowerCase() === requestedWorkspaceSlug || (t.companyName || "").trim().toLowerCase() === requestedWorkspaceSlug)
      );
      if (candidateTenants.length === 0) {
        return jsonResponse(
          request,
          env,
          { error: `Workspace "${requestedWorkspaceSlug}" not found.` },
          404
        );
      }
    } else if (existingSession?.tenantId) {
      const match = allTenants.find((t) => t.id === existingSession.tenantId);
      if (match) candidateTenants = [match];
    } else if (requestedUsername) {
      candidateTenants = allTenants.filter((t) => t.isActive !== false);
    }
    if (candidateTenants.length === 0) {
      return jsonResponse(request, env, { error: "Valid tenantId or workspaceSlug is required." }, 400);
    }
    const matchesUserIdentity = (u, tenant) => {
      if (!u || u.isDeleted) return false;
      if (u.id === "usr-admin-1") return false;
      if (requestedUserId && u.id === requestedUserId) return true;
      if (requestedUsername) {
        const uName = (u.username || "").trim().toLowerCase();
        const uEmail = (u.email || "").trim().toLowerCase();
        const uFullName = (u.fullName || "").trim().toLowerCase();
        const ownerEmail = u.id === tenant.ownerUserId && tenant.contactEmail ? tenant.contactEmail.trim().toLowerCase() : "";
        if (uName === requestedUsername || uEmail && uEmail === requestedUsername || uFullName && uFullName === requestedUsername || ownerEmail && ownerEmail === requestedUsername) {
          return true;
        }
      }
      if (verifiedFbToken?.email) {
        const uName = (u.username || "").trim().toLowerCase();
        const uEmail = (u.email || "").trim().toLowerCase();
        const ownerEmail = u.id === tenant.ownerUserId && tenant.contactEmail ? tenant.contactEmail.trim().toLowerCase() : "";
        if (uEmail === verifiedFbToken.email || uName === verifiedFbToken.email || ownerEmail && ownerEmail === verifiedFbToken.email) {
          return true;
        }
      }
      if (existingSession && u.id === existingSession.sub) return true;
      return false;
    };
    const verifiedMatches = [];
    for (const tenant of candidateTenants) {
      if (tenant.isActive === false) continue;
      const tenantUsers = await fetchTenantUsersFromRtdb(env, tenant.id);
      for (const u of tenantUsers) {
        if (!matchesUserIdentity(u, tenant)) continue;
        if (u.tenantId && u.tenantId !== tenant.id) continue;
        let verified = false;
        if (password && u.password) {
          verified = await verifyPasswordHash(password, u.password);
        }
        if (!verified && verifiedFbToken) {
          const uEmail = (u.email || (u.username?.includes("@") ? u.username : "")).trim().toLowerCase();
          const ownerEmail = u.id === tenant.ownerUserId && tenant.contactEmail ? tenant.contactEmail.trim().toLowerCase() : "";
          if (verifiedFbToken.email && (verifiedFbToken.email === uEmail || ownerEmail && verifiedFbToken.email === ownerEmail) || verifiedFbToken.uid === `${tenant.id}__${u.id}` || verifiedFbToken.uid === u.id) {
            verified = true;
          }
        }
        if (!verified && existingSession && existingSession.tenantId === tenant.id && existingSession.sub === u.id) {
          verified = true;
        }
        if (verified) {
          verifiedMatches.push({ tenant, user: u });
        }
      }
    }
    if (verifiedMatches.length === 0) {
      recordAuthFailure(ip);
      return jsonResponse(
        request,
        env,
        { error: "Invalid workspace credentials or inactive user account." },
        401
      );
    }
    if (verifiedMatches.length > 1) {
      return jsonResponse(
        request,
        env,
        {
          error: "Multiple workspaces matched this account. Please specify your workspace code.",
          collisionCompanies: verifiedMatches.map((m) => ({
            id: m.tenant.id,
            name: m.tenant.companyName,
            slug: m.tenant.slug
          }))
        },
        409
      );
    }
    const { tenant: matchedTenant, user: matchedUser } = verifiedMatches[0];
    clearAuthFailures(ip);
    const isMasterOwner = false;
    const token = await signSessionToken(env, {
      sub: matchedUser.id,
      scope: "workspace",
      tenantId: matchedTenant.id,
      role: matchedUser.role,
      isMasterOwner
    });
    if (!token) {
      return jsonResponse(
        request,
        env,
        { error: "Server configuration error: SESSION_SIGNING_SECRET is not configured." },
        500
      );
    }
    const firebaseUid = `${matchedTenant.id}__${matchedUser.id}`.slice(0, 128);
    const firebaseCustomToken = await mintFirebaseCustomToken(env, firebaseUid, {
      tenantId: matchedTenant.id,
      role: matchedUser.role || "Staff",
      isMasterOwner
    }).catch((err) => {
      console.warn(
        "[Workspace Session] Failed minting Firebase Custom Token:",
        err instanceof Error ? err.message : err
      );
      return null;
    });
    if (password && matchedUser.password && !isStrongPbkdf2Hash(matchedUser.password)) {
      hashPasswordPbkdf2(password).then(async (upgradedHash) => {
        const allU = await fetchTenantUsersFromRtdb(env, matchedTenant.id);
        const nextU = allU.map(
          (u) => u.id === matchedUser.id ? { ...u, password: upgradedHash, updatedAt: (/* @__PURE__ */ new Date()).toISOString() } : u
        );
        await firebaseRtdbFetch(env, `tenantsData/${matchedTenant.id}/users`, {
          method: "PUT",
          body: nextU,
          timeoutMs: 4e3
        });
      }).catch(() => void 0);
    }
    return jsonResponse(request, env, {
      token,
      ...firebaseCustomToken ? { firebaseCustomToken } : {},
      tenant: matchedTenant,
      user: sanitizePublicUser(matchedUser)
    });
  }
  if (method === "POST" && pathname === "/api/auth/register-tenant") {
    const ip = getClientIp(request);
    if (!checkAuthRateLimit(ip)) {
      return jsonResponse(
        request,
        env,
        { success: false, message: "Too many registration attempts. Please try again later." },
        429
      );
    }
    if (isProductionRuntime(env) && !resolveSessionSigningSecret(env)) {
      return jsonResponse(
        request,
        env,
        { success: false, message: "Server configuration error: SESSION_SIGNING_SECRET is not configured." },
        500
      );
    }
    const body = await parseJsonBody(request);
    const tenant = body?.tenant;
    const adminUser = body?.adminUser;
    const initialSite = body?.initialSite;
    const tenantConfig = body?.config;
    const initialAuditLog = body?.initialAuditLog;
    const initialTemplate = body?.initialTemplate;
    if (!tenant?.id || !TENANT_ID_REGEX.test(tenant.id) || tenant.id === "tenant-apex-main" || !tenant.companyName?.trim() || !tenant.slug?.trim() || !adminUser?.id || !adminUser?.username?.trim() || !adminUser?.password?.trim()) {
      return jsonResponse(
        request,
        env,
        { success: false, message: "Valid tenant, admin user, and password hash are required." },
        400
      );
    }
    const industryValidation = validateIndustrySelection(
      tenant.industryType || "",
      tenant.industryLabel
    );
    if (!industryValidation.valid || !industryValidation.industryType || !industryValidation.industryLabel) {
      return jsonResponse(
        request,
        env,
        {
          success: false,
          message: industryValidation.error || "Please select a valid business industry."
        },
        400
      );
    }
    const strongPasswordHash = isStrongPbkdf2Hash(adminUser.password) ? adminUser.password : await hashPasswordPbkdf2(adminUser.password);
    const securedAdminUser = {
      ...adminUser,
      password: strongPasswordHash,
      tenantId: tenant.id,
      role: "Super Admin Central",
      siteId: "all",
      isDeleted: false
    };
    const normalizedSlug = tenant.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 100);
    if (!normalizedSlug) {
      return jsonResponse(
        request,
        env,
        { success: false, message: "Valid workspace slug is required." },
        400
      );
    }
    const existingTenants = await fetchAllTenantsFromRtdb(env);
    if (existingTenants.some((t) => t.id === tenant.id)) {
      return jsonResponse(
        request,
        env,
        { success: false, message: "This workspace ID already exists. Please retry signup." },
        409
      );
    }
    if (existingTenants.some(
      (t) => t.isActive !== false && (t.slug || "").trim().toLowerCase() === normalizedSlug
    )) {
      return jsonResponse(
        request,
        env,
        {
          success: false,
          message: `Workspace code "${normalizedSlug}" is already registered. Please choose a different company name.`
        },
        409
      );
    }
    let configuredTrialDays = 7;
    let configuredMonthlyPrice = 19.9;
    try {
      const pricingRes = await firebaseRtdbFetch(
        env,
        "tenantsData/tenant-apex-main/platformPricing",
        { timeoutMs: 4e3 }
      );
      const pricingData = pricingRes.ok ? pricingRes.data : null;
      if (pricingData && typeof pricingData === "object") {
        const rawDays = Number(pricingData.trialDays);
        if (Number.isFinite(rawDays) && rawDays >= 1 && rawDays <= 90) {
          configuredTrialDays = Math.round(rawDays);
        }
        const rawPrice = Number(pricingData.monthlyPrice);
        if (Number.isFinite(rawPrice) && rawPrice > 0) {
          configuredMonthlyPrice = rawPrice;
        }
      }
    } catch {
    }
    const nowDate = /* @__PURE__ */ new Date();
    const trialEndsDate = new Date(
      nowDate.getTime() + configuredTrialDays * 24 * 60 * 60 * 1e3
    );
    const sanitizedTenant = {
      id: tenant.id,
      companyName: tenant.companyName.trim().slice(0, 190),
      slug: normalizedSlug,
      industryType: industryValidation.industryType,
      industryLabel: industryValidation.industryLabel.slice(0, 60),
      contactEmail: String(tenant.contactEmail || securedAdminUser.email || "").trim().slice(0, 160),
      ...tenant.contactPhone ? { contactPhone: String(tenant.contactPhone).trim().slice(0, 40) } : {},
      ...tenant.country ? { country: String(tenant.country).trim().slice(0, 100) } : {},
      currencySymbol: String(tenant.currencySymbol || "$").trim().slice(0, 12),
      createdAt: nowDate.toISOString(),
      ownerUserId: securedAdminUser.id,
      isActive: true,
      subscription: {
        plan: "free_trial",
        status: "trialing",
        trialStartedAt: nowDate.toISOString(),
        trialEndsAt: trialEndsDate.toISOString(),
        monthlyPrice: configuredMonthlyPrice,
        currency: "USD",
        extraSiteSlots: 0
      }
    };
    const writes = [
      firebaseRtdbFetch(env, `tenantsData/${sanitizedTenant.id}/users`, {
        method: "PUT",
        body: [securedAdminUser],
        timeoutMs: 5e3
      })
    ];
    if (tenantConfig) {
      const sanitizedConfig = {
        ...tenantConfig,
        industryType: sanitizedTenant.industryType,
        industryLabel: sanitizedTenant.industryLabel
      };
      writes.push(
        firebaseRtdbFetch(env, `tenantsData/${sanitizedTenant.id}/config`, {
          method: "PUT",
          body: sanitizedConfig,
          timeoutMs: 5e3
        })
      );
    }
    if (initialSite) {
      writes.push(
        firebaseRtdbFetch(env, `tenantsData/${sanitizedTenant.id}/sites`, {
          method: "PUT",
          body: [initialSite],
          timeoutMs: 5e3
        })
      );
    }
    if (initialAuditLog) {
      writes.push(
        firebaseRtdbFetch(env, `tenantsData/${sanitizedTenant.id}/auditLogs`, {
          method: "PUT",
          body: [initialAuditLog],
          timeoutMs: 5e3
        })
      );
    }
    if (initialTemplate) {
      writes.push(
        firebaseRtdbFetch(env, `tenantsData/${sanitizedTenant.id}/letterheadTemplates`, {
          method: "PUT",
          body: [initialTemplate],
          timeoutMs: 5e3
        })
      );
    }
    const updatedTenants = [...existingTenants, sanitizedTenant];
    writes.push(
      firebaseRtdbFetch(env, "saasTenants", {
        method: "PUT",
        body: updatedTenants,
        timeoutMs: 5e3
      }),
      firebaseRtdbFetch(env, "tenantsData/tenant-apex-main/tenants", {
        method: "PUT",
        body: updatedTenants,
        timeoutMs: 5e3
      })
    );
    await Promise.allSettled(writes);
    const token = await signSessionToken(env, {
      sub: securedAdminUser.id,
      scope: "workspace",
      tenantId: tenant.id,
      role: "Super Admin Central",
      isMasterOwner: false
    });
    const firebaseUid = `${tenant.id}__${securedAdminUser.id}`.slice(0, 128);
    const firebaseCustomToken = await mintFirebaseCustomToken(env, firebaseUid, {
      tenantId: tenant.id,
      role: "Super Admin Central",
      isMasterOwner: false
    }).catch(() => null);
    return jsonResponse(request, env, {
      success: true,
      token,
      ...firebaseCustomToken ? { firebaseCustomToken } : {},
      tenantId: tenant.id
    });
  }
  if (method === "POST" && pathname === "/api/support-chat") {
    const body = await parseJsonBody(request);
    try {
      const bearer = extractBearerToken(request);
      const session = await verifySessionToken(env, bearer);
      if (!session) {
        return jsonResponse(request, env, { error: "Authentication session required." }, 401);
      }
      const message = body?.message;
      const history = Array.isArray(body?.history) ? body.history : [];
      const context = body?.context && typeof body.context === "object" ? body.context : {};
      const clientId = typeof body?.clientId === "string" ? body.clientId : "anon";
      if (!message || typeof message !== "string" || !message.trim()) {
        return jsonResponse(request, env, { error: "Message is required." }, 400);
      }
      const trimmedMessage = message.trim().slice(0, 1200);
      const ipOrClient = `${session.tenantId}:${session.sub}:${String(clientId || getClientIp(request))}`;
      const safeContext = {
        userName: typeof context.userName === "string" ? context.userName : "User",
        userRole: typeof context.userRole === "string" ? context.userRole : "Staff",
        currentTab: typeof context.currentTab === "string" ? context.currentTab : "dashboard",
        branchName: typeof context.branchName === "string" ? context.branchName : "All Branches",
        language: context.language === "si" ? "si" : "en",
        activeItemsCount: Number(context.activeItemsCount || 0),
        lowStockItemsCount: Number(context.lowStockItemsCount || 0),
        lowStockItemNames: Array.isArray(context.lowStockItemNames) ? context.lowStockItemNames : [],
        activeSitesCount: Number(context.activeSitesCount || 0),
        siteNames: Array.isArray(context.siteNames) ? context.siteNames : [],
        activeTeamsCount: Number(context.activeTeamsCount || 0),
        teamNames: Array.isArray(context.teamNames) ? context.teamNames : [],
        activeProjectsCount: Number(context.activeProjectsCount || 0),
        activeProjectSectionsCount: Number(context.activeProjectSectionsCount || 0),
        projectSectionNames: Array.isArray(context.projectSectionNames) ? context.projectSectionNames : [],
        pendingRequestsCount: Number(context.pendingRequestsCount || 0)
      };
      if (!checkClientFairRate(ipOrClient)) {
        return jsonResponse(
          request,
          env,
          {
            reply: safeContext.language === "si" ? "\u0D94\u0DB6 \u0D89\u0DAD\u0DCF \u0DC0\u0DDA\u0D9C\u0DBA\u0DD9\u0DB1\u0DCA \u0DB4\u0DAB\u0DD2\u0DC0\u0DD2\u0DA9 \u0DBA\u0DC0\u0DB8\u0DD2\u0DB1\u0DCA \u0DC3\u0DD2\u0DA7\u0DD3. \u0D9A\u0DBB\u0DD4\u0DAB\u0DCF\u0D9A\u0DBB \u0DAD\u0DAD\u0DCA\u0DB4\u0DBB \u0D9A\u0DD2\u0DC4\u0DD2\u0DB4\u0DBA\u0D9A\u0DCA \u0DBB\u0DD0\u0DB3\u0DD3 \u0DB1\u0DD0\u0DC0\u0DAD \u0D8B\u0DAD\u0DCA\u0DC3\u0DCF\u0DC4 \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1." : "You are sending messages too quickly. Please wait a few seconds and try again.",
            modelUsed: "rate-guard"
          },
          429
        );
      }
      const hasWorkspaceCtx = hasLiveWorkspaceContext(body?.context);
      const cacheKey = await getNormalizedCacheKey(
        session.tenantId,
        session.sub,
        trimmedMessage,
        safeContext.language || "en",
        String(safeContext.currentTab || ""),
        String(safeContext.userRole || ""),
        safeContext
      );
      if (!hasWorkspaceCtx && history.length <= 2) {
        const cached = getCachedResponse(cacheKey);
        if (cached) {
          return jsonResponse(request, env, {
            reply: cached.reply,
            suggestedTab: cached.suggestedTab,
            modelUsed: `${cached.modelUsed} (cached)`,
            cached: true
          });
        }
      }
      let pendingPromise = inFlightRequests.get(cacheKey);
      if (!pendingPromise) {
        pendingPromise = queryGeminiWithFallback(env, trimmedMessage, history, safeContext).finally(() => {
          inFlightRequests.delete(cacheKey);
        });
        inFlightRequests.set(cacheKey, pendingPromise);
      }
      const result = await pendingPromise;
      if (!hasWorkspaceCtx) {
        setCachedResponse(cacheKey, {
          reply: result.reply,
          suggestedTab: result.suggestedTab,
          modelUsed: result.modelUsed,
          timestamp: Date.now()
        });
      }
      return jsonResponse(request, env, result);
    } catch (error) {
      console.error("[Chat System Support Route Error]:", error);
      const rawCtx = body?.context && typeof body.context === "object" ? body.context : {};
      const fallbackCtx = {
        language: rawCtx.language === "si" ? "si" : "en",
        userRole: typeof rawCtx.userRole === "string" ? rawCtx.userRole : void 0,
        currentTab: typeof rawCtx.currentTab === "string" ? rawCtx.currentTab : void 0,
        branchName: typeof rawCtx.branchName === "string" ? rawCtx.branchName : void 0
      };
      const fallback = resolveSmartSystemSupportAnswer(String(body?.message || ""), fallbackCtx);
      return jsonResponse(request, env, { ...fallback, modelUsed: "system-expert-kb" });
    }
  }
  if (method === "GET" && pathname === "/api/payments/status") {
    try {
      const fx = await getLiveMultiCurrencyRates(env);
      return jsonResponse(request, env, {
        configured: isSecretKeyConfigured(env),
        webhookConfigured: isWebhookSecretConfigured(env),
        mode: getConfiguredMode(env),
        usdToLkrRate: fx.usdToLkrRate,
        fxRates: fx.rates,
        fxUpdatedAt: fx.updatedAt,
        isLiveFxRate: fx.isLive
      });
    } catch {
      return jsonResponse(request, env, {
        configured: isSecretKeyConfigured(env),
        webhookConfigured: isWebhookSecretConfigured(env),
        mode: getConfiguredMode(env),
        usdToLkrRate: 300,
        fxRates: {
          USD: 1,
          LKR: 300,
          EUR: 0.92,
          GBP: 0.79,
          AUD: 1.53,
          SGD: 1.34
        },
        fxUpdatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        isLiveFxRate: false
      });
    }
  }
  if (method === "POST" && pathname === "/api/payments/webhook") {
    try {
      const signatureHeader = request.headers.get("payments-signature") || void 0;
      const rawPayload = await request.text();
      const result = await processPaymentsLkWebhook(rawPayload, signatureHeader, env);
      return jsonResponse(request, env, result, 200);
    } catch (err) {
      const formatted = formatPaymentsLkApiError(err);
      console.warn("[Payments.lk Webhook Error]:", formatted.code, formatted.message);
      return jsonResponse(request, env, { error: formatted.message, code: formatted.code }, formatted.status);
    }
  }
  if (method === "POST" && pathname === "/api/payments/create-subscription") {
    try {
      const session = await verifySessionToken(env, extractBearerToken(request));
      if (!session) {
        return jsonResponse(request, env, { error: "Authentication session required." }, 401);
      }
      const body = await parseJsonBody(request);
      const billingCycle = body?.billingCycle === "monthly" ? "monthly" : "annual";
      const selectedCurrency = normalizeServerPaymentCurrency(body?.selectedCurrency);
      const extraSiteSlots = typeof body?.extraSiteSlots === "number" && !Number.isNaN(body.extraSiteSlots) ? Math.min(500, Math.max(0, Math.round(body.extraSiteSlots))) : void 0;
      const requestedTenantId = typeof body?.tenantId === "string" ? body.tenantId.trim() : "";
      const targetTenantId = session.scope === "master" && requestedTenantId ? requestedTenantId : session.tenantId;
      const result = await createRecurringSubscriptionForTenant(
        {
          tenantId: targetTenantId,
          billingCycle,
          extraSiteSlots,
          selectedCurrency,
          baseReturnUrl: resolveTrustedAppOrigin(request, env),
          fallbackCustomerEmail: typeof body?.customerEmail === "string" ? body.customerEmail : void 0,
          fallbackCustomerName: typeof body?.customerName === "string" ? body.customerName : void 0
        },
        env
      );
      return jsonResponse(request, env, result);
    } catch (err) {
      const formatted = formatPaymentsLkApiError(err);
      return jsonResponse(request, env, { error: formatted.message, code: formatted.code }, formatted.status);
    }
  }
  if (method === "POST" && pathname === "/api/payments/verify-subscription") {
    try {
      const session = await verifySessionToken(env, extractBearerToken(request));
      if (!session) {
        return jsonResponse(request, env, { error: "Authentication session required." }, 401);
      }
      const body = await parseJsonBody(request);
      const requestedTenantId = typeof body?.tenantId === "string" ? body.tenantId.trim() : "";
      const targetTenantId = session.scope === "master" && requestedTenantId ? requestedTenantId : session.tenantId;
      const subscriptionId = typeof body?.subscriptionId === "string" ? body.subscriptionId.trim() : void 0;
      const result = await verifyAndSyncTenantSubscription(
        {
          tenantId: targetTenantId,
          subscriptionId
        },
        env
      );
      return jsonResponse(request, env, result);
    } catch (err) {
      const formatted = formatPaymentsLkApiError(err);
      return jsonResponse(request, env, { error: formatted.message, code: formatted.code }, formatted.status);
    }
  }
  if (method === "POST" && pathname === "/api/payments/billing-portal") {
    try {
      const session = await verifySessionToken(env, extractBearerToken(request));
      if (!session) {
        return jsonResponse(request, env, { error: "Authentication session required." }, 401);
      }
      const body = await parseJsonBody(request);
      const requestedTenantId = typeof body?.tenantId === "string" ? body.tenantId.trim() : "";
      const targetTenantId = session.scope === "master" && requestedTenantId ? requestedTenantId : session.tenantId;
      const result = await createBillingPortalForTenant(
        {
          tenantId: targetTenantId,
          returnUrl: `${resolveTrustedAppOrigin(request, env)}/?payments_lk=portal_return`
        },
        env
      );
      return jsonResponse(request, env, result);
    } catch (err) {
      const formatted = formatPaymentsLkApiError(err);
      return jsonResponse(request, env, { error: formatted.message, code: formatted.code }, formatted.status);
    }
  }
  if (method === "POST" && pathname === "/api/payments/auto-renew") {
    try {
      const session = await verifySessionToken(env, extractBearerToken(request));
      if (!session) {
        return jsonResponse(request, env, { error: "Authentication session required." }, 401);
      }
      const body = await parseJsonBody(request);
      const action = body?.action === "resume" ? "resume" : "cancel";
      const requestedTenantId = typeof body?.tenantId === "string" ? body.tenantId.trim() : "";
      const targetTenantId = session.scope === "master" && requestedTenantId ? requestedTenantId : session.tenantId;
      const result = await updateAutoRenewForTenant(
        {
          tenantId: targetTenantId,
          action
        },
        env
      );
      return jsonResponse(request, env, result);
    } catch (err) {
      const formatted = formatPaymentsLkApiError(err);
      return jsonResponse(request, env, { error: formatted.message, code: formatted.code }, formatted.status);
    }
  }
  if (method === "POST" && pathname === "/api/assets/upload") {
    return handleR2AssetUpload(request, env);
  }
  if (method === "POST" && pathname === "/api/assets/delete") {
    return handleR2AssetDelete(request, env);
  }
  if ((method === "GET" || method === "HEAD") && pathname.startsWith("/api/assets/file/")) {
    return handleR2AssetServe(request, env, pathname);
  }
  return jsonResponse(request, env, { error: `API route not found: ${method} ${pathname}` }, 404);
}
var ALLOWED_ASSET_CATEGORIES = /* @__PURE__ */ new Set(["logo", "item", "letterhead", "signature", "qr"]);
var ALLOWED_IMAGE_MIME_TO_EXT = {
  "image/webp": "webp",
  "image/png": "png",
  "image/jpeg": "jpg"
};
var EXT_TO_SAFE_MIME = {
  webp: "image/webp",
  png: "image/png",
  jpg: "image/jpeg"
};
var MAX_R2_UPLOAD_BYTES = 2 * 1024 * 1024;
var SAFE_R2_ASSET_KEY_REGEX = /^(tenants\/tenant-[a-zA-Z0-9_-]{1,100}|master)\/(logo|item|letterhead|signature|qr)\/[0-9]{10,16}-[a-f0-9]{8,32}\.(webp|png|jpg)$/;
var devInMemoryR2Store = /* @__PURE__ */ new Map();
function detectImageMagicMime(bytes) {
  if (bytes.length < 12) return null;
  if (bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71 && bytes[4] === 13 && bytes[5] === 10 && bytes[6] === 26 && bytes[7] === 10) {
    return "image/png";
  }
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) {
    return "image/jpeg";
  }
  if (bytes[0] === 82 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 70 && bytes[8] === 87 && bytes[9] === 69 && bytes[10] === 66 && bytes[11] === 80) {
    return "image/webp";
  }
  return null;
}
function resolveR2PublicBaseUrl(env) {
  const configured = String(env.R2_PUBLIC_URL || "").trim().replace(/\/+$/, "");
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "https:") {
        return `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
      }
    } catch {
    }
  }
  return "https://assets.apexstox.com";
}
function base64PayloadToBytes(b64) {
  try {
    const clean = b64.includes(";base64,") ? b64.slice(b64.indexOf(";base64,") + 8) : b64;
    const stripped = clean.replace(/\s+/g, "");
    if (!stripped) return null;
    const binary = atob(stripped);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}
async function verifyAssetUploadCaller(request, env, formMasterPasscode) {
  const bearer = extractBearerToken(request);
  if (bearer) {
    if (bearer.split(".").length === 3) {
      const fbToken = await verifyFirebaseIdToken(env, bearer);
      if (fbToken) {
        return {
          uid: fbToken.uid,
          tenantId: fbToken.tenantId,
          isMasterOwner: Boolean(fbToken.isMasterOwner)
        };
      }
    }
    const session = await verifySessionToken(env, bearer);
    if (session) {
      return {
        uid: session.sub,
        tenantId: session.tenantId,
        isMasterOwner: Boolean(session.isMasterOwner || session.scope === "master")
      };
    }
  }
  const suppliedPasscode = (request.headers.get("x-master-passcode") || formMasterPasscode || "").trim();
  const envPasscode = String(env.MASTER_ADMIN_PASSCODE || "").trim();
  if (suppliedPasscode && envPasscode) {
    const ok = await verifyEnvPasscode(suppliedPasscode, envPasscode);
    if (ok) {
      return {
        uid: "master-admin",
        tenantId: "tenant-apex-main",
        isMasterOwner: true
      };
    }
  } else if (suppliedPasscode && !isProductionRuntime(env) && devClaimedMasterHash) {
    const ok = await verifyPasswordHash(suppliedPasscode, devClaimedMasterHash);
    if (ok) {
      return {
        uid: "master-admin",
        tenantId: "tenant-apex-main",
        isMasterOwner: true
      };
    }
  }
  return null;
}
async function handleR2AssetUpload(request, env) {
  try {
    const contentLengthHeader = Number(request.headers.get("content-length") || 0);
    if (contentLengthHeader > 3.5 * 1024 * 1024) {
      return jsonResponse(
        request,
        env,
        { error: "Upload payload exceeds the strict 2 MB file size limit." },
        400
      );
    }
    const contentTypeHeader = (request.headers.get("content-type") || "").toLowerCase();
    let fileBytes = null;
    let declaredMime = "";
    let rawTenantId = "";
    let rawCategory = "";
    let formMasterPasscode = "";
    if (contentTypeHeader.includes("multipart/form-data")) {
      const formData = await request.formData();
      const fileEntry = formData.get("file");
      rawTenantId = String(formData.get("tenantId") || "").trim();
      rawCategory = String(formData.get("category") || "").trim().toLowerCase();
      formMasterPasscode = String(formData.get("masterPasscode") || "").trim();
      if (fileEntry && typeof fileEntry !== "string" && typeof fileEntry.arrayBuffer === "function") {
        const ab = await fileEntry.arrayBuffer();
        fileBytes = new Uint8Array(ab);
        declaredMime = String(fileEntry.type || "").trim().toLowerCase();
      }
    } else if (contentTypeHeader.includes("application/json")) {
      const body = await parseJsonBody(request);
      rawTenantId = String(body?.tenantId || "").trim();
      rawCategory = String(body?.category || "").trim().toLowerCase();
      formMasterPasscode = String(body?.masterPasscode || "").trim();
      declaredMime = String(body?.mimeType || body?.contentType || "").trim().toLowerCase();
      const dataUrlOrB64 = String(body?.dataUrl || body?.fileBase64 || body?.file || "").trim();
      if (dataUrlOrB64) {
        if (!declaredMime && dataUrlOrB64.startsWith("data:")) {
          const semi = dataUrlOrB64.indexOf(";");
          if (semi > 5) {
            declaredMime = dataUrlOrB64.slice(5, semi).trim().toLowerCase();
          }
        }
        fileBytes = base64PayloadToBytes(dataUrlOrB64);
      }
    } else if (ALLOWED_IMAGE_MIME_TO_EXT[contentTypeHeader.split(";")[0].trim()]) {
      const ab = await request.arrayBuffer();
      fileBytes = new Uint8Array(ab);
      declaredMime = contentTypeHeader.split(";")[0].trim();
      rawTenantId = String(request.headers.get("x-tenant-id") || "").trim();
      rawCategory = String(request.headers.get("x-asset-category") || "").trim().toLowerCase();
    } else {
      return jsonResponse(
        request,
        env,
        { error: "Unsupported upload payload. Send multipart/form-data, JSON, or image binary." },
        400
      );
    }
    const caller = await verifyAssetUploadCaller(request, env, formMasterPasscode);
    if (!caller) {
      return jsonResponse(
        request,
        env,
        { error: "Authentication required to upload assets." },
        401
      );
    }
    if (!ALLOWED_ASSET_CATEGORIES.has(rawCategory)) {
      return jsonResponse(
        request,
        env,
        { error: "Invalid asset category. Allowed: logo, item, letterhead, signature, qr." },
        400
      );
    }
    const isMasterAsset = rawCategory === "qr" || rawTenantId === "master";
    if (isMasterAsset) {
      if (!caller.isMasterOwner) {
        return jsonResponse(
          request,
          env,
          { error: "Master Admin authorization is required for platform assets." },
          403
        );
      }
    } else {
      const effectiveTenantId = rawTenantId || caller.tenantId || "";
      if (!TENANT_ID_REGEX.test(effectiveTenantId)) {
        return jsonResponse(request, env, { error: "Valid tenantId is required." }, 400);
      }
      if (!caller.isMasterOwner && caller.tenantId && caller.tenantId !== effectiveTenantId) {
        return jsonResponse(
          request,
          env,
          { error: "Access denied: cannot upload assets to another workspace tenant." },
          403
        );
      }
      rawTenantId = effectiveTenantId;
    }
    if (!fileBytes || fileBytes.byteLength === 0) {
      return jsonResponse(request, env, { error: "No image file data provided." }, 400);
    }
    if (fileBytes.byteLength > MAX_R2_UPLOAD_BYTES) {
      return jsonResponse(
        request,
        env,
        { error: "File exceeds the strict 2 MB upload size limit." },
        400
      );
    }
    const detectedMime = detectImageMagicMime(fileBytes);
    if (!detectedMime || !ALLOWED_IMAGE_MIME_TO_EXT[detectedMime]) {
      return jsonResponse(
        request,
        env,
        { error: "Invalid image format. Only valid WebP, PNG, and JPEG images are permitted." },
        400
      );
    }
    if (declaredMime && declaredMime !== "image/jpg" && declaredMime !== detectedMime && !ALLOWED_IMAGE_MIME_TO_EXT[declaredMime]) {
      return jsonResponse(
        request,
        env,
        { error: "Unsupported MIME type. Allowed: image/webp, image/png, image/jpeg." },
        400
      );
    }
    const finalMime = detectedMime;
    const ext = ALLOWED_IMAGE_MIME_TO_EXT[finalMime];
    const randBytes = new Uint8Array(12);
    globalThis.crypto.getRandomValues(randBytes);
    const randomId = bytesToHex2(randBytes);
    const sanitizedTenantId = rawTenantId.replace(/[^a-zA-Z0-9_-]/g, "");
    const key = isMasterAsset ? `master/${rawCategory}/${Date.now()}-${randomId}.${ext}` : `tenants/${sanitizedTenantId}/${rawCategory}/${Date.now()}-${randomId}.${ext}`;
    if (env.ASSETS_BUCKET) {
      await env.ASSETS_BUCKET.put(key, fileBytes, {
        httpMetadata: {
          contentType: finalMime,
          cacheControl: "public, max-age=31536000, immutable"
        },
        customMetadata: {
          tenantId: isMasterAsset ? "master" : sanitizedTenantId,
          category: rawCategory,
          uploadedBy: caller.uid.slice(0, 64)
        }
      });
      const publicBase = resolveR2PublicBaseUrl(env);
      return jsonResponse(request, env, {
        url: `${publicBase}/${key}`,
        fallbackUrl: `/api/assets/file/${key}`,
        key,
        contentType: finalMime,
        sizeBytes: fileBytes.byteLength
      });
    }
    if (!isProductionRuntime(env)) {
      if (devInMemoryR2Store.size >= 250) {
        const oldestKey = devInMemoryR2Store.keys().next().value;
        if (oldestKey) devInMemoryR2Store.delete(oldestKey);
      }
      devInMemoryR2Store.set(key, {
        bytes: fileBytes,
        contentType: finalMime,
        etag: `"dev-${randomId}"`
      });
      const devUrl = `/api/assets/file/${key}`;
      return jsonResponse(request, env, {
        url: devUrl,
        fallbackUrl: devUrl,
        key,
        contentType: finalMime,
        sizeBytes: fileBytes.byteLength,
        storageMode: "dev-memory-fallback"
      });
    }
    return jsonResponse(
      request,
      env,
      { error: "Cloudflare R2 ASSETS_BUCKET binding is not configured." },
      503
    );
  } catch (err) {
    console.error("[R2 Asset Upload Error]:", err);
    return jsonResponse(request, env, { error: "Asset upload failed. Please try again." }, 500);
  }
}
async function handleR2AssetServe(request, env, pathname) {
  const rawKey = pathname.slice("/api/assets/file/".length);
  let decodedKey = "";
  try {
    decodedKey = decodeURIComponent(rawKey);
  } catch {
    return new Response("Invalid asset key.", { status: 400 });
  }
  if (!SAFE_R2_ASSET_KEY_REGEX.test(decodedKey)) {
    return new Response("Invalid asset key.", { status: 400 });
  }
  const extMatch = decodedKey.match(/\.(webp|png|jpg)$/);
  const fallbackMime = extMatch ? EXT_TO_SAFE_MIME[extMatch[1]] : "application/octet-stream";
  const buildPublicImageHeaders = (contentType, etag) => {
    const safeContentType = ALLOWED_IMAGE_MIME_TO_EXT[contentType] ? contentType : fallbackMime;
    const headers = new Headers();
    headers.set("Content-Type", safeContentType);
    headers.set("Cache-Control", "public, max-age=31536000, immutable");
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Cross-Origin-Resource-Policy", "cross-origin");
    headers.set("Access-Control-Allow-Origin", "*");
    if (etag) {
      headers.set("ETag", etag);
    }
    return headers;
  };
  if (env.ASSETS_BUCKET) {
    const obj = await env.ASSETS_BUCKET.get(decodedKey);
    if (!obj) {
      return new Response("Asset not found.", { status: 404 });
    }
    const headers = buildPublicImageHeaders(
      obj.httpMetadata?.contentType || fallbackMime,
      obj.httpEtag || obj.etag
    );
    if (request.method.toUpperCase() === "HEAD") {
      headers.set("Content-Length", String(obj.size));
      return new Response(null, { status: 200, headers });
    }
    return new Response(obj.body, { status: 200, headers });
  }
  if (!isProductionRuntime(env)) {
    const devObj = devInMemoryR2Store.get(decodedKey);
    if (devObj) {
      const headers = buildPublicImageHeaders(devObj.contentType, devObj.etag);
      if (request.method.toUpperCase() === "HEAD") {
        headers.set("Content-Length", String(devObj.bytes.byteLength));
        return new Response(null, { status: 200, headers });
      }
      return new Response(devObj.bytes, { status: 200, headers });
    }
    const publicBase = resolveR2PublicBaseUrl(env);
    if (publicBase && /^https:\/\//i.test(publicBase)) {
      try {
        const upstreamUrl = `${publicBase.replace(/\/+$/, "")}/${decodedKey}`;
        const upstreamRes = await fetch(upstreamUrl, {
          method: request.method.toUpperCase() === "HEAD" ? "HEAD" : "GET"
        });
        if (upstreamRes.ok) {
          const contentType = (upstreamRes.headers.get("content-type") || "").split(";")[0].trim().toLowerCase() || fallbackMime;
          const headers = buildPublicImageHeaders(
            contentType,
            upstreamRes.headers.get("etag") || void 0
          );
          if (request.method.toUpperCase() === "HEAD") {
            const len = upstreamRes.headers.get("content-length");
            if (len) headers.set("Content-Length", len);
            return new Response(null, { status: 200, headers });
          }
          const bytes = new Uint8Array(await upstreamRes.arrayBuffer());
          return new Response(bytes, { status: 200, headers });
        }
      } catch (proxyErr) {
        console.warn("[R2 Asset Dev Proxy] Upstream fetch failed:", proxyErr);
      }
    }
    return new Response("Asset not found.", { status: 404 });
  }
  return new Response("Asset storage unavailable.", { status: 503 });
}
function extractR2AssetKeyFromUrl(rawUrl, env, requestOrigin) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed || /^data:/i.test(trimmed)) {
    return { status: "skip" };
  }
  let rawKeyCandidate = null;
  if (trimmed.startsWith("/api/assets/file/")) {
    rawKeyCandidate = trimmed.slice("/api/assets/file/".length).split(/[?#]/)[0];
  } else {
    let parsed;
    try {
      parsed = new URL(trimmed);
    } catch {
      return { status: "skip" };
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { status: "skip" };
    }
    const publicBase = resolveR2PublicBaseUrl(env);
    let configuredPublicHost = "";
    let configuredPublicPathPrefix = "";
    try {
      const pubUrl = new URL(publicBase);
      configuredPublicHost = pubUrl.host.toLowerCase();
      configuredPublicPathPrefix = pubUrl.pathname.replace(/\/+$/, "");
    } catch {
      configuredPublicHost = "assets.apexstox.com";
    }
    const hostLower = parsed.host.toLowerCase();
    const isSameOrigin = Boolean(requestOrigin && parsed.origin.toLowerCase() === requestOrigin.toLowerCase());
    if (parsed.pathname.startsWith("/api/assets/file/") && (isSameOrigin || hostLower === "assets.apexstox.com" || configuredPublicHost && hostLower === configuredPublicHost)) {
      rawKeyCandidate = parsed.pathname.slice("/api/assets/file/".length);
    } else if (hostLower === "assets.apexstox.com") {
      rawKeyCandidate = parsed.pathname.replace(/^\/+/, "");
    } else if (configuredPublicHost && hostLower === configuredPublicHost) {
      let rel = parsed.pathname;
      if (configuredPublicPathPrefix && rel.startsWith(configuredPublicPathPrefix)) {
        rel = rel.slice(configuredPublicPathPrefix.length);
      }
      rawKeyCandidate = rel.replace(/^\/+/, "");
    } else {
      return { status: "skip" };
    }
  }
  if (!rawKeyCandidate) {
    return { status: "invalid", reason: "Missing R2 object key." };
  }
  if (rawKeyCandidate.includes("..") || rawKeyCandidate.includes("\\") || rawKeyCandidate.includes("\0") || rawKeyCandidate.startsWith("/")) {
    return { status: "invalid", reason: "Invalid R2 object key path." };
  }
  let decodedKey = "";
  try {
    decodedKey = decodeURIComponent(rawKeyCandidate);
  } catch {
    return { status: "invalid", reason: "Malformed R2 object key encoding." };
  }
  if (decodedKey.includes("..") || decodedKey.includes("\\") || decodedKey.includes("\0") || decodedKey.startsWith("/") || !SAFE_R2_ASSET_KEY_REGEX.test(decodedKey)) {
    return { status: "invalid", reason: "Invalid R2 object key format." };
  }
  return { status: "ok", key: decodedKey };
}
async function handleR2AssetDelete(request, env) {
  try {
    const body = await parseJsonBody(request);
    const formMasterPasscode = typeof body?.masterPasscode === "string" ? body.masterPasscode.trim() : "";
    const caller = await verifyAssetUploadCaller(request, env, formMasterPasscode);
    if (!caller) {
      return jsonResponse(
        request,
        env,
        { error: "Authentication required to delete assets." },
        401
      );
    }
    const rawUrl = typeof body?.url === "string" ? body.url.trim() : "";
    const requestedTenantId = typeof body?.tenantId === "string" ? body.tenantId.trim() : "";
    let requestOrigin = "";
    try {
      requestOrigin = new URL(request.url).origin;
    } catch {
      requestOrigin = "";
    }
    const extracted = extractR2AssetKeyFromUrl(rawUrl, env, requestOrigin);
    if (extracted.status === "skip") {
      return jsonResponse(request, env, { deleted: false, skipped: true }, 200);
    }
    if (extracted.status === "invalid") {
      return jsonResponse(request, env, { error: extracted.reason }, 400);
    }
    const { key } = extracted;
    if (key.startsWith("master/")) {
      if (!caller.isMasterOwner) {
        return jsonResponse(
          request,
          env,
          { error: "Access denied: Master Admin authorization is required to delete platform assets." },
          403
        );
      }
    } else if (key.startsWith("tenants/")) {
      const parts = key.split("/");
      const keyTenantId = parts[1] || "";
      if (!TENANT_ID_REGEX.test(keyTenantId)) {
        return jsonResponse(request, env, { error: "Invalid tenant prefix in asset key." }, 400);
      }
      if (!caller.isMasterOwner) {
        const sanitizedCallerTenantId = String(caller.tenantId || "").replace(/[^a-zA-Z0-9_-]/g, "");
        if (!sanitizedCallerTenantId || !key.startsWith(`tenants/${sanitizedCallerTenantId}/`)) {
          return jsonResponse(
            request,
            env,
            { error: "Access denied: cannot delete assets outside your workspace tenant." },
            403
          );
        }
        if (requestedTenantId && requestedTenantId !== sanitizedCallerTenantId) {
          return jsonResponse(
            request,
            env,
            { error: "Access denied: tenantId mismatch." },
            403
          );
        }
      } else if (requestedTenantId && requestedTenantId !== "master") {
        const sanitizedReqTenantId = requestedTenantId.replace(/[^a-zA-Z0-9_-]/g, "");
        if (!TENANT_ID_REGEX.test(sanitizedReqTenantId) || keyTenantId !== sanitizedReqTenantId) {
          return jsonResponse(
            request,
            env,
            { error: "Access denied: requested tenantId does not match asset key prefix." },
            403
          );
        }
      }
    } else {
      return jsonResponse(
        request,
        env,
        { error: "Access denied: asset key is outside permitted storage prefixes." },
        403
      );
    }
    if (env.ASSETS_BUCKET) {
      if (typeof env.ASSETS_BUCKET.delete === "function") {
        await env.ASSETS_BUCKET.delete(key);
      }
      return jsonResponse(request, env, { deleted: true, key }, 200);
    }
    if (!isProductionRuntime(env)) {
      devInMemoryR2Store.delete(key);
      return jsonResponse(
        request,
        env,
        { deleted: true, key, storageMode: "dev-memory-fallback" },
        200
      );
    }
    return jsonResponse(
      request,
      env,
      { error: "Cloudflare R2 ASSETS_BUCKET binding is not configured." },
      503
    );
  } catch (err) {
    console.error("[R2 Asset Delete Error]:", err);
    return jsonResponse(request, env, { error: "Asset deletion failed." }, 500);
  }
}

// server/apiApp.ts
function createApiApp() {
  const app2 = express();
  app2.disable("x-powered-by");
  app2.set("trust proxy", 1);
  app2.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(self), microphone=(), geolocation=()");
    if (process.env.NODE_ENV === "production" || req.secure) {
      res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }
    next();
  });
  app2.use(
    "/api",
    express.raw({
      type: "*/*",
      limit: "10mb"
    }),
    async (req, res) => {
      try {
        const protocol = req.protocol || "http";
        const host = req.get("x-forwarded-host") || req.get("host") || "localhost:3000";
        const fullUrl = `${protocol}://${host}${req.originalUrl}`;
        const headers = new Headers();
        for (const [key, value] of Object.entries(req.headers)) {
          if (value === void 0) continue;
          if (Array.isArray(value)) {
            value.forEach((v) => headers.append(key, v));
          } else {
            headers.set(key, value);
          }
        }
        if (req.ip && !headers.has("x-forwarded-for")) {
          headers.set("x-forwarded-for", req.ip);
        }
        const method = req.method.toUpperCase();
        const hasBody = !["GET", "HEAD"].includes(method);
        let body;
        if (hasBody && req.body !== void 0) {
          if (Buffer.isBuffer(req.body)) {
            body = new Uint8Array(req.body);
          } else if (typeof req.body === "string") {
            body = req.body;
          } else if (Object.keys(req.body).length > 0) {
            body = JSON.stringify(req.body);
          }
        }
        const webRequest = new Request(fullUrl, {
          method,
          headers,
          body
        });
        const webResponse = await handleApiRequest(webRequest, getNodeRuntimeEnv());
        res.status(webResponse.status);
        webResponse.headers.forEach((val, key) => {
          res.setHeader(key, val);
        });
        const responseBuf = Buffer.from(await webResponse.arrayBuffer());
        res.send(responseBuf);
      } catch (err) {
        console.error("[API Express Bridge Error]:", err);
        res.status(500).json({ error: "Internal server error." });
      }
    }
  );
  return app2;
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var app = createApiApp();
var PORT = Number(process.env.PORT || 3e3);
async function startServer() {
  const distPath = path.join(__dirname, "dist");
  const isProd = process.env.NODE_ENV === "production";
  const httpServer = http.createServer(app);
  if (!isProd) {
    try {
      const { createServer: createViteServer } = await import("vite");
      const isHmrDisabled = process.env.DISABLE_HMR === "true";
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          allowedHosts: true,
          hmr: isHmrDisabled ? false : { server: httpServer },
          ws: { server: httpServer }
        },
        appType: "spa"
      });
      app.use(vite.middlewares);
    } catch (e) {
      console.warn("Vite middleware not loaded, falling back to static dist if available:", e);
    }
  }
  if (fs.existsSync(distPath)) {
    app.use(
      express2.static(distPath, {
        setHeaders: (res, filePath) => {
          const normalized = filePath.replace(/\\/g, "/");
          if (normalized.endsWith("/index.html") || normalized.endsWith("/sw.js") || normalized.endsWith("/registerSW.js") || normalized.endsWith("/manifest.webmanifest") || /\/workbox-[^/]+\.js$/.test(normalized)) {
            res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
            res.setHeader("Pragma", "no-cache");
            res.setHeader("Expires", "0");
          } else if (normalized.includes("/assets/")) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
        }
      })
    );
  }
  app.get("*", (req, res) => {
    if (req.path.startsWith("/assets/") || req.path.includes(".")) {
      res.setHeader("Cache-Control", "no-store");
      res.status(404).send("Asset not found.");
      return;
    }
    const indexPath = path.join(distPath, "index.html");
    if (fs.existsSync(indexPath)) {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      res.sendFile(indexPath);
    } else {
      res.status(404).send("Application build in progress or dist/index.html not found.");
    }
  });
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}
if (!process.env.VERCEL) {
  startServer();
}
var server_default = app;
export {
  server_default as default
};
