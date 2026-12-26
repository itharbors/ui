'use strict';
const assert = require('node:assert/strict');
const esbuild = require('esbuild');

async function fixture(context, html, modules) {
    const page = await context.newPage();
    const result = await esbuild.build({
        stdin: {
            contents: "import '@itharbors/ui-primitives';\n" + modules.map((name, i) =>
                `import * as module${i} from '@itharbors/ui-primitives/behaviors/${name}'; Object.assign(window, module${i});`).join('\n'),
            resolveDir: process.cwd(),
        },
        bundle: true, write: false, platform: 'browser',
    });
    await page.addScriptTag({ content: result.outputFiles[0].text });
    await page.setContent(html);
    return page;
}

async function forms(context) {
    const page = await fixture(context, `
        <form id="example"><fieldset>
        <label>Amount</label><v-input name="raw" inputmode="numeric" enterkeyhint="done" maxlength="5"></v-input>
        <small>Whole number</small><strong></strong>
        <v-number name="n" step=".01" required></v-number>
        <label for="c">Agree</label><v-checkbox name="c" id="c" checked value="yes" required></v-checkbox>
        <v-switch name="w" checked required></v-switch>
        <v-select name="s" required><option selected value="a">A</option></v-select>
        <v-button>Browse</v-button><v-button type="submit">Save</v-button>
        </fieldset></form><v-input name="x" value="external" form="example"></v-input>
    `, ['form']);
    try {
        const initial = await page.evaluate(() => {
            const find = selector => document.querySelector(selector);
            const form = find('form');
            const text = find('v-input');
            window.changes = [];
            window.submits = 0;
            form.addEventListener('change', e => changes.push([e.target.localName, e.detail.value ?? e.detail.checked]));
            form.addEventListener('submit', e => { e.preventDefault(); submits++; });
            const options = { label: find('label'), description: find('small'), error: find('strong') };
            bindField(text, options);
            window.binding = bindField(text, options);
            bindForm(form);
            window.submitBinding = bindForm(form);
            options.error.textContent = 'Invalid';
            const input = text.shadowRoot.querySelector('[part=input]');
            return [[...new FormData(form)], form.checkValidity(), input.inputMode, input.enterKeyHint, input.maxLength];
        });
        assert.deepEqual(initial, [[['raw', ''], ['c', 'yes'], ['w', 'on'], ['s', 'a'], ['x', 'external']], false, 'numeric', 'done', 5]);
        await page.getByText('Amount').click();
        const field = page.locator('v-input').first();
        assert.deepEqual(await field.evaluate(el => {
            const input = el.shadowRoot.activeElement;
            return [document.activeElement === el, input?.getAttribute('aria-invalid'),
                input?.ariaDescribedByElements?.map(e => e.textContent).join(' ') ?? input?.getAttribute('aria-description')];
        }), [true, 'true', 'Whole number Invalid']);
        for (const raw of ['0', '1.5', '3651', '']) {
            await field.locator('input').fill(raw);
            assert.equal(await field.evaluate(el => el.value), raw);
        }
        await page.getByText('Agree').click();
        assert.deepEqual(await page.evaluate(() => changes), [['v-checkbox', false]]);
        await page.keyboard.press('Space');
        assert.deepEqual(await page.evaluate(() => changes), [['v-checkbox', false], ['v-checkbox', true]]);
        const number = page.locator('v-number input');
        await number.focus();
        await number.evaluate(el => {
            document.querySelector('v-number').addEventListener('input', e => e.target.value = e.detail.value);
            el.value = '1.20';
            el.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
            for (const key of ['ArrowUp', 'ArrowDown', 'Enter']) {
                for (const init of [{ isComposing: true }, { keyCode: 229 }])
                    el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, composed: true, ...init }));
            }
        });
        assert.equal(await number.inputValue(), '1.20');
        assert.deepEqual(await page.evaluate(() => [changes.length, submits, document.querySelector('form').checkValidity()]), [2, 0, true]);
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => submits === 1);
        await page.getByText('Browse').click();
        await page.locator('v-button[type=submit]').press('Space');
        await page.waitForFunction(() => submits >= 2);
        await page.locator('v-button[type=submit]').press('Enter');
        await page.waitForFunction(() => submits >= 3);
        await field.evaluate(el => {
            el.focus();
            el.addEventListener('keydown', e => e.preventDefault(), { once: true });
        });
        await page.keyboard.press('Enter');
        await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 20)));
        assert.deepEqual(await page.evaluate(() => [changes.slice(2), submits]), [[['v-number', 1.2]], 3]);
        assert.deepEqual(await page.evaluate(() => {
            const form = document.querySelector('form');
            const [t, n, c, w, s] = ['input', 'number', 'checkbox', 'switch', 'select'].map(name => form.querySelector('v-' + name));
            const valid = [];
            for (const [el, prop, value] of [[c, 'checked', false], [w, 'checked', false], [s, 'value', '']]) {
                const before = el[prop];
                el[prop] = value;
                valid.push(form.checkValidity());
                el[prop] = before;
            }
            n.setAttribute('readonly', '');
            n.stepUp();
            const read = new FormData(form).get('n');
            n.removeAttribute('readonly');
            c.checked = w.checked = false;
            s.value = 'b';
            form.reset();
            const reset = [n.value, c.checked, w.checked, s.value];
            const box = form.querySelector('fieldset');
            box.disabled = true;
            n.stepUp(); c.click(); w.click(); s.open = true;
            const locked = [n.value, c.checked, w.checked, s.open, [...new FormData(form)]];
            box.disabled = false;
            binding.dispose();
            submitBinding.dispose();
            return [valid, read, reset, locked, changes.length, t.hasAttribute('aria-invalid')];
        }), [[false, false, false], '1.2', [null, true, true, 'a'], [null, true, true, false, [['x', 'external']]], 3, false]);
    } finally {
        await page.close();
    }
}

module.exports = { fixture, forms };
