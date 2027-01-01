const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const src = path.join(root, 'shared', 'engine.js');
const dstDir = path.join(root, 'public', 'shared');
const dst = path.join(dstDir, 'engine.js');

fs.mkdirSync(dstDir, { recursive: true });
fs.copyFileSync(src, dst);
console.log('[build:pages] Synced shared/engine.js -> public/shared/engine.js (' + fs.statSync(dst).size + ' bytes)');
