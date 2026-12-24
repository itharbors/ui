'use strict';

const assert = require('node:assert/strict');
const esbuild = require('esbuild');

async function reactControls(context) {
    const { outputFiles } = await esbuild.build({
        stdin: {
            resolveDir: __dirname,
            loader: 'jsx',
            contents: `
                import React, { useState, useRef, StrictMode } from 'react';
                import { createRoot } from 'react-dom/client';
                import '@itharbors/ui-primitives/input';
                import '@itharbors/ui-primitives/button';
                import '@itharbors/ui-primitives/select';
                function App() {
                    const [text, setText] = useState('');
                    const [selected, setSelected] = useState('one');
                    const ref = useRef(null);
                    return <form id="example" onSubmit={e => { e.preventDefault(); window.submits++; }}>
                        <v-input ref={ref} name="title" required value={text} oninput={e => setText(e.detail.value)}/>
                        <v-select value={selected} onchange={e => setSelected(e.detail.value)}
                            options={[{ label:'One', value:'one' }, { label:'Two', value:'two' }]}/>
                        <output>{text + '/' + selected}</output>
                        <v-button disabled={!text} onClick={() => { setText(''); setSelected('one'); ref.current.focus(); }}>Clear</v-button>
                        <v-button type="submit" onClick={e => e.preventDefault()}>Cancel submit</v-button>
                    </form>;
                }
                window.submits = 0;
                const app = createRoot(document.querySelector('main'));
                app.render(<StrictMode><App/></StrictMode>);
                window.unmount = () => app.unmount();
            `,
        },
        bundle: true, write: false, platform: 'browser',
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(4000);
    try {
        await page.setContent('<main></main><fieldset><v-button type="submit" form="example">Submit</v-button></fieldset>');
        await page.addScriptTag({ content: outputFiles[0].text });
        const clear = page.getByText('Clear', { exact: true });
        await clear.waitFor();
        assert.equal(await clear.getAttribute('aria-disabled'), 'true');
        await page.locator('v-input input').fill('示例');
        await page.locator('v-select header').press('ArrowDown');
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        assert.equal(await page.locator('output').textContent(), '示例/two');
        await page.getByText('Cancel submit').click();
        const submit = page.locator('fieldset v-button');
        await submit.press('Space');
        await page.waitForFunction(() => window.submits > 0);
        assert.equal(await page.evaluate(() => window.submits), 1);
        await page.evaluate(() => { document.querySelector('fieldset').disabled = true; });
        assert.equal(await submit.getAttribute('tabindex'), '-1');
        await submit.evaluate(el => el.click());
        await clear.click();
        assert.equal(await page.locator('output').textContent(), '/one');
        assert.ok(await page.evaluate(() => document.activeElement.localName === 'v-input'));
        assert.equal(await page.evaluate(() => window.submits), 1);
        await page.evaluate(() => window.unmount());
        assert.deepEqual(errors, []);
    } finally {
        await page.close();
    }
}

async function mobileControls(browser, baseUrl) {
    const page = await browser.newPage({ viewport: { width: 390, height: 760 }, isMobile: browser.browserType().name() !== 'firefox', hasTouch: true });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(4000);
    try {
        await page.goto(baseUrl);
        await page.evaluate(async () => {
            const { bindTextarea } = await import('/behaviors/textarea.mjs');
            const { bindDialog } = await import('/behaviors/dialog.mjs');
            document.body.innerHTML = `<form><textarea rows="2" style="width:260px"></textarea></form>
                <button id="launch">Open</button>
                <dialog aria-label="confirm"><button autofocus>Cancel</button></dialog>
                <v-popup style="position:fixed;top:280px;left:20px"><button slot="anchor">Menu</button>
                    <div style="height:160px;width:120px">Content</div></v-popup>`;
            window.auto = bindTextarea(document.querySelector('textarea'), { maxHeight: 120 });
            window.modal = bindDialog(document.querySelector('dialog'), {
                trigger: document.querySelector('#launch'), closeOnEscape: false, closeOnBackdrop: true,
            });
        });
        const field = page.locator('textarea');
        const height = () => field.evaluate(el => el.offsetHeight);
        const initial = await height();
        await field.fill('line\n'.repeat(25));
        assert.equal(await height(), 120);
        assert.equal(await field.evaluate(el => getComputedStyle(el).overflowY), 'auto');
        await field.evaluate(el => el.form.reset());
        assert.equal(await height(), initial);
        await field.evaluate(el => { el.value = 'abc '.repeat(100); window.auto.refresh(); });
        assert.equal(await height(), 120);
        await page.evaluate(() => window.auto.dispose());
        assert.equal(await height(), initial);
        const launch = page.locator('#launch');
        await launch.focus();
        await launch.tap();
        await page.keyboard.press('Escape');
        assert.ok(await page.locator('dialog').isVisible());
        await page.touchscreen.tap(5, 5);
        await page.locator('dialog').waitFor({ state: 'hidden' });
        // Native dialog close events are queued after the open attribute is removed.
        await page.waitForFunction(() => document.activeElement === document.querySelector('#launch'));
        await page.evaluate(() => {
            const viewport = new EventTarget();
            Object.assign(viewport, { width: 390, height: 740, offsetLeft: 0, offsetTop: 0 });
            Object.defineProperty(window, 'visualViewport', { value: viewport, configurable: true });
            document.querySelector('v-popup').open = true;
        });
        const placement = () => page.locator('v-popup [part=popup]').getAttribute('data-placement');
        assert.equal(await placement(), 'bottom-start');
        await page.evaluate(() => {
            window.visualViewport.height = 360;
            window.visualViewport.dispatchEvent(new Event('resize'));
        });
        assert.equal(await placement(), 'top-start');
        assert.deepEqual(errors, []);
    } finally {
        await page.close();
    }
}
module.exports = { reactControls, mobileControls };
