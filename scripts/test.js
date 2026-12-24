'use strict';

const { existsSync, readdirSync } = require('fs');
const { join } = require('path');
const { spawn } = require('child_process');

const spawnAsync = function(bin, cwd, ...cmd) {
    return new Promise((resolve) => {
        const child = spawn(bin, [...cmd], {
            stdio: [0, 1, 2],
            cwd,
        });
        child.on('exit', (code) => {
            resolve(code ?? 1);
        });
    });
};

const exec = async function() {
    const rootDir = join(__dirname, '..');
    const elementDir = join(rootDir, 'element');

    if (!existsSync(join(rootDir, 'node_modules'))) {
        const installCode = await spawnAsync('npm', rootDir, 'install');
        if (installCode !== 0) {
            process.exit(installCode);
        }
    }

    const names = readdirSync(elementDir, { withFileTypes: true })
        .filter((d) => d.isDirectory() && existsSync(join(elementDir, d.name, 'package.json')))
        .map((d) => d.name)
        .sort((a, b) => (a === 'core' ? -1 : b === 'core' ? 1 : a.localeCompare(b)));

    for (const name of names) {
        const dir = join(elementDir, name);
        if (!existsSync(join(dir, 'test'))) continue;
        console.log(`[test] Running mocha in element/${name}`);
        const mochaCode = await spawnAsync('npx', dir, 'mocha');
        if (mochaCode !== 0) {
            process.exit(mochaCode);
        }
    }

    const rootTestDir = join(rootDir, 'test');
    if (existsSync(rootTestDir)) {
        console.log('[test] Running workspace contract tests in test/');
        const rootMochaCode = await spawnAsync('npx', rootDir, 'mocha', './test/**/*.spec.js');
        if (rootMochaCode !== 0) {
            process.exit(rootMochaCode);
        }
    }
};

exec().catch((err) => {
    console.error(err);
    process.exit(1);
});
