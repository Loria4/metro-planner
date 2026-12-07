const { spawnSync } = require('node:child_process');
const path = require('node:path');
for (const test of ['verify.cjs', 'verify-decision.cjs', 'verify-owned.cjs', 'verify-flow.cjs', 'verify-optimal.cjs', 'verify-worker.cjs', 'verify-expenses.cjs', 'verify-refunds.cjs', 'verify-refund-ui.cjs', 'verify-forecast.cjs', 'verify-actual.cjs', 'verify-actual-ui.cjs', 'verify-framework.cjs', 'verify-framework-ui.cjs', 'verify-user-journey.cjs', 'verify-prediction-navigation.cjs', 'verify-portability.cjs', 'verify-local-open.cjs', 'verify-usage-counts.cjs', 'verify-clock-usage.cjs', 'verify-wizard.cjs']) {
  const result = spawnSync(process.execPath, [test], { cwd: path.resolve(__dirname, '..'), stdio: 'inherit' });
  if (result.error) { console.error(result.error); process.exit(1); }
  if (result.status !== 0) process.exit(result.status || 1);
}
