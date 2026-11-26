#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TESTING_ROOT = path.resolve(__dirname, '..');
const DASHBOARD_ROOT = path.resolve(TESTING_ROOT, '..', 'dashboard');
const DASHBOARD_DATA_DIR = process.env.DATA_DIR || path.join(DASHBOARD_ROOT, 'data');
const DASHBOARD_PUBLIC_REPORTS_DIR = path.join(DASHBOARD_ROOT, 'public', 'test-reports');
const DASHBOARD_STATUS_FILE = path.join(DASHBOARD_DATA_DIR, 'tests-status.json');
const LOCAL_SUMMARY_FILE = path.join(TESTING_ROOT, 'test-results', 'latest-summary.json');
const RESULTS_JSON_PATH = path.join(TESTING_ROOT, 'test-results', 'results.json');
const HTML_REPORT_DIR = path.join(TESTING_ROOT, 'playwright-report');

function parseArgs() {
  const args = process.argv.slice(2);
  let projects = [];
  let testDirs = ['tests/supplementdb', 'tests/gosmpl'];
  let quick = false;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--projects' && args[i + 1]) {
      projects = args[i + 1].split(',');
      i++;
    } else if (args[i] === '--all') {
      testDirs = ['tests'];
    } else if (args[i] === '--quick') {
      quick = true;
    }
  }

  return { projects, testDirs, quick };
}

function runCommand(command, args, cwd) {
  return new Promise((resolve) => {
    console.log(`\n[TestRunner] Executing: ${command} ${args.join(' ')}`);
    const proc = spawn(command, args, {
      cwd,
      stdio: 'inherit',
      env: { ...process.env, CI: '1' },
    });

    proc.on('close', (code) => {
      resolve(code ?? 1);
    });

    proc.on('error', (err) => {
      console.error('[TestRunner] Failed to start process:', err);
      resolve(1);
    });
  });
}

async function copyDir(src, dest) {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      await copyDir(srcPath, destPath);
    } else {
      await fs.copyFile(srcPath, destPath);
    }
  }
}

function walkSuites(suites, collector) {
  if (!suites || !Array.isArray(suites)) return;

  for (const suite of suites) {
    if (suite.specs && Array.isArray(suite.specs)) {
      for (const spec of suite.specs) {
        if (spec.tests && Array.isArray(spec.tests)) {
          for (const test of spec.tests) {
            collector.push({
              file: suite.file || '',
              suiteTitle: suite.title || '',
              specTitle: spec.title || '',
              projectName: test.projectName || '',
              status: test.status || 'unknown',
              results: test.results || [],
            });
          }
        }
      }
    }
    if (suite.suites) {
      walkSuites(suite.suites, collector);
    }
  }
}

async function generateSummary() {
  console.log('\n[TestRunner] Processing test results into structured dashboard format...');

  let raw;
  try {
    raw = JSON.parse(await fs.readFile(RESULTS_JSON_PATH, 'utf8'));
  } catch (err) {
    console.error('[TestRunner] Could not read results.json:', err.message);
    return null;
  }

  const rawTests = [];
  walkSuites(raw.suites, rawTests);

  const stats = raw.stats || {};
  const totalTests = (stats.expected || 0) + (stats.unexpected || 0) + (stats.flaky || 0) + (stats.skipped || 0);
  const passed = stats.expected || 0;
  const failed = stats.unexpected || 0;
  const flaky = stats.flaky || 0;
  const skipped = stats.skipped || 0;
  const passRate = totalTests > 0 ? Number(((passed / totalTests) * 100).toFixed(1)) : 100;
  const durationMs = Math.round(stats.duration || 0);

  // App breakdown
  const apps = {
    supplementdb: { total: 0, passed: 0, failed: 0, flaky: 0, skipped: 0, passRate: 100, durationMs: 0 },
    gosmpl: { total: 0, passed: 0, failed: 0, flaky: 0, skipped: 0, passRate: 100, durationMs: 0 },
  };

  // Dimensions
  const categories = {
    functionality: { total: 0, passed: 0, failed: 0 },
    accessibility: { total: 0, passed: 0, failed: 0 },
    styling: { total: 0, passed: 0, failed: 0 },
    regional: { total: 0, passed: 0, failed: 0 },
    permissions: { total: 0, passed: 0, failed: 0 },
    core: { total: 0, passed: 0, failed: 0 },
  };

  const devices = {
    desktop: { total: 0, passed: 0, failed: 0 },
    mobile: { total: 0, passed: 0, failed: 0 },
    tablet: { total: 0, passed: 0, failed: 0 },
    regional: { total: 0, passed: 0, failed: 0 },
  };

  const themes = {
    dark: { total: 0, passed: 0, failed: 0 },
    light: { total: 0, passed: 0, failed: 0 },
  };

  const regions = {
    us: { total: 0, passed: 0, failed: 0 },
    uk: { total: 0, passed: 0, failed: 0 },
    de: { total: 0, passed: 0, failed: 0 },
    jp: { total: 0, passed: 0, failed: 0 },
    ca: { total: 0, passed: 0, failed: 0 },
  };

  const failureList = [];

  for (const t of rawTests) {
    const filePath = t.file.toLowerCase();
    const appKey = filePath.includes('supplementdb') ? 'supplementdb' : 'gosmpl';
    const isPassed = t.status === 'expected';
    const isFailed = t.status === 'unexpected';
    const isFlaky = t.status === 'flaky';
    const isSkipped = t.status === 'skipped';

    apps[appKey].total++;
    if (isPassed) apps[appKey].passed++;
    if (isFailed) apps[appKey].failed++;
    if (isFlaky) apps[appKey].flaky++;
    if (isSkipped) apps[appKey].skipped++;

    // Duration sum
    const testDuration = (t.results || []).reduce((acc, r) => acc + (r.duration || 0), 0);
    apps[appKey].durationMs += testDuration;

    // Category
    let catKey = 'functionality';
    if (filePath.includes('accessibility')) catKey = 'accessibility';
    else if (filePath.includes('styling')) catKey = 'styling';
    else if (filePath.includes('regional')) catKey = 'regional';
    else if (filePath.includes('permissions')) catKey = 'permissions';
    else if (filePath.includes('core')) catKey = 'core';

    categories[catKey].total++;
    if (isPassed || isFlaky) categories[catKey].passed++;
    else if (isFailed) categories[catKey].failed++;

    // Project Device & Theme mapping
    const proj = (t.projectName || '').toLowerCase();
    if (proj.includes('mobile')) {
      devices.mobile.total++;
      if (isPassed || isFlaky) devices.mobile.passed++; else if (isFailed) devices.mobile.failed++;
    } else if (proj.includes('tablet')) {
      devices.tablet.total++;
      if (isPassed || isFlaky) devices.tablet.passed++; else if (isFailed) devices.tablet.failed++;
    } else if (proj.includes('regional')) {
      devices.regional.total++;
      if (isPassed || isFlaky) devices.regional.passed++; else if (isFailed) devices.regional.failed++;
    } else {
      devices.desktop.total++;
      if (isPassed || isFlaky) devices.desktop.passed++; else if (isFailed) devices.desktop.failed++;
    }

    if (proj.includes('dark')) {
      themes.dark.total++;
      if (isPassed || isFlaky) themes.dark.passed++; else if (isFailed) themes.dark.failed++;
    } else if (proj.includes('light')) {
      themes.light.total++;
      if (isPassed || isFlaky) themes.light.passed++; else if (isFailed) themes.light.failed++;
    }

    // Regions
    if (proj.includes('en-gb') || proj.includes('uk')) {
      regions.uk.total++;
      if (isPassed || isFlaky) regions.uk.passed++; else if (isFailed) regions.uk.failed++;
    } else if (proj.includes('de-de') || proj.includes('germany')) {
      regions.de.total++;
      if (isPassed || isFlaky) regions.de.passed++; else if (isFailed) regions.de.failed++;
    } else if (proj.includes('ja-jp') || proj.includes('japan')) {
      regions.jp.total++;
      if (isPassed || isFlaky) regions.jp.passed++; else if (isFailed) regions.jp.failed++;
    } else if (proj.includes('fr-ca') || proj.includes('canada')) {
      regions.ca.total++;
      if (isPassed || isFlaky) regions.ca.passed++; else if (isFailed) regions.ca.failed++;
    } else {
      regions.us.total++;
      if (isPassed || isFlaky) regions.us.passed++; else if (isFailed) regions.us.failed++;
    }

    if (isFailed) {
      const lastResult = t.results?.[t.results.length - 1];
      const errorMsg = lastResult?.error?.message || lastResult?.errors?.[0]?.message || 'Assertion error';
      failureList.push({
        app: appKey,
        file: t.file,
        spec: t.specTitle,
        project: t.projectName,
        error: errorMsg.slice(0, 300),
        durationMs: lastResult?.duration || 0,
      });
    }
  }

  // Calc app pass rates
  apps.supplementdb.passRate = apps.supplementdb.total > 0
    ? Number(((apps.supplementdb.passed / apps.supplementdb.total) * 100).toFixed(1))
    : 100;
  apps.gosmpl.passRate = apps.gosmpl.total > 0
    ? Number(((apps.gosmpl.passed / apps.gosmpl.total) * 100).toFixed(1))
    : 100;

  // Determine overall status
  let overallStatus = 'success';
  if (failed > 0) overallStatus = 'error';
  else if (flaky > 0 || passRate < 95) overallStatus = 'warning';

  // Read existing history from dashboard if available
  let history = [];
  try {
    const existing = JSON.parse(await fs.readFile(DASHBOARD_STATUS_FILE, 'utf8'));
    if (Array.isArray(existing.history)) {
      history = existing.history;
    }
  } catch {
    // ignore
  }

  const currentSummary = {
    timestamp: new Date().toISOString(),
    status: overallStatus,
    total_tests: totalTests,
    passed,
    failed,
    flaky,
    skipped,
    pass_rate: passRate,
    duration_ms: durationMs,
    report_url: '/test-reports/index.html',
    apps,
    dimensions: {
      categories,
      devices,
      themes,
      regions,
    },
    failures: failureList,
  };

  // Prepend current to history (retain up to 14 runs)
  const historyItem = {
    timestamp: currentSummary.timestamp,
    status: currentSummary.status,
    total: totalTests,
    passed,
    failed,
    flaky,
    pass_rate: passRate,
    duration_ms: durationMs,
  };

  history = [historyItem, ...history.filter((h) => h.timestamp !== currentSummary.timestamp)].slice(0, 14);
  currentSummary.history = history;

  return currentSummary;
}

async function main() {
  const { projects, testDirs, quick } = parseArgs();

  console.log('====================================================');
  console.log('   NIGHTLY E2E TEST ROUTINE: SUPPLEMENTDB & GOSMPL   ');
  console.log('====================================================');
  console.log(`Timestamp: ${new Date().toISOString()}`);
  console.log(`Target Directories: ${testDirs.join(', ')}`);

  // Build command args
  const playwrightArgs = ['playwright', 'test', ...testDirs];

  if (projects.length > 0) {
    for (const p of projects) {
      playwrightArgs.push(`--project=${p}`);
    }
  } else if (quick) {
    playwrightArgs.push('--project=desktop-chrome-dark');
  }

  // Execute Playwright
  const exitCode = await runCommand('npx', playwrightArgs, TESTING_ROOT);
  console.log(`[TestRunner] Playwright run completed with exit code: ${exitCode}`);

  // Generate Summary
  const summary = await generateSummary();
  if (!summary) {
    console.error('[TestRunner] Failed to generate summary.');
    process.exit(exitCode || 1);
  }

  // Ensure directories exist
  await fs.mkdir(DASHBOARD_DATA_DIR, { recursive: true });
  await fs.mkdir(DASHBOARD_PUBLIC_REPORTS_DIR, { recursive: true });
  await fs.mkdir(path.dirname(LOCAL_SUMMARY_FILE), { recursive: true });

  // Write status JSON
  const summaryJson = JSON.stringify(summary, null, 2);
  await fs.writeFile(DASHBOARD_STATUS_FILE, summaryJson, 'utf8');
  await fs.writeFile(LOCAL_SUMMARY_FILE, summaryJson, 'utf8');
  console.log(`[TestRunner] Saved test status to: ${DASHBOARD_STATUS_FILE}`);

  // Copy HTML report to dashboard public folder
  try {
    await copyDir(HTML_REPORT_DIR, DASHBOARD_PUBLIC_REPORTS_DIR);
    console.log(`[TestRunner] Copied Playwright HTML report to: ${DASHBOARD_PUBLIC_REPORTS_DIR}`);
  } catch (err) {
    console.warn(`[TestRunner] Could not copy HTML report: ${err.message}`);
  }

  console.log('\n====================================================');
  console.log(`SUMMARY: ${summary.passed}/${summary.total_tests} passed (${summary.pass_rate}%) in ${(summary.duration_ms / 1000).toFixed(1)}s`);
  console.log(`STATUS:  ${summary.status.toUpperCase()}`);
  console.log('====================================================\n');

  process.exit(0);
}

main().catch((err) => {
  console.error('[TestRunner] Fatal error:', err);
  process.exit(1);
});
