'use strict';

const { mkdirSync, readFileSync, writeFileSync } = require('fs');
const { join } = require('path');
const { spawn } = require('child_process');
const { gzipSync } = require('zlib');
const esbuild = require('esbuild');

const PKG_ROOT = join(__dirname, '..');
const BUNDLE_DIR = join(PKG_ROOT, 'bundle');
const CORE_GZIP_BUDGET_BYTES = Math.round(3.5 * 1024); // <= 3.50 KB

/**
 * 构建期压缩源码中主题与预设 CSS 模板字面量内的空白与注释，不改变运行时语义
 */
const inlineTemplateMinifyPlugin = {
    name: 'inline-template-minify',
    setup(build) {
        build.onLoad({ filter: /\.ts$/ }, (args) => {
            let src = readFileSync(args.path, 'utf8');
            src = src.replace(/`(\s*(?:@layer|:root|:host|\[data-ui-theme)[\s\S]*?)`/g, (_m, css) => {
                if (!css.includes('${')) {
                    const min = esbuild.transformSync(css, { loader: 'css', minify: true }).code.trim();
                    return '`' + min + '`';
                }
                const minCss = css
                    .replace(/\/\*[\s\S]*?\*\//g, '')
                    .replace(/\s+/g, ' ')
                    .replace(/\s*([{}:;,>])\s*/g, '$1')
                    .replace(/;}/g, '}')
                    .replace(/="([a-zA-Z_-][a-zA-Z0-9_-]*)"/g, '=$1')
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

    // 严禁启用 mangleProps，防止压缩后的短属性名与下游 BaseElement 子类实例字段碰撞
    const result = await esbuild.build({
        entryPoints: [join(PKG_ROOT, 'source/index.ts')],
        bundle: true,
        minify: true,
        target: 'es2022',
        format: 'esm',
        plugins: [inlineTemplateMinifyPlugin],
        write: false,
    });

    const minBuf = Buffer.from(result.outputFiles[0].contents);
    const gzBuf = gzipSync(minBuf, { level: 9 });
    const gzKB = (gzBuf.length / 1024).toFixed(2);
    const minKB = (minBuf.length / 1024).toFixed(2);

    mkdirSync(BUNDLE_DIR, { recursive: true });
    writeFileSync(join(BUNDLE_DIR, 'ui-core.esm.js'), minBuf);

    // Keep the optional form entry separate from the base class and share its singleton.
    const form = await esbuild.build({
        entryPoints: [join(PKG_ROOT, 'source/form.ts')],
        bundle: true, minify: true, target: 'es2022', format: 'esm', write: false,
        plugins: [{
            name: 'form-core',
            setup(build) {
                build.onResolve({ filter: /^\.\/index$/ }, () => ({ path: './ui-core.esm.js', external: true }));
            },
        }],
    });
    const formBytes = form.outputFiles[0].contents;
    const formSize = gzipSync(formBytes, { level: 9 }).length;
    console.log(`  [size] @itharbors/ui-core/form: ${formSize}B gzip (budget <= 1.50 KB)`);
    if (formSize > 1536) throw new Error('Form entry exceeded 1.50 KB gzip');
    writeFileSync(join(BUNDLE_DIR, 'form.esm.js'), formBytes);

    // 从单源 THEME_CSS 生成压缩静态 theme.css（供 SSR / 静态页面 <head> 直引防 FOUC，零运行时 JS 体积增量）
    const { THEME_CSS } = require(join(PKG_ROOT, 'dist/theme.js'));
    const themeCssRes = await esbuild.transform(THEME_CSS, {
        loader: 'css',
        minify: true,
    });
    const themeCssBuf = Buffer.from(themeCssRes.code, 'utf8');
    const themeCssGz = gzipSync(themeCssBuf, { level: 9 });
    writeFileSync(join(BUNDLE_DIR, 'theme.css'), themeCssBuf);

    writeFileSync(
        join(BUNDLE_DIR, 'package.json'),
        JSON.stringify({ type: 'module', sideEffects: false }, null, 2) + '\n',
    );

    console.log(
        `  [size] @itharbors/ui-core (ui-core.esm.js): ${minKB} KB min | ${gzKB} KB gzip (budget <= 3.50 KB)`,
    );
    console.log(
        `  [size] @itharbors/ui-core (theme.css):      ${(themeCssBuf.length / 1024).toFixed(2)} KB min | ${(themeCssGz.length / 1024).toFixed(2)} KB gzip (static SSR zero-FOUC tokens)`,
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
