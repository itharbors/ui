'use strict';

const assert = require('node:assert/strict');
const esbuild = require('esbuild');
const path = require('node:path');

async function fieldCommits(context) {
    const page = await context.newPage();
    try {
        await page.addScriptTag({ type: 'module', path: path.join(__dirname, '../element/primitives/bundle/ui-primitives.esm.js') });
        for (const [tag, typed, saved] of [['v-input', 'a', 'A'], ['v-number', 7, 42]]) {
            const key = String(typed);
            const host = page.locator(tag);
            const start = () => page.evaluate(async tag => {
                await customElements.whenDefined(tag);
                const form = document.createElement('form');
                const el = document.createElement(tag);
                if (tag === 'v-input') el.setAttribute('clearable', '');
                form.append(el);
                document.body.replaceChildren(form);
                window.events = [];
                for (const name of ['input', 'change', 'clear']) {
                    el.addEventListener(name, e => window.events.push([name, e.detail.value]));
                }
                el.focus();
            }, tag);
            const check = async expected => {
                const events = await host.evaluate(el => {
                    el.blur();
                    return window.events;
                });
                assert.deepEqual(events, expected, tag);
            };
            for (const enter of [false, true]) {
                await start();
                await host.evaluate((el, value) => { el.value = value; }, saved);
                if (enter) await page.keyboard.press('Enter');
                await check([]);

                await start();
                await page.keyboard.press(key);
                if (enter) await page.keyboard.press('Enter');
                await check([['input', typed], ['change', typed]]);
            }

            await start();
            await page.keyboard.press(key);
            await host.evaluate((el, value) => { el.value = value; }, saved);
            await check([['input', typed]]);

            await start();
            await page.keyboard.press(key);
            await page.keyboard.press('Enter');
            await host.evaluate((el, value) => { el.value = value; }, saved);
            await check([['input', typed], ['change', typed]]);

            await start();
            await page.keyboard.press(key);
            if (tag === 'v-input') {
                await host.locator('[part=clear]').click();
                await check([['input', typed], ['clear', undefined], ['input', ''], ['change', '']]);
                await start();
                await page.keyboard.press(key);
                await page.locator('form').evaluate(form => form.reset());
                await check([['input', typed]]);
                await start();
                await host.evaluate(el => {
                    el.value = ' x ';
                    el.blur();
                    el.focus();
                    el.setAttribute('type', 'email');
                });
            } else {
                await page.keyboard.press('Backspace');
                await check([['input', typed], ['input', null]]);
                for (const lock of ['disabled', 'readonly']) {
                    await start();
                    await page.keyboard.press(key);
                    await host.evaluate((el, attr) => el.setAttribute(attr, ''), lock);
                    await check([['input', typed]]);
                }
                await start();
                await host.evaluate(el => {
                    el.setAttribute('max', '5');
                    el.setAttribute('value', '42');
                });
            }
            await check([]);
        }
    } finally {
        await page.close();
    }
}

async function reactControls(context) {
    const { outputFiles } = await esbuild.build({
        stdin: {
            resolveDir: __dirname,
            loader: 'jsx',
            contents: `
                import React, { useState, useRef, StrictMode } from 'react';
                import { createRoot } from 'react-dom/client';
                import '@itharbors/ui-primitives/input';
                import '@itharbors/ui-primitives/number';
                import '@itharbors/ui-primitives/button';
                import '@itharbors/ui-primitives/select';
                import '@itharbors/ui-primitives/checkbox';
                import '@itharbors/ui-primitives/switch';
                window.toggles = [];
                window.received = [];
                window.selectEvents = [];
                const record = (handler, event) => {
                    window.received.push([handler, event.type, event.detail.value]);
                };
                function App() {
                    const [number, setNumber] = useState(null);
                    const listen = set => ({
                        oninput: e => { record('lower', e); set(e.detail.value); },
                        onchange: e => {
                            record('lower', e);
                            if (e.detail.value === 'a') set('A');
                            if (e.detail.value === 7) set(42);
                        },
                        onInput: e => record('camel', e.nativeEvent),
                        onChange: e => record('camel', e.nativeEvent),
                    });
                    const [text, setText] = useState('');
                    const toggle = tag => ({
                        onchange: e => toggles.push([tag, 'lower', e.detail.checked]),
                        onChange: e => toggles.push([tag, 'camel', e.nativeEvent.detail.checked]),
                    });
                    const [selected, setSelected] = useState('one');
                    const ref = useRef(null);
                    return <form id="example" onSubmit={e => { e.preventDefault(); window.submits++; }}>
                        <v-input ref={ref} name="title" required value={text} {...listen(setText)}/>
                        <v-number value={number} {...listen(setNumber)}/>
                        <v-checkbox {...toggle('check')}/>
                        <v-switch {...toggle('switch')}/>
                        <v-select value={selected} onchange={e => setSelected(e.detail.value)}
                            onopen-changed={e => window.selectEvents.push(e.detail.open)}
                            onclear={() => window.selectEvents.push('clear')}
                            onOpenChanged={() => window.selectEvents.push('wrong-open')}
                            onClear={() => window.selectEvents.push('wrong-clear')}
                            options={[{ label:'One', value:'one' }, { label:'Two', value:'two' }]}/>
                        <output data-number={number}>{text + '/' + selected}</output>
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
        for (const [tag, typed, saved] of [['v-input', 'a', 'A'], ['v-number', 7, 42]]) {
            const field = page.locator(tag);
            await field.evaluate(el => {
                window.received = [];
                for (const type of ['input', 'change']) {
                    el.addEventListener(type, e => window.received.push(['native', type, e.detail.value]));
                }
                el.focus();
            });
            await page.keyboard.press(String(typed));
            // Wait for the controlled echo before confirming the edit.
            await page.waitForFunction(value => {
                const output = document.querySelector('output');
                return typeof value === 'number' ? output.dataset.number === String(value) : output.textContent === value + '/one';
            }, typed);
            await page.keyboard.press('Enter');
            await page.waitForFunction(([tag, saved]) => document.querySelector(tag).value === saved, [tag, saved]);
            await field.evaluate(el => el.blur());
            const received = await page.evaluate(() => window.received);
            for (const handler of ['native', 'lower', 'camel']) {
                assert.deepEqual(received.filter(([name]) => name === handler), [
                    [handler, 'input', typed], [handler, 'change', typed],
                ], tag + ' ' + handler);
            }
        }
        for (const [tag, name] of [['v-checkbox', 'check'], ['v-switch', 'switch']]) {
            const boolean = page.locator(tag);
            await boolean.evaluate(el => {
                window.toggles = [];
                el.checked = true;
                el.checked = false;
                for (const init of [{ isComposing: true }, { keyCode: 229 }, { repeat: true }])
                    el.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, ...init }));
            });
            await boolean.press('Space');
            assert.deepEqual(await page.evaluate(() => toggles), [[name, 'lower', true], [name, 'camel', true]]);
        }
        const text = page.locator('v-input input');
        await text.evaluate(el => {
            window.received = [];
            el.focus();
            el.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, composed: true }));
            el.value = '中文';
            el.setSelectionRange(1, 1);
            el.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, isComposing: true }));
            el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true, isComposing: true }));
            el.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, composed: true }));
        });
        await page.waitForFunction(() => document.querySelector('output').textContent === '中文/one');
        assert.equal(await text.evaluate(el => el.selectionStart), 1);
        assert.deepEqual(await page.evaluate(() => received.filter(e => e[1] === 'change')), []);
        await page.keyboard.press('Enter');
        await text.blur();
        assert.deepEqual(await page.evaluate(() => received.filter(e => e[0] === 'lower')),
            [['lower', 'input', '中文'], ['lower', 'change', '中文']]);
        await text.fill('示例');
        await page.locator('v-select header').press('ArrowDown');
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        assert.equal(await page.locator('output').textContent(), '示例/two');
        await page.locator('v-select').evaluate(el => el.clear());
        assert.deepEqual(await page.evaluate(() => window.selectEvents), [true, false, 'clear']);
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
module.exports = { fieldCommits, reactControls, mobileControls };
