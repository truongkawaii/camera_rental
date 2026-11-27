import { spawnSync } from 'node:child_process';
const groups = {
  typecheck: [['user-fontend', ['npm', 'run', 'typecheck']]],
  lint: [['.', ['node', 'user-fontend/node_modules/eslint/bin/eslint.js', '--config', 'verification/eslint.config.mjs', 'backend', 'frontend/src', 'frontend/vite.config.js', 'verification']], ['user-fontend', ['npm', 'run', 'lint']]],
  test: [['backend', ['npm', 'test']]],
  integration: [['backend', ['node', '--test', '--test-concurrency=1', 'test/photoboothIntegration.test.js', 'test/rentalCancellationIntegration.test.js']]],
  build: [['frontend', ['npm', 'run', 'build']], ['user-fontend', ['npm', 'run', 'build']]],
};
const selected = process.argv[2] || 'all';
if (selected !== 'all' && !groups[selected]) {
  console.error(`Usage: ${Object.keys(groups).join('|')}|all`);
  process.exit(2);
}
if (selected === 'integration' && !process.env.PB_TEST_DATABASE_URL) {
  console.error('Integration requires the disposable database provided by scripts/verify.sh integration');
  process.exit(2);
}
let failed = false;
for (const name of selected === 'all' ? ['typecheck', 'lint', 'test', 'build'] : [selected]) {
  for (const [cwd, [command, ...args]] of groups[name]) {
    console.log(`\n[${name}] ${cwd}: ${command} ${args.join(' ')}`);
    const result = spawnSync(command, args, { cwd, stdio: 'inherit' });
    if (result.status !== 0) failed = true;
  }
}
process.exitCode = failed ? 1 : 0;
