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
    await spawnAsync('esbuild', './source/index.ts', '--outfile=./bundle/ui-graph.esm.js', '--bundle', '--format=esm');
    await spawnAsync('esbuild', './source/theme/class-diagram.ts', '--outfile=./bundle/class-diagram.esm.js', '--bundle', '--format=esm');
    await spawnAsync('esbuild', './source/theme/flow-chart.ts', '--outfile=./bundle/flow-chart.esm.js', '--bundle', '--format=esm');
};

exec().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
});
