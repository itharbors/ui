import { layerFor } from './layers.mjs';

const searches = new WeakMap();
let sequence = 0;

/** The caller owns filtering and option rendering. Values are stable string IDs. */
export function bindSearch(field, list, options = {}) {
    searches.get(field)?.dispose();
    const { trigger, fallbackFocus, onQuery, onSelect, onOpenChange } = options;
    const control = field.shadowRoot?.querySelector('[part~="input"]') ?? field;
    const doc = field.ownerDocument;
    const layer = layerFor(field);
    const controller = new AbortController();
    const { signal } = controller;
    const original = new Map();
    const save = (node, keys) => {
        if (!original.has(node)) original.set(node, keys.map(key => [key, node.getAttribute(key)]));
    };
    const restore = node => {
        for (const [key, value] of original.get(node))
            value === null ? node.removeAttribute(key) : node.setAttribute(key, value);
        original.delete(node);
    };
    const id = node => {
        if (!node.id) {
            let value;
            do value = 'ui-search-' + ++sequence;
            while (node.getRootNode().getElementById?.(value));
            node.id = value;
        }
        return node.id;
    };
    let expanded = false, composing = false, active, items = [];
    const locked = () => field.matches(':disabled,[disabled],[readonly]');
    const enabled = el => el.dataset.value && !el.closest('[hidden],[disabled],[aria-disabled="true"]');
    save(list, ['id', 'role', 'hidden']);
    save(control, ['role', 'aria-autocomplete', 'aria-expanded', 'aria-controls', 'aria-activedescendant']);
    list.setAttribute('role', 'listbox');
    control.setAttribute('role', 'combobox');
    control.setAttribute('aria-autocomplete', 'list');
    const scoped = list.getRootNode() === control.getRootNode();
    if (scoped) control.setAttribute('aria-controls', id(list));
    else if ('ariaControlsElements' in control) control.ariaControlsElements = [list];
    function refresh() {
        if (signal.aborted) return;
        if (locked() && expanded) return close('disabled');
        if (list.hidden === expanded) list.hidden = !expanded;
        control.setAttribute('aria-expanded', String(expanded));
        const rows = [...list.querySelectorAll('[data-value]')];
        for (const node of original.keys()) {
            if (node !== control && node !== list && (!list.contains(node) || !node.hasAttribute('data-value'))) restore(node);
        }
        items = expanded ? rows.filter(enabled) : [];
        const current = items.find(el => el.dataset.value === active) ?? items[0];
        active = current?.dataset.value;
        for (const row of rows) {
            save(row, ['id', 'role', 'aria-selected', 'data-active']);
            row.setAttribute('role', 'option');
            row.setAttribute('aria-selected', String(row === current));
            row.toggleAttribute('data-active', row === current);
        }
        if (scoped) {
            if (current) control.setAttribute('aria-activedescendant', id(current));
            else control.removeAttribute('aria-activedescendant');
        } else if ('ariaActiveDescendantElement' in control) control.ariaActiveDescendantElement = current ?? null;
        else control.removeAttribute('aria-activedescendant');
    }
    function open(reason = 'api') {
        if (signal.aborted || locked()) return;
        const changed = !expanded;
        expanded = true;
        layer.show();
        refresh();
        field.focus();
        if (changed) onOpenChange?.(true, reason);
    }
    function close(reason = 'api') {
        if (signal.aborted || !expanded) return;
        expanded = false;
        layer.hide();
        refresh();
        if (reason === 'escape' || reason === 'api')
            (trigger?.isConnected ? trigger : fallbackFocus)?.focus({ preventScroll: true });
        onOpenChange?.(false, reason);
    }
    function pick(item) {
        if (!expanded || locked() || !item || !enabled(item)) return;
        const value = item.dataset.value;
        close('select');
        onSelect?.(value, item);
    }
    function query() {
        if (locked()) return;
        onQuery?.(field.value);
        open('input');
    }
    field.addEventListener('compositionstart', () => { composing = true; }, { signal });
    field.addEventListener('compositionend', () => { composing = false; }, { signal });
    field.addEventListener('input', query, { signal });
    field.addEventListener('keydown', event => {
        if (event.defaultPrevented || composing || event.isComposing || event.keyCode === 229 || locked()) return;
        const key = event.key;
        if (expanded && layer.escape(event)) return close('escape');
        if (expanded && key === 'Tab') return close('tab');
        if (key === 'ArrowDown' || key === 'ArrowUp') {
            event.preventDefault();
            const first = !expanded;
            if (first) open('keyboard');
            else refresh();
            if (!items.length) return;
            const index = items.findIndex(el => el.dataset.value === active);
            const step = key === 'ArrowDown' ? 1 : -1;
            const next = items[first ? (step > 0 ? 0 : items.length - 1) : (index + step + items.length) % items.length];
            active = next.dataset.value;
            refresh();
            next.scrollIntoView({ block: 'nearest' });
        } else if (expanded && key === 'Enter') {
            event.preventDefault();
            if (event.repeat) return;
            refresh();
            pick(items.find(el => el.dataset.value === active));
        }
    }, { signal, capture: true });
    list.addEventListener('pointerdown', e => { if (e.button === 0) e.preventDefault(); }, { signal });
    list.addEventListener('click', e => {
        const item = e.target.closest('[data-value]');
        if (item && list.contains(item)) pick(item);
    }, { signal });
    trigger?.addEventListener('click', () => open('trigger'), { signal });
    doc.addEventListener('pointerdown', e => {
        if (expanded && layer.top(e) && ![field, trigger, list].some(el => e.composedPath().includes(el))) close('outside');
    }, { signal, capture: true });
    const observer = new MutationObserver(refresh);
    observer.observe(list, { subtree: true, childList: true, attributeFilter: ['disabled', 'aria-disabled', 'data-value', 'hidden'] });
    observer.observe(field, { attributeFilter: ['disabled', 'readonly'] });
    function dispose() {
        if (signal.aborted) return;
        controller.abort();
        observer.disconnect();
        layer.hide();
        for (const node of original.keys()) restore(node);
        searches.delete(field);
    }
    const binding = { open, close, refresh, dispose };
    searches.set(field, binding);
    refresh();
    return binding;
}
