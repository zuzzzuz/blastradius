export type ScenarioId = 'auto_ecu' | 'medtech_pump' | 'fintech_ledger';

export type NodeKind = 'release' | 'jira_issue' | 'confluence_spec' | 'incident_p1' | 'compliance_gate';

export type RiskSeverity = 'critical' | 'warning' | 'healthy';

export type DiffLine = {
  type: 'context' | 'removed' | 'added';
  text: string;
};

export type GraphNode = {
  id: string;
  key: string;
  title: string;
  kind: NodeKind;
  ring: 0 | 1 | 2;
  angleDeg: number;
  severity: RiskSeverity;
  owner: string;
  team: string;
  summary: string;
  riskPenalty: number;
  mitigatedPenalty: number;
  specClause?: string;
  specDiff?: DiffLine[];
  incidentSimilarityPct?: number;
  statusLabel: string;
  mitigatedStatusLabel: string;
};

export type GraphEdge = {
  id: string;
  from: string;
  to: string;
  relation: 'blocks' | 'drifts_from' | 'echoes_p1' | 'requires_gate' | 'impacts';
  label: string;
  critical: boolean;
};

export type CreatedJiraSubtask = {
  key: string;
  parentKey: string;
  summary: string;
  assignee: string;
  priority: 'Highest' | 'High';
  status: 'Created & Linked';
  createdAt: string;
};

export type ReadinessCertificate = {
  certificateId: string;
  releaseKey: string;
  industryStandard: string;
  verdict: 'GO FOR LAUNCH' | 'CONDITIONAL REVIEW' | 'NO-GO BLOCKED';
  confidenceScore: number;
  approver: string;
  confluencePageTitle: string;
  auditDigestSha256: string;
  issuedAt: string;
  checksSummary: string[];
};

export type ScenarioPreset = {
  id: ScenarioId;
  badge: string;
  industry: string;
  standard: string;
  releaseKey: string;
  releaseTitle: string;
  primaryIssueKey: string;
  summary: string;
  commitHash: string;
  targetEnv: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  remediationPlan: Array<{
    keySuffix: number;
    summary: string;
    assignee: string;
    priority: 'Highest' | 'High';
  }>;
};

export type ActionLogEntry = {
  id: string;
  timestamp: string;
  actor: 'Rovo Release Auditor' | 'Atlassian MCP Tool' | 'Teamwork Graph' | 'Operator';
  action: string;
  detail: string;
  deltaScore?: number;
};

export type ScenarioRuntimeState = {
  scenarioId: ScenarioId;
  seeded: boolean;
  remediatedNodeIds: string[];
  createdSubtasks: CreatedJiraSubtask[];
  certificate: ReadinessCertificate | null;
  actionLog: ActionLogEntry[];
};

export type ComputedBlastReport = {
  scenario: ScenarioPreset;
  state: ScenarioRuntimeState;
  confidenceScore: number;
  verdict: 'GO FOR LAUNCH' | 'CONDITIONAL REVIEW' | 'NO-GO BLOCKED';
  effectiveNodes: Array<GraphNode & { isMitigated: boolean; currentSeverity: RiskSeverity; currentStatus: string }>;
  criticalCount: number;
  warningCount: number;
  specDriftCount: number;
  historicP1Matches: number;
  estimatedMttrSavedMin: number;
  teamworkGraphTriples: Array<{ subject: string; predicate: string; object: string; status: string }>;
};
