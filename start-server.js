const path = require('path');
const { loadFrontendEnv, assertRequiredFrontendEnv } = require('./scripts/load-env-frontend');
const { spawnNext } = require('./scripts/spawn-next');

loadFrontendEnv(__dirname);
assertRequiredFrontendEnv();

const port =
  (process.env.PORT && String(process.env.PORT).trim()) ||
  String(process.env.FRONTEND_PORT).trim();

const child = spawnNext('start', port, __dirname, process.env);

child.on('error', (error) => {
  console.error('Failed to start Next.js server:', error);
  process.exit(1);
});

child.on('exit', (code) => {
  if (code !== 0) {
    console.error(`Next.js server exited with code ${code}`);
  }
  process.exit(code || 0);
});
