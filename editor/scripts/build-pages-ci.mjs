import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const editor = fileURLToPath(new URL('../', import.meta.url));

function run(args, cwd) {
  const result = spawnSync('npm', args, { cwd, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run(['ci', '--include=dev', '--no-audit', '--no-fund'], editor);
run(['run', 'build:pages'], editor);
