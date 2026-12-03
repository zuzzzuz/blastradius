import type {
  ComputedBlastReport,
  CreatedJiraSubtask,
  ReadinessCertificate,
  ScenarioId,
} from '../../shared/types.ts';

export const IS_LOCAL_PREVIEW = import.meta.env.VITE_LOCAL_PREVIEW === '1';

async function forgeInvoke<T>(fnKey: string, payload: Record<string, unknown>): Promise<T> {
  const { invoke } = await import('@forge/bridge');
  return (await invoke(fnKey, payload)) as T;
}

export type ScenarioSummary = {
  id: ScenarioId;
  badge: string;
  industry: string;
  standard: string;
  releaseKey: string;
};

export type CockpitStatePayload = {
  report: ComputedBlastReport;
  scenarios: ScenarioSummary[];
  runtimeMode: 'local-sandbox' | 'forge-cloud';
  cloud: {
    connected: boolean;
    jiraProjectCount: number;
    teamworkGraphActive: boolean;
  };
};

export type McpInvokePayload = {
  jsonrpc: '2.0';
  id: string;
  tool: string;
  result: unknown;
  report: ComputedBlastReport;
};

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data;
}

export async function fetchCockpitState(scenarioId: ScenarioId): Promise<CockpitStatePayload> {
  if (IS_LOCAL_PREVIEW) {
    const res = await fetch(`/api/state?scenarioId=${encodeURIComponent(scenarioId)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as CockpitStatePayload;
  }
  return forgeInvoke<CockpitStatePayload>('getCockpitState', { scenarioId });
}

export async function seedScenario(scenarioId: ScenarioId): Promise<{ ok: boolean; report: ComputedBlastReport }> {
  if (IS_LOCAL_PREVIEW) {
    return postJson('/api/seed', { scenarioId });
  }
  return forgeInvoke<{ ok: boolean; report: ComputedBlastReport }>('seedDemoScenario', { scenarioId });
}

export async function runRovoRemediation(
  scenarioId: ScenarioId,
  parentIssueKey?: string
): Promise<{ ok: boolean; created: CreatedJiraSubtask[]; report: ComputedBlastReport }> {
  if (IS_LOCAL_PREVIEW) {
    return postJson('/api/remediate', { scenarioId, parentIssueKey });
  }
  return forgeInvoke<{ ok: boolean; created: CreatedJiraSubtask[]; report: ComputedBlastReport }>(
    'runRemediation',
    { scenarioId, parentIssueKey }
  );
}

export async function issueReadinessCertificate(
  scenarioId: ScenarioId,
  approver = 'Principal Safety QA'
): Promise<{
  ok: boolean;
  certificate: ReadinessCertificate;
  publishedLive: boolean;
  report: ComputedBlastReport;
}> {
  if (IS_LOCAL_PREVIEW) {
    return postJson('/api/certificate', { scenarioId, approver });
  }
  return forgeInvoke<{
    ok: boolean;
    certificate: ReadinessCertificate;
    publishedLive: boolean;
    report: ComputedBlastReport;
  }>('issueCertificate', { scenarioId, approver });
}

export async function invokeMcpTool(
  scenarioId: ScenarioId,
  tool: string,
  extra?: Record<string, unknown>
): Promise<McpInvokePayload> {
  if (IS_LOCAL_PREVIEW) {
    return postJson('/api/mcp/invoke', { scenarioId, tool, ...extra });
  }
  // In Forge runtime, route through equivalent resolver & return formatted MCP envelope
  if (tool === 'create_remediation_subtasks') {
    const out = await runRovoRemediation(scenarioId);
    return {
      jsonrpc: '2.0',
      id: `forge-${Date.now().toString(36)}`,
      tool,
      result: { createdSubtasks: out.created, confidenceScore: out.report.confidenceScore },
      report: out.report,
    };
  }
  if (tool === 'issue_release_certificate') {
    const out = await issueReadinessCertificate(scenarioId);
    return {
      jsonrpc: '2.0',
      id: `forge-${Date.now().toString(36)}`,
      tool,
      result: { certificate: out.certificate, confidenceScore: out.report.confidenceScore },
      report: out.report,
    };
  }
  const st = await fetchCockpitState(scenarioId);
  return {
    jsonrpc: '2.0',
    id: `forge-${Date.now().toString(36)}`,
    tool,
    result: {
      releaseKey: st.report.scenario.releaseKey,
      confidenceScore: st.report.confidenceScore,
      verdict: st.report.verdict,
      teamworkGraphTriples: st.report.teamworkGraphTriples,
    },
    report: st.report,
  };
}
