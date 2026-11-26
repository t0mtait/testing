// @ts-check
const { test, expect } = require('@playwright/test');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const SMPL_ROOT = path.resolve(__dirname, '..', '..', '..', 'smpl');

test.describe('GoSMPL.app - Core Engine, Domain Logic & Security Suites', () => {
  test('all 11 smpl core backend, security, and lifecycle suites MUST pass with 0 failures', async () => {
    // Executes the smpl test runner covering:
    // 1. scoring.test.ts (declutter scoring algorithm)
    // 2. auth.test.ts (scrypt password hashing, session tokens, case-insensitive email, ownership isolation)
    // 3. money.test.ts (strict null vs 0 money semantics, sales proceeds)
    // 4. dates.test.ts (calendar dates and quarter formatting)
    // 5. sort.test.ts (table sort and filter engine)
    // 6. stats.test.ts (analytics calculations, by-category distribution, purgatory calculations)
    // 7. backup.test.ts (database backups, auto-backup trigger)
    // 8. lifecycle.test.ts (end-to-end user lifecycle through DB & auth)
    // 9. features.test.ts (bulk item actions, photo cleanup, formatFileSize)
    // 10. permissions.test.ts (permissions, boundaries, cross-tenant isolation, what user should & should not do)
    // 11. import.test.mjs (workbook and CSV importer)

    const result = spawnSync('npm', ['test'], {
      cwd: SMPL_ROOT,
      encoding: 'utf8',
      env: { ...process.env, CI: '1' },
      timeout: 60000,
    });

    const output = (result.stdout || '') + (result.stderr || '');

    // Assert process exited cleanly
    expect(result.status, `smpl npm test exited with code ${result.status}:\n${output}`).toBe(0);

    // Assert that each suite ran
    expect(output).toContain('scoring');
    expect(output).toContain('auth');
    expect(output).toContain('money');
    expect(output).toContain('dates');
    expect(output).toContain('sort');
    expect(output).toContain('stats');
    expect(output).toContain('backup');
    expect(output).toContain('lifecycle');
    expect(output).toContain('features');
    expect(output).toContain('permissions');
    expect(output).toContain('import');

    // Confirm zero failures
    expect(output).not.toMatch(/\b[1-9]\d* failed\b/);
    expect(output).not.toMatch(/\bFAIL\b/);
  });
});
