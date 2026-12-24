'use strict';

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PKG_ROOT = path.join(__dirname, '..');
const REPO_ROOT = path.join(PKG_ROOT, '../..');
const DATA_DIR = path.join(PKG_ROOT, 'data');
const BIN_FILE = path.join(PKG_ROOT, 'bin/itharbors-ui.js');

function spawnTsc() {
    return new Promise((resolve, reject) => {
        const child = spawn('npx', ['tsc'], {
            stdio: [0, 1, 2],
            cwd: PKG_ROOT,
        });
        child.on('error', reject);
        child.on('exit', (code) => {
            if (code !== 0) {
                reject(new Error(`tsc exited with code ${code} in element/cli`));
                return;
            }
            resolve();
        });
    });
}

function syncRootSnapshotsIfPresent() {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    for (const fileName of ['custom-elements.json', 'blueprints.json', 'llms.txt']) {
        const rootFile = path.join(REPO_ROOT, fileName);
        const targetFile = path.join(DATA_DIR, fileName);
        if (fs.existsSync(rootFile)) {
            fs.copyFileSync(rootFile, targetFile);
        }
    }
}

async function exec() {
    syncRootSnapshotsIfPresent();
    await spawnTsc();
    if (fs.existsSync(BIN_FILE)) {
        try {
            fs.chmodSync(BIN_FILE, 0o755);
        } catch {
            // Ignore chmod errors on non-POSIX filesystems
        }
    }
    console.log('  [cli] Built @itharbors/ui-cli (zero runtime dependencies + synced data/ snapshots)');
}

exec().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
});
