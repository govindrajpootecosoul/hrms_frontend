const path = require('path');
const { loadFrontendEnv, assertRequiredFrontendEnv, printDevHint } = require('./load-env-frontend');
const { spawnNext } = require('./spawn-next');

const root = path.join(__dirname, '..');
loadFrontendEnv(root);
assertRequiredFrontendEnv();
printDevHint();

const port = String(process.env.FRONTEND_PORT).trim();
const child = spawnNext('dev', port, root, process.env);

child.on('error', (err) => {
  console.error('Failed to start Next.js:', err);
  process.exit(1);
});
child.on('exit', (code) => process.exit(code ?? 0));
