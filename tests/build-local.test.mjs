import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { buildCommand, durationMs } from '../scripts/build-local.mjs';

test('Windows build invokes the installed CLI without shell interpolation', () => {
  const root = resolve('project with spaces');
  assert.deepEqual(buildCommand('win32', root, 'node executable'), {
    command: 'node executable', args: [resolve(root, 'node_modules/vinext/dist/cli.js'), 'build'],
  });
});
test('non-Windows retains the existing environment and timeout wrapper', () => {
  for (const platform of ['linux', 'darwin']) {
    const root = resolve('project');
    assert.deepEqual(buildCommand(platform, root), {
      command: 'bash', args: [resolve(root, 'scripts/build-verified.sh')],
    });
  }
});
test('duration parser accepts bounded explicit units and defaults', () => {
  assert.equal(durationMs(undefined, 180000), 180000);
  for (const [input, expected] of [['3m', 180000], ['10s', 10000], ['1.5s', 1500], ['1h', 3600000], ['50ms', 50], ['3', 3000]]) {
    assert.equal(durationMs(input, 1), expected);
  }
});
test('invalid and disabled/overflowing timeouts fail before starting build', () => {
  for (const input of ['', '0', '-1s', 'NaN', 'Infinity', '3m; echo secret', '999999999h', '0.1ms']) {
    assert.throws(() => durationMs(input, 1), /positive bounded duration/);
  }
});
