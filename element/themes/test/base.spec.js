'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const PKG_ROOT = path.resolve(__dirname, '..');
const DIST_INDEX = path.join(PKG_ROOT, 'dist/index.js');
const BUNDLE_DIR = path.join(PKG_ROOT, 'bundle');

describe('@itharbors/ui-themes 可插拔纯 CSS 主题包单元测试', () => {
    it('1. 零外部运行时依赖且在无 DOM 的 Node.js / SSR 环境下安全导入与调用', () => {
        const pkgJson = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'package.json'), 'utf8'));
        assert.strictEqual(pkgJson.dependencies, undefined, '@itharbors/ui-themes 严禁包含任何运行时 dependencies');

        const themes = require(DIST_INDEX);
        assert.strictEqual(Array.isArray(themes.UI_SKINS), true);
        assert.deepStrictEqual(
            themes.UI_SKINS.map((s) => s.id),
            ['wireframe', 'modern', 'cyber', 'ide'],
        );

        // SSR 无 document 环境调用不抛错
        assert.doesNotThrow(() => themes.setSkin('ide'));
        assert.strictEqual(themes.getSkin(), 'wireframe');
    });

    it('2. setSkin / getSkin 支持 Element 与 Document 目标并正确规范化非法输入', async () => {
        const themes = require(DIST_INDEX);
        const esmThemes = await import(new URL(`file://${path.join(BUNDLE_DIR, 'ui-themes.esm.js')}`).href);
        assert.deepStrictEqual(
            Object.keys(esmThemes).sort(),
            Object.keys(themes).filter((k) => k !== '__esModule').sort(),
        );

        const attrs = new Map();
        const mockEl = {
            setAttribute(k, v) {
                attrs.set(k, String(v));
            },
            getAttribute(k) {
                return attrs.has(k) ? attrs.get(k) : null;
            },
            removeAttribute(k) {
                attrs.delete(k);
            },
        };
        const mockDoc = { documentElement: mockEl };

        themes.setSkin('ide', mockDoc);
        assert.strictEqual(mockEl.getAttribute('data-ui-skin'), 'ide');
        assert.strictEqual(themes.getSkin(mockDoc), 'ide');

        themes.setSkin('cyber', mockEl);
        assert.strictEqual(themes.getSkin(mockEl), 'cyber');

        themes.setSkin('unknown-skin', mockEl);
        assert.strictEqual(mockEl.getAttribute('data-ui-skin'), 'wireframe');
        assert.strictEqual(themes.getSkin(mockEl), 'wireframe');

        themes.setSkin(null, mockEl);
        assert.strictEqual(mockEl.getAttribute('data-ui-skin'), null);
        assert.strictEqual(themes.getSkin(mockEl), 'wireframe');
    });

    it('3. 构建产物齐全，ui-themes.esm.js 严格满足 <= 1.50 KB Gzip 预算门禁', () => {
        for (const file of ['ui-themes.esm.js', 'skins.css', 'modern.css', 'cyber.css', 'ide.css']) {
            assert.ok(fs.existsSync(path.join(BUNDLE_DIR, file)), `Missing bundle/${file}`);
        }
        const esmBuf = fs.readFileSync(path.join(BUNDLE_DIR, 'ui-themes.esm.js'));
        const gzBytes = zlib.gzipSync(esmBuf, { level: 9 }).length;
        assert.ok(gzBytes <= Math.round(1.5 * 1024), `ui-themes.esm.js exceeded 1.50 KB gzip: ${gzBytes}B`);
    });

    it('4. 全部主题 CSS 基于 @layer 构建，兼容独立直引与 data-ui-skin 动态切换，且 100% 零 Shadow DOM 穿透 hack', () => {
        const coveredElements = [
            'v-text',
            'v-panel',
            'v-divider',
            'v-button',
            'v-input',
            'v-number',
            'v-checkbox',
            'v-switch',
            'v-popup',
            'v-select',
            'v-tree',
            'v-graph',
        ];

        for (const skin of ['modern', 'cyber', 'ide']) {
            const css = fs.readFileSync(path.join(BUNDLE_DIR, `${skin}.css`), 'utf8');
            assert.ok(
                css.startsWith('@layer ui-base,ui-themes;'),
                `${skin}.css must declare "@layer ui-base, ui-themes;" cascade order at top`,
            );
            assert.ok(css.includes(`@layer ui-themes.${skin}`), `${skin}.css must declare @layer ui-themes.${skin}`);
            assert.ok(!/[\]\)]\s*body\b|>\s*\*/.test(css), `${skin}.css must not contain body or > * cascade workaround hacks`);
            assert.ok(
                css.includes(`:where(:root:not([data-ui-skin]),[data-ui-skin=${skin}])`) ||
                    css.includes(`:where(:root:not([data-ui-skin]),[data-ui-skin="${skin}"])`),
                `${skin}.css must support both zero-attribute default import and [data-ui-skin="${skin}"]`,
            );
            assert.ok(css.includes('data-ui-theme'), `${skin}.css must provide Dark mode token overrides`);

            for (const tag of coveredElements) {
                assert.ok(css.includes(tag), `${skin}.css must cover ${tag}`);
            }

            // Guardrail: forbid deprecated piercing combinators or descendant piercing after v-* tags
            assert.ok(!/\/deep\/|>>>|::ng-deep/.test(css), `${skin}.css contains forbidden Shadow DOM piercing syntax`);
            const ruleHeaders = css
                .replace(/\/\*[\s\S]*?\*\//g, '')
                .split(/[{}]/)
                .filter((_, idx) => idx % 2 === 0);
            for (const header of ruleHeaders) {
                // Any v-* tag must only be followed by [, :, ::part, comma, or end of selector — never a descendant tag/class
                assert.ok(
                    !/\bv-[a-z-]+\s+[a-z.#]/i.test(header),
                    `Shadow DOM descendant piercing detected in ${skin}.css selector: "${header}"`,
                );
            }
        }

        const skinsCss = fs.readFileSync(path.join(BUNDLE_DIR, 'skins.css'), 'utf8');
        assert.ok(
            skinsCss.startsWith('@layer ui-base,ui-themes;'),
            'skins.css must declare "@layer ui-base, ui-themes;" cascade order at top',
        );
        assert.ok(!/[\]\)]\s*body\b|>\s*\*/.test(skinsCss), 'skins.css must not contain body or > * cascade workaround hacks');
        for (const skin of ['modern', 'cyber', 'ide']) {
            assert.ok(skinsCss.includes(`@layer ui-themes.${skin}`), `skins.css missing layer for ${skin}`);
            assert.ok(
                !skinsCss.includes(':root:not([data-ui-skin])'),
                'skins.css must preserve Wireframe baseline when data-ui-skin is unset',
            );
        }
    });
});
