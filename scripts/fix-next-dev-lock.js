/**
 * Cross-platform fix for stale Next.js dev lock / port conflicts (Windows + macOS + Linux).
 * Replaces fix-next-dev-lock.ps1 for npm predev on non-Windows machines.
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { loadFrontendEnv } = require('./load-env-frontend');

const root = path.join(__dirname, '..');
loadFrontendEnv(root);

const port = String(process.env.FRONTEND_PORT || '3005').trim();
const isWin = process.platform === 'win32';

console.log(`Project: ${root}`);

function killPort(p) {
  try {
    if (isWin) {
      let out = '';
      try {
        out = execSync(`netstat -ano -p tcp | findstr :${p}`, {
          encoding: 'utf8',
          stdio: ['pipe', 'pipe', 'ignore'],
        });
      } catch {
        return;
      }
      const pids = new Set();
      for (const line of out.split('\n')) {
        if (!line.includes('LISTENING')) continue;
        const parts = line.trim().split(/\s+/);
        const pid = parts[parts.length - 1];
        if (pid && /^\d+$/.test(pid)) pids.add(pid);
      }
      for (const pid of pids) {
        try {
          execSync(`taskkill /PID ${pid} /F`, { stdio: 'ignore' });
          console.log(`Stopped process ${pid} on port ${p}.`);
        } catch {
          // process may have already exited
        }
      }
    } else {
      execSync(`lsof -ti tcp:${p} 2>/dev/null | xargs kill -9 2>/dev/null || true`, {
        shell: '/bin/bash',
        stdio: 'ignore',
      });
      console.log(`Cleared listeners on port ${p} (if any).`);
    }
  } catch {
    // no listener on port
  }
}

killPort(port);

if (!isWin) {
  // Brief pause so the OS releases the port before Next starts.
  execSync('sleep 1', { stdio: 'ignore' });
}

const nextDir = path.join(root, '.next');
const lockPath = path.join(nextDir, 'dev', 'lock');

if (!fs.existsSync(nextDir)) {
  console.log('.next not found - nothing to fix. Run: npm run dev');
  process.exit(0);
}

if (fs.existsSync(lockPath)) {
  try {
    fs.chmodSync(lockPath, 0o666);
    fs.unlinkSync(lockPath);
    console.log('Removed lock file.');
  } catch (err) {
    console.error('Could not remove lock file:', err.message);
    console.error(`Delete manually: ${lockPath}`);
    process.exit(1);
  }
}

console.log('Done. Run: npm run dev');
