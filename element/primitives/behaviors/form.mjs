const bindings = new WeakMap();

// Delegate only custom single-line fields. Native controls retain implicit submission.
export function bindForm(form) {
    bindings.get(form)?.dispose();
    const controller = new AbortController();
    const { signal } = controller;
    const root = form.getRootNode();
    root.addEventListener('keydown', event => {
        const field = event.target;
        if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229 || event.repeat ||
            event.defaultPrevented || !field.matches?.('v-input,v-number')) return;
        if (![...form.elements].includes(field)) return;
        // Allow later listeners (including framework handlers) to cancel submission.
        setTimeout(() => {
            if (signal.aborted || event.defaultPrevented || !form.isConnected || field.matches(':disabled')) return;
            const elements = [...form.elements];
            if (!elements.includes(field)) return;
            const button = elements.find(el => el.matches('v-button[type="submit"]') ||
                (el.matches('button,input') && el.type === 'submit'));
            if (button) button.click();
            else if (elements.filter(el => el.matches('v-input,v-number,input:not([type=hidden])')).length === 1) form.requestSubmit();
        });
    }, { signal });
    const binding = {
        dispose() {
            controller.abort();
            if (bindings.get(form) === binding) bindings.delete(form);
        },
    };
    bindings.set(form, binding);
    return binding;
}

let nextId = 0;
export function bindField(field, { label, description, error } = {}) {
    bindings.get(field)?.dispose();
    const target = field.shadowRoot?.querySelector('[part~="input"],[part~="trigger"]') ?? field;
    const undo = [];
    const remember = (node, key) => {
        const value = node.getAttribute(key);
        undo.push(() => value === null ? node.removeAttribute(key) : node.setAttribute(key, value));
    };
    const identify = node => {
        if (!node.id) {
            remember(node, 'id');
            let id;
            do id = 'ui-field-' + ++nextId;
            while (node.getRootNode().getElementById?.(id));
            node.id = id;
        }
        return node.id;
    };
    if (label) {
        remember(label, 'for');
        label.htmlFor = identify(field);
    }
    if (error && !error.hasAttribute('role')) {
        remember(error, 'role');
        error.setAttribute('role', 'alert');
    }
    const targets = [...new Set([field, target])];
    for (const node of targets) {
        for (const key of ['aria-invalid', 'aria-describedby', 'aria-description', 'aria-label', 'aria-labelledby'])
            remember(node, key);
    }
    const refs = ['ariaLabelledByElements', 'ariaDescribedByElements'];
    for (const key of refs) {
        const old = target[key];
        if (old?.length) undo.unshift(() => { target[key] = old; });
    }
    const observer = new MutationObserver(refresh);
    for (const node of [label, description, error]) {
        if (node) observer.observe(node, { childList: true, subtree: true, characterData: true, attributeFilter: ['hidden'] });
    }
    function refresh() {
        if (bindings.get(field) !== binding) return;
        const invalid = !!(error && !error.hidden && error.textContent.trim());
        const hints = [description, invalid && error].filter(node => node && !node.hidden);
        if (error) for (const node of targets) node.setAttribute('aria-invalid', String(invalid));
        if (label) field.setAttribute('aria-labelledby', identify(label));
        if (hints.length) field.setAttribute('aria-describedby', hints.map(identify).join(' '));
        else if (description || error) field.removeAttribute('aria-describedby');
        if (target !== field) {
            // ID references cannot cross a shadow root. Use element references when supported.
            if (label) {
                if ('ariaLabelledByElements' in target) target.ariaLabelledByElements = [label];
                else target.setAttribute('aria-label', label.textContent.trim());
            }
            if (!description && !error) return;
            if ('ariaDescribedByElements' in target) target.ariaDescribedByElements = hints;
            else target.setAttribute('aria-description', hints.map(node => node.textContent.trim()).join(' '));
        }
    }
    const binding = {
        refresh,
        dispose() {
            if (bindings.get(field) !== binding) return;
            observer.disconnect();
            bindings.delete(field);
            for (const restore of undo.reverse()) restore();
        },
    };
    bindings.set(field, binding);
    refresh();
    return binding;
}
