import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ComputedBlastReport, ScenarioId } from '../../shared/types.ts';
import {
  computeBlastReport,
  createInitialRuntimeState,
} from '../../shared/blastGraphEngine.ts';
import {
  fetchCockpitState,
  invokeMcpTool,
  issueReadinessCertificate,
  runRovoRemediation,
  seedScenario,
} from '../platform/clientBridge.ts';
import type { McpInvokePayload, ScenarioSummary } from '../platform/clientBridge.ts';
import { BlastStarMap } from './BlastStarMap.tsx';
import { ConfidenceGauge } from './ConfidenceGauge.tsx';

type ViewSurface = 'cockpit' | 'issue_glance' | 'mcp_inspector';

export function App() {
  const isCoverMode = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get('cover') === '1';
    } catch {
      return false;
    }
  }, []);

  const [scenarioId, setScenarioId] = useState<ScenarioId>('auto_ecu');
  const [view, setView] = useState<ViewSurface>('cockpit');
  const [scenarios, setScenarios] = useState<ScenarioSummary[]>([]);
  const [report, setReport] = useState<ComputedBlastReport>(() =>
    computeBlastReport(createInitialRuntimeState('auto_ecu'))
  );
  const [runtimeMode, setRuntimeMode] = useState<'local-sandbox' | 'forge-cloud'>('local-sandbox');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('spec-iso');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [certModalOpen, setCertModalOpen] = useState(false);
  const [mcpLog, setMcpLog] = useState<McpInvokePayload | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const loadScenario = useCallback(async (id: ScenarioId) => {
    try {
      const data = await fetchCockpitState(id);
      setReport(data.report);
      setScenarios(data.scenarios);
      setRuntimeMode(data.runtimeMode);
      const specNode = data.report.effectiveNodes.find((n) => n.kind === 'confluence_spec');
      setSelectedNodeId(specNode?.id ?? data.report.effectiveNodes[0]?.id ?? 'rel-core');
    } catch (err) {
      console.error('Failed to fetch cockpit state:', err);
    }
  }, []);

  useEffect(() => {
    void loadScenario(scenarioId);
  }, [scenarioId, loadScenario]);

  const handleSeedDemo = async () => {
    setBusyAction('seed');
    try {
      const res = await seedScenario(scenarioId);
      setReport(res.report);
      setMcpLog(null);
      const specNode = res.report.effectiveNodes.find((n) => n.kind === 'confluence_spec');
      setSelectedNodeId(specNode?.id ?? 'rel-core');
      showToast(`Seeded fresh ${res.report.scenario.standard} scenario!`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunRovoRemediation = async () => {
    setBusyAction('remediate');
    try {
      const res = await runRovoRemediation(scenarioId, report.scenario.primaryIssueKey);
      setReport(res.report);
      showToast(
        `Rovo created ${res.created.length} Jira remediation subtasks & synced Confluence Spec Drift!`
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleIssueCertificate = async () => {
    setBusyAction('cert');
    try {
      const res = await issueReadinessCertificate(scenarioId, 'Lead Safety & Release QA');
      setReport(res.report);
      setCertModalOpen(true);
      showToast(`Signed ${res.certificate.certificateId} (${res.report.confidenceScore}/100 GO)!`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleMcpRun = async (tool: string) => {
    setBusyAction(tool);
    try {
      const out = await invokeMcpTool(scenarioId, tool, {
        parentIssueKey: report.scenario.primaryIssueKey,
      });
      setMcpLog(out);
      setReport(out.report);
      showToast(`MCP JSON-RPC 2.0 executed: ${tool}`);
    } finally {
      setBusyAction(null);
    }
  };

  // Pure Zero-Toolbar Marketing Cover Mode (1280x800 Devpost Thumbnail!)
  if (isCoverMode) {
    return (
      <div className="relative w-full h-full overflow-hidden bg-[#060a13] flex items-center justify-between px-12 py-10">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 72% 50%, rgba(244,63,94,0.16) 0%, rgba(56,189,248,0.10) 35%, rgba(6,10,19,0) 70%)',
          }}
        />
        <div className="relative z-10 w-[520px] space-y-5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sky-500/15 border border-sky-400/35 text-xs font-extrabold tracking-wider uppercase text-sky-300">
            <span>🛰️</span>
            <span>Apps for Specialized Industries · Codegeist</span>
          </div>

          <h1 className="text-6xl font-black tracking-tight leading-[1.03] text-white">
            Blast<span className="bg-gradient-to-r from-rose-400 via-amber-300 to-emerald-400 bg-clip-text text-transparent">Radius</span>
          </h1>

          <p className="text-lg font-medium leading-snug text-slate-300">
            Regulated Release Confidence & Context Graph Copilot for Jira, Confluence, Rovo & MCP.
          </p>

          <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-900/90 border border-slate-700/80 shadow-xl">
            <div className="px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-center">
              <div className="text-2xl font-black text-rose-400 tabular-nums">38</div>
              <div className="text-[9px] font-extrabold uppercase text-rose-300">NO-GO 🔴</div>
            </div>
            <div className="flex-1 text-center">
              <div className="text-xs font-extrabold text-sky-300">🤖 Rovo Agent + MCP Remediation</div>
              <div className="text-lg font-black text-slate-400">━━━━━━━━━━▶</div>
              <div className="text-[10px] font-semibold text-slate-400">Spec Drift Sync + Jira Blockers + Audit Cert</div>
            </div>
            <div className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-center">
              <div className="text-2xl font-black text-emerald-400 tabular-nums">94</div>
              <div className="text-[9px] font-extrabold uppercase text-emerald-300">GO 🟢</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {[
              '🤖 Rovo Agent + 4 Actions',
              '🔌 Atlassian MCP + SKILL.md',
              '🕸️ Teamwork Graph Connector',
              '🏎️ ISO 26262 · 🩺 FDA · 💳 PCI-DSS',
            ].map((b) => (
              <span
                key={b}
                className="px-3 py-1.5 rounded-xl bg-slate-900/85 border border-slate-700 text-xs font-bold text-slate-200"
              >
                {b}
              </span>
            ))}
          </div>
        </div>

        <div className="relative z-10 w-[620px] h-[590px]">
          <BlastStarMap
            report={report}
            selectedNodeId="spec-iso"
            onSelectNode={() => undefined}
            hideLegend
          />
        </div>
      </div>
    );
  }

  const selectedNode =
    report.effectiveNodes.find((n) => n.id === selectedNodeId) ?? report.effectiveNodes[0]!;

  const shortScenarioBadge = (id: ScenarioId, fallback: string) => {
    if (id === 'auto_ecu') return '🏎️ ISO 26262';
    if (id === 'medtech_pump') return '🩺 FDA Part 11';
    if (id === 'fintech_ledger') return '💳 PCI-DSS v4';
    return fallback;
  };

  return (
    <div className="w-full h-full flex flex-col overflow-hidden bg-[#060a13] text-slate-100">
      {/* Enterprise Mission-Control Single-Row Top Header */}
      <header className="shrink-0 px-3.5 py-2 bg-[#0a1120] border-b border-slate-800/90 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="shrink-0 w-8 h-8 rounded-xl bg-gradient-to-br from-rose-500/20 via-sky-500/20 to-emerald-500/25 border border-sky-400/35 flex items-center justify-center text-base shadow-inner">
            🛰️
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-black tracking-tight text-white">BlastRadius</span>
              <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-[10px] font-extrabold text-sky-300 whitespace-nowrap">
                {report.scenario.standard}
              </span>
              <span className="hidden 2xl:inline px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-bold text-slate-400 whitespace-nowrap">
                {runtimeMode === 'forge-cloud' ? 'Forge Cloud Live' : 'Forge Sandbox'}
              </span>
            </div>
            <div className="text-[10.5px] text-slate-400 truncate max-w-[290px]">
              {report.scenario.releaseKey} · {report.scenario.releaseTitle}
            </div>
          </div>
        </div>

        {/* Industry Scenario Presets */}
        <div className="shrink-0 flex items-center gap-1 bg-slate-900/90 p-1 rounded-xl border border-slate-800">
          {(scenarios.length > 0
            ? scenarios
            : [
                { id: 'auto_ecu' as ScenarioId, badge: '🏎️ Automotive · ISO 26262' },
                { id: 'medtech_pump' as ScenarioId, badge: '🩺 MedTech · FDA 21 CFR Part 11' },
                { id: 'fintech_ledger' as ScenarioId, badge: '💳 FinTech · PCI-DSS v4.0' },
              ]
          ).map((sc) => (
            <button
              key={sc.id}
              type="button"
              title={sc.badge}
              data-testid={`scenario-btn-${sc.id}`}
              onClick={() => setScenarioId(sc.id)}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                scenarioId === sc.id
                  ? 'bg-sky-500 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              {shortScenarioBadge(sc.id, sc.badge)}
            </button>
          ))}
        </div>

        {/* Atlassian Surface View Switcher + 1-Click Seed */}
        <div className="shrink-0 flex items-center gap-1.5">
          <div className="flex items-center bg-slate-900 p-1 rounded-xl border border-slate-800">
            <button
              type="button"
              data-testid="tab-cockpit"
              onClick={() => setView('cockpit')}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition whitespace-nowrap ${
                view === 'cockpit' ? 'bg-slate-100 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              🛰️ Cockpit
            </button>
            <button
              type="button"
              data-testid="tab-issue-glance"
              onClick={() => setView('issue_glance')}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition whitespace-nowrap ${
                view === 'issue_glance' ? 'bg-slate-100 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              📋 Jira Glance
            </button>
            <button
              type="button"
              data-testid="tab-mcp"
              onClick={() => setView('mcp_inspector')}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition whitespace-nowrap ${
                view === 'mcp_inspector' ? 'bg-slate-100 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              🔌 Live MCP
            </button>
          </div>

          <button
            type="button"
            data-testid="seed-demo-btn"
            disabled={busyAction !== null}
            onClick={() => void handleSeedDemo()}
            className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-[11px] font-extrabold cursor-pointer transition whitespace-nowrap"
            title="Hydrate or reset realistic regulated demo scenario (anti-blank-site safeguard)"
          >
            ⚡ Seed Demo
          </button>
        </div>
      </header>

      {/* Main Content Surface */}
      {view === 'cockpit' && (
        <main className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[270px_minmax(0,1fr)_326px] gap-3 p-3 overflow-hidden">
          {/* LEFT RAIL: Gauge + Rovo Autonomous Actions + Live Audit Feed */}
          <aside className="flex flex-col gap-3 min-h-0 overflow-y-auto pr-0.5">
            <ConfidenceGauge report={report} />

            {/* Rovo Autonomous Remediation Control Box */}
            <div className="rounded-2xl bg-[#0c1426]/95 border border-slate-800/90 p-3.5 space-y-2.5 shadow-xl">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-sky-400">
                  🤖 Rovo Release Auditor
                </span>
                <span className="text-[10px] font-bold text-slate-400">4 Forge Actions</span>
              </div>

              <button
                type="button"
                data-testid="rovo-remediate-btn"
                disabled={busyAction !== null}
                onClick={() => void handleRunRovoRemediation()}
                className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 hover:brightness-110 disabled:opacity-50 text-slate-950 text-xs font-black tracking-wide shadow-lg cursor-pointer transition animate-radar-ring"
              >
                {busyAction === 'remediate'
                  ? 'Executing Rovo Actions...'
                  : '🤖 Run Rovo Autonomous Remediation'}
              </button>

              <button
                type="button"
                data-testid="issue-cert-btn"
                disabled={busyAction !== null}
                onClick={() => void handleIssueCertificate()}
                className="w-full py-2.5 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/45 text-emerald-300 text-xs font-extrabold cursor-pointer transition"
              >
                {busyAction === 'cert'
                  ? 'Signing Confluence Cert...'
                  : '📜 Issue Confluence Readiness Cert'}
              </button>

              <p className="text-[10.5px] leading-relaxed text-slate-400">
                Autonomously links blocking Jira subtasks to{' '}
                <strong className="text-slate-200">{report.scenario.primaryIssueKey}</strong>,
                reconciles Confluence spec clauses, and issues a SHA-256 Go/No-Go audit trail.
              </p>
            </div>

            {/* Live Audit Log */}
            <div className="flex-1 min-h-[120px] rounded-2xl bg-[#0c1426]/95 border border-slate-800/90 p-3 flex flex-col overflow-hidden">
              <div className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mb-2">
                Live Execution Telemetry
              </div>
              <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                {report.state.actionLog.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-2 rounded-xl bg-slate-900/90 border border-slate-800 text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-extrabold text-sky-300 text-[10px]">{entry.actor}</span>
                      {typeof entry.deltaScore === 'number' && entry.deltaScore > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-black">
                          +{entry.deltaScore} pts
                        </span>
                      )}
                    </div>
                    <div className="font-bold text-slate-100 mt-0.5">{entry.action}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{entry.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          </aside>

          {/* CENTER: Interactive Blast-Radius Context StarMap */}
          <section className="flex flex-col gap-2 min-h-0 min-w-0">
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0c1426]/90 border border-slate-800/90 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 rounded bg-slate-800 text-sky-300 font-mono text-[11px] font-bold">
                  git:{report.scenario.commitHash}
                </span>
                <span className="font-bold text-slate-200 truncate">
                  {report.scenario.summary}
                </span>
              </div>
              <span className="shrink-0 text-[10px] font-bold text-slate-400 ml-2">
                Click any node to inspect evidence
              </span>
            </div>

            <div className="flex-1 min-h-0">
              <BlastStarMap
                report={report}
                selectedNodeId={selectedNodeId}
                onSelectNode={(id) => setSelectedNodeId(id)}
              />
            </div>
          </section>

          {/* RIGHT INSPECTOR: Node Evidence + Spec Drift Diff + Created Subtasks + Cert */}
          <aside className="flex flex-col gap-3 min-h-0 overflow-y-auto pr-0.5">
            <div
              data-testid="evidence-inspector"
              className="rounded-2xl bg-[#0c1426]/95 border border-slate-800/90 p-3.5 space-y-2.5 shadow-xl"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-slate-800 font-mono text-[11px] font-extrabold text-sky-300">
                      {selectedNode.key}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                        selectedNode.currentSeverity === 'critical'
                          ? 'bg-rose-500/20 text-rose-300'
                          : selectedNode.currentSeverity === 'warning'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {selectedNode.currentStatus}
                    </span>
                  </div>
                  <h2 className="text-sm font-black text-white mt-1.5">{selectedNode.title}</h2>
                  <div className="text-[10.5px] text-slate-400">
                    Owner: {selectedNode.owner} · {selectedNode.team}
                  </div>
                </div>
                {selectedNode.riskPenalty > 0 && (
                  <div className="text-right shrink-0">
                    <div
                      className={`text-sm font-black tabular-nums ${
                        selectedNode.isMitigated ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {selectedNode.isMitigated
                        ? `-${selectedNode.mitigatedPenalty}`
                        : `-${selectedNode.riskPenalty}`}
                    </div>
                    <div className="text-[9px] uppercase font-bold text-slate-500">Risk Impact</div>
                  </div>
                )}
              </div>

              <p className="text-xs leading-relaxed text-slate-300">{selectedNode.summary}</p>

              {/* Confluence Spec Drift Diff Block */}
              {selectedNode.specDiff && (
                <div
                  data-testid="spec-drift-diff"
                  className="rounded-xl bg-[#060a13] border border-slate-800 p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[10px] font-bold">
                    <span className="text-amber-300">📜 Confluence Spec Drift Diff</span>
                    <span className="text-slate-400">
                      {selectedNode.isMitigated ? 'Synced ✓' : 'Out of Sync'}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 font-semibold">
                    {selectedNode.specClause}
                  </div>
                  <div className="font-mono text-[10.5px] space-y-0.5 overflow-x-auto">
                    {selectedNode.specDiff.map((ln, idx) => (
                      <div
                        key={idx}
                        className={`px-1.5 py-0.5 rounded ${
                          ln.type === 'removed'
                            ? 'bg-rose-500/18 text-rose-300'
                            : ln.type === 'added'
                              ? 'bg-emerald-500/18 text-emerald-300'
                              : 'text-slate-400'
                        }`}
                      >
                        {ln.type === 'removed' ? '- ' : ln.type === 'added' ? '+ ' : '  '}
                        {ln.text}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedNode.incidentSimilarityPct && (
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between text-xs">
                  <span className="font-bold text-rose-200">🔥 Historic P1 Pattern Similarity</span>
                  <span className="text-sm font-black text-rose-400 tabular-nums">
                    {selectedNode.incidentSimilarityPct}%
                  </span>
                </div>
              )}
            </div>

            {/* Created Jira Remediation Subtasks */}
            <div className="rounded-2xl bg-[#0c1426]/95 border border-slate-800/90 p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">
                  🧩 Jira Remediation Subtasks
                </span>
                <span
                  data-testid="subtask-count"
                  className="px-2 py-0.5 rounded-full bg-slate-800 text-[10px] font-black text-sky-300 tabular-nums"
                >
                  {report.state.createdSubtasks.length} linked
                </span>
              </div>
              {report.state.createdSubtasks.length === 0 ? (
                <div className="p-3 rounded-xl border border-dashed border-slate-800 text-center text-[11px] text-slate-400">
                  Click <strong>Run Rovo Autonomous Remediation</strong> to auto-create blocking Jira subtasks.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {report.state.createdSubtasks.map((st) => (
                    <div
                      key={st.key}
                      className="p-2 rounded-xl bg-slate-900/90 border border-emerald-500/30 text-[11px]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-extrabold text-emerald-300">{st.key}</span>
                        <span className="text-[9.5px] font-bold text-amber-300">{st.priority}</span>
                      </div>
                      <div className="text-slate-200 font-semibold mt-0.5 leading-snug">
                        {st.summary}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        Parent: {st.parentKey} · Assignee: {st.assignee}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Signed Confluence Readiness Certificate Card */}
            {report.state.certificate && (
              <button
                type="button"
                data-testid="open-cert-modal-btn"
                onClick={() => setCertModalOpen(true)}
                className="w-full text-left rounded-2xl bg-gradient-to-br from-emerald-950/80 to-teal-950/70 border border-emerald-500/45 p-3.5 hover:brightness-110 cursor-pointer transition shadow-lg"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
                    📜 Signed Confluence Certificate
                  </span>
                  <span className="text-[10px] font-black text-emerald-200">View →</span>
                </div>
                <div className="text-xs font-black text-white mt-1">
                  {report.state.certificate.certificateId}
                </div>
                <div className="text-[10px] font-mono text-emerald-300/80 mt-0.5 truncate">
                  SHA-256: {report.state.certificate.auditDigestSha256}
                </div>
              </button>
            )}
          </aside>
        </main>
      )}

      {/* VIEW 2: Embedded Jira Issue Glance Panel Simulation */}
      {view === 'issue_glance' && (
        <main className="flex-1 min-h-0 p-5 overflow-y-auto">
          <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-[1fr_360px] gap-5">
            <div className="rounded-2xl bg-[#0c1426] border border-slate-800 p-5 space-y-4">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 font-mono font-bold">
                  {report.scenario.primaryIssueKey}
                </span>
                <span>/</span>
                <span>{report.scenario.industry}</span>
                <span>/</span>
                <span className="text-amber-300 font-bold">In Release Review</span>
              </div>
              <h2 className="text-xl font-black text-white">{report.scenario.releaseTitle}</h2>
              <p className="text-sm text-slate-300 leading-relaxed">{report.scenario.summary}</p>
              <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
                <div className="text-xs font-extrabold text-slate-300">
                  Embedded Forge Module: <code className="text-sky-300">jira:issuePanel</code>
                </div>
                <p className="text-xs text-slate-400">
                  Engineers see instant BlastRadius release impact right inside the Jira issue sidebar
                  without switching tabs—catching Confluence compliance drift before merge.
                </p>
              </div>
              <div className="h-[300px]">
                <BlastStarMap
                  report={report}
                  selectedNodeId={selectedNodeId}
                  onSelectNode={setSelectedNodeId}
                  compact
                />
              </div>
            </div>

            <div className="space-y-3">
              <ConfidenceGauge report={report} />
              <div className="rounded-2xl bg-[#0c1426] border border-slate-800 p-4 space-y-2.5">
                <div className="text-xs font-black text-white">⚡ Quick Issue Actions</div>
                <button
                  type="button"
                  onClick={() => void handleRunRovoRemediation()}
                  className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-black cursor-pointer"
                >
                  🤖 Auto-Create Blocking Subtasks
                </button>
                <button
                  type="button"
                  onClick={() => void handleIssueCertificate()}
                  className="w-full py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-extrabold cursor-pointer"
                >
                  📜 Publish Confluence Go/No-Go Cert
                </button>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* VIEW 3: Live Atlassian MCP Tool Runner & Teamwork Graph Triples */}
      {view === 'mcp_inspector' && (
        <main
          data-testid="mcp-inspector-view"
          className="flex-1 min-h-0 p-4 overflow-y-auto"
        >
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-4">
            <div className="space-y-3">
              <div className="rounded-2xl bg-[#0c1426] border border-slate-800 p-4 space-y-3">
                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-widest text-sky-400">
                    🔌 Atlassian MCP · rovo:mcp + SKILL.md
                  </div>
                  <h2 className="text-base font-black text-white mt-0.5">
                    Live MCP Tool Invoker
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Test the exact 4 MCP tools exposed via <code className="text-sky-300">manifest.yml</code> &{' '}
                    <code className="text-sky-300">src/mcp/server.ts</code>.
                  </p>
                </div>

                <div className="space-y-2">
                  {[
                    { id: 'scan_blast_radius', label: '1. scan_blast_radius', desc: 'Compute 0-100 score & Teamwork Graph edges' },
                    { id: 'detect_spec_drift', label: '2. detect_spec_drift', desc: 'Fetch Confluence regulatory clause diffs' },
                    { id: 'create_remediation_subtasks', label: '3. create_remediation_subtasks', desc: 'Open Jira blocker subtasks & boost score' },
                    { id: 'issue_release_certificate', label: '4. issue_release_certificate', desc: 'Sign SHA-256 Confluence Go/No-Go Cert' },
                  ].map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      data-testid={`mcp-tool-${tool.id}`}
                      disabled={busyAction !== null}
                      onClick={() => void handleMcpRun(tool.id)}
                      className="w-full text-left p-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700/80 transition cursor-pointer"
                    >
                      <div className="font-mono text-xs font-extrabold text-sky-300">
                        ▶ {tool.label}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{tool.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Forge Architecture Proof Card */}
              <div className="rounded-2xl bg-[#0c1426] border border-slate-800 p-4 space-y-2 text-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-400">
                  Active Forge Manifest Modules
                </div>
                <div className="grid grid-cols-2 gap-1.5 font-mono text-[10.5px]">
                  <span className="px-2 py-1 rounded bg-slate-900 text-sky-300 border border-slate-800">rovo:agent</span>
                  <span className="px-2 py-1 rounded bg-slate-900 text-sky-300 border border-slate-800">rovo:mcp</span>
                  <span className="px-2 py-1 rounded bg-slate-900 text-emerald-300 border border-slate-800">graph:connector</span>
                  <span className="px-2 py-1 rounded bg-slate-900 text-amber-300 border border-slate-800">jira:projectPage</span>
                  <span className="px-2 py-1 rounded bg-slate-900 text-amber-300 border border-slate-800">jira:issuePanel</span>
                  <span className="px-2 py-1 rounded bg-slate-900 text-purple-300 border border-slate-800">confluence:spacePage</span>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              {/* Live JSON-RPC Output */}
              <div className="rounded-2xl bg-[#0c1426] border border-slate-800 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-black text-white">
                    Live MCP JSON-RPC 2.0 Response
                  </span>
                  <span className="text-[10px] font-mono text-emerald-400">
                    {mcpLog ? `tool=${mcpLog.tool} · id=${mcpLog.id}` : 'Click any MCP tool on the left'}
                  </span>
                </div>
                <pre
                  data-testid="mcp-json-output"
                  className="p-3 rounded-xl bg-[#050811] border border-slate-800 font-mono text-[11px] text-emerald-300 overflow-x-auto max-h-[290px]"
                >
                  {mcpLog
                    ? JSON.stringify(
                        { jsonrpc: mcpLog.jsonrpc, id: mcpLog.id, tool: mcpLog.tool, result: mcpLog.result },
                        null,
                        2
                      )
                    : JSON.stringify(
                        {
                          server: 'blastradius-mcp-server',
                          protocol: 'MCP / JSON-RPC 2.0',
                          skillFile: 'SKILL.md',
                          activeScenario: report.scenario.id,
                          confidenceScore: report.confidenceScore,
                          verdict: report.verdict,
                        },
                        null,
                        2
                      )}
                </pre>
              </div>

              {/* Teamwork Graph Connector Triples */}
              <div className="rounded-2xl bg-[#0c1426] border border-slate-800 p-4">
                <div className="text-xs font-black text-white mb-2">
                  🕸️ Teamwork Graph Context Triples (<code className="text-sky-300">graph:connector</code>)
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-[10px] uppercase text-slate-400 border-b border-slate-800">
                        <th className="py-1.5">Subject</th>
                        <th className="py-1.5">Predicate</th>
                        <th className="py-1.5">Object</th>
                        <th className="py-1.5">Graph State</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70 font-mono text-[11px]">
                      {report.teamworkGraphTriples.map((tr, i) => (
                        <tr key={i}>
                          <td className="py-2 text-sky-300 font-bold">{tr.subject}</td>
                          <td className="py-2 text-slate-400">{tr.predicate}</td>
                          <td className="py-2 text-slate-200 font-bold">{tr.object}</td>
                          <td className="py-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-sans font-extrabold ${
                                tr.status === 'mitigated'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : tr.status === 'critical_risk'
                                    ? 'bg-rose-500/20 text-rose-300'
                                    : 'bg-sky-500/20 text-sky-300'
                              }`}
                            >
                              {tr.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* Confluence Release Readiness Certificate Modal */}
      {certModalOpen && report.state.certificate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
          onClick={() => setCertModalOpen(false)}
        >
          <div
            data-testid="certificate-modal"
            className="w-full max-w-lg rounded-2xl bg-[#0c1426] border-2 border-emerald-500/50 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-gradient-to-r from-emerald-950 to-teal-950 border-b border-emerald-500/30 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-300">
                  Confluence Release Readiness Certificate
                </div>
                <h3 className="text-lg font-black text-white mt-0.5">
                  {report.state.certificate.certificateId}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCertModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-500/12 border border-emerald-500/35">
                <div>
                  <div className="text-[10px] font-bold text-emerald-300 uppercase">Final Verdict</div>
                  <div className="text-lg font-black text-emerald-400">
                    🟢 {report.state.certificate.verdict} ({report.state.certificate.confidenceScore}/100)
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Standard</div>
                  <div className="text-xs font-extrabold text-white">
                    {report.state.certificate.industryStandard}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                {report.state.certificate.checksSummary.map((line, i) => (
                  <div
                    key={i}
                    className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 font-medium"
                  >
                    ✓ {line}
                  </div>
                ))}
              </div>

              <div className="p-3 rounded-xl bg-[#050811] border border-slate-800 font-mono text-[10.5px] text-sky-300 break-all">
                <div className="text-slate-400 mb-0.5">Audit Digest (SHA-256):</div>
                {report.state.certificate.auditDigestSha256}
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                <span>Approver: {report.state.certificate.approver}</span>
                <span>Page: {report.state.certificate.confluencePageTitle}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          data-testid="toast-banner"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-slate-900/95 border border-sky-400/40 text-sky-200 text-xs font-bold shadow-2xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
