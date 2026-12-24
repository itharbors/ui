'use strict';

// Optional consumer smoke test. Read React and tokens from an existing Harbors checkout.
const assert = require('node:assert/strict');
const path = require('node:path');
const esbuild = require('esbuild');
const { launchHeadlessChromium } = require('./test-browser');

async function run() {
    const frontend = path.resolve(process.argv[2] || '../harbors/frontend');
    const bundle = await esbuild.build({
        stdin: {
            resolveDir: __dirname,
            loader: 'jsx',
            contents: `
                import React, { useState } from 'react';
                import { createRoot } from 'react-dom/client';
                import '@itharbors/ui-primitives/button';
                import '@itharbors/ui-primitives/input';
                import '@itharbors/ui-primitives/panel';
                function Example() {
                    const [value, setValue] = useState('');
                    return <v-panel>
                        <v-input value={value} oninput={event => setValue(event.detail.value)} />
                        <output>{value}</output>
                        <v-button disabled={!value} onClick={() => setValue('')}>清空</v-button>
                    </v-panel>;
                }
                createRoot(document.querySelector('main')).render(<Example />);
            `,
        },
        plugins: [{
            name: 'consumer-react',
            setup(build) {
                build.onResolve({ filter: /^react(-dom)?(\/.*)?$/ }, args => ({
                    path: require.resolve(args.path, { paths: [frontend] }),
                }));
            },
        }],
        bundle: true, write: false, platform: 'browser',
    });
    const browser = await launchHeadlessChromium(require('playwright-core'));
    try {
        const page = await browser.newPage();
        page.setDefaultTimeout(5000);
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.setContent('<main></main>');
        await page.addStyleTag({ path: path.join(frontend, 'design-system/internal/tokens.css') });
        await page.addStyleTag({ content: `
            main {
                --ui-color-surface: var(--bg-panel);
                --ui-color-text: var(--text-primary);
                --ui-color-primary: var(--accent);
                --ui-color-border: var(--border-default);
            }` });
        await page.addScriptTag({ content: bundle.outputFiles[0].text });
        const input = page.locator('v-input input');
        await input.waitFor();
        const colors = [];
        for (const theme of ['dark', 'warm']) {
            const [panel, token] = await page.evaluate(theme => {
                document.documentElement.dataset.theme = theme;
                const main = document.querySelector('main');
                main.style.backgroundColor = 'var(--bg-panel)';
                const base = main.querySelector('v-panel').shadowRoot.querySelector('[part=base]');
                return [getComputedStyle(base).backgroundColor, getComputedStyle(main).backgroundColor];
            }, theme);
            assert.equal(panel, token);
            colors.push(panel);
            await input.fill('项目 ' + theme);
            await page.getByText('项目 ' + theme).waitFor();
            await page.locator('v-button').click();
            await page.waitForFunction(() => document.querySelector('v-button').disabled);
            assert.equal(await input.inputValue(), '');
        }
        assert.notEqual(colors[0], colors[1]);
        assert.deepEqual(errors, []);
        console.log('Harbors React controls and Graphite/Pearl panel colors passed', colors);
    } finally {
        await browser.close();
    }
}
run().catch(e => { console.error(e); process.exitCode = 1; });
