const path = require('path');
const { loadFrontendEnv, assertRequiredFrontendEnv } = require('./load-env-frontend');
const { spawnNext } = require('./spawn-next');

const root = path.join(__dirname, '..');
loadFrontendEnv(root);
assertRequiredFrontendEnv();

const port =
  (process.env.PORT && String(process.env.PORT).trim()) ||
  String(process.env.FRONTEND_PORT).trim();

const child = spawnNext('start', port, root, process.env);

child.on('error', (err) => {
  console.error('Failed to start Next.js:', err);
  process.exit(1);
});
child.on('exit', (code) => process.exit(code ?? 0));
