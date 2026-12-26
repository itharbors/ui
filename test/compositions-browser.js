'use strict';
const assert = require('node:assert/strict');
const { fixture } = require('./forms-browser');

module.exports = async function compositions(context) {
    const page = await fixture(context, `
        <div><v-divider orientation="vertical"></v-divider></div>
        <textarea rows="1"></textarea>
        <v-tree style="display:block;height:160px"><v-tree-item>
            <span data-title></span><button type="button" data-action></button>
        </v-tree-item></v-tree>
    `, ['split', 'textarea']);
    try {
        await page.addScriptTag({ type: 'module', path: require('node:path').join(__dirname, '../element/tree/bundle/ui-tree.esm.js') });
        await page.evaluate(async () => {
            await customElements.whenDefined('v-tree');
            window.counts = [];
            const divider = document.querySelector('v-divider');
            const options = { min: 100, max: 450, unit: 'px', step: 12, reset: 280, onChange: n => counts.push(n) };
            bindSplit(divider, 280, options);
            window.release = bindSplit(divider, 300, options);
            const tree = document.querySelector('v-tree');
            tree.addEventListener('selection-changed', e => counts.push(e.detail.selectedIds));
            tree.addEventListener('fold-changed', e => counts.push(e.detail.id));
            tree.registerUpdateItem((row, data) => {
                row.querySelector('[data-title]').textContent = data.name;
                const button = row.querySelector('[data-action]');
                button.textContent = 'More ' + data.name;
                button.onkeydown = button.ondblclick = e => e.stopPropagation();
                button.onclick = e => { e.stopPropagation(); counts.push('action-' + data.id); };
            });
            tree.setTreeData([{ id: 'a', name: 'Parent', children: [{ id: 'b', name: 'Child' }] }]);
            tree.setSelectedIds(['a']);
            tree.toggleFold('a', true);
            tree.toggleFold('a', false);
        });
        const divider = page.locator('v-divider');
        assert.equal(await divider.evaluate(el => el.parentNode.style.getPropertyValue('--split')), '300px');
        await divider.press('ArrowRight');
        await divider.press('Enter');
        await divider.press('Enter');
        const action = page.getByRole('button', { name: 'More Child' });
        await action.click({ timeout: 3000 });
        await action.press('Space');
        assert.deepEqual(await page.evaluate(() => [counts, document.querySelector('v-tree').getSelectedIds()]),
            [[312, 280, 'action-b', 'action-b'], ['a']]);
        await page.getByText('Child', { exact: true }).click();
        assert.deepEqual(await page.evaluate(() => counts.at(-1)), ['b']);
        assert.deepEqual(await page.locator('textarea').evaluate(field => {
            release();
            const old = bindTextarea(field);
            const current = bindTextarea(field);
            old.dispose();
            const initial = field.offsetHeight;
            field.value = 'a\nb\nc\nd';
            field.setSelectionRange(2, 3);
            current.refresh();
            const grew = field.offsetHeight > initial;
            current.dispose();
            current.dispose();
            field.dispatchEvent(new Event('input'));
            return [grew, field.selectionStart, field.selectionEnd, field.style.height];
        }), [true, 2, 3, '']);
    } finally { await page.close(); }
};
