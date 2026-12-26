'use strict';

const assert = require('assert');
const net = require('net');
const path = require('path');
const fs = require('node:fs');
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

const engine = process.env.UI_BROWSER || 'chromium';
describe(`Headless ${engine} E2E, 4-Layer Styling Contract & Accessibility (a11y) Gate`, function () {
    this.timeout(30000);

    let serverProc;
    let baseUrl;
    let browser;
    let context;

    before(async () => {
        const port = await findFreePort();
        baseUrl = `http://127.0.0.1:${port}`;
        serverProc = await startPreviewServer(port);
        // Firefox also writes macOS Application Support state outside its Playwright profile.
        const firefoxHome = engine === 'firefox' && process.platform === 'darwin'
            ? path.join(ROOT, 'node_modules/.cache/ui-firefox-home') : null;
        if (firefoxHome) fs.mkdirSync(firefoxHome, { recursive: true });
        browser = engine === 'chromium'
            ? await launchHeadlessChromium(playwright)
            : await playwright[engine].launch({
                headless: true,
                env: firefoxHome ? { ...process.env, HOME: firefoxHome, CFFIXED_USER_HOME: firefoxHome } : undefined,
            });
        console.log(engine, browser.version());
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

    it('v-panel hides empty sections after title and slot changes', async () => {
        const page = await context.newPage();
        await page.goto(baseUrl);
        const states = await page.evaluate(async () => {
            await customElements.whenDefined('v-panel');
            const panel = document.createElement('v-panel');
            document.body.append(panel);
            const header = panel.shadowRoot.querySelector('[part="header"]');
            const footer = panel.shadowRoot.querySelector('[part="footer"]');
            const snapshots = [];
            const measure = async () => {
                await new Promise(requestAnimationFrame);
                snapshots.push({
                    headerHidden: header.hidden,
                    hasHeight: header.offsetHeight > 0,
                    footerHidden: footer.hidden,
                });
            };
            await measure();
            panel.title = 'Inspector';
            await measure();
            panel.removeAttribute('title');
            await measure();
            panel.innerHTML = '<b slot="header">Custom</b><span slot="footer">Actions</span>';
            await measure();
            panel.replaceChildren();
            await measure();
            return snapshots;
        });
        await page.close();
        const empty = { headerHidden: true, hasHeight: false, footerHidden: true };
        assert.deepStrictEqual(states, [
            empty,
            { headerHidden: false, hasHeight: true, footerHidden: true },
            empty,
            { headerHidden: false, hasHeight: true, footerHidden: false },
            empty,
        ]);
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

        // The preview must render the real selection and drop events from the tree.
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        assert.strictEqual(await page.textContent('#t-insp-id'), 'docs/overview');
        assert.strictEqual(await page.textContent('#t-insp-name'), 'overview.md');
        const source = page.locator('#t-stage-wrap v-tree-item[data-item-id="docs/overview"]');
        const target = page.locator('#t-stage-wrap v-tree-item[data-item-id="docs/taxonomy"]');
        await source.dispatchEvent('dragstart');
        await target.dispatchEvent('dragover');
        await target.dispatchEvent('drop');
        await source.dispatchEvent('dragend');
        assert.match(await page.textContent('#t-log-list .console-line:first-child'), /item-drop .*docs\/overview → docs\/taxonomy/);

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

    it('6. IDE/编辑器领域组合蓝图（/blueprints.json 契约 + 全部 13 套 #/blueprints/<id> 真机交互舞台与 IDE 皮肤零报错验证）', async () => {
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

        // 1) Check /blueprints.json HTTP endpoint
        const bpRes = await page.request.get(`${baseUrl}/blueprints.json`);
        assert.strictEqual(bpRes.status(), 200);
        const bpDoc = await bpRes.json();
        assert.strictEqual(bpDoc.totalBlueprints, 13);
        assert.deepStrictEqual(
            bpDoc.blueprints.map((b) => b.id),
            [
                'ide-workbench-shell',
                'property-inspector',
                'tree-graph-sync',
                'floating-command-toolbar',
                'schema-flow-builder',
                'status-feedback',
                'segmented-filter',
                'textarea-field',
                'popup-controls',
                'split-layout',
                'confirm-copy',
                'toggle-toolbar',
                'tab-panels',
            ],
        );

        // 2) Visit #/blueprints overview and switch to IDE skin
        await page.goto(`${baseUrl}/#/blueprints`, { waitUntil: 'networkidle' });
        await page.waitForSelector('.bp-card');
        const cardCount = await page.locator('.bp-card').count();
        assert.strictEqual(cardCount, 13);

        await page.click('.skin-seg [data-skin="ide"]');
        await page.click('#theme-dark');

        // 3) Blueprint 1: #/blueprints/ide-workbench-shell (3-column Tree + Graph + Inspector linkage)
        await page.evaluate(() => {
            window.location.hash = '#/blueprints/ide-workbench-shell';
        });
        await page.waitForSelector('#bp-ide-graph');
        await page.waitForTimeout(100);

        await page.click('#bp-ide-add');
        await page.waitForTimeout(60);
        const ideCheck = await page.evaluate(async () => {
            const graph = document.querySelector('#bp-ide-graph');
            const tree = document.querySelector('#bp-ide-tree');
            const titleInput = document.querySelector('#bp-ide-title');
            titleInput.value = 'Custom Bloom Stage';
            titleInput.dispatchEvent(new CustomEvent('input', { detail: { value: 'Custom Bloom Stage' } }));
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
            const snap = graph.exportGraph();
            return {
                nodeCount: Object.keys(snap.nodes).length,
                activeIdText: document.querySelector('#bp-ide-node-id')?.textContent,
                updatedNodeTitle: snap.nodes.pass_4?.details?.title,
                treeSelected: tree.getSelectedIds(),
            };
        });
        assert.strictEqual(ideCheck.nodeCount, 4);
        assert.strictEqual(ideCheck.activeIdText, 'pass_4');
        assert.strictEqual(ideCheck.updatedNodeTitle, 'Custom Bloom Stage');
        assert.deepStrictEqual(ideCheck.treeSelected, ['pass_4']);

        // 4) Blueprint 2: #/blueprints/property-inspector (validation [invalid] + numeric transform sync)
        await page.evaluate(() => {
            window.location.hash = '#/blueprints/property-inspector';
        });
        await page.waitForSelector('#bp-insp-panel');

        const inspCheck = await page.evaluate(() => {
            const idInput = document.querySelector('#bp-prop-id');
            const wNum = document.querySelector('#bp-prop-w');
            const box = document.querySelector('#bp-insp-box');

            // Trigger invalid identifier
            idInput.value = '99 bad id';
            idInput.dispatchEvent(new CustomEvent('input', { detail: { value: '99 bad id' } }));
            const reflectedInvalid = idInput.hasAttribute('invalid');

            // Restore valid identifier & update width
            idInput.value = 'mesh_actor';
            idInput.dispatchEvent(new CustomEvent('input', { detail: { value: 'mesh_actor' } }));
            wNum.value = 212;
            wNum.dispatchEvent(new CustomEvent('input', { detail: { value: 212 } }));

            return {
                reflectedInvalid,
                clearedInvalid: !idInput.hasAttribute('invalid'),
                boxText: box.textContent,
                boxWidth: box.style.width,
            };
        });
        assert.strictEqual(inspCheck.reflectedInvalid, true);
        assert.strictEqual(inspCheck.clearedInvalid, true);
        assert.strictEqual(inspCheck.boxText, 'mesh_actor');
        assert.strictEqual(inspCheck.boxWidth, '212px');

        // 5) Blueprint 3: #/blueprints/tree-graph-sync (filter + bidirectional add/select)
        await page.evaluate(() => {
            window.location.hash = '#/blueprints/tree-graph-sync';
        });
        await page.waitForSelector('#bp-sync-graph');
        await page.waitForTimeout(80);
        await page.click('#bp-sync-add');
        await page.waitForTimeout(60);

        const syncCheck = await page.evaluate(() => {
            const tree = document.querySelector('#bp-sync-tree');
            const graph = document.querySelector('#bp-sync-graph');
            const search = document.querySelector('#bp-sync-search');
            const countAfterAdd = Object.keys(graph.exportGraph().nodes).length;

            search.value = 'Schema';
            search.dispatchEvent(new CustomEvent('input', { detail: { value: 'Schema' } }));
            const filteredVisibleLen = tree.getProperty('list').length;
            return {
                countAfterAdd,
                filteredVisibleLen,
            };
        });
        assert.strictEqual(syncCheck.countAfterAdd, 5);
        assert.strictEqual(syncCheck.filteredVisibleLen, 1);

        // 6) Blueprint 4: #/blueprints/floating-command-toolbar (Top-Layer escape + search filter + action click)
        await page.evaluate(() => {
            window.location.hash = '#/blueprints/floating-command-toolbar';
        });
        await page.waitForSelector('#bp-cmd-popup');
        await page.waitForTimeout(60);

        const cmdCheck = await page.evaluate(() => {
            const clipRect = document.querySelector('#bp-cmd-clip-box').getBoundingClientRect();
            const popupEl = document.querySelector('#bp-cmd-popup');
            const popupPart = popupEl.shadowRoot.querySelector('[part="popup"]');
            const panelRect = document.querySelector('#bp-cmd-panel').getBoundingClientRect();

            const search = document.querySelector('#bp-cmd-search');
            search.value = 'Format';
            search.dispatchEvent(new CustomEvent('input', { detail: { value: 'Format' } }));

            const items = document.querySelectorAll('#bp-cmd-items v-button');
            const filteredCount = items.length;
            items[0]?.click();

            return {
                isTopLayerOpen: popupPart.matches(':popover-open'),
                escapedOverflowClip: panelRect.bottom > clipRect.bottom + 30,
                filteredCount,
                lastExecuted: document.querySelector('#bp-cmd-last').textContent,
            };
        });
        assert.strictEqual(cmdCheck.isTopLayerOpen, true);
        assert.strictEqual(cmdCheck.escapedOverflowClip, true);
        assert.strictEqual(cmdCheck.filteredCount, 1);
        assert.strictEqual(cmdCheck.lastExecuted, 'Last: format-json');

        // 7) Blueprint 5: #/blueprints/schema-flow-builder (preset switch + JSON export/import loop)
        await page.evaluate(() => {
            window.location.hash = '#/blueprints/schema-flow-builder';
        });
        await page.waitForSelector('#bp-flow-graph');
        await page.waitForTimeout(80);
        await page.click('#bp-flow-add');
        await page.waitForTimeout(60);

        const flowCheck = await page.evaluate(() => {
            const graph = document.querySelector('#bp-flow-graph');
            const jsonArea = document.querySelector('#bp-flow-json');
            const parsedAfterAdd = JSON.parse(jsonArea.value);
            const flowNodeCount = Object.keys(parsedAfterAdd.nodes).length;

            // Mutate JSON directly and click Import JSON to verify full round-trip serialization
            parsedAfterAdd.nodes.custom_roundtrip = {
                type: 'node',
                position: { x: 120, y: 140 },
                details: { label: 'Roundtrip Imported Step' },
            };
            jsonArea.value = JSON.stringify(parsedAfterAdd, null, 2);
            document.querySelector('#bp-flow-import').click();

            const afterImportCount = Object.keys(graph.exportGraph().nodes).length;

            // Switch to class-diagram preset
            const presetSel = document.querySelector('#bp-flow-preset');
            presetSel.value = 'class-diagram';
            presetSel.dispatchEvent(new CustomEvent('change', { detail: { value: 'class-diagram' } }));
            const umlCount = Object.keys(graph.exportGraph().nodes).length;

            return {
                flowNodeCount,
                afterImportCount,
                umlCount,
                graphType: graph.getAttribute('type'),
            };
        });
        assert.strictEqual(flowCheck.flowNodeCount, 4);
        assert.strictEqual(flowCheck.afterImportCount, 5);
        assert.strictEqual(flowCheck.graphType, 'class-diagram');
        assert.strictEqual(flowCheck.umlCount, 2);

        const openRecipe = async id => {
            await page.goto(`${baseUrl}/#/blueprints/${id}`);
            const recipe = page.locator(`[data-blueprint-id="${id}"] .ui-recipe`);
            await recipe.waitFor();
            await recipe.evaluate(el => { el.parentElement.style.width = '300px'; });
            assert.ok(await recipe.evaluate(el => el.scrollWidth <= el.clientWidth), id);
            return recipe;
        };
        const status = await openRecipe('status-feedback');
        await status.locator('summary').press('Enter');
        assert.strictEqual(await status.locator('details[open]').count(), 1);

        const filter = await openRecipe('segmented-filter');
        assert.strictEqual(await filter.locator('.empty').isVisible(), false);
        await filter.getByRole('radio', { name: '全部' }).press('ArrowRight');
        assert.strictEqual(await filter.locator('.empty').isVisible(), true);
        assert.strictEqual(await filter.locator('.results').isVisible(), false);

        const field = await openRecipe('textarea-field');
        const note = field.getByRole('textbox', { name: /备注/ });
        await field.locator('label').click();
        assert.ok(await note.evaluate(el => el === document.activeElement && el.validity.valueMissing));
        await note.fill('第一行\n第二行');
        assert.ok(await note.evaluate(el => el.checkValidity() && el.maxLength === 200));

        const layers = await openRecipe('popup-controls');
        const trigger = kind => layers.locator(`.layers > [data-kind="${kind}"] > [slot=anchor]`);
        await trigger('tooltip').focus();
        await layers.getByRole('tooltip').waitFor();
        await page.keyboard.press('Escape');
        assert.ok(!(await layers.getByRole('tooltip').isVisible()));
        await trigger('popover').click();
        await layers.locator('[data-dismiss]').waitFor();
        await page.keyboard.press('Escape');
        assert.ok(await trigger('popover').evaluate(el => el === document.activeElement));
        await trigger('menu').press('ArrowDown');
        await page.keyboard.press('ArrowUp');
        await page.keyboard.press('Enter');
        assert.strictEqual(await layers.locator('output').textContent(), '按时间');
        assert.strictEqual(await trigger('menu').getAttribute('aria-expanded'), 'false');
        await trigger('menu').press('ArrowDown');
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('ArrowRight');
        const activeText = () => page.evaluate(() => document.activeElement.textContent.trim());
        assert.strictEqual(await activeText(), '升序');
        await page.keyboard.press('Escape');
        assert.strictEqual(await activeText(), '顺序 ›');
        assert.strictEqual(await trigger('menu').getAttribute('aria-expanded'), 'true');
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('ArrowLeft');
        assert.strictEqual(await activeText(), '顺序 ›');
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('End');
        await page.keyboard.press('Enter');
        assert.strictEqual(await layers.locator('output').textContent(), '降序');
        assert.strictEqual(await trigger('menu').getAttribute('aria-expanded'), 'false');
        await trigger('menu').click();
        await layers.locator('output').click();
        assert.strictEqual(await trigger('menu').getAttribute('aria-expanded'), 'false');

        const policy = await layers.evaluate(async root => {
            const { bindPopup } = await import('/behaviors/popup.mjs');
            const popup = root.querySelector('[data-kind="popover"]');
            const anchor = popup.querySelector('[slot="anchor"]');
            const dispose = bindPopup(popup, 'popover', {
                closeOnEscape: false, closeOnOutside: false, closeOnFocusOut: false,
            });
            anchor.click();
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
            document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
            root.querySelector('v-button').focus();
            const kept = popup.open;
            dispose();
            anchor.click();
            return [kept, popup.open];
        });
        assert.deepStrictEqual(policy, [true, false]);

        const split = await openRecipe('split-layout');
        const handle = split.locator('v-divider');
        await handle.press('ArrowRight');
        assert.strictEqual(await handle.getAttribute('aria-valuenow'), '42');
        await handle.press('End');
        assert.strictEqual(await handle.getAttribute('aria-valuenow'), '85');
        await handle.press('Enter');
        const rect = await handle.boundingBox();
        await page.mouse.move(rect.x + 6, rect.y + 10);
        await page.mouse.down();
        await page.mouse.move(rect.x + 40, rect.y + 10);
        await page.mouse.up();
        assert.ok(Number(await handle.getAttribute('aria-valuenow')) > 40);
        await handle.dblclick();
        assert.strictEqual(await handle.getAttribute('aria-valuenow'), '40');

        const pixels = await handle.evaluate(async el => {
            const { bindSplit } = await import('/behaviors/split.mjs');
            const parent = el.parentElement;
            const values = [];
            parent.style.setProperty('--sidebar', '5px');
            const dispose = bindSplit(el, 230, {
                unit: 'px', property: '--sidebar', min: 196, max: 310, step: 12,
                reset: 220, onChange: value => values.push(value),
            });
            const press = key => el.dispatchEvent(new KeyboardEvent('keydown', { key }));
            press('ArrowRight');
            press('End');
            press('Enter');
            const width = parent.style.getPropertyValue('--sidebar');
            dispose();
            press('ArrowLeft');
            return { values, width, restored: parent.style.getPropertyValue('--sidebar') };
        });
        assert.deepStrictEqual(pixels, { values: [242, 310, 220], width: '220px', restored: '5px' });

        const tools = await openRecipe('toggle-toolbar');
        const bold = tools.locator('[data-format=bold]');
        await bold.press('ArrowLeft');
        assert.equal(await tools.locator(':focus').getAttribute('data-format'), 'underline');
        await page.keyboard.press('Space');
        await bold.press('Enter');
        assert.equal(await tools.locator('[aria-pressed=true]').count(), 2);
        assert.ok(await tools.locator('p.bold.underline').isVisible());

        const density = page.locator('#bp-density');
        const gap = () => tools.locator('.ui-row').evaluate(el => getComputedStyle(el).gap);
        assert.equal(await gap(), '6px');
        await density.selectOption('compact');
        assert.equal(await gap(), '4px');
        await density.selectOption('comfortable');
        assert.equal(await gap(), '12px');
        assert.ok(await tools.locator('p.bold.underline').isVisible());
        assert.ok(await tools.evaluate(el => el.scrollWidth <= el.clientWidth));
        const code = await page.locator('.bp-code-pre code').textContent();
        assert.ok(code.includes('data-ui-density="comfortable"'));
        await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
            configurable: true, value: { writeText: async text => { window.copied = text; } },
        }));
        await page.click('#bp-copy-code-top');
        assert.equal(await page.evaluate(() => window.copied), code);
        await page.click('#bp-copy-cli');
        assert.equal(await page.evaluate(() => window.copied), 'npx @itharbors/ui-cli blueprint toggle-toolbar --density comfortable');
        await density.selectOption('auto');
        assert.equal(await gap(), '6px');
        const grid = await page.evaluate(() => {
            const host = document.createElement('div');
            host.className = 'ui-grid';
            host.dataset.uiDensity = 'compact';
            host.innerHTML = '<div>A</div><div>B</div>';
            document.body.append(host);
            host.style.width = '600px';
            // auto-fit keeps collapsed 0px tracks in the computed grid template.
            const columns = () => new Set(Array.from(host.children, el => el.getBoundingClientRect().left)).size;
            const wide = columns();
            host.style.width = '120px';
            const narrow = columns();
            const overflow = host.scrollWidth > host.clientWidth;
            host.remove();
            return [wide, narrow, overflow];
        });
        assert.deepEqual(grid, [2, 1, false]);

        const tabs = await openRecipe('tab-panels');
        const draft = tabs.locator('#draft-tab');
        await draft.press('Tab');
        assert.equal(await tabs.locator(':focus').getAttribute('data-format'), 'bold');
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('Space');
        assert.ok(await tabs.locator('p.italic').isVisible());
        await draft.press('End');
        assert.ok(await tabs.locator('#info-body').isVisible());
        assert.equal(await draft.getAttribute('aria-selected'), 'false');
        await page.keyboard.press('Home');
        await page.keyboard.press('Tab');
        assert.equal(await tabs.locator(':focus').getAttribute('data-format'), 'italic');
        assert.ok(await tabs.locator('p.italic').isVisible());

        const lifecycle = await page.evaluate(async () => {
            const { bindRovingFocus, bindToggle } = await import('/behaviors/controls.mjs');
            const group = document.createElement('div');
            group.dir = 'rtl';
            group.innerHTML = '<button tabindex="3">A</button><button disabled>B</button><button hidden>C</button><button>D</button>';
            document.body.append(group);
            const [a, b, , d] = group.children;
            const old = bindRovingFocus(group);
            const focus = bindRovingFocus(group, { wrap: false });
            old.dispose();
            const press = key => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
            a.focus();
            press('ArrowLeft');
            const rtl = document.activeElement === d;
            press('ArrowLeft');
            const noWrap = document.activeElement === d;
            d.disabled = true;
            focus.refresh();
            const fallback = a.tabIndex;
            b.disabled = false;
            const vertical = bindRovingFocus(group, { orientation: 'vertical' });
            a.focus();
            press('ArrowDown');
            const moved = document.activeElement === b;
            let count = 0;
            const options = { onChange: () => count++ };
            const stale = bindToggle(a, options);
            const stop = bindToggle(a, options);
            stale();
            a.click();
            stop();
            a.click();
            vertical.dispose();
            group.remove();
            return [rtl, noWrap, fallback, moved, count, a.tabIndex, b.hasAttribute('tabindex')];
        });
        assert.deepEqual(lifecycle, [true, true, 0, true, 1, 3, false]);

        const actions = await openRecipe('confirm-copy');
        await actions.locator('[data-confirm]').click();
        assert.strictEqual(await page.evaluate(() => document.activeElement.textContent), '取消');
        await page.keyboard.press('Escape');
        await actions.getByText('已取消').waitFor();
        await actions.locator('[data-confirm]').click();
        await actions.locator('[value=ok]').click();
        await actions.getByText('已确认').waitFor();
        await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
            configurable: true, value: { writeText: async () => { throw new Error('denied'); } },
        }));
        await actions.locator('[data-copy]').click();
        await actions.getByText('复制失败', { exact: false }).waitFor();
        await page.evaluate(() => {
            navigator.clipboard.writeText = async text => { window.copied = text; };
        });
        await actions.locator('[data-copy]').click();
        await actions.getByText('已复制').waitFor();
        assert.strictEqual(await page.evaluate(() => window.copied), 'project/example');

        // Restore light theme
        await page.click('#theme-light');
        assert.deepStrictEqual(pageErrors, [], `Unexpected pageerror in Blueprints E2E: ${pageErrors.join('; ')}`);
        assert.deepStrictEqual(consoleErrors, [], `Unexpected console.error in Blueprints E2E: ${consoleErrors.join('; ')}`);
        assert.deepStrictEqual(badResponses, [], `Failed HTTP responses in Blueprints E2E: ${badResponses.join('; ')}`);

        await page.close();
    });

    it('7. Standalone compositions run with local bundles and no preview shell', async () => {
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        const recipes = require('../blueprints.json').blueprints;
        for (const bp of recipes) {
            const url = baseUrl + '/standalone/' + bp.id;
            const body = bp.code.replace(/https:\/\/unpkg\.com\/@itharbors\/ui-(\w+)@[^/]+\/bundle\//g, baseUrl + '/$1/');
            await page.route(url, route => route.fulfill({ contentType: 'text/html', body }));
            await page.goto(url);
            for (const tag of bp.elements) {
                assert.ok(await page.evaluate(t => !!customElements.get(t), tag), bp.id + ' ' + tag);
            }
            if (bp.id === 'schema-flow-builder') {
                const grids = await page.evaluate(async () => {
                    const { queryGraphOption } = await import('@itharbors/ui-graph');
                    return ['flow-chart', 'class-diagram'].map(type => queryGraphOption(type).gridSize);
                });
                assert.deepEqual(grids, [40, 40]);
            }
            if (bp.id === 'popup-controls') {
                await page.locator('.layers > [data-kind=menu] > v-button').click();
                assert.ok(await page.getByRole('menu').isVisible());
            }
            if (bp.id === 'split-layout') assert.equal(await page.locator('v-divider').getAttribute('aria-valuenow'), '40');
            if (bp.densities) {
                const padding = await page.locator('.ui-recipe').evaluate(el => getComputedStyle(el).paddingTop);
                assert.equal(padding, '24px', bp.id);
            }
            if (bp.behavior === 'controls') {
                await page.locator('[data-format=bold]').click();
                assert.ok(await page.locator('p.bold').isVisible());
                if (bp.id === 'tab-panels') {
                    await page.locator('#draft-tab').press('ArrowRight');
                    assert.ok(await page.locator('#info-body').isVisible());
                }
            }
            if (bp.id === 'confirm-copy') {
                await page.locator('[data-confirm]').click();
                assert.ok(await page.locator('dialog').isVisible());
            }
        }
        await page.close();
        assert.deepStrictEqual(errors, []);
    });
    it('ends scrubs on lock, cancellation or detach and ignores unrelated pointers', async () => {
        const page = await context.newPage();
        try {
            await page.addScriptTag({ type: 'module', path: path.join(ROOT, 'element/primitives/bundle/ui-primitives.esm.js') });
            const observed = await page.evaluate(async () => {
                const pointer = (target, type, x, id = 1) => target.dispatchEvent(new PointerEvent(type, {
                    pointerId: id, clientX: x, button: 0, bubbles: true, composed: true,
                }));
                const results = {};
                for (const mode of ['readonly', 'disabled', 'pointercancel', 'lostpointercapture', 'scrub', 'detach', 'other']) {
                    const field = document.createElement('v-number');
                    field.setAttribute('scrub', '');
                    field.value = 10;
                    document.body.append(field);
                    await new Promise(requestAnimationFrame);
                    const events = [];
                    for (const name of ['input', 'change']) field.addEventListener(name, e => events.push([name, e.detail.value]));
                    field.focus();
                    pointer(field.shadowRoot.querySelector('[part=prefix]'), 'pointerdown', 0);
                    pointer(document, 'pointermove', 4);
                    if (mode === 'other') {
                        pointer(document, 'pointermove', 24, 2);
                        pointer(document, 'pointerup', 24, 2);
                    } else if (mode === 'detach') {
                        field.remove();
                        document.body.append(field);
                    } else if (mode === 'scrub') {
                        field.removeAttribute('scrub');
                        field.setAttribute('scrub', '');
                    } else if (mode === 'disabled' || mode === 'readonly') {
                        field.setAttribute(mode, '');
                        field.removeAttribute(mode);
                    } else {
                        pointer(document, mode, 4);
                    }
                    const active = field.hasAttribute('scrubbing');
                    pointer(document, 'pointermove', 8);
                    pointer(document, 'pointerup', 8);
                    field.blur();
                    results[mode] = { active, value: field.value, events };
                    field.remove();
                }
                return results;
            });
            for (const [mode, value] of Object.entries(observed)) {
                assert.deepStrictEqual(value, mode === 'other'
                    ? { active: true, value: 12, events: [['input', 11], ['input', 12], ['change', 12]] }
                    : { active: false, value: 11, events: [['input', 11]] }, mode);
            }
        } finally {
            await page.close();
        }
    });

    it('keeps bounds, empty options and read-only clear consistent with the displayed value', async () => {
        const page = await context.newPage();
        try {
            await page.addScriptTag({ type: 'module', path: path.join(ROOT, 'element/primitives/bundle/ui-primitives.esm.js') });
            const data = await page.evaluate(async () => {
                document.body.innerHTML = '<v-number step="0.1" max="0.95" precision="1"></v-number>' +
                    '<v-input value="abc"></v-input><v-select placeholder="Pick"><option value="">Clear</option>' +
                    '<option value="b">B</option></v-select>';
                await new Promise(requestAnimationFrame);
                const number = document.querySelector('v-number');
                const input = document.querySelector('v-input');
                const select = document.querySelector('v-select');
                number.value = 0.9;
                number.stepUp();
                const clears = [];
                input.addEventListener('clear', () => clears.push(true));
                for (const mode of ['readonly', 'disabled']) {
                    input.setAttribute(mode, '');
                    input.clear();
                    input.removeAttribute(mode);
                }
                const changes = [];
                select.addEventListener('change', e => changes.push(e.detail));
                const states = [];
                for (const action of ['clear', 'pick']) {
                    select.value = 'b';
                    const options = select.shadowRoot.querySelectorAll('[part="option"]');
                    if (action === 'clear') select.clear();
                    else options[0].click();
                    states.push([select.value, select.hasAttribute('empty'), select.hasAttribute('filled'),
                        select.shadowRoot.querySelector('[part="value"]').textContent,
                        ...Array.from(options, el => el.getAttribute('aria-selected'))]);
                }
                select.options = [];
                select.append(new Option('C', 'c'));
                await new Promise(requestAnimationFrame);
                return { number: [number.value, number.shadowRoot.querySelector('input').value],
                    input: input.value, clears, changes, states, options: select.options.length };
            });
            assert.deepStrictEqual(data.number, [0.95, '0.95']);
            assert.strictEqual(data.input, 'abc');
            assert.deepStrictEqual(data.clears, []);
            assert.deepStrictEqual(data.changes, Array(2).fill({ value: '', option: null }));
            assert.deepStrictEqual(data.states, Array(2).fill(['', true, false, 'Pick', 'false', 'false']));
            assert.strictEqual(data.options, 0);
        } finally {
            await page.close();
        }
    });

    it('8. Native form association, composing Enter and rich select content', async () => {
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.goto(baseUrl);
        const result = await page.evaluate(async () => {
            await Promise.all(['v-input', 'v-select'].map(tag => customElements.whenDefined(tag)));
            const form = document.createElement('form');
            form.innerHTML = '<fieldset><v-input required name="email" type="email" autocomplete="email" aria-label="地址"></v-input></fieldset><v-select placement="top-end"></v-select>';
            document.body.prepend(form);
            const host = form.querySelector('v-input');
            const field = host.shadowRoot.querySelector('input');
            const box = form.querySelector('fieldset');
            const changes = [];
            host.addEventListener('change', e => changes.push(e.detail.value));
            const native = document.createElement('input');
            native.type = 'email';
            native.setAttribute('autocomplete', 'email');
            const empty = form.checkValidity();
            host.value = 'bad';
            const invalid = form.checkValidity();
            field.focus();
            field.value = 'test@example.org';
            field.dispatchEvent(new InputEvent('input'));
            const enter = isComposing => field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing }));
            enter(true);
            const composing = changes.length;
            enter(false);
            const valid = form.checkValidity();
            const data = new FormData(form).get('email');
            box.disabled = true;
            const disabled = field.disabled && !new FormData(form).has('email');
            box.disabled = false;
            form.reset();
            const reset = host.value;
            const select = form.querySelector('v-select');
            select.options = [
                { value: '1', label: 'One', description: '<i>text</i>' },
                { value: '2', label: 'Two', render: () => document.createElement('strong') },
            ];
            select.open = true;
            const root = select.shadowRoot;
            const first = root.querySelector('[role=option]');
            const placement = root.querySelector('v-popup').getAttribute('placement');
            root.querySelector('strong').click();
            return { empty, invalid, valid, data, disabled, reset, changes, composing,
                autocomplete: field.getAttribute('autocomplete'), nativeHint: field.autocomplete === native.autocomplete, label: field.getAttribute('aria-label'),
                escaped: first.textContent.includes('<i>text</i>') && !first.querySelector('i'),
                selected: select.value, placement };
        });
        await page.close();
        assert.deepStrictEqual(errors, []);
        assert.deepStrictEqual(result, {
            empty: false, invalid: false, valid: true, data: 'test@example.org', disabled: true,
            reset: '', changes: ['test@example.org'], composing: 0, autocomplete: 'email', nativeHint: true,
            label: '地址', escaped: true, selected: '2', placement: 'top-end',
        });
    });

    it('Independent tree actions, external split width and textarea drafts', () => require('./compositions-browser')(context));
    it('Search refresh, IME, selection, clear and focus fallback', () => require('./layers-browser').search(context));
    it('Nested dialogs, selections and popups close one layer with veto', () => require('./layers-browser').layers(context));
    it('Touch menu delegates one action and retains synchronous default hiding', () => require('./integration-browser').touchMenu(browser));
    it('React delegated menu action precedes dismissal, including lazy items', () => require('./integration-browser').delegatedMenu(context));
    it('Optional popup exit respects veto, nested focus, reopen, reduced motion and disposal', () => require('./integration-browser').popupExit(context));
    it('Select uses the trigger border box inside a narrow dialog', () => require('./integration-browser').selectAnchor(context));
    it('React tab order, native keyboard and delegated pointer and context events', () => require('./integration-browser').button(context));
    it('Toggle labels activate once with a mouse and Space', () => require('./toggle-labels-browser')(browser, false));
    it('Toggle labels activate once with touch and Space', () => require('./toggle-labels-browser')(browser, true));
    it('Associated fields, labels, keyboard submission, reset and validity', () => require('./forms-browser').forms(context));
    const { fieldCommits, reactControls, mobileControls } = require('./p1-browser');
    it('v-input and v-number commit user edits once and ignore programmatic updates', () => fieldCommits(context));
    it('9. React 19 controlled values, refs, keyboard and form cancellation', () => reactControls(context));
    it('10. Touch dialog, textarea autosize and simulated keyboard viewport', () => mobileControls(browser, baseUrl));

    it('11. Assemble repeated recipes in preview and run the same page standalone', async () => {
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        const recipes = require('../blueprints.json').blueprints;
        const ids = recipes.filter(b => b.category === 'Composition').flatMap(b => [b.id, b.id]);
        const { assembleBlueprints } = require('../element/cli/dist');
        const assembly = assembleBlueprints(recipes, ids, 'grid', 'compact');
        await page.goto(baseUrl + '/#/blueprints');
        await page.click('#bp-assembly > summary');
        for (const id of ids) {
            await page.selectOption('#assembly-id', id);
            await page.click('#assembly-add');
        }
        const fields = page.locator('.ui-assembly textarea');
        await fields.first().fill('保留输入');
        await page.selectOption('#assembly-layout', 'grid');
        await page.selectOption('#assembly-density', 'compact');
        assert.equal(await fields.first().inputValue(), '保留输入');
        assert.equal(await page.locator('#assembly-result pre code').textContent(), assembly.code);
        async function checkInstances() {
            const root = page.locator('.ui-assembly');
            assert.equal(await root.locator('.ui-recipe').count(), ids.length);
            assert.ok(await root.evaluate(el => {
                const ids = Array.from(el.querySelectorAll('[id]'), node => node.id);
                if (new Set(ids).size !== ids.length) return false;
                for (const node of el.querySelectorAll('[aria-controls],[aria-labelledby],[aria-describedby],label[for]')) {
                    for (const key of ['aria-controls', 'aria-labelledby', 'aria-describedby', 'for']) {
                        const ref = node.getAttribute(key);
                        if (ref && !node.closest('.ui-recipe').contains(document.getElementById(ref))) return false;
                    }
                }
                return true;
            }));
            await root.locator('label[for]').last().click();
            assert.ok(await fields.last().evaluate(el => el === document.activeElement));
            await root.getByRole('radio', { name: '全部' }).first().press('ArrowRight');
            assert.equal(await root.locator('.empty:visible').count(), 1);
            assert.equal(await root.locator('.results:visible').count(), 1);
            await root.locator('[role=tab]').first().press('End');
            assert.equal(await root.locator('[role=tab][aria-selected=true]').count(), 2);
            assert.equal(await root.locator('[role=tabpanel]:visible').count(), 2);
            await root.locator('[data-format=bold]').first().click();
            assert.equal(await root.locator('p.bold').count(), 1);
            await root.locator('[data-confirm]').last().click();
            assert.ok(await root.locator('dialog').last().isVisible());
            await page.keyboard.press('Escape');
            await root.locator('v-divider').first().press('ArrowRight');
            assert.equal(await root.locator('v-divider').last().getAttribute('aria-valuenow'), '40');
        }
        await checkInstances();
        await page.locator('#assembly-items button').first().click();
        assert.equal(await page.locator('.ui-assembly .ui-recipe').count(), ids.length - 1);
        await page.goto(baseUrl + '/#/blueprints/status-feedback');
        await page.waitForSelector('#bp-live-stage .ui-recipe');
        const url = baseUrl + '/standalone/assembly';
        const body = assembly.code.replace(/https:\/\/unpkg\.com\/@itharbors\/ui-(\w+)@[^/]+\/bundle\//g, baseUrl + '/$1/');
        await page.route(url, route => route.fulfill({ contentType: 'text/html', body }));
        await page.goto(url);
        await checkInstances();
        await page.close();
        assert.deepEqual(errors, []);
    });

});
