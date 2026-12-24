const groups = new WeakMap();
const toggles = new WeakMap();

export function bindRovingFocus(group, {
    orientation = 'horizontal', wrap = true, onMove,
} = {}) {
    groups.get(group)?.dispose();
    const controller = new AbortController();
    const { signal } = controller;
    const original = new Map();
    let current;

    function restore(button, value) {
        if (value === null) button.removeAttribute('tabindex');
        else button.setAttribute('tabindex', value);
    }

    function refresh(preferred = current) {
        if (signal.aborted) return;
        const buttons = Array.from(group.querySelectorAll(':scope > button'));
        for (const [button, value] of original) {
            if (button.parentElement !== group) {
                restore(button, value);
                original.delete(button);
            }
        }
        const items = buttons.filter(b => !b.matches(':disabled,[hidden],[inert],[aria-disabled="true"]'));
        const next = items.includes(preferred) ? preferred :
            items.find(b => b.getAttribute('tabindex') === '0') ||
            items.find(b => b.getAttribute('aria-selected') === 'true') || items[0];
        for (const button of buttons) {
            if (!original.has(button)) original.set(button, button.getAttribute('tabindex'));
            button.tabIndex = button === next ? 0 : -1;
        }
        if (current !== next) {
            current = next;
            if (next) onMove?.(next);
        }
        return items;
    }

    function target(event) {
        const button = event.target.closest('button');
        return button?.parentElement === group ? button : null;
    }
    function activate(event) {
        const button = target(event);
        if (button && !event.defaultPrevented) refresh(button);
    }
    group.addEventListener('focusin', activate, { signal });
    group.addEventListener('click', activate, { signal });
    group.addEventListener('keydown', event => {
        const button = target(event);
        if (!button || event.defaultPrevented || event.isComposing || event.altKey ||
            event.metaKey || event.ctrlKey || event.shiftKey) return;
        const vertical = orientation === 'vertical';
        const keys = vertical ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight'];
        if (!vertical && getComputedStyle(group).direction === 'rtl') keys.reverse();
        const { key } = event;
        if (!keys.includes(key) && key !== 'Home' && key !== 'End') return;
        const items = refresh();
        const index = items.indexOf(button);
        if (index < 0) return;
        event.preventDefault();
        const next = key === 'Home' ? 0 : key === 'End' ? items.length - 1 :
            index + (key === keys[0] ? -1 : 1);
        items[wrap ? (next + items.length) % items.length : next]?.focus();
    }, { signal });

    function dispose() {
        if (signal.aborted) return;
        controller.abort();
        for (const [button, value] of original) restore(button, value);
        original.clear();
        groups.delete(group);
    }
    const binding = { refresh: () => { refresh(); }, dispose };
    groups.set(group, binding);
    refresh();
    return binding;
}

export function bindToggle(button, { onChange } = {}) {
    toggles.get(button)?.();
    if (!button.hasAttribute('aria-pressed')) button.setAttribute('aria-pressed', 'false');
    function toggle(event) {
        if (event.defaultPrevented || button.matches(':disabled,[aria-disabled="true"]')) return;
        const pressed = button.getAttribute('aria-pressed') !== 'true';
        button.setAttribute('aria-pressed', String(pressed));
        onChange?.(pressed, button);
    }
    function dispose() {
        if (toggles.get(button) !== dispose) return;
        button.removeEventListener('click', toggle);
        toggles.delete(button);
    }
    button.addEventListener('click', toggle);
    toggles.set(button, dispose);
    return dispose;
}
