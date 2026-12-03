import type {
  ActionLogEntry,
  ComputedBlastReport,
  CreatedJiraSubtask,
  GraphNode,
  ReadinessCertificate,
  RiskSeverity,
  ScenarioId,
  ScenarioPreset,
  ScenarioRuntimeState,
} from './types';

export const SCENARIO_PRESETS: Record<ScenarioId, ScenarioPreset> = {
  auto_ecu: {
    id: 'auto_ecu',
    badge: '🏎️ Automotive · ISO 26262',
    industry: 'Automotive Brake-by-Wire',
    standard: 'ISO 26262 ASIL-D',
    releaseKey: 'REL-2026.4-ECU',
    releaseTitle: 'Brake Torque Arbitrator v4.2 Firmware Hotfix',
    primaryIssueKey: 'ECU-401',
    summary:
      'Adjusts CAN-FD emergency deceleration arbitration window from 4.0ms to 2.5ms across dual-channel brake actuators.',
    commitHash: 'a94f21c',
    targetEnv: 'HIL-Rig-Stage / Fleet OTA Gate',
    nodes: [
      {
        id: 'rel-core',
        key: 'REL-2026.4-ECU',
        title: 'Brake Torque Arbitrator v4.2',
        kind: 'release',
        ring: 0,
        angleDeg: 0,
        severity: 'critical',
        owner: 'Elena Vance',
        team: 'Chassis Firmware',
        summary: 'Core ASIL-D firmware release candidate modifying CAN-FD arbitration loop timing.',
        riskPenalty: 0,
        mitigatedPenalty: 0,
        statusLabel: 'Blocked (38/100)',
        mitigatedStatusLabel: 'Certified Ready',
      },
      {
        id: 'spec-iso',
        key: 'CONF-26262',
        title: 'ISO 26262 Safety Case §6.4',
        kind: 'confluence_spec',
        ring: 1,
        angleDeg: -52,
        severity: 'critical',
        owner: 'Dr. Henrik Lind',
        team: 'Functional Safety',
        summary: 'Confluence Safety Case still mandates 4.0ms watchdog frame ceiling; undocumented 2.5ms override creates ASIL-D audit failure.',
        riskPenalty: 22,
        mitigatedPenalty: 2,
        specClause: 'ISO 26262-6 Clause 7.4.3 — Worst-Case Execution Timing Budget',
        specDiff: [
          { type: 'context', text: 'section_6_4_can_fd_arbitration:' },
          { type: 'removed', text: '  max_arbitration_cycle_ms: 4.0  # Confluence Rev 11 (Stale)' },
          { type: 'added', text: '  max_arbitration_cycle_ms: 2.5  # Release v4.2 + HIL Proof Attached' },
          { type: 'added', text: '  watchdog_margin_verified: true # Dual-channel failover < 600us' },
        ],
        statusLabel: 'Spec Drift Detected',
        mitigatedStatusLabel: 'Synced & Attested',
      },
      {
        id: 'jira-hil',
        key: 'ECU-418',
        title: 'Dual-Channel Failover HIL Regression',
        kind: 'jira_issue',
        ring: 1,
        angleDeg: 28,
        severity: 'critical',
        owner: 'Marcus Chen',
        team: 'HIL Verification',
        summary: 'Cross-team Jira blocker: Cold-soak (-40C) failover benchmark has not been re-run against the 2.5ms timer interrupt.',
        riskPenalty: 18,
        mitigatedPenalty: 2,
        statusLabel: 'Open Blocker',
        mitigatedStatusLabel: 'Remediation Linked',
      },
      {
        id: 'inc-p1',
        key: 'INC-P1-409',
        title: 'Historic P1: CAN Bus Starvation Lockout',
        kind: 'incident_p1',
        ring: 1,
        angleDeg: 145,
        severity: 'critical',
        owner: 'Postmortem Archive',
        team: 'Fleet Reliability',
        summary: '91% structural match with Q3 P1 incident where aggressive CAN-FD polling starved ABS telemetry frames under load.',
        riskPenalty: 14,
        mitigatedPenalty: 1,
        incidentSimilarityPct: 91,
        statusLabel: '91% P1 Match',
        mitigatedStatusLabel: 'Guardrail Verified',
      },
      {
        id: 'jira-ota',
        key: 'OTA-112',
        title: 'Rollback Manifest Checksum Verification',
        kind: 'jira_issue',
        ring: 2,
        angleDeg: 85,
        severity: 'warning',
        owner: 'Priya Nair',
        team: 'Vehicle OTA',
        summary: 'Downstream OTA delta packager depends on ECU-401 partition table signature.',
        riskPenalty: 5,
        mitigatedPenalty: 1,
        statusLabel: 'Needs Verification',
        mitigatedStatusLabel: 'Verified Green',
      },
      {
        id: 'gate-fusa',
        key: 'GATE-ASIL-D',
        title: 'FuSa Independent Sign-Off Gate',
        kind: 'compliance_gate',
        ring: 2,
        angleDeg: -135,
        severity: 'warning',
        owner: 'Safety Review Board',
        team: 'Quality & Audit',
        summary: 'Requires Confluence Readiness Certificate with SHA-256 trace digest before production promotion.',
        riskPenalty: 3,
        mitigatedPenalty: 0,
        statusLabel: 'Awaiting Cert',
        mitigatedStatusLabel: 'Signed & Archived',
      },
    ],
    edges: [
      { id: 'e1', from: 'rel-core', to: 'spec-iso', relation: 'drifts_from', label: 'Spec Drift (-22)', critical: true },
      { id: 'e2', from: 'jira-hil', to: 'rel-core', relation: 'blocks', label: 'Blocks Release (-18)', critical: true },
      { id: 'e3', from: 'rel-core', to: 'inc-p1', relation: 'echoes_p1', label: '91% P1 Fingerprint (-14)', critical: true },
      { id: 'e4', from: 'rel-core', to: 'jira-ota', relation: 'impacts', label: 'Downstream OTA', critical: false },
      { id: 'e5', from: 'spec-iso', to: 'gate-fusa', relation: 'requires_gate', label: 'ASIL-D Gate', critical: false },
    ],
    remediationPlan: [
      {
        keySuffix: 421,
        summary: '[BlastRadius] Run -40C Dual-Channel CAN-FD 2.5ms HIL Failover Matrix',
        assignee: 'Marcus Chen',
        priority: 'Highest',
      },
      {
        keySuffix: 422,
        summary: '[BlastRadius] Attach CAN Bus Priority Guardrail Proof (Mitigates INC-P1-409)',
        assignee: 'Elena Vance',
        priority: 'Highest',
      },
      {
        keySuffix: 423,
        summary: '[BlastRadius] Sync Confluence ISO 26262 §6.4 Timing Budget & Sign Readiness Cert',
        assignee: 'Dr. Henrik Lind',
        priority: 'High',
      },
    ],
  },

  medtech_pump: {
    id: 'medtech_pump',
    badge: '🩺 MedTech · FDA 21 CFR Part 11',
    industry: 'Smart Infusion Pump Firmware',
    standard: 'FDA 21 CFR Part 11 / IEC 62304',
    releaseKey: 'REL-2026.9-PUMP',
    releaseTitle: 'Bolus Micro-Flow PID Controller v3.8',
    primaryIssueKey: 'MED-204',
    summary:
      'Refines low-rate pediatric micro-bolus PID damping and updates occlusion alarm debounce thresholds.',
    commitHash: 'f31c88b',
    targetEnv: 'Verification Bench / DHF Release Lock',
    nodes: [
      {
        id: 'rel-core',
        key: 'REL-2026.9-PUMP',
        title: 'Bolus Micro-Flow PID v3.8',
        kind: 'release',
        ring: 0,
        angleDeg: 0,
        severity: 'critical',
        owner: 'Dr. Sofia Alvarez',
        team: 'Embedded BioMed',
        summary: 'Class II infusion device firmware update altering pediatric dosage loop gain.',
        riskPenalty: 0,
        mitigatedPenalty: 0,
        statusLabel: 'Blocked (41/100)',
        mitigatedStatusLabel: 'Certified Ready',
      },
      {
        id: 'spec-dhf',
        key: 'CONF-DHF-11',
        title: 'FDA Design History File §4.2',
        kind: 'confluence_spec',
        ring: 1,
        angleDeg: -48,
        severity: 'critical',
        owner: 'Rachel Kim',
        team: 'Regulatory Affairs',
        summary: 'Confluence DHF Hazard Table still lists 1.8s occlusion alarm debounce; v3.8 changes threshold to 1.2s without traceability sign-off.',
        riskPenalty: 20,
        mitigatedPenalty: 1,
        specClause: 'IEC 62304 §5.5.3 — Software Risk Control Verification Matrix',
        specDiff: [
          { type: 'context', text: 'occlusion_alarm_safety_interlock:' },
          { type: 'removed', text: '  debounce_window_sec: 1.8  # DHF Rev 9 (Outdated)' },
          { type: 'added', text: '  debounce_window_sec: 1.2  # Pediatric Rapid Occlusion Guard' },
          { type: 'added', text: '  false_alarm_bench_pass: 10000_cycles_verified' },
        ],
        statusLabel: 'DHF Drift Detected',
        mitigatedStatusLabel: 'Traceability Synced',
      },
      {
        id: 'jira-iv',
        key: 'MED-219',
        title: 'Air-in-Line Sensor Co-Simulation Blocked',
        kind: 'jira_issue',
        ring: 1,
        angleDeg: 35,
        severity: 'critical',
        owner: 'Liam Patel',
        team: 'Clinical Verification',
        summary: 'Open Jira blocker requiring verified interaction between 1.2s occlusion alarm and ultrasonic air-bubble sensor.',
        riskPenalty: 17,
        mitigatedPenalty: 2,
        statusLabel: 'Open Blocker',
        mitigatedStatusLabel: 'Test Linked',
      },
      {
        id: 'inc-p1',
        key: 'INC-P1-712',
        title: 'Historic P1: False Occlusion Cascade',
        kind: 'incident_p1',
        ring: 1,
        angleDeg: 150,
        severity: 'critical',
        owner: 'CAPA Log',
        team: 'Patient Safety',
        summary: '88% similarity to prior CAPA where tight debounce triggered nuisance alarms during viscous medication infusion.',
        riskPenalty: 14,
        mitigatedPenalty: 1,
        incidentSimilarityPct: 88,
        statusLabel: '88% CAPA Match',
        mitigatedStatusLabel: 'Viscosity Guard OK',
      },
      {
        id: 'jira-log',
        key: 'AUD-088',
        title: '21 CFR Part 11 Audit Trail Signature',
        kind: 'jira_issue',
        ring: 2,
        angleDeg: 95,
        severity: 'warning',
        owner: 'Nora Bennett',
        team: 'Compliance Systems',
        summary: 'Telemetry event schema version bump requires electronic signature verifier update.',
        riskPenalty: 5,
        mitigatedPenalty: 0,
        statusLabel: 'Pending Check',
        mitigatedStatusLabel: 'Verified Green',
      },
      {
        id: 'gate-fda',
        key: 'GATE-DHF',
        title: 'QA Electronic Release Sign-Off',
        kind: 'compliance_gate',
        ring: 2,
        angleDeg: -130,
        severity: 'warning',
        owner: 'MedTech QA Board',
        team: 'Quality Assurance',
        summary: 'Requires immutable Confluence Readiness Certificate for e-signature release package.',
        riskPenalty: 3,
        mitigatedPenalty: 0,
        statusLabel: 'Awaiting Cert',
        mitigatedStatusLabel: 'Signed & Archived',
      },
    ],
    edges: [
      { id: 'm1', from: 'rel-core', to: 'spec-dhf', relation: 'drifts_from', label: 'DHF Spec Drift (-20)', critical: true },
      { id: 'm2', from: 'jira-iv', to: 'rel-core', relation: 'blocks', label: 'Blocks Release (-17)', critical: true },
      { id: 'm3', from: 'rel-core', to: 'inc-p1', relation: 'echoes_p1', label: '88% CAPA Match (-14)', critical: true },
      { id: 'm4', from: 'rel-core', to: 'jira-log', relation: 'impacts', label: 'Audit Trail', critical: false },
      { id: 'm5', from: 'spec-dhf', to: 'gate-fda', relation: 'requires_gate', label: 'Part 11 Gate', critical: false },
    ],
    remediationPlan: [
      {
        keySuffix: 225,
        summary: '[BlastRadius] Complete Air-in-Line + 1.2s Occlusion Co-Simulation Verification',
        assignee: 'Liam Patel',
        priority: 'Highest',
      },
      {
        keySuffix: 226,
        summary: '[BlastRadius] Attach High-Viscosity False-Alarm Bench Report (Mitigates INC-P1-712)',
        assignee: 'Dr. Sofia Alvarez',
        priority: 'Highest',
      },
      {
        keySuffix: 227,
        summary: '[BlastRadius] Update Confluence FDA DHF §4.2 & Sign 21 CFR Part 11 Certificate',
        assignee: 'Rachel Kim',
        priority: 'High',
      },
    ],
  },

  fintech_ledger: {
    id: 'fintech_ledger',
    badge: '💳 FinTech · PCI-DSS v4.0',
    industry: 'Core Payment Settlement Ledger',
    standard: 'PCI-DSS v4.0 / SOC2 Change Control',
    releaseKey: 'REL-2026.12-PAY',
    releaseTitle: 'Idempotent Ledger Lock-Order Patch v7.1',
    primaryIssueKey: 'PAY-902',
    summary:
      'Reorders double-entry settlement row locks during cross-currency instant payout batching to cut p99 latency.',
    commitHash: '7e09d4a',
    targetEnv: 'Pre-Prod Clearinghouse / Production',
    nodes: [
      {
        id: 'rel-core',
        key: 'REL-2026.12-PAY',
        title: 'Ledger Lock-Order Patch v7.1',
        kind: 'release',
        ring: 0,
        angleDeg: 0,
        severity: 'critical',
        owner: 'Devon Brooks',
        team: 'Core Clearing',
        summary: 'High-throughput settlement engine patch modifying PostgreSQL advisory lock sequence.',
        riskPenalty: 0,
        mitigatedPenalty: 0,
        statusLabel: 'Blocked (34/100)',
        mitigatedStatusLabel: 'Certified Ready',
      },
      {
        id: 'spec-pci',
        key: 'CONF-PCI-40',
        title: 'PCI-DSS Change Runbook §9.1',
        kind: 'confluence_spec',
        ring: 1,
        angleDeg: -50,
        severity: 'critical',
        owner: 'Hannah Zhou',
        team: 'Risk & Compliance',
        summary: 'Confluence rollback runbook lacks lock-migration drain procedure required by PCI-DSS v4.0 Req 6.5.1.',
        riskPenalty: 23,
        mitigatedPenalty: 2,
        specClause: 'PCI-DSS v4.0 Requirement 6.5.1 — Change Control & Backout Verification',
        specDiff: [
          { type: 'context', text: 'settlement_lock_migration_backout:' },
          { type: 'removed', text: '  drain_inflight_batches: false  # Legacy Runbook Rev 6' },
          { type: 'added', text: '  drain_inflight_batches: true   # Zero-deadlock dual-fence drain' },
          { type: 'added', text: '  reconciliation_checksum_gate: enforced_pre_cutover' },
        ],
        statusLabel: 'Runbook Drift',
        mitigatedStatusLabel: 'Runbook Synced',
      },
      {
        id: 'jira-recon',
        key: 'REC-310',
        title: 'FX Reconciliation Replay Regression',
        kind: 'jira_issue',
        ring: 1,
        angleDeg: 32,
        severity: 'critical',
        owner: 'Tariq Hassan',
        team: 'Settlement Ops',
        summary: 'Downstream FX reconciliation job expects monotonic lock sequence IDs during midnight cutover.',
        riskPenalty: 20,
        mitigatedPenalty: 2,
        statusLabel: 'Open Blocker',
        mitigatedStatusLabel: 'Replay Verified',
      },
      {
        id: 'inc-p1',
        key: 'INC-P1-884',
        title: 'Historic P1: Midnight Clearing Deadlock',
        kind: 'incident_p1',
        ring: 1,
        angleDeg: 148,
        severity: 'critical',
        owner: 'SRE Postmortems',
        team: 'Core Reliability',
        summary: '94% code-path overlap with prior 42-minute settlement stall caused by inverted advisory lock acquisition.',
        riskPenalty: 15,
        mitigatedPenalty: 1,
        incidentSimilarityPct: 94,
        statusLabel: '94% P1 Match',
        mitigatedStatusLabel: 'Deadlock-Free Proof',
      },
      {
        id: 'jira-fraud',
        key: 'FRD-514',
        title: 'Velocity Fraud Webhook Ordering',
        kind: 'jira_issue',
        ring: 2,
        angleDeg: 90,
        severity: 'warning',
        owner: 'Chloe Park',
        team: 'Fraud Engine',
        summary: 'Webhook consumer assumes commit timestamp monotonicity for rapid-fire card checks.',
        riskPenalty: 5,
        mitigatedPenalty: 0,
        statusLabel: 'Needs Check',
        mitigatedStatusLabel: 'Verified Green',
      },
      {
        id: 'gate-cab',
        key: 'GATE-PCI-CAB',
        title: 'CAB Audit Certificate Gate',
        kind: 'compliance_gate',
        ring: 2,
        angleDeg: -135,
        severity: 'warning',
        owner: 'Change Advisory Board',
        team: 'Governance',
        summary: 'Production deploy pipeline requires signed Confluence Go/No-Go Release Certificate.',
        riskPenalty: 3,
        mitigatedPenalty: 0,
        statusLabel: 'Awaiting Cert',
        mitigatedStatusLabel: 'Signed & Archived',
      },
    ],
    edges: [
      { id: 'f1', from: 'rel-core', to: 'spec-pci', relation: 'drifts_from', label: 'PCI Runbook Drift (-23)', critical: true },
      { id: 'f2', from: 'jira-recon', to: 'rel-core', relation: 'blocks', label: 'Blocks Cutover (-20)', critical: true },
      { id: 'f3', from: 'rel-core', to: 'inc-p1', relation: 'echoes_p1', label: '94% Deadlock Match (-15)', critical: true },
      { id: 'f4', from: 'rel-core', to: 'jira-fraud', relation: 'impacts', label: 'Fraud Webhooks', critical: false },
      { id: 'f5', from: 'spec-pci', to: 'gate-cab', relation: 'requires_gate', label: 'PCI CAB Gate', critical: false },
    ],
    remediationPlan: [
      {
        keySuffix: 915,
        summary: '[BlastRadius] Validate FX Midnight Cutover Replay Against Lock-Order v7.1',
        assignee: 'Tariq Hassan',
        priority: 'Highest',
      },
      {
        keySuffix: 916,
        summary: '[BlastRadius] Enforce Dual-Fence Batch Drain Guard (Mitigates INC-P1-884)',
        assignee: 'Devon Brooks',
        priority: 'Highest',
      },
      {
        keySuffix: 917,
        summary: '[BlastRadius] Sync Confluence PCI-DSS §9.1 Backout Runbook & Issue CAB Cert',
        assignee: 'Hannah Zhou',
        priority: 'High',
      },
    ],
  },
};

export function listScenarios(): ScenarioPreset[] {
  return [SCENARIO_PRESETS.auto_ecu, SCENARIO_PRESETS.medtech_pump, SCENARIO_PRESETS.fintech_ledger];
}

export function getScenarioPreset(scenarioId?: string): ScenarioPreset {
  if (scenarioId === 'medtech_pump') return SCENARIO_PRESETS.medtech_pump;
  if (scenarioId === 'fintech_ledger') return SCENARIO_PRESETS.fintech_ledger;
  return SCENARIO_PRESETS.auto_ecu;
}

export function createInitialRuntimeState(scenarioId: ScenarioId): ScenarioRuntimeState {
  const preset = getScenarioPreset(scenarioId);
  return {
    scenarioId: preset.id,
    seeded: true,
    remediatedNodeIds: [],
    createdSubtasks: [],
    certificate: null,
    actionLog: [
      {
        id: 'log-init',
        timestamp: new Date().toISOString(),
        actor: 'Teamwork Graph',
        action: 'Context Graph Indexed',
        detail: `Mapped ${preset.nodes.length} nodes & ${preset.edges.length} cross-product links for ${preset.releaseKey} (${preset.standard}).`,
      },
    ],
  };
}

function simpleDeterministicDigest(seed: string): string {
  // Pure JS SHA-256-styled 64-hex audit digest (works identically in Browser, Node, and Forge runtime)
  const parts: string[] = [];
  for (let round = 0; round < 8; round++) {
    let h = (2166136261 ^ (round * 2654435761)) >>> 0;
    const text = `${seed}#r${round}`;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    parts.push((h >>> 0).toString(16).padStart(8, '0'));
  }
  return parts.join('');
}

export function computeBlastReport(state: ScenarioRuntimeState): ComputedBlastReport {
  const scenario = getScenarioPreset(state.scenarioId);
  const mitigatedSet = new Set(state.remediatedNodeIds);

  let totalPenalty = 0;
  let criticalCount = 0;
  let warningCount = 0;
  let specDriftCount = 0;
  let historicP1Matches = 0;

  const effectiveNodes = scenario.nodes.map((node) => {
    const isMitigated = node.kind === 'release' ? false : mitigatedSet.has(node.id);
    const penalty = isMitigated ? node.mitigatedPenalty : node.riskPenalty;
    totalPenalty += penalty;

    let currentSeverity: RiskSeverity = isMitigated ? 'healthy' : node.severity;
    if (node.kind === 'release') {
      currentSeverity = 'critical'; // recomputed below after score is known
    } else {
      if (currentSeverity === 'critical') criticalCount++;
      else if (currentSeverity === 'warning') warningCount++;
      if (node.kind === 'confluence_spec' && !isMitigated) specDriftCount++;
      if (node.kind === 'incident_p1' && !isMitigated) historicP1Matches++;
    }

    return {
      ...node,
      isMitigated,
      currentSeverity,
      currentStatus: isMitigated ? node.mitigatedStatusLabel : node.statusLabel,
    };
  });

  const confidenceScore = Math.max(0, Math.min(100, 100 - totalPenalty));
  const verdict: ComputedBlastReport['verdict'] =
    confidenceScore >= 85
      ? 'GO FOR LAUNCH'
      : confidenceScore >= 65
        ? 'CONDITIONAL REVIEW'
        : 'NO-GO BLOCKED';

  // Update center release node status & severity to reflect live score
  const centerNode = effectiveNodes.find((n) => n.kind === 'release');
  if (centerNode) {
    centerNode.currentSeverity =
      verdict === 'GO FOR LAUNCH'
        ? 'healthy'
        : verdict === 'CONDITIONAL REVIEW'
          ? 'warning'
          : 'critical';
    centerNode.currentStatus =
      verdict === 'GO FOR LAUNCH'
        ? `GO (${confidenceScore}/100)`
        : `${verdict.split(' ')[0]} (${confidenceScore}/100)`;
  }

  const teamworkGraphTriples = scenario.edges.map((e) => {
    const fromNode = effectiveNodes.find((n) => n.id === e.from);
    const toNode = effectiveNodes.find((n) => n.id === e.to);
    const resolved = Boolean(fromNode?.isMitigated || toNode?.isMitigated);
    return {
      subject: fromNode?.key ?? e.from,
      predicate: e.relation,
      object: toNode?.key ?? e.to,
      status: resolved ? 'mitigated' : e.critical ? 'critical_risk' : 'monitored',
    };
  });

  const estimatedMttrSavedMin =
    state.remediatedNodeIds.length > 0 ? 45 + state.remediatedNodeIds.length * 18 : 115;

  return {
    scenario,
    state,
    confidenceScore,
    verdict,
    effectiveNodes,
    criticalCount,
    warningCount,
    specDriftCount,
    historicP1Matches,
    estimatedMttrSavedMin,
    teamworkGraphTriples,
  };
}

export function applyCreateRemediationSubtasks(
  state: ScenarioRuntimeState,
  parentIssueKey?: string,
  actor: ActionLogEntry['actor'] = 'Rovo Release Auditor'
): { nextState: ScenarioRuntimeState; created: CreatedJiraSubtask[]; report: ComputedBlastReport } {
  const preset = getScenarioPreset(state.scenarioId);
  const before = computeBlastReport(state);
  const prefix = preset.primaryIssueKey.split('-')[0] ?? 'REL';
  const parent = parentIssueKey?.trim() || preset.primaryIssueKey;
  const now = new Date().toISOString();

  const existingKeys = new Set(state.createdSubtasks.map((s) => s.key));
  const newlyCreated: CreatedJiraSubtask[] = [];
  for (const item of preset.remediationPlan) {
    const key = `${prefix}-${item.keySuffix}`;
    if (!existingKeys.has(key)) {
      newlyCreated.push({
        key,
        parentKey: parent,
        summary: item.summary,
        assignee: item.assignee,
        priority: item.priority,
        status: 'Created & Linked',
        createdAt: now,
      });
    }
  }

  // Remediating creates Jira subtasks & syncs spec/guardrails on all non-release nodes except the final cert gate (unless already done)
  const remediatedIds = new Set(state.remediatedNodeIds);
  for (const node of preset.nodes) {
    if (node.kind !== 'release' && node.kind !== 'compliance_gate') {
      remediatedIds.add(node.id);
    }
  }

  const nextState: ScenarioRuntimeState = {
    ...state,
    remediatedNodeIds: Array.from(remediatedIds),
    createdSubtasks: [...state.createdSubtasks, ...newlyCreated],
    actionLog: [
      {
        id: `log-rem-${Date.now().toString(36)}`,
        timestamp: now,
        actor,
        action: `Created ${newlyCreated.length || preset.remediationPlan.length} Jira Blocker Subtasks & Synced Spec Drift`,
        detail: `Linked remediation tickets to ${parent} and verified ${preset.standard} clauses.`,
      },
      ...state.actionLog,
    ].slice(0, 12),
  };

  const after = computeBlastReport(nextState);
  if (nextState.actionLog[0]) {
    nextState.actionLog[0].deltaScore = after.confidenceScore - before.confidenceScore;
  }

  return { nextState, created: newlyCreated.length > 0 ? newlyCreated : nextState.createdSubtasks, report: after };
}

export function applyIssueCertificate(
  state: ScenarioRuntimeState,
  approver = 'Automated Safety & Compliance Gate',
  actor: ActionLogEntry['actor'] = 'Rovo Release Auditor'
): { nextState: ScenarioRuntimeState; certificate: ReadinessCertificate; report: ComputedBlastReport } {
  const preset = getScenarioPreset(state.scenarioId);
  const now = new Date().toISOString();
  const before = computeBlastReport(state);

  const remediatedIds = new Set(state.remediatedNodeIds);
  for (const node of preset.nodes) {
    if (node.kind === 'compliance_gate') {
      remediatedIds.add(node.id);
    }
  }

  const interimState: ScenarioRuntimeState = {
    ...state,
    remediatedNodeIds: Array.from(remediatedIds),
  };
  const interimReport = computeBlastReport(interimState);

  const certId = `CERT-${preset.releaseKey}-${now.slice(0, 10).replace(/-/g, '')}`;
  const digest = simpleDeterministicDigest(
    `${certId}|${preset.commitHash}|${interimReport.confidenceScore}|${approver}`
  );

  const certificate: ReadinessCertificate = {
    certificateId: certId,
    releaseKey: preset.releaseKey,
    industryStandard: preset.standard,
    verdict: interimReport.verdict,
    confidenceScore: interimReport.confidenceScore,
    approver,
    confluencePageTitle: `[Go/No-Go Certificate] ${preset.releaseKey} — ${preset.standard}`,
    auditDigestSha256: digest,
    issuedAt: now,
    checksSummary: [
      `Release Confidence Score: ${interimReport.confidenceScore}/100 (${interimReport.verdict})`,
      `Unresolved Critical Risks: ${interimReport.criticalCount} | Open Spec Drift Clauses: ${interimReport.specDriftCount}`,
      `Jira Remediation Subtasks Linked: ${state.createdSubtasks.length} under ${preset.primaryIssueKey}`,
      `Commit Verified: ${preset.commitHash} | Target: ${preset.targetEnv}`,
    ],
  };

  const nextState: ScenarioRuntimeState = {
    ...interimState,
    certificate,
    actionLog: [
      {
        id: `log-cert-${Date.now().toString(36)}`,
        timestamp: now,
        actor,
        action: 'Issued Confluence Release Readiness Certificate',
        detail: `${certificate.confluencePageTitle} · SHA-256 ${digest.slice(0, 12)}...`,
        deltaScore: interimReport.confidenceScore - before.confidenceScore,
      },
      ...state.actionLog,
    ].slice(0, 12),
  };

  return { nextState, certificate, report: computeBlastReport(nextState) };
}

export function getSpecDriftDetails(state: ScenarioRuntimeState): {
  scenarioId: ScenarioId;
  releaseKey: string;
  standard: string;
  drifts: Array<{
    nodeKey: string;
    title: string;
    clause: string;
    mitigated: boolean;
    diff: NonNullable<GraphNode['specDiff']>;
  }>;
} {
  const report = computeBlastReport(state);
  const drifts = report.effectiveNodes
    .filter((n) => n.kind === 'confluence_spec')
    .map((n) => ({
      nodeKey: n.key,
      title: n.title,
      clause: n.specClause ?? report.scenario.standard,
      mitigated: n.isMitigated,
      diff: n.specDiff ?? [],
    }));
  return {
    scenarioId: report.scenario.id,
    releaseKey: report.scenario.releaseKey,
    standard: report.scenario.standard,
    drifts,
  };
}
