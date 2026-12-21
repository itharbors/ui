'use strict';

const { readFileSync } = require('fs');
const { join } = require('path');
const { spawn } = require('child_process');
const { gzipSync } = require('zlib');
const esbuild = require('esbuild');

const PKG_ROOT = join(__dirname, '..');
const CORE_GZIP_BUDGET_BYTES = Math.round(3.5 * 1024); // <= 3.5 KB

/**
 * 构建期压缩源码中 /*css* / 与 /*html* / 模板字面量内的空白与注释，不改变运行时语义
 */
const inlineTemplateMinifyPlugin = {
    name: 'inline-template-minify',
    setup(build) {
        build.onLoad({ filter: /\.ts$/ }, (args) => {
            let src = readFileSync(args.path, 'utf8');
            src = src.replace(/`(\s*(?::root|:host|\[data-ui-theme)[\s\S]*?)`/g, (_m, css) => {
                const minCss = css
                    .replace(/\/\*[\s\S]*?\*\//g, '')
                    .replace(/\s+/g, ' ')
                    .replace(/\s*([{}:;,>])\s*/g, '$1')
                    .replace(/;}/g, '}')
                    .trim();
                return '`' + minCss + '`';
            });
            return { contents: src, loader: 'ts' };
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

const exec = async function () {
    await spawnAsync('tsc');

    const result = await esbuild.build({
        entryPoints: [join(PKG_ROOT, 'source/index.ts')],
        bundle: true,
        minify: true,
        mangleProps: /^_/,
        target: 'es2020',
        format: 'esm',
        plugins: [inlineTemplateMinifyPlugin],
        write: false,
    });

    const minBuf = Buffer.from(result.outputFiles[0].contents);
    const gzBuf = gzipSync(minBuf, { level: 9 });
    const gzKB = (gzBuf.length / 1024).toFixed(2);
    const minKB = (minBuf.length / 1024).toFixed(2);

    console.log(
        `  [size] @itharbors/ui-core: ${minKB} KB min | ${gzKB} KB gzip (budget <= 3.50 KB)`,
    );

    if (gzBuf.length > CORE_GZIP_BUDGET_BYTES) {
        throw new Error(
            `@itharbors/ui-core exceeded Gzip budget: ${gzBuf.length}B > ${CORE_GZIP_BUDGET_BYTES}B`,
        );
    }
};

exec().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
});
