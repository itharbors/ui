'use strict';
const assert = require('node:assert/strict');
const { fixture } = require('./forms-browser');

async function search(context) {
    const page = await fixture(context, `
        <button id="start">Start</button><button id="fallback">Back</button>
        <form><v-input clearable></v-input><button>Submit</button></form>
        <section><div data-value="a">Alpha</div><div data-value="b" disabled>Beta</div>
        <article data-value="c"><span>Gamma</span></article></section>
    `, ['search', 'form']);
    try {
        await page.evaluate(() => {
            const field = document.querySelector('v-input');
            const form = document.querySelector('form');
            window.rows = document.querySelector('section');
            window.events = [];
            form.onsubmit = e => { e.preventDefault(); events.push('submit'); };
            bindForm(form);
            const options = {
                trigger: start, fallbackFocus: fallback,
                onQuery: value => events.push(['query', value]),
                onSelect: id => events.push(['pick', id]),
                onOpenChange: (open, reason) => events.push([open, reason]),
            };
            bindSearch(field, rows, options);
            window.search = bindSearch(field, rows, options);
        });
        const input = page.locator('v-input input');
        const active = () => page.locator('[data-active]').allTextContents();
        await page.locator('#start').click();
        await page.keyboard.press('a');
        assert.deepEqual(await active(), ['Alpha']);
        await page.keyboard.press('ArrowDown');
        assert.deepEqual(await active(), ['Gamma']);
        await input.evaluate(el => {
            rows.prepend(rows.lastElementChild);
            for (const key of ['Tab', 'ArrowUp', 'ArrowDown', 'Enter', 'Escape']) {
                for (const init of [{ isComposing: true }, { keyCode: 229 }])
                    el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, composed: true, ...init }));
            }
        });
        assert.deepEqual(await active(), ['Gamma']);
        await page.keyboard.press('Enter');
        assert.deepEqual(await page.evaluate(() => events), [[true, 'trigger'], ['query', 'a'], [false, 'select'], ['pick', 'c']]);
        assert.equal(await input.evaluate(el => el.matches(':focus')), true);
        await page.locator('v-input [part=clear]').click();
        await page.evaluate(() => rows.firstElementChild.setAttribute('aria-disabled', 'true'));
        assert.deepEqual(await active(), ['Alpha']);
        await page.evaluate(() => start.remove());
        await page.keyboard.press('Escape');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'fallback');
        await page.evaluate(() => {
            search.open();
            rows.firstElementChild.removeAttribute('aria-disabled');
            search.refresh();
        });
        await page.locator('article span').click();
        assert.deepEqual(await page.evaluate(() => events.slice(4)), [
            ['query', ''], [true, 'input'], [false, 'escape'], [true, 'api'], [false, 'select'], ['pick', 'c'],
        ]);
        assert.deepEqual(await page.evaluate(() => {
            search.dispose(); search.dispose();
            document.querySelector('v-input').clear();
            return [rows.hasAttribute('role'), rows.hidden, events.length];
        }), [false, false, 10]);
    } finally { await page.close(); }
}

async function layers(context) {
    const page = await fixture(context, `
        <button id="start">Start</button><button id="back">Back</button>
        <dialog id="outer">
            <v-select><option selected value="a">Alpha</option></v-select>
            <v-popup id="parentPop"><button slot="anchor">Open</button><div>
                <v-popup id="childPop"><button slot="anchor">More</button>
                <div><button data-initial-focus>Action</button></div></v-popup>
            </div></v-popup>
            <button id="confirmButton">Confirm</button>
        </dialog>
        <dialog id="inner"><button>Accept</button></dialog>
        <v-popup id="menu"><button slot="anchor">Menu</button><div role="menu">
            <button role="menuitem" aria-disabled="true">Disabled</button>
            <button role="menuitem">Enabled</button>
        </div></v-popup>
    `, ['dialog', 'popup']);
    try {
        await page.evaluate(() => {
            window.allowed = false;
            window.leaks = 0;
            window.historyEvents = [];
            const log = (open, reason) => historyEvents.push([open, reason]);
            document.addEventListener('keydown', e => { if (e.key === 'Escape') leaks++; });
            window.modal = bindDialog(outer, { trigger: start, closeOnBackdrop: true, fallbackFocus: back });
            window.confirmation = bindDialog(inner, { trigger: confirmButton, beforeClose: () => allowed, onOpenChange: log });
            window.parentBinding = bindPopup(parentPop, 'popover');
            window.childBinding = bindPopup(childPop, 'popover', { beforeClose: () => allowed, onOpenChange: log });
        });
        const state = () => page.evaluate(() => [outer.open, inner.open, parentPop.open, childPop.open, leaks]);
        await page.locator('#start').click();
        await page.setViewportSize({ width: 390, height: 640 });
        const select = page.locator('v-select');
        await select.evaluate(el => {
            el.options = Array.from({ length: 30 }, (_, i) => ({ value: String(i), label: 'Row ' + i, disabled: i === 3 }));
            el.focus();
            window.changes = [];
            el.addEventListener('change', e => changes.push(e.detail.value));
        });
        for (let i = 0; i < 29; i++) await page.keyboard.press('ArrowDown');
        const active = select.locator('[part=option][active]');
        assert.equal(await active.textContent(), 'Row 29');
        await page.waitForFunction(() => {
            const root = document.querySelector('v-select').shadowRoot;
            const option = root.querySelector('[part=option][active]');
            const rect = option.getBoundingClientRect();
            const list = root.querySelector('[part=listbox]').getBoundingClientRect();
            return rect.top >= list.top - 1 && rect.bottom <= list.bottom + 1 && rect.bottom <= innerHeight + 1 &&
                root.elementFromPoint(rect.left + 5, rect.top + 5) === option;
        }, undefined, { timeout: 3000 });
        await select.evaluate(el => { el.options = el.options.slice().reverse(); });
        assert.equal(await active.textContent(), 'Row 29');
        await page.keyboard.press('Enter');
        assert.deepEqual(await page.evaluate(() => changes), ['29']);
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Escape');
        assert.deepEqual(await state(), [true, false, false, false, 0]);
        assert.equal(await page.locator('v-select').evaluate(el => el.open), false);
        await page.locator('#confirmButton').click();
        await page.keyboard.press('Escape');
        assert.deepEqual(await state(), [true, true, false, false, 0]);
        assert.deepEqual(await page.evaluate(() => historyEvents), [[true, 'trigger']]);
        await page.evaluate(() => { allowed = true; });
        await page.keyboard.press('Escape');
        assert.deepEqual(await state(), [true, false, false, false, 0]);
        await page.evaluate(() => { allowed = false; parentBinding.open(); childBinding.open(); });
        await page.keyboard.press('Escape');
        assert.deepEqual(await state(), [true, false, true, true, 0]);
        await page.mouse.click(3, 3);
        assert.deepEqual(await state(), [true, false, true, true, 0]);
        await page.evaluate(() => { allowed = true; });
        await page.mouse.click(3, 3);
        assert.deepEqual(await state(), [true, false, true, false, 0]);
        await page.mouse.click(3, 3);
        assert.deepEqual(await state(), [true, false, false, false, 0]);
        await page.evaluate(() => start.remove());
        await page.mouse.click(3, 3);
        assert.deepEqual(await state(), [false, false, false, false, 0]);
        await page.waitForFunction(() => document.activeElement === back);
        assert.deepEqual(await page.evaluate(() => historyEvents), [
            [true, 'trigger'], [false, 'escape'], [true, 'api'], [false, 'outside'],
        ]);
        assert.deepEqual(await page.evaluate(() => {
            const binding = bindPopup(menu, 'menu');
            binding.open();
            let executions = 0;
            const disabled = menu.querySelector('[aria-disabled]');
            disabled.onclick = () => executions++;
            disabled.click();
            const result = [document.activeElement.textContent, menu.open, executions];
            binding();
            return result;
        }), ['Enabled', true, 0]);
        await page.evaluate(() => { childBinding(); parentBinding.dispose(); confirmation.dispose(); modal.dispose(); });
    } finally { await page.close(); }
}

module.exports = { search, layers };
