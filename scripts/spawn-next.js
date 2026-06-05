const { spawn } = require('child_process');
const path = require('path');

/**
 * Start Next.js CLI in a way that works on Windows, macOS, and Linux.
 * @param {'dev'|'start'} mode
 * @param {string|number} port
 * @param {string} root - project root (hrms_frontend)
 * @param {NodeJS.ProcessEnv} env
 */
function spawnNext(mode, port, root, env = process.env) {
  const host = '0.0.0.0';
  const portStr = String(port).trim();
  const nextCli = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
  const isWin = process.platform === 'win32';

  let command;
  let args;
  let shell = false;

  if (isWin) {
    command = path.join(root, 'node_modules', '.bin', 'next.cmd');
    args = [mode, '-H', host, '-p', portStr];
    shell = true;
  } else {
    command = process.execPath;
    args = [nextCli, mode, '-H', host, '-p', portStr];
  }

  return spawn(command, args, {
    cwd: root,
    stdio: 'inherit',
    shell,
    env,
  });
}

module.exports = { spawnNext };
