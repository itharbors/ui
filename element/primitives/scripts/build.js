'use strict';

const { mkdirSync, readFileSync, writeFileSync } = require('fs');
const { join } = require('path');
const { spawn } = require('child_process');
const { gzipSync } = require('zlib');
const esbuild = require('esbuild');

const PKG_ROOT = join(__dirname, '..');
const BUNDLE_DIR = join(PKG_ROOT, 'bundle');

const COMPONENT_BUDGETS_KB = [
    { name: 'text', entry: 'source/text/index.ts', budgetKB: 0.6 },
    { name: 'panel', entry: 'source/panel/index.ts', budgetKB: 0.8 },
    { name: 'divider', entry: 'source/divider/index.ts', budgetKB: 0.8 },
    { name: 'button', entry: 'source/button/index.ts', budgetKB: 1.5 },
    { name: 'input', entry: 'source/input/index.ts', budgetKB: 1.5 },
    { name: 'number', entry: 'source/number/index.ts', budgetKB: 2.0 },
    { name: 'checkbox', entry: 'source/checkbox/index.ts', budgetKB: 1.2 },
    { name: 'switch', entry: 'source/switch/index.ts', budgetKB: 1.0 },
    { name: 'popup', entry: 'source/popup/index.ts', budgetKB: 2.0 },
    { name: 'select', entry: 'source/select/index.ts', budgetKB: 2.5, peerMatch: '/popup/' },
];

const TOTAL_PRIMITIVES_BUDGET_KB = 10.0;

const inlineTemplateMinifyPlugin = {
    name: 'inline-template-minify',
    setup(build) {
        build.onLoad({ filter: /\.(ts|js)$/ }, (args) => {
            let src = readFileSync(args.path, 'utf8');
            src = src.replace(/\/\*css\*\/`([\s\S]*?)`/g, (_m, css) => {
                const minCss = css
                    .replace(/\/\*[\s\S]*?\*\//g, '')
                    .replace(/\s+/g, ' ')
                    .replace(/\s*([{}:;,>])\s*/g, '$1')
                    .replace(/;}/g, '}')
                    .replace(/="([a-zA-Z_-][a-zA-Z0-9_-]*)"/g, '=$1')
                    .trim();
                return '`' + minCss + '`';
            });
            src = src.replace(/\/\*html\*\/`([\s\S]*?)`/g, (_m, html) => {
                const minHtml = html
                    .replace(/>\s+</g, '><')
                    .replace(/\s+/g, ' ')
                    .replace(/="([a-zA-Z0-9_-]+)"/g, '=$1')
                    .trim();
                return '`' + minHtml + '`';
            });
            return { contents: src, loader: args.path.endsWith('.ts') ? 'ts' : 'js' };
        });
    },
};

const spawnAsync = function (...cmd) {
    return new Promise((resolve, reject) => {
        const child = spawn('npx', [...cmd], {
            stdio: [0, 1, 2],
            cwd: PKG_ROOT,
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

async function measureAndBuildEntry(entryRelPath, outFileName, budgetKB, peerMatch = null) {
    const entryAbs = join(PKG_ROOT, entryRelPath);
    const plugins = [inlineTemplateMinifyPlugin];
    if (peerMatch) {
        plugins.unshift({
            name: 'peer-external',
            setup(b) {
                b.onResolve({ filter: /.*/ }, (args) => {
                    if (args.importer && args.path.includes(peerMatch)) {
                        return { path: args.path, external: true };
                    }
                    return null;
                });
            },
        });
    }

    // 1. 测量不含 ui-core（及已独立计入预算的兄弟原语）的组件净 Min + Gzip 体积并校验红线
    const pureRes = await esbuild.build({
        entryPoints: [entryAbs],
        bundle: true,
        minify: true,
        target: 'es2022',
        format: 'esm',
        external: ['@itharbors/ui-core'],
        plugins,
        write: false,
    });
    const pureMin = Buffer.from(pureRes.outputFiles[0].contents);
    const pureGzip = gzipSync(pureMin, { level: 9 });

    // 2. 生成供浏览器直引的独立 ESM bundle（内联 ui-core）
    const standaloneRes = await esbuild.build({
        entryPoints: [entryAbs],
        bundle: true,
        minify: true,
        target: 'es2022',
        format: 'esm',
        plugins: [inlineTemplateMinifyPlugin],
        write: false,
    });
    const standaloneMin = Buffer.from(standaloneRes.outputFiles[0].contents);
    const standaloneGzip = gzipSync(standaloneMin, { level: 9 });

    mkdirSync(BUNDLE_DIR, { recursive: true });
    writeFileSync(join(BUNDLE_DIR, outFileName), standaloneMin);

    const pureGzipKB = pureGzip.length / 1024;
    const budgetBytes = Math.round(budgetKB * 1024);

    console.log(
        `  [size] ${outFileName.padEnd(24)} | own: ${(pureMin.length / 1024).toFixed(2)} KB min, ${pureGzipKB.toFixed(2)} KB gzip (budget <= ${budgetKB.toFixed(2)} KB) | standalone(+core): ${(standaloneGzip.length / 1024).toFixed(2)} KB gzip`,
    );

    if (pureGzip.length > budgetBytes) {
        return `Bundle budget exceeded for ${outFileName}: ${pureGzip.length}B (${pureGzipKB.toFixed(2)} KB) > ${budgetBytes}B (${budgetKB.toFixed(2)} KB)`;
    }
    return null;
}

const exec = async function () {
    await spawnAsync('tsc');

    const errors = [];
    for (const item of COMPONENT_BUDGETS_KB) {
        const err = await measureAndBuildEntry(item.entry, `${item.name}.esm.js`, item.budgetKB, item.peerMatch || null);
        if (err) errors.push(err);
    }

    const totalErr = await measureAndBuildEntry('source/index.ts', 'ui-primitives.esm.js', TOTAL_PRIMITIVES_BUDGET_KB);
    if (totalErr) errors.push(totalErr);

    if (errors.length > 0) {
        throw new Error(errors.join('\n'));
    }
};

exec().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
});
