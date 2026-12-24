'use strict';

const { mkdirSync, readFileSync, writeFileSync } = require('fs');
const { join } = require('path');
const { spawn } = require('child_process');
const { gzipSync } = require('zlib');
const esbuild = require('esbuild');

const PKG_ROOT = join(__dirname, '..');
const SOURCE_DIR = join(PKG_ROOT, 'source');
const BUNDLE_DIR = join(PKG_ROOT, 'bundle');

// Gzip budget gate for @itharbors/ui-themes runtime ESM helper (<= 1.50 KB gzip)
const THEMES_ESM_BUDGET_BYTES = Math.round(1.5 * 1024);

const SKINS = ['modern', 'cyber', 'ide'];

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

/**
 * Transforms `[data-ui-skin="<skin>"]` into `:where(:root:not([data-ui-skin]), [data-ui-skin="<skin>"])`
 * for standalone single-skin CSS imports (`import '@itharbors/ui-themes/ide.css'`), enabling:
 *   1. Immediate default activation with zero HTML attributes required;
 *   2. Explicit subtree or root activation via `data-ui-skin="ide"`;
 *   3. Clean deactivation if `data-ui-skin="wireframe"` (or another skin) is toggled at runtime.
 */
function toStandaloneSkinCss(rawCss, skinName) {
    const token = `[data-ui-skin="${skinName}"]`;
    const replacement = `:where(:root:not([data-ui-skin]), [data-ui-skin="${skinName}"])`;
    return rawCss.split(token).join(replacement);
}

const exec = async function () {
    await spawnAsync('tsc');

    mkdirSync(BUNDLE_DIR, { recursive: true });

    // 1. Build & budget-check bundle/ui-themes.esm.js
    const esmRes = await esbuild.build({
        entryPoints: [join(SOURCE_DIR, 'index.ts')],
        bundle: true,
        minify: true,
        target: 'es2022',
        format: 'esm',
        write: false,
    });

    const esmMin = Buffer.from(esmRes.outputFiles[0].contents);
    const esmGzip = gzipSync(esmMin, { level: 9 });
    writeFileSync(join(BUNDLE_DIR, 'ui-themes.esm.js'), esmMin);

    console.log(
        `  [size] ${'ui-themes.esm.js'.padEnd(24)} | own: ${(esmMin.length / 1024).toFixed(2)} KB min, ${(esmGzip.length / 1024).toFixed(2)} KB gzip (budget <= 1.50 KB)`,
    );

    if (esmGzip.length > THEMES_ESM_BUDGET_BYTES) {
        throw new Error(
            `@itharbors/ui-themes exceeded Gzip budget for ui-themes.esm.js: ${esmGzip.length}B > ${THEMES_ESM_BUDGET_BYTES}B`,
        );
    }

    // 2. Build standalone single-theme CSS bundles (modern.css, cyber.css, ide.css) + dynamic switcher skins.css
    const layout = await esbuild.transform(readFileSync(join(SOURCE_DIR, 'layout.css'), 'utf8'), {
        loader: 'css', minify: true,
    });
    writeFileSync(join(BUNDLE_DIR, 'layout.css'), layout.code);
    const rawSkinBodies = [];
    for (const skin of SKINS) {
        const raw = readFileSync(join(SOURCE_DIR, `${skin}.css`), 'utf8');
        const strippedOrder = raw.replace(/@layer\s+ui-base\s*,\s*ui-themes\s*;\s*/g, '');
        rawSkinBodies.push(strippedOrder);

        const standaloneSource = `@layer ui-base, ui-themes;\n${toStandaloneSkinCss(strippedOrder, skin)}`;
        const minRes = await esbuild.transform(standaloneSource, {
            loader: 'css',
            minify: true,
        });
        const buf = Buffer.from(minRes.code, 'utf8');
        const gz = gzipSync(buf, { level: 9 });
        writeFileSync(join(BUNDLE_DIR, `${skin}.css`), buf);
        console.log(
            `  [size] ${`${skin}.css`.padEnd(24)} | css: ${(buf.length / 1024).toFixed(2)} KB min, ${(gz.length / 1024).toFixed(2)} KB gzip (standalone + [data-ui-skin="${skin}"])`,
        );
    }

    const combinedSkinsSource = [
        '@layer ui-base, ui-themes;',
        `@layer ${SKINS.map((s) => `ui-themes.${s}`).join(', ')};`,
        ...rawSkinBodies,
    ].join('\n');
    const combinedMinRes = await esbuild.transform(combinedSkinsSource, {
        loader: 'css',
        minify: true,
    });
    const skinsBuf = Buffer.from(combinedMinRes.code, 'utf8');
    const skinsGz = gzipSync(skinsBuf, { level: 9 });
    writeFileSync(join(BUNDLE_DIR, 'skins.css'), skinsBuf);
    console.log(
        `  [size] ${'skins.css'.padEnd(24)} | css: ${(skinsBuf.length / 1024).toFixed(2)} KB min, ${(skinsGz.length / 1024).toFixed(2)} KB gzip (all 3 @layer skins switcher)`,
    );

    writeFileSync(
        join(BUNDLE_DIR, 'package.json'),
        JSON.stringify(
            {
                type: 'module',
                sideEffects: ['./*.css'],
            },
            null,
            2,
        ) + '\n',
    );
};

exec().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
});
