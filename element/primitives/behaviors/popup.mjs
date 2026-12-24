// Bind one trigger and one content region. The last opened layer owns Escape.
const stacks = new WeakMap();
const bindings = new WeakMap();
export function bindPopup(popup, kind, options = {}) {
    bindings.get(popup)?.dispose();
    const trigger = popup.querySelector(':scope > [slot="anchor"]');
    const content = popup.querySelector(':scope > :not([slot])');
    const doc = popup.ownerDocument;
    const layers = stacks.get(doc) ?? [];
    stacks.set(doc, layers);
    const { closeOnEscape = true, closeOnOutside = true, closeOnFocusOut = true, restoreFocus = true } = options;
    const controller = new AbortController();
    const { signal } = controller;
    const tip = kind === 'tooltip';
    const menu = kind === 'menu';
    const parent = () => bindings.get(popup.parentElement?.closest('v-popup'));
    const items = () => [...content.querySelectorAll('[role="menuitem"]')].filter(item =>
        item.closest('[role="menu"]') === content && !item.matches('[disabled],[aria-disabled="true"]'));
    const listen = (el, event, fn) => el.addEventListener(event, fn, { signal });
    let timer;
    function close(restore = false) {
        clearTimeout(timer);
        if (!popup.open && !layers.includes(popup)) return;
        for (const child of [...layers].reverse()) {
            if (child !== popup && popup.contains(child)) bindings.get(child)?.close();
        }
        const index = layers.indexOf(popup);
        if (index >= 0) layers.splice(index, 1);
        popup.open = false;
        if (!tip) trigger.setAttribute('aria-expanded', 'false');
        if (restore && restoreFocus && !tip) trigger.focus();
    }
    function open(last = false) {
        clearTimeout(timer);
        if (!popup.open) {
            popup.open = true;
            layers.push(popup);
        }
        if (tip) return;
        trigger.setAttribute('aria-expanded', 'true');
        if (menu) items().at(last ? -1 : 0)?.focus();
        else content.querySelector('[data-initial-focus]')?.focus();
    }
    close();
    if (!tip) trigger.setAttribute('aria-expanded', 'false');
    listen(doc, 'keydown', e => {
        if (!closeOnEscape || e.key !== 'Escape' || e.defaultPrevented || layers.at(-1) !== popup) return;
        e.preventDefault();
        close(true);
    });
    listen(doc, 'pointerdown', e => {
        if (closeOnOutside && !e.composedPath().includes(popup)) close();
    });
    listen(popup, 'focusout', e => {
        if (closeOnFocusOut && !popup.contains(e.relatedTarget) && (!tip || !popup.matches(':hover'))) close();
    });
    if (tip) {
        listen(trigger, 'focus', () => open());
        listen(popup, 'pointerenter', () => {
            clearTimeout(timer);
            timer = setTimeout(open, 250);
        });
        listen(popup, 'pointerleave', () => {
            clearTimeout(timer);
            if (!trigger.matches(':focus')) timer = setTimeout(close, 150);
        });
    } else {
        listen(trigger, 'click', () => popup.open ? close(true) : open());
        listen(content, 'click', e => {
            if (e.target.closest('v-popup') !== popup) return;
            const item = e.target.closest('[data-dismiss], [role="menuitem"]');
            if (!item || item.matches('[aria-disabled="true"]')) return;
            let owner = bindings.get(popup);
            while (owner.menu && owner.parent()?.menu) owner = owner.parent();
            owner.close(true);
        });
    }
    if (menu) {
        listen(trigger, 'keydown', e => {
            if (parent()?.menu ? e.key !== 'ArrowRight' : !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
            e.preventDefault();
            open(e.key === 'ArrowUp');
        });
        listen(content, 'keydown', e => {
            if (e.defaultPrevented || e.target.closest('[role="menu"]') !== content) return;
            if (e.key === 'ArrowLeft' && parent()?.menu) {
                e.preventDefault();
                close(true);
                return;
            }
            const list = items();
            const index = list.indexOf(e.target);
            const next = { Home: 0, End: -1, ArrowDown: index + 1, ArrowUp: index - 1 }[e.key];
            if (typeof next !== 'number' || !list.length) return;
            e.preventDefault();
            list.at(next % list.length).focus();
        });
    }
    function dispose() {
        if (bindings.get(popup)?.dispose !== dispose) return;
        controller.abort();
        close();
        bindings.delete(popup);
    }
    bindings.set(popup, { dispose, close, parent, menu });
    return dispose;
}
