import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

export function durationMs(value, fallback) {
  if (value === undefined) return fallback;
  const match = /^(\d+(?:\.\d+)?)(ms|s|m|h)?$/.exec(value);
  const units = { ms: 1, s: 1000, m: 60000, h: 3600000 };
  const result = match && Number(match[1]) * units[match[2] || 's'];
  if (!result || !Number.isSafeInteger(result) || result > 2147483647) {
    throw new Error('Build timeout must be a positive bounded duration, such as 3m.');
  }
  return result;
}

export function buildCommand(platform, root, executable = process.execPath) {
  // Preserve the existing managed Linux/macOS environment wrapper unchanged.
  return platform === 'win32'
    ? { command: executable, args: [resolve(root, 'node_modules/vinext/dist/cli.js'), 'build'] }
    : { command: 'bash', args: [resolve(root, 'scripts/build-verified.sh')] };
}

export function runBuild() {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const invocation = buildCommand(process.platform, root);
  const timeout = durationMs(process.env.SITES_BUILD_TIMEOUT, 180000);
  const child = spawn(invocation.command, invocation.args, {
    cwd: root, stdio: 'inherit', shell: false, windowsHide: true,
  });
  let timedOut = false;
  // Windows has neither Bash nor GNU timeout. Kill only this build process tree.
  const timer = process.platform === 'win32' ? setTimeout(() => {
    timedOut = true;
    console.error('Build exceeded its timeout; stopping this build process tree.');
    if (child.pid) {
      const killer = spawn('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], {
        stdio: 'ignore', windowsHide: true, shell: false,
      });
      killer.on('error', () => child.kill());
      killer.on('exit', code => { if (code !== 0) child.kill(); });
    }
  }, timeout) : undefined;
  child.on('error', error => {
    clearTimeout(timer);
    console.error(`Could not start build: ${error.message}`);
    process.exitCode = 1;
  });
  child.on('exit', (code, signal) => {
    clearTimeout(timer);
    process.exitCode = timedOut ? 124 : code ?? (signal ? 1 : 0);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runBuild();
}
