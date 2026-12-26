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

async function delegatedMenu(context) {
    const page = await reactPage(context, `
        const render = visible => flushSync(() => root.render(
            <v-popup>
                <button slot="anchor">Menu</button>
                <div role="menu">{visible && ['first','disabled','last'].map(id =>
                    <button role="menuitem" disabled={id === 'disabled'} key={id}
                        onClick={e => { calls.push(id); if (window.cancel) e.preventDefault(); }}>{id}</button>)}</div>
            </v-popup>
        ));
        render(false);
        window.binding = bindPopup(document.querySelector('v-popup'), 'menu', {
            deferDismiss: true,
            exitDuration: 100,
            onOpenChange(open, reason) {
                calls.push([open, reason]);
                if (open) {
                    if (window.lazy) setTimeout(() => { render(true); binding.refresh(); }, 20);
                    else render(true);
                }
            },
            onAfterClose(reason) { calls.push(['hidden', reason]); render(false); },
        });
    `);
    try {
        const trigger = page.getByText('Menu', { exact: true });
        await trigger.press('ArrowUp');
        assert.equal(await page.evaluate(() => document.activeElement.textContent), 'last');
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => calls.length >= 4);
        assert.deepEqual(await page.evaluate(() => [calls, document.activeElement.textContent]),
            [[[true, 'keyboard'], 'first', [false, 'dismiss'], ['hidden', 'dismiss']], 'Menu']);
        await page.evaluate(() => { calls.length = 0; window.lazy = true; window.cancel = true; });
        await trigger.press('ArrowUp');
        await page.waitForFunction(() => document.activeElement.textContent === 'last');
        await page.keyboard.press('Enter');
        await page.evaluate(() => new Promise(r => setTimeout(r, 20)));
        assert.deepEqual(await page.evaluate(() => calls), [[true, 'keyboard'], 'last']);
        await page.evaluate(() => { window.cancel = false; });
        await page.getByText('first', { exact: true }).click();
        await page.waitForFunction(() => calls.length >= 5);
        assert.deepEqual(await page.evaluate(() => calls.slice(2)), ['first', [false, 'dismiss'], ['hidden', 'dismiss']]);
        await page.evaluate(() => binding.dispose());
    } finally { await page.close(); }
}

async function popupExit(context) {
    const { fixture } = require('./forms-browser');
    const page = await fixture(context, `
        <style>
            v-popup::part(popup) { transition: opacity .10s; }
            v-popup[data-exiting]::part(popup) { opacity: 0; }
        </style>
        <button id="outside">Outside</button>
        <dialog><v-popup id="outer"><button slot="anchor">Outer</button><div>
            <v-popup id="inner"><button id="anchor" slot="anchor">Inner</button>
            <div id="items" role="menu"><button role="menuitem">Run</button></div></v-popup>
        </div></v-popup></dialog>`, ['dialog', 'popup']);
    try {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        const init = await page.evaluate(() => {
            window.log = [];
            window.allow = false;
            window.modal = bindDialog(document.querySelector('dialog'), { trigger: outside });
            modal.open();
            window.outerBinding = bindPopup(outer, 'popover');
            outerBinding.open();
            window.binding = bindPopup(inner, 'menu', {
                exitDuration: 220, beforeClose: () => allow,
                onOpenChange: (v, r) => log.push([v, r]), onAfterClose: r => log.push(['hidden', r]),
            });
            items.querySelector('button').onclick = () => log.push('run');
            window.inspectPopup = () => [
                inner.open, inner.hasAttribute('data-exiting'), items.inert,
                anchor.getAttribute('aria-expanded'), getComputedStyle(inner.shadowRoot.querySelector('[part=popup]')).display !== 'none',
                outer.open, document.querySelector('dialog').open,
            ];
            binding.open();
            const refused = [binding.close(), outerBinding.close(), inspectPopup(), document.activeElement.textContent];
            window.allow = true;
            return refused;
        });
        assert.deepEqual(init, [false, false, [true, false, false, 'true', true, true, true], 'Run']);
        const interrupted = await page.evaluate(() => {
            binding.close();
            binding.close();
            items.querySelector('button').click();
            const during = [inspectPopup(), document.activeElement.id];
            anchor.click();
            return during;
        });
        assert.deepEqual(interrupted, [[true, true, true, 'false', true, true, true], 'anchor']);
        await page.evaluate(() => new Promise(r => setTimeout(r, 280)));
        assert.deepEqual(await page.evaluate(() => [inspectPopup(), log]),
            [[true, false, false, 'true', true, true, true], [[true, 'api'], [false, 'api'], [true, 'trigger']]]);
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => !inner.open);
        assert.deepEqual(await page.evaluate(() => [inspectPopup(), log.slice(3), document.activeElement.id]),
            [[false, false, false, 'false', false, true, true], [[false, 'escape'], ['hidden', 'escape']], 'anchor']);
        await page.emulateMedia({ reducedMotion: 'reduce' });
        assert.deepEqual(await page.evaluate(() => {
            binding.open();
            items.querySelector('button').click();
            return [inspectPopup(), log.slice(-3)];
        }), [[false, false, false, 'false', false, true, true], ['run', [false, 'dismiss'], ['hidden', 'dismiss']]]);
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await page.evaluate(() => { binding.open(); binding.close(); });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.waitForFunction(() => !inner.open);
        assert.deepEqual(await page.evaluate(() => log.slice(-2)), [[false, 'api'], ['hidden', 'api']]);
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        assert.deepEqual(await page.evaluate(() => {
            binding.open();
            binding.close();
            outerBinding.close();
            return [inspectPopup(), log.slice(-2)];
        }), [[false, false, false, 'false', false, false, true], [[false, 'api'], ['hidden', 'api']]]);
        await page.evaluate(() => {
            outerBinding.open();
            binding.open();
            binding.close();
            binding.dispose();
            binding.dispose();
            inner.remove();
            window.afterDispose = log.length;
            modal.close();
        });
        await page.evaluate(() => new Promise(r => setTimeout(r, 280)));
        assert.deepEqual(await page.evaluate(() => [log.length === afterDispose, outer.open, document.querySelector('dialog').open]),
            [true, false, false]);
    } finally { await page.close(); }
}

async function selectAnchor(context) {
    const { fixture } = require('./forms-browser');
    const page = await fixture(context, `
        <style>
            dialog { width: 324px; padding: 12px; border: 1px solid }
            v-select { width: 100%; box-sizing: border-box; }
            v-select::part(trigger) { height: 36px; padding-inline: 10px; }
            v-select::part(popup) { border: 1px solid; }
            v-select.inset { padding: 8px 11px; }
            v-select.inset::part(trigger) { height: 20px; }
        </style>
        <dialog><v-select></v-select></dialog>`, []);
    try {
        await page.setViewportSize({ width: 390, height: 844 });
        const metrics = await page.evaluate(async () => {
            const el = document.querySelector('v-select');
            el.options = [{ value: 'a', label: 'Alpha' }];
            document.querySelector('dialog').showModal();
            const rect = part => el.shadowRoot.querySelector('[part=' + part + ']').getBoundingClientRect();
            const measure = async inset => {
                el.classList.toggle('inset', inset);
                el.open = true;
                await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
                const host = el.getBoundingClientRect(), trigger = rect('trigger'), list = rect('listbox');
                el.open = false;
                return [host.width, trigger.width, list.width, list.left - host.left, list.top - Math.round(trigger.bottom)];
            };
            return [await measure(true), await measure(false)];
        });
        assert.deepEqual(metrics, [[324, 302, 300, 12, 5], [324, 324, 322, 1, 5]]);
    } finally { await page.close(); }
}

async function touchMenu(browser) {
    const context = await browser.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true });
    try {
        const page = await reactPage(context, `
            const render = open => flushSync(() => root.render(
                <v-popup>
                    <v-button slot="anchor">Actions</v-button>
                    <div role="menu">{open && <button role="menuitem" onClick={() => calls.push('run')}>Run</button>}</div>
                </v-popup>
            ));
            render(false);
            const popup = document.querySelector('v-popup');
            window.binding = bindPopup(popup, 'menu', {
                deferDismiss: true,
                onOpenChange(open, reason) { calls.push([open, reason]); render(open); }
            });
        `);
        await page.locator('v-button').tap();
        await page.getByRole('menuitem').tap();
        await page.waitForFunction(() => calls.length >= 3);
        assert.deepEqual(await page.evaluate(() => calls), [[true, 'trigger'], 'run', [false, 'dismiss']]);
        assert.deepEqual(await page.evaluate(() => {
            binding.open();
            const popup = document.querySelector('v-popup');
            const part = popup.shadowRoot.querySelector('[part=popup]');
            binding.close();
            const state = [popup.open, getComputedStyle(part).display, document.activeElement.localName];
            binding.dispose();
            return state;
        }), [false, 'none', 'v-button']);
    } finally { await context.close(); }
}

module.exports = { button, delegatedMenu, popupExit, selectAnchor, touchMenu };
