/* node --test test/ executes this directory as a script on the Node build
   used here. Hand the real file to the test runner and keep its exit code. */
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const file = join(root, 'test', 'build.test.js');
const env = { ...process.env };
for (const key of Object.keys(env)) {
  if (key.startsWith('NODE_TEST') || key === 'NODE_CHANNEL_FD') delete env[key];
}
const run = spawnSync(process.execPath, ['--test', '--test-reporter', 'spec', file], {
  stdio: 'inherit',
  cwd: root,
  env,
});
process.exit(run.status === null ? 1 : run.status);
