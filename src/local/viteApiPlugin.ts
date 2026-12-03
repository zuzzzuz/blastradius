import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import {
  applyCreateRemediationSubtasks,
  applyIssueCertificate,
  computeBlastReport,
  createInitialRuntimeState,
  getScenarioPreset,
  getSpecDriftDetails,
  listScenarios,
} from '../shared/blastGraphEngine.ts';
import type { ScenarioId, ScenarioRuntimeState } from '../shared/types.ts';

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      try {
        const txt = Buffer.concat(chunks).toString('utf8');
        resolve(txt ? (JSON.parse(txt) as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

class LocalFileStateStore {
  private filePath: string;
  private states: Record<string, ScenarioRuntimeState>;

  constructor(filePath: string) {
    this.filePath = filePath;
    this.states = this.load();
  }

  private load(): Record<string, ScenarioRuntimeState> {
    try {
      if (fs.existsSync(this.filePath)) {
        return JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as Record<
          string,
          ScenarioRuntimeState
        >;
      }
    } catch {
      // start fresh
    }
    return {};
  }

  private save(): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(this.filePath, JSON.stringify(this.states, null, 2), 'utf8');
  }

  getState(scenarioId?: string): ScenarioRuntimeState {
    const preset = getScenarioPreset(scenarioId);
    const existing = this.states[preset.id];
    if (existing) return existing;
    const fresh = createInitialRuntimeState(preset.id);
    this.states[preset.id] = fresh;
    this.save();
    return fresh;
  }

  setState(state: ScenarioRuntimeState): void {
    this.states[state.scenarioId] = state;
    this.save();
  }

  resetScenario(scenarioId?: string): ScenarioRuntimeState {
    const preset = getScenarioPreset(scenarioId);
    const fresh = createInitialRuntimeState(preset.id);
    this.states[preset.id] = fresh;
    this.save();
    return fresh;
  }

  resetAll(): void {
    this.states = {};
    this.save();
  }
}

export function localBlastRadiusApiPlugin(projectRoot: string): Plugin {
  const store = new LocalFileStateStore(
    path.join(projectRoot, '.local-data', 'blastradius_store.json')
  );

  return {
    name: 'blastradius-local-api',
    configureServer(server) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        if (!req.url || !req.url.startsWith('/api/')) {
          next();
          return;
        }
        const url = new URL(req.url, 'http://localhost:5180');
        const pathname = url.pathname;
        const sendJson = (status: number, body: unknown) => {
          res.statusCode = status;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(body));
        };

        try {
          if (pathname === '/api/state' && req.method === 'GET') {
            const scenarioId = url.searchParams.get('scenarioId') ?? 'auto_ecu';
            const state = store.getState(scenarioId);
            return sendJson(200, {
              report: computeBlastReport(state),
              scenarios: listScenarios().map((s) => ({
                id: s.id,
                badge: s.badge,
                industry: s.industry,
                standard: s.standard,
                releaseKey: s.releaseKey,
              })),
              runtimeMode: 'local-sandbox',
              cloud: { connected: false, jiraProjectCount: 3, teamworkGraphActive: true },
            });
          }

          const body = await readJsonBody(req);
          const scenarioId = (
            typeof body['scenarioId'] === 'string' ? body['scenarioId'] : 'auto_ecu'
          ) as ScenarioId;

          if (pathname === '/api/seed' && req.method === 'POST') {
            const fresh = store.resetScenario(scenarioId);
            return sendJson(200, { ok: true, report: computeBlastReport(fresh) });
          }

          if (pathname === '/api/remediate' && req.method === 'POST') {
            const current = store.getState(scenarioId);
            const parent =
              typeof body['parentIssueKey'] === 'string' ? body['parentIssueKey'] : undefined;
            const out = applyCreateRemediationSubtasks(current, parent, 'Rovo Release Auditor');
            store.setState(out.nextState);
            return sendJson(200, { ok: true, created: out.created, report: out.report });
          }

          if (pathname === '/api/certificate' && req.method === 'POST') {
            const current = store.getState(scenarioId);
            const approver =
              typeof body['approver'] === 'string' ? body['approver'] : 'Rovo Release Auditor';
            const out = applyIssueCertificate(current, approver, 'Rovo Release Auditor');
            store.setState(out.nextState);
            return sendJson(200, {
              ok: true,
              certificate: out.certificate,
              publishedLive: false,
              report: out.report,
            });
          }

          if (pathname === '/api/mcp/invoke' && req.method === 'POST') {
            const toolName = String(body['tool'] ?? 'scan_blast_radius');
            const current = store.getState(scenarioId);
            const rpcId = `mcp-${Date.now().toString(36)}`;
            let result: unknown;

            if (toolName === 'detect_spec_drift') {
              result = getSpecDriftDetails(current);
            } else if (toolName === 'create_remediation_subtasks') {
              const out = applyCreateRemediationSubtasks(
                current,
                typeof body['parentIssueKey'] === 'string' ? body['parentIssueKey'] : undefined,
                'Atlassian MCP Tool'
              );
              store.setState(out.nextState);
              result = {
                createdSubtasks: out.created,
                confidenceScore: out.report.confidenceScore,
                verdict: out.report.verdict,
              };
            } else if (toolName === 'issue_release_certificate') {
              const out = applyIssueCertificate(
                current,
                typeof body['approver'] === 'string' ? body['approver'] : 'Atlassian MCP Agent',
                'Atlassian MCP Tool'
              );
              store.setState(out.nextState);
              result = {
                certificate: out.certificate,
                confidenceScore: out.report.confidenceScore,
                verdict: out.report.verdict,
              };
            } else {
              const r = computeBlastReport(current);
              result = {
                releaseKey: r.scenario.releaseKey,
                standard: r.scenario.standard,
                confidenceScore: r.confidenceScore,
                verdict: r.verdict,
                criticalCount: r.criticalCount,
                specDriftCount: r.specDriftCount,
                teamworkGraphTriples: r.teamworkGraphTriples,
              };
            }

            return sendJson(200, {
              jsonrpc: '2.0',
              id: rpcId,
              tool: toolName,
              result,
              report: computeBlastReport(store.getState(scenarioId)),
            });
          }

          if (pathname === '/api/reset-all' && req.method === 'POST') {
            store.resetAll();
            return sendJson(200, { ok: true });
          }

          return sendJson(404, { ok: false, error: `Unknown endpoint ${pathname}` });
        } catch (err) {
          return sendJson(500, {
            ok: false,
            error: err instanceof Error ? err.message : 'Local API error',
          });
        }
      });
    },
  };
}
