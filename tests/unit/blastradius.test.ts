import test from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import {
  applyCreateRemediationSubtasks,
  applyIssueCertificate,
  computeBlastReport,
  createInitialRuntimeState,
  listScenarios,
} from '../../src/shared/blastGraphEngine.ts';
import {
  createBlastRadiusMcpServer,
  createInMemoryMcpStore,
} from '../../src/mcp/server.ts';

test('all 3 regulated industry scenarios start NO-GO (<45) and remediate to GO FOR LAUNCH (>=90)', () => {
  const scenarios = listScenarios();
  assert.equal(scenarios.length, 3);

  for (const s of scenarios) {
    const initial = createInitialRuntimeState(s.id);
    const before = computeBlastReport(initial);
    assert.equal(before.verdict, 'NO-GO BLOCKED', `${s.id} should begin blocked`);
    assert.ok(before.confidenceScore < 45, `${s.id} initial score ${before.confidenceScore} should be < 45`);
    assert.ok(before.specDriftCount >= 1, `${s.id} must surface Confluence spec drift`);
    assert.ok(before.historicP1Matches >= 1, `${s.id} must surface historic P1 match`);

    const rem = applyCreateRemediationSubtasks(initial);
    assert.equal(rem.created.length, 3);
    assert.ok(rem.report.confidenceScore >= 90, `${s.id} remediated score should reach >= 90`);

    const cert = applyIssueCertificate(rem.nextState, 'Safety QA Lead');
    assert.equal(cert.certificate.verdict, 'GO FOR LAUNCH');
    assert.equal(cert.certificate.auditDigestSha256.length, 64);
    assert.ok(cert.report.confidenceScore >= 94, `${s.id} certified score should be >= 94`);
  }
});

test('BlastRadius MCP server executes all 4 tools end-to-end over InMemoryTransport', async () => {
  const store = createInMemoryMcpStore();
  const server = createBlastRadiusMcpServer(store);
  const client = new Client({ name: 'blastradius-test-client', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

  const tools = await client.listTools();
  const names = tools.tools.map((t) => t.name).sort();
  assert.deepEqual(names, [
    'create_remediation_subtasks',
    'detect_spec_drift',
    'issue_release_certificate',
    'scan_blast_radius',
  ]);

  const scanRes = await client.callTool({
    name: 'scan_blast_radius',
    arguments: { scenarioId: 'auto_ecu' },
  });
  const scanJson = JSON.parse((scanRes.content as Array<{ text: string }>)[0]!.text);
  assert.equal(scanJson.confidenceScore, 38);
  assert.equal(scanJson.verdict, 'NO-GO BLOCKED');

  const driftRes = await client.callTool({
    name: 'detect_spec_drift',
    arguments: { scenarioId: 'auto_ecu' },
  });
  const driftJson = JSON.parse((driftRes.content as Array<{ text: string }>)[0]!.text);
  assert.equal(driftJson.drifts.length, 1);
  assert.equal(driftJson.drifts[0].mitigated, false);

  const remRes = await client.callTool({
    name: 'create_remediation_subtasks',
    arguments: { scenarioId: 'auto_ecu', parentIssueKey: 'ECU-401' },
  });
  const remJson = JSON.parse((remRes.content as Array<{ text: string }>)[0]!.text);
  assert.equal(remJson.createdSubtasks.length, 3);
  assert.ok(remJson.confidenceScore >= 90);

  const certRes = await client.callTool({
    name: 'issue_release_certificate',
    arguments: { scenarioId: 'auto_ecu', approver: 'Principal Safety Engineer' },
  });
  const certJson = JSON.parse((certRes.content as Array<{ text: string }>)[0]!.text);
  assert.equal(certJson.verdict, 'GO FOR LAUNCH');
  assert.equal(certJson.confidenceScore, 94);
  assert.equal(certJson.certificate.auditDigestSha256.length, 64);

  await client.close();
  await server.close();
});
