---
name: blastradius-release-guard
description: Audit regulated software releases across Jira, Confluence, and historic P1 incidents using BlastRadius MCP tools. Use before approving a release candidate, checking Confluence compliance spec drift, creating Jira remediation blockers, or issuing a Go/No-Go Release Readiness Certificate.
---

# BlastRadius Release Confidence Skill (MCP)

Use the **BlastRadius MCP Server** (`src/mcp/server.ts` locally or `rovo:mcp` inside Atlassian Rovo Studio) to evaluate release readiness before merging or deploying safety-critical changes.

## Local MCP Server Startup (stdio)

```bash
npm install
npm run mcp:start
```

Configure in Claude Code, Cursor, or any MCP-compatible host:

```json
{
  "mcpServers": {
    "blastradius": {
      "command": "node",
      "args": [
        "--experimental-strip-types",
        "--no-warnings=ExperimentalWarning",
        "src/mcp/server.ts"
      ]
    }
  }
}
```

## Available MCP Tools

1. **`scan_blast_radius`**
   - **Inputs**: `{ "scenarioId": "auto_ecu" | "medtech_pump" | "fintech_ledger" }`
   - **Returns**: `0–100` Release Confidence Score, `GO / CONDITIONAL / NO-GO` verdict, affected Jira issues, Confluence spec-drift nodes, historic P1 incident matches, and Teamwork Graph dependency edges.
2. **`detect_spec_drift`**
   - **Inputs**: `{ "scenarioId": "auto_ecu" | "medtech_pump" | "fintech_ledger" }`
   - **Returns**: Line-by-line regulatory clause diffs comparing the proposed code/release payload against linked Confluence specifications (ISO 26262, FDA 21 CFR Part 11, PCI-DSS v4.0).
3. **`create_remediation_subtasks`**
   - **Inputs**: `{ "scenarioId": "...", "parentIssueKey": "ECU-401" }`
   - **Returns**: Newly created Jira remediation blocker tickets and updated post-mitigation confidence score.
4. **`issue_release_certificate`**
   - **Inputs**: `{ "scenarioId": "...", "approver": "Lead Safety QA" }`
   - **Returns**: Auditable Confluence Go/No-Go Release Readiness Certificate with deterministic SHA-256 compliance digest.

## Recommended Agent Workflow

1. Call `scan_blast_radius` first to inspect risk topology.
2. If confidence `< 85` or `specDriftCount > 0`, call `detect_spec_drift` and present exact clause diffs.
3. Call `create_remediation_subtasks` to remediate blocking gaps and sync documentation.
4. Re-check confidence (`>= 85`) and call `issue_release_certificate` to record the audit trail in Confluence.
