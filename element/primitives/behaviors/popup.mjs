import { layerFor } from './layers.mjs';

// Bind one trigger and one content region. The last opened layer owns Escape.
const stacks = new WeakMap();
const bindings = new WeakMap();
export function bindPopup(popup, kind, options = {}) {
    bindings.get(popup)?.dispose();
    const trigger = popup.querySelector(':scope > [slot="anchor"]');
    const content = popup.querySelector(':scope > :not([slot])');
    const doc = popup.ownerDocument;
    const layer = layerFor(popup);
    const { beforeClose, onOpenChange, onAfterClose, fallbackFocus, exitDuration = 0, deferDismiss = false } = options;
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
    let timer, dismissal, exit, pendingFocus;
    let opened = false;
    function clearPending() {
        clearTimeout(timer);
        clearTimeout(dismissal);
        pendingFocus = undefined;
    }
    function cancelExit() {
        if (!exit) return;
        clearTimeout(exit.timer);
        exit.motion.removeEventListener('change', exit.finish);
        popup.removeAttribute('data-exiting');
        content.inert = exit.inert;
        exit = undefined;
    }
    function hide() {
        popup.open = false;
        cancelExit();
        const index = layers.indexOf(popup);
        if (index >= 0) layers.splice(index, 1);
    }
    function complete(reason) {
        if (!signal.aborted && !opened && popup.isConnected) onAfterClose?.(reason);
    }
    function accept(restore, reason, force, immediate) {
        clearPending();
        if (!opened) {
            if (exit) {
                if (force) hide();
                else if (immediate) exit.finish();
            }
            return;
        }
        opened = false;
        layer.hide();
        if (!tip) trigger.setAttribute('aria-expanded', 'false');
        const motion = !force && !immediate && Number.isFinite(exitDuration) && exitDuration > 0 &&
            doc.defaultView.matchMedia('(prefers-reduced-motion: reduce)');
        const delayed = motion && !motion.matches;
        if (delayed) {
            const finish = () => {
                if (exit?.finish !== finish) return;
                hide();
                complete(reason);
            };
            exit = { finish, motion, inert: content.inert, timer: setTimeout(finish, exitDuration) };
            motion.addEventListener('change', finish);
            popup.setAttribute('data-exiting', '');
            content.inert = true;
        } else hide();
        if (restore && restoreFocus && !tip) (trigger.isConnected ? trigger : fallbackFocus)?.focus();
        if (!force) {
            onOpenChange?.(false, reason);
            if (!delayed) complete(reason);
        }
    }
    function close(restore = false, reason = 'api', force = false) {
        clearTimeout(timer);
        if (!opened && !force) return true;
        const children = layers.filter(el => el !== popup && popup.contains(el)).reverse().map(el => bindings.get(el));
        // Check every veto before changing any nested state. Children cannot outlive a hidden ancestor.
        if (!force && (beforeClose?.(reason) === false || children.some(child => child?.veto(reason)))) return false;
        for (const child of children) child?.accept(false, reason, force, true);
        accept(restore, reason, force, false);
        return true;
    }
    function refresh() {
        if (!opened || pendingFocus === undefined) return;
        const target = menu ? items().at(pendingFocus) : content.querySelector('[data-initial-focus]');
        if (target) {
            pendingFocus = undefined;
            target.focus();
        }
    }
    function open(last = false, reason = 'api') {
        if (signal.aborted) return;
        clearPending();
        cancelExit();
        if (!tip) pendingFocus = last ? -1 : 0;
        if (!opened) {
            opened = true;
            popup.open = true;
            if (!layers.includes(popup)) layers.push(popup);
            layer.show();
            if (!tip) trigger.setAttribute('aria-expanded', 'true');
            onOpenChange?.(true, reason);
        }
        refresh();
    }
    function dismiss(event) {
        if (!deferDismiss) return close(true, 'dismiss');
        // Native bubbling runs before a framework's delegated listener. Give it the original click.
        clearTimeout(dismissal);
        dismissal = setTimeout(() => {
            if (signal.aborted || !opened || event.defaultPrevented || !popup.isConnected) return;
            const active = popup.getRootNode().activeElement;
            close(!active || active === doc.body || popup.contains(active), 'dismiss');
        });
    }
    const dialog = popup.closest('dialog');
    if (dialog) listen(dialog, 'close', () => { if (!dialog.open) close(false, 'api', true); });
    content.addEventListener('click', event => {
        if (exit || (menu && event.target.closest('[role="menuitem"]:is([disabled],[aria-disabled="true"])'))) {
            event.preventDefault();
            event.stopImmediatePropagation();
        }
    }, { signal, capture: true });
    const escape = event => {
        if (opened && layer.escape(event) && closeOnEscape) close(true, 'escape');
    };
    listen(popup, 'keydown', escape);
    listen(doc, 'keydown', escape);
    doc.addEventListener('pointerdown', e => {
        if (!opened || !layer.top(e) || e.composedPath().includes(popup)) return;
        const nested = layers.some(el => el !== popup && el.contains(popup));
        if (closeOnOutside && !close(nested, 'outside')) e.preventDefault();
        // Firefox can deliver focusout after a child popover has already disappeared.
        if (nested) e.preventDefault();
    }, { signal, capture: true });
    listen(popup, 'focusout', e => {
        if (closeOnFocusOut && layer.top() && !popup.contains(e.relatedTarget) && (!tip || !popup.matches(':hover')))
            close(false, 'focusout');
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
        listen(trigger, 'click', () => opened ? close(true, 'trigger') : open(false, 'trigger'));
        listen(content, 'click', e => {
            if (e.target.closest('v-popup') !== popup) return;
            const item = e.target.closest('[data-dismiss], [role="menuitem"]');
            if (!item || item.matches('[aria-disabled="true"]')) return;
            let owner = bindings.get(popup);
            while (owner.menu && owner.parent()?.menu) owner = owner.parent();
            owner.dismiss(e);
        });
    }
    if (menu) {
        // WebKit blurs the previous item with no relatedTarget on mouse down.
        // Preserve focus until the click reaches both direct and delegated listeners.
        listen(popup, 'mousedown', event => {
            if (event.button === 0 && popup.contains(popup.getRootNode().activeElement) &&
                (trigger.contains(event.target) || event.target.closest('[role="menuitem"]'))) event.preventDefault();
        });
        listen(trigger, 'keydown', e => {
            if (e.isComposing || e.keyCode === 229 || e.defaultPrevented) return;
            if (parent()?.menu ? e.key !== 'ArrowRight' : !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
            e.preventDefault();
            open(e.key === 'ArrowUp', 'keyboard');
        });
        listen(content, 'keydown', e => {
            if (e.isComposing || e.keyCode === 229 || e.defaultPrevented || e.target.closest('[role="menu"]') !== content) return;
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
        close(false, 'api', true);
        bindings.delete(popup);
    }
    bindings.set(popup, {
        dispose, accept, dismiss, parent, menu,
        veto: reason => opened && beforeClose?.(reason) === false,
    });
    if (popup.open) open();
    else if (!tip) trigger.setAttribute('aria-expanded', 'false');
    return Object.assign(dispose, {
        dispose, refresh, open: () => open(), close: () => !signal.aborted && close(true),
    });
}
