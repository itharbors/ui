'use strict';
const assert = require('node:assert/strict');
const esbuild = require('esbuild');

async function reactPage(context, source) {
    const page = await context.newPage();
    page.setDefaultTimeout(4000);
    const result = await esbuild.build({
        stdin: { contents: `
            import React from 'react';
            import { createRoot } from 'react-dom/client';
            import { flushSync } from 'react-dom';
            import '@itharbors/ui-primitives';
            import { bindPopup } from '@itharbors/ui-primitives/behaviors/popup';
            const root = createRoot(document.querySelector('main'));
            window.calls = [];
            ${source}
        `, resolveDir: __dirname, loader: 'jsx' },
        platform: 'browser', bundle: true, write: false,
    });
    await page.setContent('<main></main>');
    await page.addScriptTag({ content: result.outputFiles[0].text });
    return page;
}

async function button(context) {
    const page = await reactPage(context, `
        const record = e => calls.push([e.type, e.currentTarget.id, e.nativeEvent?.type ?? 'native']);
        window.update = (tabIndex, disabled, loading) => flushSync(() => root.render(
            <React.StrictMode>
                <fieldset><v-button id="explicit" tabIndex={tabIndex} disabled={disabled} loading={loading}
                    onkeydown={record} onkeyup={record} onPointerDown={record} onPointerUp={record}
                    onContextMenu={e => { e.preventDefault(); record(e); }} onClick={record}>Action</v-button></fieldset>
                <v-button id="default">Next</v-button>
            </React.StrictMode>
        ));
        update(-1, false, false);
    `);
    try {
        const button = page.locator('#explicit');
        const tab = () => button.evaluate(el => el.tabIndex);
        assert.equal(await tab(), -1);
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'default');
        assert.deepEqual(await button.evaluate(el => {
            const result = [];
            const apply = (...args) => { update(...args); result.push(el.tabIndex); };
            apply(-1, true, false);
            apply(-1, false, false);
            apply(0, false, true);
            apply(-1, false, true);
            apply(-1, false, false);
            const box = el.closest('fieldset');
            box.disabled = true;
            apply(2, false, false);
            el.click();
            box.disabled = false;
            result.push(el.tabIndex);
            apply(undefined, false, false);
            apply(-1, false, false);
            el.focus();
            return result;
        }), [-1, -1, -1, -1, -1, -1, 2, 0, -1]);
        await page.keyboard.press('Enter');
        await button.click({ button: 'right' });
        const calls = await page.evaluate(() => window.calls);
        for (const key of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'contextmenu', 'click']) {
            assert.deepEqual(calls.filter(([type]) => type === key),
                [[key, 'explicit', key.startsWith('key') ? 'native' : key]], key);
        }
    } finally { await page.close(); }
}

module.exports = { button, reactPage };
