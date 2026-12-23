'use strict';

const assert = require('assert');
const net = require('net');
const path = require('path');
const { spawn } = require('child_process');
const playwright = require('playwright-core');
const { launchHeadlessChromium } = require('../scripts/test-browser');

const ROOT = path.resolve(__dirname, '..');

function findFreePort() {
    return new Promise((resolve, reject) => {
        const srv = net.createServer();
        srv.listen(0, '127.0.0.1', () => {
            const addr = srv.address();
            const port = typeof addr === 'object' && addr ? addr.port : 4199;
            srv.close(() => resolve(port));
        });
        srv.on('error', reject);
    });
}

function startPreviewServer(port) {
    return new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [path.join(ROOT, 'scripts/server.js')], {
            cwd: ROOT,
            env: {
                ...process.env,
                PORT: String(port),
                NO_OPEN: '1',
            },
            stdio: ['ignore', 'pipe', 'pipe'],
        });

        let settled = false;
        const timer = setTimeout(() => {
            if (!settled) {
                settled = true;
                child.kill();
                reject(new Error(`Timed out waiting for preview server on port ${port}`));
            }
        }, 10000);

        child.stdout.on('data', (chunk) => {
            if (!settled && String(chunk).includes('Static server listening')) {
                settled = true;
                clearTimeout(timer);
                resolve(child);
            }
        });
        child.on('error', (err) => {
            if (!settled) {
                settled = true;
                clearTimeout(timer);
                reject(err);
            }
        });
        child.on('exit', (code) => {
            if (!settled) {
                settled = true;
                clearTimeout(timer);
                reject(new Error(`Preview server exited early with code ${code}`));
            }
        });
    });
}

describe('Real Headless Chromium E2E, 4-Layer Styling Contract & Accessibility (a11y) Gate', function () {
    this.timeout(30000);

    let serverProc;
    let baseUrl;
    let browser;
    let context;

    before(async () => {
        const port = await findFreePort();
        baseUrl = `http://127.0.0.1:${port}`;
        serverProc = await startPreviewServer(port);
        browser = await launchHeadlessChromium(playwright);
        context = await browser.newContext({ viewport: { width: 1360, height: 860 } });
    });

    after(async () => {
        await context?.close().catch(() => {});
        await browser?.close().catch(() => {});
        if (serverProc && !serverProc.killed) {
            serverProc.kill('SIGTERM');
        }
    });

    it('1. 预览站全路由巡检与 /llms.txt、/custom-elements.json 契约端点零报错', async () => {
        const page = await context.newPage();
        const pageErrors = [];
        const consoleErrors = [];
        const badResponses = [];

        page.on('pageerror', (err) => pageErrors.push(err.message));
        page.on('console', (msg) => {
            if (msg.type() === 'error') consoleErrors.push(msg.text());
        });
        page.on('response', (res) => {
            if (res.status() >= 400 && !res.url().endsWith('/favicon.ico')) {
                badResponses.push(`${res.status()} ${res.url()}`);
            }
        });

        // 1) Check machine-readable HTTP endpoints
        const llmsRes = await page.request.get(`${baseUrl}/llms.txt`);
        assert.strictEqual(llmsRes.status(), 200);
        assert.ok((llmsRes.headers()['content-type'] || '').includes('text/plain'));
        const llmsBody = await llmsRes.text();
        assert.ok(llmsBody.includes('<v-button>') && llmsBody.includes('<v-tree>') && llmsBody.includes('<v-graph>'));

        const cemRes = await page.request.get(`${baseUrl}/custom-elements.json`);
        assert.strictEqual(cemRes.status(), 200);
        const cemJson = await cemRes.json();
        assert.strictEqual(cemJson.schemaVersion, '2.1.0');
        const allTags = cemJson.modules
            .flatMap((m) => m.declarations || [])
            .filter((d) => d.customElement)
            .map((d) => d.tagName);
        assert.strictEqual(allTags.length, 15);

        for (const sub of ['primitives', 'tree', 'graph']) {
            const subRes = await page.request.get(`${baseUrl}/${sub}/custom-elements.json`);
            assert.strictEqual(subRes.status(), 200);
            const subJson = await subRes.json();
            assert.strictEqual(subJson.schemaVersion, '2.1.0');
        }

        // 2) Crawl core routes across Foundations, all 10 Primitives, Tree Studio & Graph Studio
        const routes = [
            '#/overview',
            '#/styling',
            '#/elements/text',
            '#/elements/panel',
            '#/elements/divider',
            '#/elements/button',
            '#/elements/input',
            '#/elements/number',
            '#/elements/checkbox',
            '#/elements/switch',
            '#/elements/popup',
            '#/elements/select',
            '#/elements/tree',
            '#/elements/graph',
        ];

        await page.goto(`${baseUrl}/#/overview`, { waitUntil: 'networkidle' });
        for (const hash of routes) {
            await page.evaluate((h) => {
                window.location.hash = h;
            }, hash);
            await page.waitForTimeout(40);
        }

        assert.deepStrictEqual(pageErrors, [], `Unexpected pageerror: ${pageErrors.join('; ')}`);
        assert.deepStrictEqual(consoleErrors, [], `Unexpected console.error: ${consoleErrors.join('; ')}`);
        assert.deepStrictEqual(badResponses, [], `Failed HTTP responses: ${badResponses.join('; ')}`);
        await page.close();
    });

    it('2. Shadow DOM 四层开放样式契约与 @itharbors/ui-themes 四套皮肤（Wireframe / Modern / Cyber / IDE）真机计算样式验证', async () => {
        const page = await context.newPage();
        await page.goto(`${baseUrl}/#/elements/button`, { waitUntil: 'networkidle' });

        // Verify all 4 skin buttons exist in header
        const skinButtons = await page.locator('.skin-seg [data-skin]').evaluateAll((els) =>
            els.map((e) => e.getAttribute('data-skin')),
        );
        assert.deepStrictEqual(skinButtons, ['wireframe', 'modern', 'cyber', 'ide']);

        // 1) Wireframe Light vs Dark computed tokens directly on document.documentElement (:root) & ::part(base)
        const lightWireframe = await page.evaluate(() => {
            const btn = document.querySelector('#pg-stage v-button');
            const base = btn.shadowRoot.querySelector('[part="base"]');
            const cs = getComputedStyle(base);
            const rootCs = getComputedStyle(document.documentElement);
            return {
                radius: cs.borderRadius,
                minHeight: cs.minHeight,
                rootSurface: rootCs.getPropertyValue('--ui-color-surface').trim(),
                rootPrimary: rootCs.getPropertyValue('--ui-color-primary').trim(),
            };
        });
        assert.strictEqual(lightWireframe.radius, '4px');
        assert.strictEqual(lightWireframe.minHeight, '24px');
        assert.strictEqual(lightWireframe.rootSurface, '#ffffff');
        assert.strictEqual(lightWireframe.rootPrimary, '#1677ff');

        await page.click('#theme-dark');
        const darkWireframe = await page.evaluate(() => {
            const rootCs = getComputedStyle(document.documentElement);
            return {
                surface: rootCs.getPropertyValue('--ui-color-surface').trim(),
                primary: rootCs.getPropertyValue('--ui-color-primary').trim(),
            };
        });
        assert.strictEqual(darkWireframe.surface, '#2b2b2b');
        assert.strictEqual(darkWireframe.primary, '#1668dc');
        await page.click('#theme-light');

        // Scoped nested dark + IDE skin container inside Light Wireframe page:
        // verifies @layer ui-base < @layer ui-themes.ide on the exact same DOM node
        const scopedDarkIde = await page.evaluate(() => {
            const box = document.createElement('div');
            box.id = 'scoped-dark-ide';
            box.setAttribute('data-ui-theme', 'dark');
            box.setAttribute('data-ui-skin', 'ide');
            box.style.background = 'var(--ui-color-bg)';
            document.body.appendChild(box);
            const cs = getComputedStyle(box);
            const out = {
                bgToken: cs.getPropertyValue('--ui-color-bg').trim(),
                primaryToken: cs.getPropertyValue('--ui-color-primary').trim(),
                computedBg: cs.backgroundColor,
                rootStillWireframe: getComputedStyle(document.documentElement).getPropertyValue('--ui-color-primary').trim(),
            };
            box.remove();
            return out;
        });
        assert.strictEqual(scopedDarkIde.bgToken, '#18191c');
        assert.strictEqual(scopedDarkIde.primaryToken, '#3794ff');
        assert.strictEqual(scopedDarkIde.computedBg, 'rgb(24, 25, 28)');
        assert.strictEqual(scopedDarkIde.rootStillWireframe, '#1677ff');

        // 2) Modern skin: pill 999px button radius & indigo primary token directly on document.documentElement
        await page.click('.skin-seg [data-skin="modern"]');
        const modernMetrics = await page.evaluate(() => {
            const btn = document.querySelector('#pg-stage v-button');
            const base = btn.shadowRoot.querySelector('[part="base"]');
            const cs = getComputedStyle(base);
            const primary = getComputedStyle(document.documentElement).getPropertyValue('--ui-color-primary').trim();
            return { radius: cs.borderRadius, fontWeight: cs.fontWeight, primary };
        });
        assert.strictEqual(modernMetrics.radius, '999px');
        assert.strictEqual(modernMetrics.fontWeight, '600');
        assert.strictEqual(modernMetrics.primary, '#6366f1');

        // 3) Cyber skin: zero-radius 0px, monospace font family & cyber primary token on document.documentElement
        await page.click('.skin-seg [data-skin="cyber"]');
        const cyberMetrics = await page.evaluate(() => {
            const btn = document.querySelector('#pg-stage v-button');
            const base = btn.shadowRoot.querySelector('[part="base"]');
            const cs = getComputedStyle(base);
            const primary = getComputedStyle(document.documentElement).getPropertyValue('--ui-color-primary').trim();
            return { radius: cs.borderRadius, fontFamily: cs.fontFamily, textTransform: cs.textTransform, primary };
        });
        assert.strictEqual(cyberMetrics.radius, '0px');
        assert.strictEqual(cyberMetrics.textTransform, 'uppercase');
        assert.ok(/JetBrains Mono|monospace/i.test(cyberMetrics.fontFamily));
        assert.strictEqual(cyberMetrics.primary, '#00a870');

        // 4) IDE skin: compact 22px height, 3px radius & IDE primary token on document.documentElement
        await page.click('.skin-seg [data-skin="ide"]');
        const ideBtnMetrics = await page.evaluate(() => {
            const btn = document.querySelector('#pg-stage v-button');
            const base = btn.shadowRoot.querySelector('[part="base"]');
            const cs = getComputedStyle(base);
            return {
                radius: cs.borderRadius,
                minHeight: cs.minHeight,
                primary: getComputedStyle(document.documentElement).getPropertyValue('--ui-color-primary').trim(),
            };
        });
        assert.strictEqual(ideBtnMetrics.radius, '3px');
        assert.strictEqual(ideBtnMetrics.minHeight, '22px');
        assert.strictEqual(ideBtnMetrics.primary, '#0066cc');

        // Check [focused] reflected host state + ::part(base) focus styling on <v-input> under IDE skin
        await page.evaluate(() => {
            window.location.hash = '#/elements/input';
        });
        await page.waitForSelector('#pg-stage v-input');
        await page.evaluate(() => {
            document.querySelector('#pg-stage v-input').focus();
        });
        // Wait for --ui-anim-duration (0.1s) border-color CSS transition to settle in real Blink engine
        await page.waitForTimeout(150);
        const ideFocusCheck = await page.evaluate(() => {
            const inp = document.querySelector('#pg-stage v-input');
            const hasFocusedAttr = inp.hasAttribute('focused');
            const cs = getComputedStyle(inp.shadowRoot.querySelector('[part="base"]'));
            return { hasFocusedAttr, borderColor: cs.borderColor, boxShadow: cs.boxShadow };
        });
        assert.strictEqual(ideFocusCheck.hasFocusedAttr, true);
        assert.strictEqual(ideFocusCheck.borderColor, 'rgb(0, 102, 204)');
        assert.ok(ideFocusCheck.boxShadow.includes('rgb(0, 102, 204)'));

        // 5) Layer 4: registerClassStyle & registerStyle Constructable Stylesheets (adoptedStyleSheets)
        const layer4Check = await page.evaluate(() => {
            const ButtonElement = customElements.get('v-button');
            const b1 = document.createElement('v-button');
            const b2 = document.createElement('v-button');
            b1.textContent = 'A';
            b2.textContent = 'B';
            document.body.append(b1, b2);

            ButtonElement.registerClassStyle('[part="base"] { letter-spacing: 3px; }');
            b2.registerStyle('[part="base"] { letter-spacing: 7px; }');

            const ls1 = getComputedStyle(b1.shadowRoot.querySelector('[part="base"]')).letterSpacing;
            const ls2 = getComputedStyle(b2.shadowRoot.querySelector('[part="base"]')).letterSpacing;
            const sheetCount = b2.shadowRoot.adoptedStyleSheets.length;

            ButtonElement.registerClassStyle('');
            b1.remove();
            b2.remove();
            return { ls1, ls2, sheetCount };
        });
        assert.strictEqual(layer4Check.ls1, '3px');
        assert.strictEqual(layer4Check.ls2, '7px');
        assert.strictEqual(layer4Check.sheetCount, 3);

        await page.close();
    });

    it('3. 单主题 CSS 零属性直引、动态后注入 ensureThemeInjected() 不倒退及三级 @layer（ui-base < ui-themes < 业务无层 CSS）级联验证', async () => {
        const page = await context.newPage();
        await page.goto(`${baseUrl}/#/overview`, { waitUntil: 'domcontentloaded' });
        // Intentionally load ONLY ide.css BEFORE JS dynamic ensureThemeInjected() runs
        await page.setContent(`
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <link id="ide-link" rel="stylesheet" href="${baseUrl}/themes/ide.css">
                <style>
                    /* Unlayered consumer CSS must beat @layer ui-themes.ide without !important */
                    :root { --ui-color-warn: #ff00aa; }
                    v-button.custom-cta::part(base) { border-radius: 14px; }
                </style>
                <script type="module" src="${baseUrl}/primitives/button.esm.js"></script>
                <script type="module" src="${baseUrl}/primitives/number.esm.js"></script>
            </head>
            <body>
                <v-button id="ide-default">Build</v-button>
                <v-button id="ide-override" class="custom-cta">Deploy</v-button>
                <v-number id="ide-num" value="16" scrub><span slot="prefix">X</span></v-number>
                <div id="scoped-dark-ide" data-ui-theme="dark" data-ui-skin="ide" style="background: var(--ui-color-bg);"></div>
            </body>
            </html>
        `);
        await page.waitForFunction(() => customElements.get('v-button') && customElements.get('v-number'));

        const result = await page.evaluate(async () => {
            // Re- remove and re-inject <style data-itharbors-ui-theme> at the very end of <head>
            // to guarantee dynamic late injection AFTER ide.css still obeys ui-base < ui-themes
            document.head.querySelector('style[data-itharbors-ui-theme]')?.remove();
            const coreMod = await import('/core/ui-core.esm.js');
            coreMod.ensureThemeInjected(document);

            const injectedStyle = document.head.querySelector('style[data-itharbors-ui-theme]');
            const ideLink = document.querySelector('#ide-link');
            const injectedAfterLink = Boolean(
                injectedStyle &&
                    ideLink &&
                    (ideLink.compareDocumentPosition(injectedStyle) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
            );

            const hasSkinAttr = document.documentElement.hasAttribute('data-ui-skin');
            const defBase = document.querySelector('#ide-default').shadowRoot.querySelector('[part="base"]');
            const ovrBase = document.querySelector('#ide-override').shadowRoot.querySelector('[part="base"]');
            const numInput = document.querySelector('#ide-num').shadowRoot.querySelector('[part="input"]');
            const scopedDark = document.querySelector('#scoped-dark-ide');

            const scopedBg = getComputedStyle(scopedDark).getPropertyValue('--ui-color-bg').trim();
            const scopedPrimary = getComputedStyle(scopedDark).getPropertyValue('--ui-color-primary').trim();

            const rootLightCs = getComputedStyle(document.documentElement);
            const lightPrimary = rootLightCs.getPropertyValue('--ui-color-primary').trim();
            const unlayeredWarnOverride = rootLightCs.getPropertyValue('--ui-color-warn').trim();

            document.documentElement.setAttribute('data-ui-theme', 'dark');
            const darkPrimary = getComputedStyle(document.documentElement).getPropertyValue('--ui-color-primary').trim();

            return {
                injectedAfterLink,
                hasSkinAttr,
                defaultRadius: getComputedStyle(defBase).borderRadius,
                defaultMinHeight: getComputedStyle(defBase).minHeight,
                overrideRadius: getComputedStyle(ovrBase).borderRadius,
                tabularNums: getComputedStyle(numInput).fontVariantNumeric,
                scopedBg,
                scopedPrimary,
                lightPrimary,
                darkPrimary,
                unlayeredWarnOverride,
            };
        });

        assert.strictEqual(result.injectedAfterLink, true, 'ensureThemeInjected() must append <style> after ide.css');
        assert.strictEqual(result.hasSkinAttr, false, 'Should work with zero data-ui-skin attribute');
        assert.strictEqual(result.defaultRadius, '3px');
        assert.strictEqual(result.defaultMinHeight, '22px');
        assert.strictEqual(result.overrideRadius, '14px', 'Unlayered user ::part() must override @layer theme');
        assert.strictEqual(result.tabularNums, 'tabular-nums');
        assert.strictEqual(result.scopedBg, '#18191c', 'Scoped dark+ide container must not revert to wireframe dark bg');
        assert.strictEqual(result.scopedPrimary, '#3794ff', 'Scoped dark+ide container must resolve IDE dark primary');
        assert.strictEqual(result.lightPrimary, '#0066cc', 'Late ensureThemeInjected() must not override ide.css on :root');
        assert.strictEqual(result.darkPrimary, '#3794ff', 'Dark mode :root must resolve IDE dark primary');
        assert.strictEqual(result.unlayeredWarnOverride, '#ff00aa', 'Unlayered consumer :root token must beat @layer ui-themes');

        await page.close();
    });

    it('4. 真实键盘焦点模型与无障碍（Delegated-Focus 单次 Tab 停靠、Host-Focusable 激活/跳过、Top Layer Popover 逃逸）', async () => {
        const page = await context.newPage();
        await page.goto(`${baseUrl}/#/overview`, { waitUntil: 'domcontentloaded' });
        await page.setContent(`
            <!DOCTYPE html>
            <html lang="en" data-ui-theme="light">
            <head>
                <link rel="stylesheet" href="${baseUrl}/core/theme.css">
                <script type="module" src="${baseUrl}/primitives/ui-primitives.esm.js"></script>
            </head>
            <body style="padding: 24px;">
                <v-button id="b-start">Start</v-button>
                <v-button id="b-disabled" disabled>Disabled</v-button>
                <v-button id="b-loading" loading>Loading</v-button>
                <v-text id="t-passive">Passive Text</v-text>
                <v-input id="f-input" value="hello" clearable></v-input>
                <v-number id="f-number" value="10" step="5"></v-number>
                <v-checkbox id="f-check" indeterminate>TriState</v-checkbox>
                <v-select id="f-select" placeholder="Pick">
                    <option value="alpha">Alpha</option>
                    <option value="beta">Beta</option>
                </v-select>

                <div id="clip-box" style="width: 140px; height: 34px; overflow: hidden; border: 1px solid #ccc; margin-top: 20px;">
                    <v-popup id="p-top" open placement="bottom-start">
                        <span slot="anchor">Anchor</span>
                        <div id="p-card" style="width: 180px; height: 90px; background: #fff; border: 1px solid #000;">Escaped Top Layer</div>
                    </v-popup>
                </div>

                <div style="position: fixed; right: 6px; bottom: 8px;">
                    <v-popup id="p-edge" open placement="bottom-start" flip shift>
                        <span slot="anchor" style="display:inline-block;width:60px;height:24px;">Edge</span>
                        <div style="width: 200px; height: 120px; background: #eee;">Flip &amp; Shift</div>
                    </v-popup>
                </div>
            </body>
            </html>
        `);
        await page.waitForFunction(() => customElements.get('v-select'));

        // Focus #b-start and test Enter & Space activation + disabled/loading click blocking
        await page.evaluate(() => {
            window.__clicks = { start: 0, disabled: 0, loading: 0 };
            document.querySelector('#b-start').addEventListener('click', () => window.__clicks.start++);
            document.querySelector('#b-disabled').addEventListener('click', () => window.__clicks.disabled++);
            document.querySelector('#b-loading').addEventListener('click', () => window.__clicks.loading++);
            document.querySelector('#b-start').focus();
        });

        await page.keyboard.press('Enter');
        await page.keyboard.press('Space');
        await page.click('#b-disabled', { force: true });
        await page.click('#b-loading', { force: true });

        const clickCounts = await page.evaluate(() => window.__clicks);
        assert.strictEqual(clickCounts.start, 2);
        assert.strictEqual(clickCounts.disabled, 0);
        assert.strictEqual(clickCounts.loading, 0);

        // Press real hardware Tab sequentially:
        // #b-start -> (skips #b-disabled, #b-loading, #t-passive) -> #f-input (single stop!) -> #f-number (single stop!) -> #f-check -> #f-select
        await page.keyboard.press('Tab');
        const stop1 = await page.evaluate(() => ({
            activeId: document.activeElement?.id,
            shadowTag: document.activeElement?.shadowRoot?.activeElement?.tagName,
            reflectedFocused: document.querySelector('#f-input').hasAttribute('focused'),
        }));
        assert.strictEqual(stop1.activeId, 'f-input');
        assert.strictEqual(stop1.shadowTag, 'INPUT');
        assert.strictEqual(stop1.reflectedFocused, true);

        await page.keyboard.press('Tab');
        const stop2 = await page.evaluate(() => ({
            activeId: document.activeElement?.id,
            shadowTag: document.activeElement?.shadowRoot?.activeElement?.tagName,
            inputBlurred: !document.querySelector('#f-input').hasAttribute('focused'),
            numberFocused: document.querySelector('#f-number').hasAttribute('focused'),
        }));
        assert.strictEqual(stop2.activeId, 'f-number', 'Delegated-Focus must NOT trap Tab twice on <v-input>');
        assert.strictEqual(stop2.shadowTag, 'INPUT');
        assert.strictEqual(stop2.inputBlurred, true);
        assert.strictEqual(stop2.numberFocused, true);

        // ArrowUp steps <v-number> from 10 -> 15
        await page.keyboard.press('ArrowUp');
        assert.strictEqual(await page.evaluate(() => document.querySelector('#f-number').value), 15);

        await page.keyboard.press('Tab');
        const stop3 = await page.evaluate(() => ({
            activeId: document.activeElement?.id,
            ariaCheckedBefore: document.querySelector('#f-check').getAttribute('aria-checked'),
        }));
        assert.strictEqual(stop3.activeId, 'f-check', 'Delegated-Focus must NOT trap Tab twice on <v-number>');
        assert.strictEqual(stop3.ariaCheckedBefore, 'mixed');

        // Space clears indeterminate -> checked=true
        await page.keyboard.press('Space');
        const afterSpaceCheck = await page.evaluate(() => {
            const cb = document.querySelector('#f-check');
            return {
                checked: cb.checked,
                indeterminate: cb.indeterminate,
                ariaChecked: cb.getAttribute('aria-checked'),
            };
        });
        assert.deepStrictEqual(afterSpaceCheck, { checked: true, indeterminate: false, ariaChecked: 'true' });

        // Tab to <v-select>: ArrowDown opens, ArrowDown moves to Beta, Enter selects Beta, ArrowDown + Escape closes
        await page.keyboard.press('Tab');
        assert.strictEqual(await page.evaluate(() => document.activeElement?.id), 'f-select');

        await page.keyboard.press('ArrowDown'); // opens (idx 0 = alpha)
        assert.strictEqual(await page.evaluate(() => document.querySelector('#f-select').open), true);
        await page.keyboard.press('ArrowDown'); // idx 1 = beta
        await page.keyboard.press('Enter'); // commits beta & closes
        const selCommitted = await page.evaluate(() => {
            const s = document.querySelector('#f-select');
            return { value: s.value, open: s.open, hasFilled: s.hasAttribute('filled') };
        });
        assert.deepStrictEqual(selCommitted, { value: 'beta', open: false, hasFilled: true });

        await page.keyboard.press('ArrowDown');
        assert.strictEqual(await page.evaluate(() => document.querySelector('#f-select').open), true);
        await page.keyboard.press('Escape');
        assert.strictEqual(await page.evaluate(() => document.querySelector('#f-select').open), false);

        // Verify <v-popup> Top Layer showPopover() escape from overflow:hidden & viewport flip/shift
        const popupMetrics = await page.evaluate(() => {
            const clipRect = document.querySelector('#clip-box').getBoundingClientRect();
            const topPopupPart = document.querySelector('#p-top').shadowRoot.querySelector('[part="popup"]');
            const cardRect = document.querySelector('#p-card').getBoundingClientRect();

            const edgePopup = document.querySelector('#p-edge');
            const res = edgePopup.reposition();
            const edgePart = edgePopup.shadowRoot.querySelector('[part="popup"]');

            return {
                isTopLayerOpen: topPopupPart.matches(':popover-open'),
                cardBottomExceedsClip: cardRect.bottom > clipRect.bottom + 40,
                edgePlacement: edgePart.getAttribute('data-placement'),
                edgeRightWithinViewport: res.left + 200 <= window.innerWidth,
            };
        });
        assert.strictEqual(popupMetrics.isTopLayerOpen, true);
        assert.strictEqual(popupMetrics.cardBottomExceedsClip, true);
        assert.strictEqual(popupMetrics.edgePlacement, 'top-start');
        assert.strictEqual(popupMetrics.edgeRightWithinViewport, true);

        await page.close();
    });

    it('5. 重交互引擎真机渲染：<v-tree> 十万节点恒定 DOM 池 + 键盘漫游，<v-graph> 三层挂载 + 端口几何非零 + bubbles:false 隔离', async () => {
        const page = await context.newPage();

        // Part A: <v-tree> 100k Virtual Scroll + Hierarchy Keyboard Roving Focus
        await page.goto(`${baseUrl}/#/elements/tree`, { waitUntil: 'networkidle' });
        await page.waitForSelector('#t-stage-wrap v-tree');

        // Keyboard roving focus on Hierarchy tree
        await page.focus('#t-stage-wrap v-tree');
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');

        const treeRoving = await page.evaluate(async () => {
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
            const tree = document.querySelector('#t-stage-wrap v-tree');
            const focusedRow = tree.shadowRoot.querySelector('v-tree-item[focused]');
            return {
                selectedIds: tree.getSelectedIds(),
                focusedItemId: focusedRow?.getAttribute('data-item-id'),
                ariaSelected: focusedRow?.getAttribute('aria-selected'),
            };
        });
        assert.ok(treeRoving.selectedIds.length === 1);
        assert.strictEqual(treeRoving.focusedItemId, treeRoving.selectedIds[0]);
        assert.strictEqual(treeRoving.ariaSelected, 'true');

        // Switch to 100k Virtual Scroll stress scenario
        await page.click('[data-tscen="stress"]');
        await page.waitForTimeout(80);
        await page.click('#t-jump'); // Scroll #50k
        await page.waitForTimeout(80);

        const stressMetrics = await page.evaluate(() => {
            const tree = document.querySelector('#t-stage-wrap v-tree');
            const poolItems = tree.shadowRoot.querySelectorAll('v-tree-item');
            const names = Array.from(poolItems)
                .filter((el) => !el.hasAttribute('hidden'))
                .map((el) => el.shadowRoot.querySelector('[ref="name"]')?.textContent || '');
            return {
                totalListLen: tree.getProperty('list').length,
                domPoolSize: poolItems.length,
                has50kRow: names.some((n) => n.includes('050000')),
            };
        });
        assert.strictEqual(stressMetrics.totalListLen, 100000);
        assert.ok(stressMetrics.domPoolSize > 0 && stressMetrics.domPoolSize < 60, `Expected small constant DOM pool, got ${stressMetrics.domPoolSize}`);
        assert.strictEqual(stressMetrics.has50kRow, true);

        // Part B: <v-graph> 3-Layer Hybrid Rendering (Canvas + SVG + Shadow DOM), Port Geometry & bubbles:false Isolation
        await page.goto(`${baseUrl}/#/elements/graph`, { waitUntil: 'networkidle' });
        await page.waitForSelector('v-graph');
        await page.waitForTimeout(120);

        const graphMetrics = await page.evaluate(async () => {
            const graph = document.querySelector('v-graph');
            const canvas = graph.shadowRoot.querySelector('canvas#meshes');
            const svgLines = graph.shadowRoot.querySelectorAll('svg#lines > g[line-uuid]');
            const domNodes = graph.shadowRoot.querySelectorAll('#nodes > v-graph-node');

            const firstNodeEl = domNodes[0];
            const firstUuid = firstNodeEl.getAttribute('node-uuid');
            const nodeGeom = graph.geometryCache.getNodeGeometry(firstUuid);
            const paramEl = firstNodeEl.shadowRoot.querySelector('v-graph-node-param');
            const paramName = paramEl?.getAttribute('name');
            const portGeom = paramName ? graph.geometryCache.getPortGeometry(firstUuid, paramName) : null;

            const firstPathD = svgLines[0]?.querySelector('path')?.getAttribute('d') || '';

            // Test bubbles: false isolation between <v-graph> host and its parentElement
            let hostEvents = 0;
            let parentEvents = 0;
            const onHost = () => hostEvents++;
            const onParent = () => parentEvents++;
            graph.addEventListener('node-added', onHost);
            graph.parentElement.addEventListener('node-added', onParent);

            const addedId = graph.addNode({
                type: 'node',
                position: { x: 240, y: 120 },
                details: { title: 'E2E Probe', inputs: [{ name: 'in' }] },
            });
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

            graph.removeEventListener('node-added', onHost);
            graph.parentElement.removeEventListener('node-added', onParent);
            graph.removeNode(addedId);

            return {
                canvasWidth: canvas.width,
                canvasHeight: canvas.height,
                svgLineCount: svgLines.length,
                domNodeCount: domNodes.length,
                nodeWidth: nodeGeom?.width || 0,
                nodeHeight: nodeGeom?.height || 0,
                hasPortGeom: Boolean(portGeom && (portGeom.x !== 0 || portGeom.y !== 0)),
                firstPathStartsWithM: firstPathD.trim().startsWith('M'),
                hostEvents,
                parentEvents,
            };
        });

        assert.ok(graphMetrics.canvasWidth > 200 && graphMetrics.canvasHeight > 200);
        assert.ok(graphMetrics.svgLineCount >= 2);
        assert.ok(graphMetrics.domNodeCount >= 3);
        assert.ok(graphMetrics.nodeWidth > 80 && graphMetrics.nodeHeight > 40);
        assert.strictEqual(graphMetrics.hasPortGeom, true);
        assert.strictEqual(graphMetrics.firstPathStartsWithM, true);
        assert.strictEqual(graphMetrics.hostEvents, 1);
        assert.strictEqual(graphMetrics.parentEvents, 0, '<v-graph> host events must enforce bubbles: false');

        await page.close();
    });
});
