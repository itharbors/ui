'use strict';
const assert = require('node:assert/strict');
const esbuild = require('esbuild');

// Use browser hit testing, including on disabled controls. Dispatching a synthetic
// click does not exercise touch targeting or the label's activation behavior.
module.exports = async function toggleLabels(browser, hasTouch) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch });
    try {
        const { outputFiles } = await esbuild.build({
            stdin: { resolveDir: process.cwd(), loader: 'jsx', contents: `
                import React, { useState } from 'react';
                import { createRoot } from 'react-dom/client';
                import { flushSync } from 'react-dom';
                import '@itharbors/ui-primitives';
                const root = createRoot(document.querySelector('main'));

                function Controlled({ tag: Tag, nested }) {
                    const [checked, set] = useState(false);
                    const box = <Tag id="box" name="flag" checked={checked} onchange={e => {
                        window.echoes.push(e.detail.checked);
                        set(e.detail.checked);
                    }} />;
                    return <>
                        {nested ? <label><strong>{box}<span>Enable</span></strong></label>
                            : <>{box}<label htmlFor="box"><span>Enable</span></label></>}
                        <output>{String(checked)}</output>
                    </>;
                }
                window.mount = (tag, nested) => {
                    window.echoes = [];
                    flushSync(() => root.render(<Controlled tag={tag} nested={nested} />));
                };
                window.unmount = () => flushSync(() => root.render(null));
            ` },
            platform: 'browser', bundle: true, write: false,
        });
        await page.setContent('<style>body{margin:64px}main span{margin-left:12px}</style><form><fieldset><main></main></fieldset></form>');
        await page.addScriptTag({ content: outputFiles[0].text });

        async function point(locator) {
            const rect = await locator.boundingBox();
            const xy = [Math.round(rect.x + rect.width / 2), Math.round(rect.y + rect.height / 2)];
            return () => hasTouch ? page.touchscreen.tap(...xy) : page.mouse.click(...xy);
        }

        for (const tag of ['input', 'v-checkbox', 'v-switch']) {
            const native = tag === 'input';
            for (const kind of ['nested', 'explicit', ...(native ? [] : ['controlled-nested', 'controlled-explicit', 'slot'])]) {
                const controlled = kind.startsWith('controlled');
                const context = [tag, kind, hasTouch ? 'touch' : 'mouse'].join(' ');
                await page.evaluate(({ tag, kind, controlled }) => {
                    const main = document.querySelector('main');
                    window.unmount();
                    main.replaceChildren();
                    if (controlled) window.mount(tag, kind.endsWith('nested'));
                    else {
                        const field = document.createElement(tag);
                        field.id = 'box';
                        field.setAttribute('name', 'flag');
                        if (tag === 'input') field.type = 'checkbox';
                        if (kind === 'slot') {
                            field.textContent = 'Enable';
                            main.append(field);
                        } else {
                            const label = document.createElement('label');
                            const text = document.createElement('span');
                            text.textContent = 'Enable';
                            if (kind === 'nested') label.append(field);
                            else {
                                main.append(field);
                                label.htmlFor = field.id;
                            }
                            label.append(text);
                            main.append(label);
                        }
                    }
                    const box = document.querySelector('#box');
                    window.changes = [];
                    window.clicks = [];
                    window.canceled = [];
                    box.addEventListener('change', e => {
                        changes.push(tag === 'input' ? box.checked : e.detail.checked);
                    });
                    main.onclick = e => {
                        if (e.target === box) {
                            clicks.push(e.isTrusted);
                            canceled.push(e.defaultPrevented);
                        }
                    };
                }, { tag, kind, controlled });
                const box = await page.$('#box');
                const direct = await point(kind === 'slot' ? page.locator(tag === 'v-checkbox' ? '[part=control]' : '[part=track]') : box);
                const label = await point(kind === 'slot' ? page.locator('[part=label]') : page.getByText('Enable', { exact: true }));
                if (kind !== 'slot') {
                    assert.ok(await box.evaluate(el => document.querySelector('label').control === el), context);
                }
                const expected = [];
                async function check(step, ...values) {
                    expected.push(...values);
                    const checked = expected.at(-1) ?? false;
                    const state = await box.evaluate(el => ({
                        checked: el.checked, aria: el.getAttribute('aria-checked'), focus: el === document.activeElement,
                        values: changes, clicks: clicks.splice(0), echoes: window.echoes,
                        canceled: canceled.splice(0),
                        output: document.querySelector('output')?.textContent,
                        submitted: new FormData(document.querySelector('form')).has('flag'),
                    }));
                    const where = context + ' ' + step;
                    assert.deepEqual(state.values, expected, where);
                    assert.equal(state.checked, checked, where);
                    if (!native) {
                        assert.equal(state.aria, String(checked), where);
                        if (step === 'label') assert.equal(state.focus, true, where);
                    }
                    if (controlled) {
                        assert.deepEqual(state.echoes, expected, where);
                        assert.equal(state.output, String(checked), where);
                    }
                    const disabled = step === 'disabled' || step === 'fieldset';
                    assert.equal(state.submitted, checked && !disabled, where);
                    if (values.length) {
                        const count = step === 'Space' && !native ? 0 : values.length;
                        assert.deepEqual(state.clicks, Array(count).fill(true), where);
                        if (!kind.endsWith('nested')) assert.deepEqual(state.canceled, Array(count).fill(false), where);
                    }
                }
                await direct();
                await check('direct', true);
                await label();
                await check('label', false);
                await box.focus();
                await page.keyboard.press('Space');
                await check('Space', true);
                await direct();
                await direct();
                await check('consecutive', false, true);
                for (const lock of ['disabled', 'fieldset']) {
                    await box.evaluate((el, lock) => {
                        (lock === 'disabled' ? el : el.closest('fieldset')).disabled = true;
                    }, lock);
                    await direct();
                    await label();
                    await box.focus();
                    await page.keyboard.press('Space');
                    await check(lock);
                    await box.evaluate(el => { el.disabled = false; el.closest('fieldset').disabled = false; });
                }
                await label();
                await check('enabled again', false);
                if (!native) {
                    await box.evaluate(el => {
                        el.checked = true;
                        el.checked = false;
                        el.closest('form').addEventListener('click', e => e.preventDefault(), { capture: true, once: true });
                    });
                    await direct();
                    await check('programmatic writes and canceled click');
                }
            }
        }
    } finally { await page.close(); }
};
