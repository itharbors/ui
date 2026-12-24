'use strict';

const { existsSync, readdirSync, readFileSync } = require('fs');
const { join } = require('path');
const { spawn } = require('child_process');

const spawnNPMAsync = function(cwd, ...cmd) {
    return new Promise((resolve, reject) => {
        const child = spawn('npm', [...cmd], {
            stdio: [0, 1, 2],
            cwd,
        });
        child.on('error', reject);
        child.on('exit', (code) => {
            if (code !== 0) {
                reject(new Error(`Command "npm ${cmd.join(' ')}" exited with code ${code} in ${cwd}`));
                return;
            }
            resolve();
        });
    });
};

/**
 * Resolve topological build order across element/* workspaces
 */
function resolvePackageOrder(elementDir) {
    const entries = readdirSync(elementDir, { withFileTypes: true })
        .filter((dirent) => dirent.isDirectory() && existsSync(join(elementDir, dirent.name, 'package.json')));

    const pkgMap = new Map();
    for (const dirent of entries) {
        const dir = join(elementDir, dirent.name);
        const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
        pkgMap.set(pkg.name, {
            folder: dirent.name,
            dir,
            deps: Object.keys({
                ...pkg.dependencies,
                ...pkg.peerDependencies,
            }),
        });
    }

    const visited = new Set();
    const visiting = new Set();
    const ordered = [];

    function visit(pkgName) {
        if (visited.has(pkgName)) {
            return;
        }
        if (visiting.has(pkgName)) {
            throw new Error(`Circular workspace dependency detected around ${pkgName}`);
        }
        const info = pkgMap.get(pkgName);
        if (!info) {
            return;
        }
        visiting.add(pkgName);
        for (const dep of info.deps) {
            if (pkgMap.has(dep)) {
                visit(dep);
            }
        }
        visiting.delete(pkgName);
        visited.add(pkgName);
        ordered.push(info);
    }

    for (const pkgName of Array.from(pkgMap.keys()).sort()) {
        visit(pkgName);
    }

    return ordered;
}

const exec = async function() {
    const rootDir = join(__dirname, '..');
    const elementDir = join(rootDir, 'element');

    if (!existsSync(join(rootDir, 'node_modules'))) {
        await spawnNPMAsync(rootDir, 'install');
    }

    const packages = resolvePackageOrder(elementDir);
    for (const pkg of packages) {
        console.log(`[build] Building element/${pkg.folder}...`);
        await spawnNPMAsync(pkg.dir, 'run', 'build');
    }

    const { generateCEM } = require('./cem');
    await generateCEM({ write: true });
};

exec().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
});
