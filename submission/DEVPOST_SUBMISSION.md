# BlastRadius — Atlassian Codegeist 2026 Devpost Submission Kit

---

## 1. Devpost Header Fields (Copy-Paste Ready)

- **Project Name**: `BlastRadius`
- **Tagline (Short Description)**: `Regulated Release Confidence & Context Graph Copilot for Jira, Confluence, Rovo & Atlassian MCP — turning NO-GO compliance drift into auditable GO FOR LAUNCH releases in one click.`
- **Primary Track**: **Apps for Specialized Industries** (`$15,000 USD`)
- **Bonus Prizes Claimed** (`$1,500 USD` each — all 4 wired in a single `manifest.yml`):
  - [x] **Best Agents** (`rovo:agent` + 4 executable Forge `action` modules)
  - [x] **Best App with Atlassian MCP** (`rovo:mcp` + `app.rovo` + runnable `@modelcontextprotocol/sdk` STDIO MCP Server + root `SKILL.md`)
  - [x] **Best Teamwork Graph App** (`graph:connector` + weighted context graph scoring engine + SPO triples)
  - [x] **Best Marketplace Published App** (Dual App-ID zero-lockout deployment workflow with free App-B Marketplace submission)
- **Built With**: `atlassian-forge`, `jira`, `confluence`, `rovo`, `atlassian-mcp`, `teamwork-graph`, `typescript`, `react`, `tailwindcss`, `html5-canvas`, `model-context-protocol`, `nodejs`

---

## 2. Devpost Story (Copy-Paste Ready Markdown)

### Inspiration

In regulated, safety-critical engineering—**Automotive Brake-by-Wire (`ISO 26262 ASIL-D`)**, **MedTech Smart Infusion Pumps (`FDA 21 CFR Part 11 / IEC 62304`)**, and **Core Payment Clearing Ledgers (`PCI-DSS v4.0 / SOC2`)**—shipping software is never just merging a pull request.

Every release sits at the center of a fragile dependency web spanning **Jira** cross-team verification blockers, **Confluence** regulatory specification clauses, **HIL/QA compliance gates**, and **historic P1 postmortem archives**. When an engineer tightens a CAN-FD arbitration timer from `4.0ms` to `2.5ms` or adjusts a pediatric infusion pump occlusion debounce from `1.8s` to `1.2s`, the Confluence safety case quietly goes out of sync, an unlinked downstream team misses a regression test, and an external auditor—or worse, a production incident—halts the launch.

We built **BlastRadius** to give regulated engineering teams an instant, auditable **Go / No-Go Mission Control** right inside Jira, Confluence, Rovo, and AI coding assistants via Atlassian MCP.

---

### What it does

**BlastRadius** fuses Jira issues, Confluence compliance specs, historic P1 fingerprints, and regulatory sign-off gates into an interactive **Teamwork Context Graph**:

1. **0–100 Release Confidence Score & Interactive Blast-Radius StarMap**
   - Renders a 60 FPS HTML5 Canvas radar StarMap centered on the release candidate (`REL-2026.4-ECU`, `REL-2026.9-PUMP`, `REL-2026.12-PAY`), visually pulsing critical risk edges, downstream warning gates, and verified green dependencies.
   - Click any node on the radar to inspect its exact risk penalty, owner, team, and linked compliance evidence.
2. **Clause-Level Confluence Spec Drift Diff & Historic P1 Radar**
   - Highlights exact red/green clause diffs between Confluence safety/runbook pages and the active release commit (e.g., `ISO 26262-6 Clause 7.4.3`, `IEC 62304 §5.5.3`, `PCI-DSS v4.0 Req 6.5.1`).
   - Flags structural similarity to prior P1 postmortems (e.g., `91%` match to `INC-P1-409` CAN bus starvation lockout; `94%` match to `INC-P1-884` midnight clearing deadlock).
3. **One-Click Rovo Agent Autonomous Remediation**
   - Invokes our **Rovo Release Auditor** (`blastradius-release-auditor`) wired to 4 Forge actions to automatically generate 3 linked Jira blocking verification subtasks, assign domain owners, reconcile Confluence Spec Drift, and recalculate the Confidence Score live (`38/100 NO-GO` → `91/100`).
4. **Cryptographically Hashed Confluence Readiness Certificate**
   - Issues an immutable **Confluence Release Readiness Certificate** stamped with a deterministic 64-character **SHA-256 audit digest**, elevating the release to **`94/100 GO FOR LAUNCH`** (`96/100` MedTech, `95/100` FinTech).
5. **Multi-Surface Atlassian Experience + Live MCP Server**
   - **`jira:projectPage` & `confluence:spacePage`**: Full Mission-Control Project Cockpit.
   - **`jira:issuePanel`**: Embedded Jira Issue Glance right inside every issue sidebar.
   - **`rovo:mcp` + Standalone `@modelcontextprotocol/sdk` Server + `SKILL.md`**: Lets Claude Code, Cursor, Antigravity, and Rovo invoke the exact same 4 compliance tools over JSON-RPC 2.0 before a developer even opens a PR.
   - **`⚡ Seed Demo` Instant Hydration**: Guarantees judges evaluating on a brand-new empty Atlassian Cloud developer site never hit a blank screen.

---

### How we built it

- **Single Production Forge Manifest (`manifest.yml`) on `nodejs24.x`**:
  - UI Modules: `jira:projectPage` (`blastradius-jira-cockpit`), `jira:issuePanel` (`blastradius-issue-glance`), `confluence:spacePage` (`blastradius-confluence-hub`).
  - AI & Graph Modules: `rovo:agent` (`blastradius-release-auditor`) + 4 `action` verbs (`scan-blast-radius`, `detect-spec-drift`, `create-blocker-subtasks`, `issue-release-certificate`), `rovo:mcp` (`blastradius-mcp-bridge`) + `app.rovo` discovery metadata, and `graph:connector` (`blastradius-compliance-graph`).
- **Forge Backend (`src/backend/index.ts`)**:
  - Uses `@forge/resolver` and `@forge/api` v8.5.1 (`api.asApp().requestJira`, `api.asApp().requestConfluence`, `api.asUser().requestTeamworkGraph`, `api.asApp().requestGraph`) to query live Jira projects and publish Confluence Readiness Certificates while gracefully preserving seeded scenarios on empty sites.
- **Deterministic Context Graph Engine (`src/shared/blastGraphEngine.ts`)**:
  - Shared zero-dependency TypeScript graph scorer used identically by the Forge backend, Custom UI frontend, local sandbox server, and STDIO MCP Server—emitting structured Subject-Predicate-Object (SPO) Teamwork Graph triples and deterministic SHA-256-formatted certificate digests.
- **Real `@modelcontextprotocol/sdk` MCP Server (`src/mcp/server.ts`) + `SKILL.md`**:
  - Implements `McpServer` over `StdioServerTransport` with strict Zod input schemas for all 4 tools, verified end-to-end over `InMemoryTransport` in automated unit tests (`npm run test:unit`).
- **Commercial-Grade Dark SaaS Custom UI (`src/frontend/`)**:
  - React 19 + TypeScript 6 + Tailwind CSS v4 + HTML5 Canvas 60 FPS radar StarMap (`BlastStarMap.tsx`) + animated SVG Confidence Gauge (`ConfidenceGauge.tsx`).
  - Lazy-loads `@forge/bridge` exclusively in Forge Cloud while transparently falling back to `viteApiPlugin` stateful local JSON storage (`.local-data/blastradius_store.json`) for instant offline/sandbox demos.

---

### Bonus Prize Evidence Matrix

| Bonus Prize | Exact Forge Module / Artifact | How Judges Can Verify |
|---|---|---|
| **Best Agents** | `manifest.yml` → `rovo:agent: blastradius-release-auditor` + 4 `action` modules wired to `src/backend/index.ts#rovoActionHandler` | Click **`🤖 Run Rovo Autonomous Remediation`** and **`📜 Issue Confluence Readiness Cert`** in the Cockpit or invoke the agent in Rovo Chat. |
| **Best App with Atlassian MCP** | `manifest.yml` → `rovo:mcp` + `app.rovo`; live STDIO server in `src/mcp/server.ts`; root agent skill in `SKILL.md` | Open the **`🔌 Live MCP & Graph`** tab to invoke live JSON-RPC 2.0 MCP tools, or run `npm run test:unit` / `npm run mcp:start`. |
| **Best Teamwork Graph App** | `manifest.yml` → `graph:connector: blastradius-compliance-graph` + `src/backend/index.ts#graphConnectorHandler` + `src/shared/blastGraphEngine.ts` | Inspect the interactive Blast-Radius StarMap and live SPO triples table in **`🔌 Live MCP & Graph`**. |
| **Best Marketplace Published App** | Dual App-ID zero-lockout deployment pipeline in `scripts/deploy_after_login.bat` (App-A preserves Judge Sharing Link; App-B submits free to Atlassian Marketplace) | See Marketplace Review Ticket / Listing Link submitted via App-B alongside App-A's Sharing Installation Link. |

---

### Challenges we ran into

- **Dual-Mode `@forge/bridge` Safety**: `@forge/bridge` initializes its iframe message channel eagerly on import, throwing outside an Atlassian Cloud iframe. Switching `src/frontend/platform/clientBridge.ts` to dynamic `await import('@forge/bridge')` cleanly code-splits the Forge bridge into an async chunk so both Forge Cloud and standalone local preview run with zero console errors.
- **Preventing Blank-Site Judge Friction**: Brand-new Forge developer sites rarely contain ISO 26262 safety cases or PCI-DSS runbooks. Designing realistic, verifiable domain presets backed by a 1-click **`⚡ Seed Demo`** safeguard lets judges experience a full `38 NO-GO → 94 GO` remediation arc in under 30 seconds.
- **Zero-Lockout Marketplace Submission**: Submitting a Forge app to Atlassian Marketplace disables its Developer Console Sharing Link. We solved this cleanly via a repeatable Dual App-ID workflow (`scripts/deploy_after_login.bat`) so judges always retain an unlocked Sharing Link (`App-A`) while `App-B` obtains a Marketplace review ticket.

---

### Accomplishments that we're proud of

- Unified **6 Forge UI/AI/Graph modules** (`jira:projectPage`, `jira:issuePanel`, `confluence:spacePage`, `rovo:agent`, `rovo:mcp`, `graph:connector`) in one clean, lint-ready `manifest.yml`.
- Built a **real, protocol-verified MCP Server** (`@modelcontextprotocol/sdk`) paired with a production `SKILL.md` tested end-to-end over `InMemoryTransport`.
- Delivered an enterprise-grade visual cockpit with **three regulated industry presets** (`ISO 26262`, `FDA 21 CFR Part 11`, `PCI-DSS v4.0`), 100% automated E2E verification, and zero console/page errors.

---

### What we learned

- Combining **Teamwork Graph structure** with **deterministic compliance scoring** turns vague "AI summaries" into auditable engineering gates that safety officers actually trust.
- Exposing the exact same release-readiness tools simultaneously via **Rovo Agent Actions** (for release managers in Jira/Confluence) and **Atlassian MCP + `SKILL.md`** (for developers in Claude Code/Cursor) closes the loop between coding and regulatory governance.

---

### What's next for BlastRadius

- Live webhook ingestion for Bitbucket Pipelines, GitHub Actions, and HIL hardware test rigs to stream real-time test-matrix pass rates directly into the Teamwork Graph Connector.
- Cryptographic X.509 / KMS attestation signatures on Confluence Readiness Certificates for direct export into FDA Design History File (DHF) and ISO 26262 safety-case audit binders.
- Custom compliance policy YAML editor allowing enterprise QA teams to author organization-specific weighted rulesets.

---

## 3. Media & Verification Assets (Relative Paths)

- **Devpost Cover Thumbnail (`1280×800`)**: `submission/devpost_cover_1280x800.png`
- **Subtitled HD Demo Video (`1280×720`, ~82s, `<110s`)**: `submission/blastradius_demo.webm`
- **4 HD Product Screenshots (`1280×800 @2x`)**:
  1. `screenshots/01_cockpit_nogo_starmap.png` — Automotive ISO 26262 `38/100 NO-GO` Mission Control, pulsing Blast-Radius StarMap & Confluence Spec Drift Diff
  2. `screenshots/02_rovo_remediated_go_cert.png` — Post-Rovo Autonomous Remediation (`3 linked Jira subtasks`) & SHA-256 Signed Confluence Readiness Certificate (`94/100 GO FOR LAUNCH`)
  3. `screenshots/03_jira_issue_glance_and_medtech.png` — MedTech FDA 21 CFR Part 11 preset inside embedded `jira:issuePanel` Glance view
  4. `screenshots/04_live_mcp_and_teamwork_graph.png` — Live Atlassian MCP JSON-RPC 2.0 tool runner + Teamwork Graph SPO Triples & active Forge modules

---

## 4. Judge Evaluation & AI Transparency

- **Testing Without Credentials (Local Interactive Sandbox)**:
  ```bash
  npm install
  npm run dev:local
  # Open http://localhost:5180 — click nodes, run Rovo Remediation, issue Readiness Cert, and test Live MCP tools
  ```
- **Automated Verification Suite**:
  ```bash
  npm run test:types        # Strict TypeScript verification
  npm run test:unit         # 3 industry scenarios + live @modelcontextprotocol/sdk InMemoryTransport test
  npm run validate:manifest # 14-point Forge manifest & compliance audit
  npm run build             # Production Custom UI bundle -> dist/frontend
  ```
- **AI Transparency Disclosure**:
  - AI coding assistants were used to accelerate TypeScript scaffolding, Tailwind styling, test generation, and documentation review. All Forge manifest architecture, Teamwork Graph risk-scoring logic, MCP server contracts, and end-to-end Playwright verification were designed, audited, and validated by the author.

---

## 5. Owner 5-Minute Live Cloud Launch & Dual App-ID Checklist

> Follow these exact steps before final Devpost submission to attach both an unlocked **Judge Sharing Installation Link (`App-A`)** and a **Free Marketplace Review Ticket (`App-B`)**:

1. **Provision Free Atlassian Cloud Developer Site** (2 min):
   - Sign in at `https://developer.atlassian.com` and create a free Forge Developer Site with **Jira** and **Confluence** enabled (Rovo features enabled on the site).
2. **Deploy `App-A` for Judge Sharing Link** (2 min):
   - Double-click `scripts/deploy_after_login.bat` → choose **`[1]`** (`Deploy App-A`).
   - Complete `npx forge login`, confirm `y` on first-time `npx forge register`, and install onto your Developer Site.
   - Open `https://developer.atlassian.com/console/myapps/` → select **BlastRadius (App-A)** → **Distribution** → **Edit** → enable **Sharing** → copy the **Installation Link** into Devpost!
   - **CRITICAL**: **NEVER** submit `App-A` to Atlassian Marketplace (doing so locks its Sharing Link).
3. **Register & Deploy `App-B` for Bonus Prize #4 — Best Marketplace Published App** (1 min):
   - Run `scripts/deploy_after_login.bat` again → choose **`[2]`** (`Register & Deploy App-B`).
   - The script automatically backs up `manifest.yml` (`manifest.appA.bak.yml`), mints a fresh `App-B` ID, deploys `App-B` to production, saves `manifest.appB.bak.yml`, and restores `App-A`.
   - In Atlassian Marketplace Partner Portal, submit **`App-B`** as a **Free** app and paste the resulting **Marketplace Review Ticket ID** (or live listing URL) into your Devpost Bonus Prize #4 field.
4. **Upload Media to Devpost**:
   - Upload `submission/devpost_cover_1280x800.png` as the thumbnail, all 4 PNGs in `screenshots/` as the gallery, and upload `submission/blastradius_demo.webm` (YouTube/Vimeo unlisted or direct upload) as the `<2 min` demo video.
