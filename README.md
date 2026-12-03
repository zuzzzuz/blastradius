# BlastRadius

**Regulated Release Confidence & Context Graph Copilot for Jira, Confluence, Rovo & Atlassian MCP**

> Built for **Atlassian Codegeist 2026** — targeting **Apps for Specialized Industries** (Primary Track) alongside all four Forge Bonus Prizes (**Best Agents**, **Best App with Atlassian MCP**, **Best Teamwork Graph App**, and **Best Marketplace Published App**).

---

## Why BlastRadius?

In safety-critical and regulated engineering—**Automotive ISO 26262 (ASIL-D)**, **MedTech FDA 21 CFR Part 11**, and **FinTech PCI-DSS v4.0**—a single missed requirement clause in Confluence, an unlinked Jira verification ticket, or an outdated QA sign-off can halt a release for weeks or fail an external compliance audit.

**BlastRadius** fuses Jira release blockers, Confluence specification clauses, and external HIL/QA verification telemetry into a live **Teamwork Context Graph** inside Atlassian Forge. It calculates an auditable **0–100 Release Confidence Score**, pinpoints exact clause-level **Spec Drift**, triggers autonomous **Rovo Agent** remediation to generate missing Jira compliance subtasks in one click, and issues a cryptographically hashed **Confluence Release Readiness Certificate**.

---

## Architecture & Codegeist 2026 Prize Coverage

All Forge modules are declared in a single production-grade [`manifest.yml`](./manifest.yml) on `nodejs24.x`:

| Track / Bonus Prize | Forge Module / Implementation | Key Files |
|---|---|---|
| **Apps for Specialized Industries** (Primary) | `jira:projectPage`, `jira:issuePanel`, `confluence:spacePage` + 3 one-click regulated industry presets (`auto_ecu`, `medtech_pump`, `fintech_ledger`) | `manifest.yml`, `src/shared/blastGraphEngine.ts`, `src/frontend/components/App.tsx` |
| **Best Agents** (Bonus #1) | `rovo:agent` (`blastradius-release-auditor`) wired to 4 executable `action` verbs (`scan-blast-radius`, `detect-spec-drift`, `create-remediation-subtasks`, `issue-release-certificate`) | `manifest.yml`, `src/backend/index.ts` |
| **Best App with Atlassian MCP** (Bonus #2) | `rovo:mcp` + `app.rovo` discovery metadata + real runnable `@modelcontextprotocol/sdk` STDIO MCP Server + root `SKILL.md` for Claude Code / Cursor / Antigravity | `src/mcp/server.ts`, `SKILL.md`, `manifest.yml` |
| **Best Teamwork Graph App** (Bonus #3) | `graph:connector` (`blastradius-compliance-graph`) + directed graph engine computing multi-hop blast radius, weighted risk deductions, and SPO/RDF triples | `src/shared/blastGraphEngine.ts`, `src/backend/index.ts` |
| **Best Marketplace Published App** (Bonus #4) | Dual App-ID zero-lockout deployment script preserving Judge Sharing Link (`App-A`) while submitting a free Marketplace listing (`App-B`) | `scripts/deploy_after_login.bat`, `submission/DEVPOST_SUBMISSION.md` |

---

## Three Built-In Regulated Industry Scenarios

Click any industry switcher pill in the top header (or hit **`⚡ Seed Demo`**) to inspect real-world release readiness workflows:

1. **🏎️ Automotive ECU (`ISO 26262 ASIL-D`)** — *Brake Torque Arbitrator v4.2 Firmware Hotfix*: Starts at **38/100 NO-GO** due to an undocumented `4.0ms → 2.5ms` CAN-FD arbitration spec drift in `CONF-26262`, an open HIL regression blocker (`ECU-418`), and a 91% match to historic P1 `INC-P1-409`; Rovo autonomous remediation + readiness certification elevates release confidence to **94/100 GO FOR LAUNCH**.
2. **🩺 MedTech Infusion Pump (`FDA 21 CFR Part 11 / IEC 62304`)** — *Bolus Micro-Flow PID Controller v3.8*: Catches DHF hazard-table occlusion debounce drift (`1.8s → 1.2s` in `CONF-DHF-11`), open air-in-line co-simulation blocker (`MED-219`), and an 88% CAPA match (`INC-P1-712`) (`41/100 NO-GO` → **96/100 GO FOR LAUNCH**).
3. **💳 FinTech Settlement Ledger (`PCI-DSS v4.0 / SOC2`)** — *Idempotent Ledger Lock-Order Patch v7.1*: Flags missing dual-fence batch drain runbook (`CONF-PCI-40`), midnight FX replay blocker (`REC-310`), and a 94% deadlock fingerprint match (`INC-P1-884`) (`34/100 NO-GO` → **95/100 GO FOR LAUNCH**).

---

## Quick Start (Zero-Account Local Interactive Sandbox)

BlastRadius automatically detects whether it is running inside Atlassian Forge (`@forge/bridge`) or in standalone local sandbox mode (`viteApiPlugin` with JSON state persistence in `.local-data/`):

```bash
npm install
npm run dev:local
```

Open **`http://localhost:5180`** in your browser:
- Switch across **Project Cockpit**, **Jira Issue Glance**, and **Live MCP & Graph** views.
- Click nodes in the interactive HTML5 Canvas **Blast-Radius StarMap** to inspect clause-level **Confluence Spec Drift** diffs.
- Click **`🤖 Run Rovo Autonomous Remediation`** to generate 3 linked Jira compliance subtasks and recalculate the graph score in real time.
- Click **`📜 Issue Confluence Readiness Cert`** to generate a signed, SHA-256-fingerprinted audit certificate.

---

## Running the Real MCP Server (Claude Code / Cursor / Antigravity)

Start the live STDIO MCP server built with `@modelcontextprotocol/sdk`:

```bash
npm run mcp:start
```

Configure in any MCP-compatible host (see [`SKILL.md`](./SKILL.md) for full tool schemas and prompts):

```json
{
  "mcpServers": {
    "blastradius": {
      "command": "npm",
      "args": ["run", "--silent", "mcp:start"]
    }
  }
}
```

Exposed MCP tools:
- `scan_blast_radius` — Evaluate 0–100 Release Confidence Score, blockers, and graph topology.
- `detect_spec_drift` — Extract line-by-line Confluence specification clause diffs against Jira tickets.
- `create_remediation_subtasks` — Autonomously generate linked Jira verification/compliance subtasks.
- `issue_release_certificate` — Issue a cryptographically hashed Confluence Release Readiness Certificate.

---

## Verification & Quality Gates

```bash
# 1. Strict TypeScript check
npm run test:types

# 2. Unit tests (all 3 regulated scenarios + live MCP Server over InMemoryTransport)
npm run test:unit

# 3. Offline Forge manifest & compliance audit (zero all-caps branding, zero secrets, zero local paths)
npm run validate:manifest

# 4. Production Custom UI build (outputs relative assets into dist/frontend)
npm run build
```

---

## Deploying to Atlassian Cloud Forge (Dual App-ID Zero-Lockout)

Run `scripts/deploy_after_login.bat` on Windows (or execute the equivalent `npx forge` commands):
1. **Mode `[1]` (App-A)**: Registers & deploys App-A for your Atlassian Cloud Developer Site and enables **Sharing** so Codegeist judges can install via the Sharing Link.
2. **Mode `[2]` (App-B)**: Automatically backs up `manifest.yml`, mints an isolated second App ID, deploys to production for a **Free Marketplace Listing** (Bonus Prize #4), and restores App-A so the judge Sharing Link is never locked.

---

## Project Layout

```text
├── manifest.yml                      # Unified Forge manifest (Jira, Confluence, Rovo Agent, MCP, Teamwork Graph)
├── SKILL.md                          # Agent Skill definition for MCP hosts (Claude Code, Cursor, Antigravity)
├── LICENSE                           # MIT License
├── src/
│   ├── shared/
│   │   ├── types.ts                  # Shared TypeScript contracts across Forge, Frontend & MCP
│   │   └── blastGraphEngine.ts       # Context Graph scoring engine, 3 industry presets & SHA-256 certificate builder
│   ├── backend/
│   │   └── index.ts                  # @forge/resolver + @forge/api (requestJira, requestConfluence, requestTeamworkGraph)
│   ├── mcp/
│   │   └── server.ts                 # Real @modelcontextprotocol/sdk STDIO MCP Server (4 tools)
│   ├── local/
│   │   └── viteApiPlugin.ts          # Local stateful HTTP API bridge for zero-account evaluation
│   └── frontend/
│       ├── index.html                # Custom UI entry
│       ├── index.css                 # Commercial dark SaaS theme (Tailwind CSS v4)
│       ├── platform/clientBridge.ts  # Dual-mode @forge/bridge + local HTTP adapter
│       └── components/
│           ├── App.tsx               # Project Cockpit, Jira Issue Glance, Live MCP & Graph + Cover Mode
│           ├── ConfidenceGauge.tsx   # Animated SVG 0-100 Confidence Score gauge
│           └── BlastStarMap.tsx      # Interactive SVG Blast-Radius Context Graph visualizer
├── scripts/
│   ├── validate_manifest.mjs         # Automated offline manifest & branding compliance auditor
│   └── deploy_after_login.bat        # Dual App-ID Zero-Lockout Forge deployment assistant
├── tests/
│   ├── unit/blastradius.test.ts      # Scenario engine + live InMemoryTransport MCP protocol tests
│   └── e2e/verify_and_record.py      # Playwright headless E2E verifier + HD screenshot & demo video recorder
├── screenshots/                      # 4 HD product screenshots (1280x800 @2x)
└── submission/                       # Devpost submission copy, 1280x800 cover & subtitled demo video
```

---

## License

Released under the [MIT License](./LICENSE).
