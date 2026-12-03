import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import {
  applyCreateRemediationSubtasks,
  applyIssueCertificate,
  computeBlastReport,
  createInitialRuntimeState,
  getScenarioPreset,
  getSpecDriftDetails,
} from '../shared/blastGraphEngine.ts';
import type { ScenarioId, ScenarioRuntimeState } from '../shared/types.ts';

export type McpStateStore = {
  getState(scenarioId?: string): ScenarioRuntimeState;
  saveState(state: ScenarioRuntimeState): void;
};

export function createInMemoryMcpStore(): McpStateStore {
  const map = new Map<ScenarioId, ScenarioRuntimeState>();
  return {
    getState(scenarioId?: string) {
      const preset = getScenarioPreset(scenarioId);
      const found = map.get(preset.id);
      if (found) return found;
      const fresh = createInitialRuntimeState(preset.id);
      map.set(preset.id, fresh);
      return fresh;
    },
    saveState(state: ScenarioRuntimeState) {
      map.set(state.scenarioId, state);
    },
  };
}

export function createBlastRadiusMcpServer(store: McpStateStore = createInMemoryMcpStore()): McpServer {
  const server = new McpServer({
    name: 'blastradius-mcp-server',
    version: '1.0.0',
  });

  server.registerTool(
    'scan_blast_radius',
    {
      title: 'Scan Release Blast Radius',
      description:
        'Traverses cross-project Jira dependencies, Confluence regulatory specs, and historic P1 incidents to compute a 0-100 Release Confidence Score.',
      inputSchema: {
        scenarioId: z
          .enum(['auto_ecu', 'medtech_pump', 'fintech_ledger'])
          .optional()
          .describe('Regulated release scenario key (auto_ecu, medtech_pump, fintech_ledger)'),
      },
    },
    async ({ scenarioId }) => {
      const state = store.getState(scenarioId);
      const report = computeBlastReport(state);
      const payload = {
        releaseKey: report.scenario.releaseKey,
        industry: report.scenario.industry,
        standard: report.scenario.standard,
        confidenceScore: report.confidenceScore,
        verdict: report.verdict,
        criticalCount: report.criticalCount,
        specDriftCount: report.specDriftCount,
        historicP1Matches: report.historicP1Matches,
        blockers: report.effectiveNodes
          .filter((n) => n.kind !== 'release')
          .map((n) => ({
            key: n.key,
            title: n.title,
            kind: n.kind,
            severity: n.currentSeverity,
            status: n.currentStatus,
          })),
        teamworkGraphTriples: report.teamworkGraphTriples,
      };
      return {
        content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
      };
    }
  );

  server.registerTool(
    'detect_spec_drift',
    {
      title: 'Detect Confluence Spec Drift',
      description:
        'Returns clause-level diffs comparing the active release payload against linked Confluence compliance & architecture specifications.',
      inputSchema: {
        scenarioId: z.enum(['auto_ecu', 'medtech_pump', 'fintech_ledger']).optional(),
      },
    },
    async ({ scenarioId }) => {
      const state = store.getState(scenarioId);
      const drift = getSpecDriftDetails(state);
      return {
        content: [{ type: 'text', text: JSON.stringify(drift, null, 2) }],
      };
    }
  );

  server.registerTool(
    'create_remediation_subtasks',
    {
      title: 'Create Jira Remediation Subtasks',
      description:
        'Autonomously opens blocking Jira remediation subtasks linked to the parent release issue and updates the blast-radius score.',
      inputSchema: {
        scenarioId: z.enum(['auto_ecu', 'medtech_pump', 'fintech_ledger']).optional(),
        parentIssueKey: z.string().optional(),
      },
    },
    async ({ scenarioId, parentIssueKey }) => {
      const current = store.getState(scenarioId);
      const { nextState, created, report } = applyCreateRemediationSubtasks(
        current,
        parentIssueKey,
        'Atlassian MCP Tool'
      );
      store.saveState(nextState);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                createdSubtasks: created,
                confidenceScore: report.confidenceScore,
                verdict: report.verdict,
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  server.registerTool(
    'issue_release_certificate',
    {
      title: 'Issue Confluence Readiness Certificate',
      description:
        'Generates a signed Go/No-Go Release Readiness Certificate with deterministic SHA-256 audit digest for Confluence.',
      inputSchema: {
        scenarioId: z.enum(['auto_ecu', 'medtech_pump', 'fintech_ledger']).optional(),
        approver: z.string().optional(),
      },
    },
    async ({ scenarioId, approver }) => {
      const current = store.getState(scenarioId);
      const { nextState, certificate, report } = applyIssueCertificate(
        current,
        approver ?? 'MCP Compliance Agent',
        'Atlassian MCP Tool'
      );
      store.saveState(nextState);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                certificate,
                confidenceScore: report.confidenceScore,
                verdict: report.verdict,
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  return server;
}

const isEntrypoint =
  process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].toLowerCase();

if (isEntrypoint) {
  const server = createBlastRadiusMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
