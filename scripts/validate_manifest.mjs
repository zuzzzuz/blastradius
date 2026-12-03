import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];

function check(cond, msg) {
  if (!cond) failures.push(msg);
  else console.log(`  [PASS] ${msg}`);
}

console.log('=== BlastRadius Offline Manifest & Compliance Audit ===');

const manifestPath = path.join(rootDir, 'manifest.yml');
const manifest = fs.existsSync(manifestPath) ? fs.readFileSync(manifestPath, 'utf8') : '';
check(manifest.length > 100, 'manifest.yml exists and is non-empty');
check(manifest.includes('rovo:agent:'), 'Bonus Prize 1: rovo:agent declared');
check(manifest.includes('rovo:mcp:'), 'Bonus Prize 2: rovo:mcp declared');
check(manifest.includes('app:') && manifest.includes('rovo:'), 'Required app.rovo discovery metadata declared');
check(manifest.includes('graph:connector:'), 'Bonus Prize 3: graph:connector (Teamwork Graph) declared');
check(manifest.includes('jira:projectPage:') && manifest.includes('jira:issuePanel:'), 'Jira Project & Issue Panel modules declared');
check(manifest.includes('confluence:spacePage:'), 'Confluence Space Page declared');
check(manifest.includes('nodejs24.x'), 'Forge runtime nodejs24.x configured');
check(fs.existsSync(path.join(rootDir, 'SKILL.md')), 'Root SKILL.md exists for MCP hosts');
check(fs.existsSync(path.join(rootDir, 'LICENSE')), 'Root LICENSE exists');
check(fs.existsSync(path.join(rootDir, 'README.md')), 'Root README.md exists');

// Scan entire repo (excluding node_modules, dist, .local-data, screenshots, submission/*.webm) for redlines
const SKIP_DIRS = new Set(['node_modules', 'dist', '.local-data', '.git', 'screenshots']);
const TEXT_EXTS = new Set(['.ts', '.tsx', '.js', '.mjs', '.yml', '.yaml', '.json', '.md', '.html', '.css', '.bat', '.py']);

function walk(dir, list = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, list);
    else if (TEXT_EXTS.has(path.extname(entry.name).toLowerCase())) list.push(full);
  }
  return list;
}

const files = walk(rootDir);
const allCapsJiraHits = [];
const localPathHits = [];
const secretHits = [];
const selfRel = 'scripts/validate_manifest.mjs';

for (const f of files) {
  const rel = path.relative(rootDir, f).replace(/\\/g, '/');
  if (rel === selfRel || rel === 'package-lock.json') continue;
  const content = fs.readFileSync(f, 'utf8');
  if (/\bJIRA\b/.test(content)) allCapsJiraHits.push(rel);
  const localPathRe = new RegExp('(?:[GJ]:\\\\|' + 'C:\\\\' + 'Users\\\\)', 'i');
  if (localPathRe.test(content)) localPathHits.push(rel);
  if (/\b(?:sk-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{20,}|ATATT3x[A-Za-z0-9_-]{20,})\b/.test(content)) {
    secretHits.push(rel);
  }
}

check(allCapsJiraHits.length === 0, `Zero all-caps JIRA violations (${allCapsJiraHits.join(', ') || 'clean'})`);
check(localPathHits.length === 0, `Zero hardcoded local absolute paths (${localPathHits.join(', ') || 'clean'})`);
check(secretHits.length === 0, `Zero hardcoded API tokens or secrets (${secretHits.join(', ') || 'clean'})`);

if (failures.length > 0) {
  console.error('\nFAILED CHECKS:');
  for (const f of failures) console.error(`  [FAIL] ${f}`);
  process.exit(1);
}
console.log(`\nALL ${14} MANIFEST & COMPLIANCE CHECKS PASSED!`);
