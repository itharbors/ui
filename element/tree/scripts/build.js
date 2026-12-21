'use strict';

const { join } = require('path');
const { spawn } = require('child_process');

const spawnAsync = function(...cmd) {
    return new Promise((resolve, reject) => {
        const child = spawn('npx', [...cmd], {
            stdio: [0, 1, 2],
            cwd: join(__dirname, '..'),
        });
        child.on('error', reject);
        child.on('exit', (code) => {
            if (code !== 0) {
                reject(new Error(`Command "npx ${cmd.join(' ')}" exited with code ${code}`));
                return;
            }
            resolve();
        });
    });
};

const exec = async function() {
    await spawnAsync('tsc');
    await spawnAsync('esbuild', './source/index.ts', '--bundle', '--format=esm', '--outfile=./bundle/ui-tree.esm.js');
};

exec().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
});
