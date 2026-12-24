'use strict';

const { mkdirSync, readFileSync, writeFileSync } = require('fs');
const { join } = require('path');
const { spawn } = require('child_process');
const { gzipSync } = require('zlib');
const esbuild = require('esbuild');

const PKG_ROOT = join(__dirname, '..');
const BUNDLE_DIR = join(PKG_ROOT, 'bundle');

// SSOT 对齐 docs/architecture/styling-contract.md：@itharbors/ui-graph 核心引擎及内置主题包净体积预算（不含 ui-core）
const GRAPH_BUNDLE_BUDGETS_KB = [
    { outFile: 'ui-graph.esm.js', entry: 'source/index.ts', budgetKB: 16.5 },
    { outFile: 'flow-chart.esm.js', entry: 'source/theme/flow-chart.ts', budgetKB: 17.5 },
    { outFile: 'class-diagram.esm.js', entry: 'source/theme/class-diagram.ts', budgetKB: 18.0 },
];

/**
 * 保护模板字符串中的 ${...} 动态插值表达式，仅压缩静态模板文本片段，确保不破坏运行时语义
 */
function minifyTemplatePreservingExpressions(raw, minifyStatic) {
    const expressions = [];
    let masked = '';
    let i = 0;

    while (i < raw.length) {
        if (raw[i] === '$' && raw[i + 1] === '{') {
            let depth = 1;
            let j = i + 2;
            while (j < raw.length && depth > 0) {
                const ch = raw[j];
                if (ch === "'" || ch === '"' || ch === '`') {
                    const quote = ch;
                    j += 1;
                    while (j < raw.length && raw[j] !== quote) {
                        if (raw[j] === '\\') j += 1;
                        j += 1;
                    }
                } else if (ch === '{') {
                    depth += 1;
                } else if (ch === '}') {
                    depth -= 1;
                }
                j += 1;
            }
            const token = `__UI_TPL_EXPR_${expressions.length}__`;
            expressions.push(raw.slice(i, j));
            masked += token;
            i = j;
        } else {
            masked += raw[i];
            i += 1;
        }
    }

    let minified = minifyStatic(masked);
    expressions.forEach((expr, idx) => {
        minified = minified.replace(`__UI_TPL_EXPR_${idx}__`, () => expr);
    });
    return minified;
}

const inlineTemplateMinifyPlugin = {
    name: 'inline-template-minify',
    setup(build) {
        build.onLoad({ filter: /\.(ts|js)$/ }, (args) => {
            let src = readFileSync(args.path, 'utf8');
            src = src.replace(/\/\*css\*\/`([\s\S]*?)`/g, (_m, css) => {
                const minCss = minifyTemplatePreservingExpressions(css, (s) =>
                    s
                        .replace(/\/\*[\s\S]*?\*\//g, '')
                        .replace(/\s+/g, ' ')
                        .replace(/\s*([{}:;,>])\s*/g, '$1')
                        .replace(/;}/g, '}')
                        .trim(),
                );
                return '`' + minCss + '`';
            });
            src = src.replace(/\/\*(?:html|svg)\*\/`([\s\S]*?)`/g, (_m, html) => {
                const minHtml = minifyTemplatePreservingExpressions(html, (s) =>
                    s
                        .replace(/<!--[\s\S]*?-->/g, '')
                        .replace(/>\s+</g, '><')
                        .replace(/\s+/g, ' ')
                        .trim(),
                );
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

async function measureAndBuildEntry(entryRelPath, outFileName, budgetKB) {
    const entryAbs = join(PKG_ROOT, entryRelPath);

    // 1. 测量不含 @itharbors/ui-core 的引擎净 Min + Gzip 体积并校验预算红线
    const ownRes = await esbuild.build({
        entryPoints: [entryAbs],
        bundle: true,
        minify: true,
        target: 'es2022',
        format: 'esm',
        external: ['@itharbors/ui-core'],
        plugins: [inlineTemplateMinifyPlugin],
        write: false,
    });
    const ownMin = Buffer.from(ownRes.outputFiles[0].contents);
    const ownGzip = gzipSync(ownMin, { level: 9 });

    // 2. 输出供浏览器与预览站直引的独立压缩 ESM bundle（内联 @itharbors/ui-core）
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

    const ownGzipKB = ownGzip.length / 1024;
    const budgetBytes = Math.round(budgetKB * 1024);

    console.log(
        `  [size] ${outFileName.padEnd(24)} | own: ${(ownMin.length / 1024).toFixed(2)} KB min, ${ownGzipKB.toFixed(2)} KB gzip (budget <= ${budgetKB.toFixed(2)} KB) | standalone(+core): ${(standaloneGzip.length / 1024).toFixed(2)} KB gzip`,
    );

    if (ownGzip.length > budgetBytes) {
        return `@itharbors/ui-graph exceeded Gzip budget for ${outFileName}: ${ownGzip.length}B (${ownGzipKB.toFixed(2)} KB) > ${budgetBytes}B (${budgetKB.toFixed(2)} KB)`;
    }
    return null;
}

const exec = async function () {
    await spawnAsync('tsc');

    const errors = [];
    for (const item of GRAPH_BUNDLE_BUDGETS_KB) {
        const err = await measureAndBuildEntry(item.entry, item.outFile, item.budgetKB);
        if (err) errors.push(err);
    }

    if (errors.length > 0) {
        throw new Error(errors.join('\n'));
    }

    // Import the existing graph engine so both presets register into the consumer's registry.
    for (const name of ['flow-chart', 'class-diagram']) {
        await esbuild.build({
            entryPoints: [join(PKG_ROOT, 'source/theme', name + '.ts')],
            outfile: join(BUNDLE_DIR, name + '.preset.js'),
            bundle: true, minify: true, format: 'esm', target: 'es2022',
            plugins: [inlineTemplateMinifyPlugin, {
                name: 'shared-graph',
                setup(build) {
                    build.onResolve({ filter: /^\.\.\/(index|manager)$/ }, () => ({
                        path: './ui-graph.esm.js', external: true,
                    }));
                },
            }],
        });
    }

    writeFileSync(join(BUNDLE_DIR, 'package.json'), JSON.stringify({ type: 'module' }, null, 2) + '\n');
};

exec().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
});
