import api, { route } from '@forge/api';
import Resolver from '@forge/resolver';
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

// Runtime state store scoped per Forge container execution (synced with Jira/Confluence APIs when live)
const scenarioStates = new Map<ScenarioId, ScenarioRuntimeState>();

function getOrCreateState(scenarioId?: string): ScenarioRuntimeState {
  const preset = getScenarioPreset(scenarioId);
  const existing = scenarioStates.get(preset.id);
  if (existing) return existing;
  const fresh = createInitialRuntimeState(preset.id);
  scenarioStates.set(preset.id, fresh);
  return fresh;
}

/**
 * Best-effort live Atlassian Cloud enrichment when running inside an installed Jira/Confluence site.
 * Gracefully preserves seeded regulated scenario state on brand-new empty developer sites.
 */
async function probeAtlassianCloudContext(): Promise<{
  connected: boolean;
  jiraProjectCount: number;
  teamworkGraphActive: boolean;
}> {
  try {
    const res = await api.asApp().requestJira(route`/rest/api/3/project/search?maxResults=5`, {
      headers: { Accept: 'application/json' },
    });
    const ok = res.ok;
    const data = ok ? ((await res.json()) as { values?: unknown[] }) : {};
    return {
      connected: ok,
      jiraProjectCount: Array.isArray(data.values) ? data.values.length : 0,
      teamworkGraphActive:
        typeof api.asUser().requestTeamworkGraph === 'function' ||
        typeof api.asApp().requestGraph === 'function',
    };
  } catch {
    return { connected: false, jiraProjectCount: 0, teamworkGraphActive: false };
  }
}

async function tryPublishConfluenceCertificate(title: string, bodySummary: string): Promise<boolean> {
  try {
    const spacesRes = await api.asApp().requestConfluence(route`/wiki/api/v2/spaces?limit=1`, {
      headers: { Accept: 'application/json' },
    });
    if (!spacesRes.ok) return false;
    const spacesData = (await spacesRes.json()) as { results?: Array<{ id?: string }> };
    const spaceId = spacesData.results?.[0]?.id;
    if (!spaceId) return false;

    const createRes = await api.asApp().requestConfluence(route`/wiki/api/v2/pages`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        spaceId,
        status: 'current',
        title,
        body: {
          representation: 'storage',
          value: `<p>${bodySummary}</p>`,
        },
      }),
    });
    return createRes.ok;
  } catch {
    return false;
  }
}

const resolver = new Resolver();

resolver.define('getCockpitState', async ({ payload }) => {
  const scenarioId = typeof payload?.['scenarioId'] === 'string' ? payload['scenarioId'] : 'auto_ecu';
  const state = getOrCreateState(scenarioId);
  const report = computeBlastReport(state);
  const cloud = await probeAtlassianCloudContext();
  return {
    report,
    scenarios: listScenarios().map((s) => ({
      id: s.id,
      badge: s.badge,
      industry: s.industry,
      standard: s.standard,
      releaseKey: s.releaseKey,
    })),
    runtimeMode: 'forge-cloud',
    cloud,
  };
});

resolver.define('seedDemoScenario', async ({ payload }) => {
  const scenarioId = typeof payload?.['scenarioId'] === 'string' ? payload['scenarioId'] : 'auto_ecu';
  const preset = getScenarioPreset(scenarioId);
  const fresh = createInitialRuntimeState(preset.id);
  scenarioStates.set(preset.id, fresh);
  return { ok: true, report: computeBlastReport(fresh) };
});

resolver.define('runRemediation', async ({ payload }) => {
  const scenarioId = typeof payload?.['scenarioId'] === 'string' ? payload['scenarioId'] : 'auto_ecu';
  const parentIssueKey =
    typeof payload?.['parentIssueKey'] === 'string' ? payload['parentIssueKey'] : undefined;
  const current = getOrCreateState(scenarioId);
  const { nextState, created, report } = applyCreateRemediationSubtasks(
    current,
    parentIssueKey,
    'Rovo Release Auditor'
  );
  scenarioStates.set(nextState.scenarioId, nextState);
  return { ok: true, created, report };
});

resolver.define('issueCertificate', async ({ payload }) => {
  const scenarioId = typeof payload?.['scenarioId'] === 'string' ? payload['scenarioId'] : 'auto_ecu';
  const approver =
    typeof payload?.['approver'] === 'string' ? payload['approver'] : 'Rovo Release Auditor';
  const current = getOrCreateState(scenarioId);
  const { nextState, certificate, report } = applyIssueCertificate(
    current,
    approver,
    'Rovo Release Auditor'
  );
  scenarioStates.set(nextState.scenarioId, nextState);
  const publishedLive = await tryPublishConfluenceCertificate(
    certificate.confluencePageTitle,
    certificate.checksSummary.join(' | ')
  );
  return { ok: true, certificate, publishedLive, report };
});

export const handler = resolver.getDefinitions();

/**
 * Unified handler for all 4 Rovo Agent Actions & rovo:mcp tools declared in manifest.yml
 */
export async function rovoActionHandler(payload: Record<string, unknown>, context?: { moduleKey?: string }) {
  const scenarioId = typeof payload?.['scenarioId'] === 'string' ? payload['scenarioId'] : 'auto_ecu';
  const actionKey =
    (typeof payload?.['actionKey'] === 'string' ? payload['actionKey'] : undefined) ??
    context?.moduleKey ??
    'scan-blast-radius';
  const state = getOrCreateState(scenarioId);

  if (actionKey === 'detect-spec-drift') {
    return getSpecDriftDetails(state);
  }

  if (actionKey === 'create-blocker-subtasks') {
    const parent =
      typeof payload?.['parentIssueKey'] === 'string' ? payload['parentIssueKey'] : undefined;
    const res = applyCreateRemediationSubtasks(state, parent, 'Rovo Release Auditor');
    scenarioStates.set(res.nextState.scenarioId, res.nextState);
    return {
      createdSubtasks: res.created,
      confidenceScore: res.report.confidenceScore,
      verdict: res.report.verdict,
    };
  }

  if (actionKey === 'issue-release-certificate') {
    const approver =
      typeof payload?.['approver'] === 'string' ? payload['approver'] : 'Rovo Release Auditor';
    const res = applyIssueCertificate(state, approver, 'Rovo Release Auditor');
    scenarioStates.set(res.nextState.scenarioId, res.nextState);
    await tryPublishConfluenceCertificate(
      res.certificate.confluencePageTitle,
      res.certificate.checksSummary.join(' | ')
    );
    return {
      certificate: res.certificate,
      confidenceScore: res.report.confidenceScore,
      verdict: res.report.verdict,
    };
  }

  // Default: scan-blast-radius
  const report = computeBlastReport(state);
  return {
    releaseKey: report.scenario.releaseKey,
    standard: report.scenario.standard,
    confidenceScore: report.confidenceScore,
    verdict: report.verdict,
    criticalCount: report.criticalCount,
    specDriftCount: report.specDriftCount,
    historicP1Matches: report.historicP1Matches,
    teamworkGraphTriples: report.teamworkGraphTriples,
  };
}

/**
 * Teamwork Graph Connector handler (manifest.yml -> modules.graph:connector)
 */
export async function graphConnectorHandler(payload?: Record<string, unknown>) {
  const scenarioId = typeof payload?.['scenarioId'] === 'string' ? payload['scenarioId'] : 'auto_ecu';
  const state = getOrCreateState(scenarioId);
  const report = computeBlastReport(state);
  return {
    connector: 'blastradius-compliance-graph',
    releaseKey: report.scenario.releaseKey,
    entities: report.effectiveNodes.map((n) => ({
      id: n.id,
      key: n.key,
      type: n.kind,
      name: n.title,
      severity: n.currentSeverity,
    })),
    relationships: report.teamworkGraphTriples,
  };
}
