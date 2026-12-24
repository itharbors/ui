// Bind one trigger and one content region. The last opened layer owns Escape.
const layers = [];
const bindings = new WeakMap();
export function bindPopup(popup, kind) {
    bindings.get(popup)?.();
    const trigger = popup.querySelector(':scope > [slot="anchor"]');
    const content = popup.querySelector(':scope > :not([slot])');
    const doc = popup.ownerDocument;
    const controller = new AbortController();
    const { signal } = controller;
    const tip = kind === 'tooltip';
    const menu = kind === 'menu';
    const items = () => [...content.querySelectorAll('[role="menuitem"]:not([disabled])')];
    const listen = (el, event, fn) => el.addEventListener(event, fn, { signal });
    let timer;
    function close(restore = false) {
        clearTimeout(timer);
        const index = layers.indexOf(popup);
        if (index >= 0) layers.splice(index, 1);
        popup.open = false;
        if (!tip) trigger.setAttribute('aria-expanded', 'false');
        if (restore && !tip) trigger.focus();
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
    listen(doc, 'keydown', e => {
        if (e.key !== 'Escape' || e.defaultPrevented || layers.at(-1) !== popup) return;
        e.preventDefault();
        close(true);
    });
    listen(doc, 'pointerdown', e => {
        if (!e.composedPath().includes(popup)) close();
    });
    listen(popup, 'focusout', e => {
        if (!popup.contains(e.relatedTarget) && (!tip || !popup.matches(':hover'))) close();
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
            if (e.target.closest('[data-dismiss], [role="menuitem"]')) close(true);
        });
    }
    if (menu) {
        listen(trigger, 'keydown', e => {
            if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return;
            e.preventDefault();
            open(e.key === 'ArrowUp');
        });
        listen(content, 'keydown', e => {
            const list = items();
            const index = list.indexOf(e.target);
            const next = { Home: 0, End: -1, ArrowDown: index + 1, ArrowUp: index - 1 }[e.key];
            if (typeof next !== 'number' || !list.length) return;
            e.preventDefault();
            list.at(next % list.length).focus();
        });
    }
    function dispose() {
        controller.abort();
        close();
        if (bindings.get(popup) === dispose) bindings.delete(popup);
    }
    bindings.set(popup, dispose);
    return dispose;
}
