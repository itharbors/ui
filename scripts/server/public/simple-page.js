'use strict';

import { ELEMENTS } from './registry.js';

function esc(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function nowTime() {
    const d = new Date();
    return d.toTimeString().slice(0, 8);
}

function focusBadgeClass(key) {
    if (key === 'host') return 'badge-focus-host';
    if (key === 'proxy') return 'badge-focus-proxy';
    if (key === 'roving') return 'badge-focus-roving';
    return 'badge-focus-none';
}

function renderRows(rows) {
    return rows
        .map(
            ([name, type, values, def, desc]) => `
        <tr>
            <td class="col-name">${esc(name)}</td>
            <td class="col-mono">${esc(type)}</td>
            <td class="col-mono">${esc(values)}</td>
            <td class="col-mono">${esc(def)}</td>
            <td>${esc(desc)}</td>
        </tr>`,
        )
        .join('');
}

function buildCopyBtn(getText) {
    const btn = document.createElement('button');
    btn.className = 'icon-copy-btn';
    btn.type = 'button';
    btn.title = 'Copy';
    btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>`;
    const orig = btn.innerHTML;
    btn.addEventListener('click', () => {
        navigator.clipboard?.writeText(getText()).catch(() => {});
        btn.classList.add('copied');
        btn.textContent = 'Copied';
        setTimeout(() => {
            btn.classList.remove('copied');
            btn.innerHTML = orig;
        }, 1200);
    });
    return btn;
}

/**
 * 为每个简单原语定义专属的交互沙盒配置（Controls + Live Render + Code + 3 Variants）
 */
function getElementSpec(id) {
    switch (id) {
        case 'text':
            return {
                state: { type: 'default', size: 'md', weight: 'normal', code: false, truncate: false, disabled: false },
                controls: [
                    { key: 'type', kind: 'select', options: ['default', 'secondary', 'primary', 'success', 'warn', 'danger'] },
                    { key: 'size', kind: 'select', options: ['sm', 'md', 'lg'] },
                    { key: 'weight', kind: 'select', options: ['normal', 'medium', 'bold'] },
                    { key: 'code', kind: 'switch' },
                    { key: 'truncate', kind: 'switch' },
                    { key: 'disabled', kind: 'switch' },
                ],
                render(stage, s) {
                    const el = document.createElement('v-text');
                    el.setAttribute('type', s.type);
                    el.setAttribute('size', s.size);
                    el.setAttribute('weight', s.weight);
                    el.toggleAttribute('code', s.code);
                    el.toggleAttribute('truncate', s.truncate);
                    el.toggleAttribute('disabled', s.disabled);
                    el.style.maxWidth = s.truncate ? '220px' : '';
                    el.textContent = s.truncate
                        ? '/element/primitives/source/text/element.ts — truncated preview text'
                        : 'Skeleton Typography Sample';
                    stage.replaceChildren(el);
                },
                code(s) {
                    const attrs = [
                        s.type !== 'default' ? `type="${s.type}"` : '',
                        s.size !== 'md' ? `size="${s.size}"` : '',
                        s.weight !== 'normal' ? `weight="${s.weight}"` : '',
                        s.code ? 'code' : '',
                        s.truncate ? 'truncate' : '',
                        s.disabled ? 'disabled' : '',
                    ].filter(Boolean).join(' ');
                    return `<v-text${attrs ? ' ' + attrs : ''}>Skeleton Typography Sample</v-text>`;
                },
                variants: [
                    { title: 'Semantic Colors', html: `<v-text>Default</v-text><v-text type="primary">Primary</v-text><v-text type="success">Success</v-text><v-text type="warn">Warn</v-text><v-text type="danger">Danger</v-text>` },
                    { title: 'Sizes & Inline Code', html: `<v-text size="sm">sm</v-text><v-text size="md">md</v-text><v-text size="lg" weight="bold">lg</v-text><v-text code>Cmd+K</v-text>` },
                    { title: 'Truncate Guard', html: `<div style="max-width:200px;"><v-text truncate>packages/element/primitives/source/select/element.ts</v-text></div>` },
                ],
            };

        case 'panel':
            return {
                state: { title: 'Inspector Panel', bordered: true, padding: 'md', showFooter: true },
                controls: [
                    { key: 'title', kind: 'input' },
                    { key: 'padding', kind: 'select', options: ['none', 'sm', 'md', 'lg'] },
                    { key: 'bordered', kind: 'switch' },
                    { key: 'showFooter', kind: 'switch' },
                ],
                render(stage, s) {
                    const el = document.createElement('v-panel');
                    el.style.width = '300px';
                    if (s.title) el.setAttribute('title', s.title);
                    el.toggleAttribute('bordered', s.bordered);
                    el.setAttribute('padding', s.padding);
                    const body = document.createElement('div');
                    body.innerHTML = `<v-text type="secondary">Body slot content (padding="${esc(s.padding)}").</v-text>`;
                    el.appendChild(body);
                    if (s.showFooter) {
                        const f = document.createElement('div');
                        f.setAttribute('slot', 'footer');
                        f.style.cssText = 'display:flex;justify-content:space-between;align-items:center;';
                        f.innerHTML = `<v-text size="sm" type="secondary">Footer slot</v-text><v-button size="sm">Done</v-button>`;
                        el.appendChild(f);
                    }
                    stage.replaceChildren(el);
                },
                code(s) {
                    const attrs = [
                        s.bordered ? 'bordered' : '',
                        s.title ? `title="${s.title}"` : '',
                        s.padding !== 'md' ? `padding="${s.padding}"` : '',
                    ].filter(Boolean).join(' ');
                    const footer = s.showFooter ? `\n  <div slot="footer">Footer slot</div>` : '';
                    return `<v-panel${attrs ? ' ' + attrs : ''}>\n  Body slot content${footer}\n</v-panel>`;
                },
                variants: [
                    { title: 'Headerless Box', html: `<v-panel bordered padding="sm" style="width:100%"><v-text type="secondary" size="sm">No title / footer → sections auto-hide.</v-text></v-panel>` },
                    { title: 'Bare Container (none)', html: `<v-panel padding="none" style="width:100%"><div style="padding:8px;border:1px dashed var(--doc-border-strong);border-radius:4px;"><v-text size="sm">padding="none"</v-text></div></v-panel>` },
                    { title: 'Custom Header Slot', html: `<v-panel bordered padding="sm" style="width:100%"><div slot="header" style="display:flex;justify-content:space-between;"><span>Custom</span><v-text code size="sm">slot</v-text></div><v-text size="sm" type="secondary">Slotted header overrides title.</v-text></v-panel>` },
                ],
            };

        case 'divider':
            return {
                state: { orientation: 'horizontal', dashed: false, label: 'Section' },
                controls: [
                    { key: 'orientation', kind: 'select', options: ['horizontal', 'vertical'] },
                    { key: 'dashed', kind: 'switch' },
                    { key: 'label', kind: 'input' },
                ],
                render(stage, s) {
                    const wrap = document.createElement('div');
                    wrap.style.cssText = s.orientation === 'horizontal'
                        ? 'width: 320px;'
                        : 'display:flex;align-items:center;height:40px;font-size:13px;color:var(--doc-text-2);';
                    const el = document.createElement('v-divider');
                    el.setAttribute('orientation', s.orientation);
                    el.toggleAttribute('dashed', s.dashed);
                    if (s.label && s.orientation === 'horizontal') el.textContent = s.label;
                    if (s.orientation === 'vertical') {
                        const a = document.createElement('span'); a.textContent = 'Left';
                        const b = document.createElement('span'); b.textContent = 'Right';
                        wrap.append(a, el, b);
                    } else {
                        wrap.appendChild(el);
                    }
                    stage.replaceChildren(wrap);
                },
                code(s) {
                    const attrs = [
                        s.orientation !== 'horizontal' ? `orientation="${s.orientation}"` : '',
                        s.dashed ? 'dashed' : '',
                    ].filter(Boolean).join(' ');
                    const inner = s.orientation === 'horizontal' && s.label ? s.label : '';
                    return `<v-divider${attrs ? ' ' + attrs : ''}>${inner}</v-divider>`;
                },
                variants: [
                    { title: 'Plain Horizontal', html: `<div style="width:100%"><v-divider></v-divider></div>` },
                    { title: 'Dashed With Label', html: `<div style="width:100%"><v-divider dashed>Details</v-divider></div>` },
                    { title: 'Vertical Inline', html: `<v-text>File</v-text><v-divider orientation="vertical"></v-divider><v-text>Edit</v-text><v-divider orientation="vertical" dashed></v-divider><v-text type="secondary">View</v-text>` },
                ],
            };

        case 'button':
            return {
                state: { variant: 'hollow', color: 'default', size: 'md', disabled: false, loading: false },
                controls: [
                    { key: 'variant', kind: 'select', options: ['hollow', 'solid', 'ghost'] },
                    { key: 'color', kind: 'select', options: ['default', 'primary', 'success', 'warn', 'danger'] },
                    { key: 'size', kind: 'select', options: ['sm', 'md', 'lg'] },
                    { key: 'disabled', kind: 'switch' },
                    { key: 'loading', kind: 'switch' },
                ],
                render(stage, s, log) {
                    const el = document.createElement('v-button');
                    el.setAttribute('variant', s.variant);
                    if (s.color !== 'default') el.setAttribute('color', s.color);
                    el.setAttribute('size', s.size);
                    el.disabled = s.disabled;
                    el.loading = s.loading;
                    el.textContent = 'Submit Action';
                    el.addEventListener('click', () => log('click', { variant: s.variant, color: s.color }));
                    stage.replaceChildren(el);
                },
                code(s) {
                    const attrs = [
                        s.variant !== 'hollow' ? `variant="${s.variant}"` : '',
                        s.color !== 'default' ? `color="${s.color}"` : '',
                        s.size !== 'md' ? `size="${s.size}"` : '',
                        s.disabled ? 'disabled' : '',
                        s.loading ? 'loading' : '',
                    ].filter(Boolean).join(' ');
                    return `<v-button${attrs ? ' ' + attrs : ''}>Submit Action</v-button>`;
                },
                variants: [
                    { title: 'Variants (Hollow / Solid / Ghost)', html: `<v-button size="sm">Hollow</v-button><v-button size="sm" variant="solid" color="primary">Solid</v-button><v-button size="sm" variant="ghost">Ghost</v-button>` },
                    { title: 'Prefix & Suffix Slots', html: `<v-button size="sm"><span slot="prefix">+</span>Add</v-button><v-button size="sm">Next<span slot="suffix">→</span></v-button>` },
                    { title: 'Disabled & Loading', html: `<v-button size="sm" disabled>Disabled</v-button><v-button size="sm" loading>Loading...</v-button>` },
                ],
            };

        case 'input':
            return {
                state: { value: 'MainViewport', placeholder: 'Enter name...', type: 'text', clearable: true, invalid: false, readonly: false, disabled: false },
                controls: [
                    { key: 'placeholder', kind: 'input' },
                    { key: 'type', kind: 'select', options: ['text', 'password', 'search', 'url'] },
                    { key: 'clearable', kind: 'switch' },
                    { key: 'invalid', kind: 'switch' },
                    { key: 'readonly', kind: 'switch' },
                    { key: 'disabled', kind: 'switch' },
                ],
                render(stage, s, log) {
                    const el = document.createElement('v-input');
                    el.style.width = '240px';
                    el.value = s.value;
                    el.setAttribute('placeholder', s.placeholder);
                    el.setAttribute('type', s.type);
                    el.toggleAttribute('clearable', s.clearable);
                    el.toggleAttribute('invalid', s.invalid);
                    el.toggleAttribute('readonly', s.readonly);
                    el.toggleAttribute('disabled', s.disabled);
                    el.addEventListener('input', (e) => {
                        s.value = e.detail.value;
                        log('input', { value: e.detail.value });
                    });
                    el.addEventListener('change', (e) => log('change', { value: e.detail.value }));
                    el.addEventListener('clear', () => log('clear', {}));
                    stage.replaceChildren(el);
                },
                code(s) {
                    const attrs = [
                        s.type !== 'text' ? `type="${s.type}"` : '',
                        s.value ? `value="${s.value}"` : '',
                        s.placeholder ? `placeholder="${s.placeholder}"` : '',
                        s.clearable ? 'clearable' : '',
                        s.invalid ? 'invalid' : '',
                        s.readonly ? 'readonly' : '',
                        s.disabled ? 'disabled' : '',
                    ].filter(Boolean).join(' ');
                    return `<v-input${attrs ? ' ' + attrs : ''}></v-input>`;
                },
                variants: [
                    { title: 'Prefix & Suffix Slots', html: `<v-input placeholder="Search..." clearable style="width:100%"><span slot="prefix">⌘</span><span slot="suffix">px</span></v-input>` },
                    { title: 'Invalid State', html: `<v-input value="invalid-token" invalid clearable style="width:100%"></v-input>` },
                    { title: 'Readonly vs Disabled', html: `<v-input value="Readonly" readonly style="width:110px;min-width:96px;"></v-input><v-input value="Disabled" disabled style="width:110px;min-width:96px;"></v-input>` },
                ],
            };

        case 'number':
            return {
                state: { value: 120, min: 0, max: 500, step: 5, precision: 0, controls: true, scrub: true, invalid: false, disabled: false },
                controls: [
                    { key: 'step', kind: 'number', min: 0.05, max: 50, step: 0.5 },
                    { key: 'precision', kind: 'number', min: 0, max: 4, step: 1 },
                    { key: 'controls', kind: 'switch' },
                    { key: 'scrub', kind: 'switch' },
                    { key: 'invalid', kind: 'switch' },
                    { key: 'disabled', kind: 'switch' },
                ],
                render(stage, s, log) {
                    const el = document.createElement('v-number');
                    el.style.width = '180px';
                    el.setAttribute('min', String(s.min));
                    el.setAttribute('max', String(s.max));
                    el.setAttribute('step', String(s.step));
                    el.setAttribute('precision', String(s.precision));
                    el.setAttribute('controls', String(s.controls));
                    el.toggleAttribute('scrub', s.scrub);
                    el.toggleAttribute('invalid', s.invalid);
                    el.toggleAttribute('disabled', s.disabled);
                    el.value = s.value;
                    el.innerHTML = `<span slot="prefix">X</span><span slot="suffix">px</span>`;
                    el.addEventListener('input', (e) => {
                        s.value = e.detail.value;
                        log('input', { value: e.detail.value });
                    });
                    el.addEventListener('change', (e) => log('change', { value: e.detail.value }));
                    stage.replaceChildren(el);
                },
                code(s) {
                    const attrs = [
                        `value="${s.value}"`,
                        `min="${s.min}"`,
                        `max="${s.max}"`,
                        `step="${s.step}"`,
                        s.precision > 0 ? `precision="${s.precision}"` : '',
                        !s.controls ? 'controls="false"' : '',
                        s.scrub ? 'scrub' : '',
                        s.invalid ? 'invalid' : '',
                        s.disabled ? 'disabled' : '',
                    ].filter(Boolean).join(' ');
                    return `<v-number ${attrs}>\n  <span slot="prefix">X</span>\n  <span slot="suffix">px</span>\n</v-number>`;
                },
                variants: [
                    { title: 'Drag Prefix to Scrub', html: `<v-number value="1.25" min="0.1" max="5" step="0.05" precision="2" scrub style="width:100%"><span slot="prefix">Scale</span><span slot="suffix">×</span></v-number>` },
                    { title: 'Stepper Hidden', html: `<v-number value="45" min="0" max="360" controls="false" style="width:100%"><span slot="prefix">Rot</span><span slot="suffix">deg</span></v-number>` },
                    { title: 'Invalid / Disabled', html: `<v-number value="99" invalid style="width:108px;min-width:92px;"></v-number><v-number value="0" disabled style="width:108px;min-width:92px;"></v-number>` },
                ],
            };

        case 'checkbox':
            return {
                state: { checked: true, indeterminate: false, disabled: false, label: 'Enable grid snap' },
                controls: [
                    { key: 'label', kind: 'input' },
                    { key: 'checked', kind: 'switch' },
                    { key: 'indeterminate', kind: 'switch' },
                    { key: 'disabled', kind: 'switch' },
                ],
                render(stage, s, log) {
                    const el = document.createElement('v-checkbox');
                    el.checked = s.checked;
                    el.indeterminate = s.indeterminate;
                    el.disabled = s.disabled;
                    el.textContent = s.label;
                    el.addEventListener('change', (e) => {
                        s.checked = e.detail.checked;
                        s.indeterminate = false;
                        log('change', { checked: e.detail.checked });
                    });
                    stage.replaceChildren(el);
                },
                code(s) {
                    const attrs = [
                        s.checked ? 'checked' : '',
                        s.indeterminate ? 'indeterminate' : '',
                        s.disabled ? 'disabled' : '',
                    ].filter(Boolean).join(' ');
                    return `<v-checkbox${attrs ? ' ' + attrs : ''}>${s.label}</v-checkbox>`;
                },
                variants: [
                    { title: 'Tri-State Group', html: `<v-checkbox indeterminate>Mixed</v-checkbox><v-checkbox checked>Checked</v-checkbox><v-checkbox>Off</v-checkbox>` },
                    { title: 'Disabled States', html: `<v-checkbox disabled>Disabled Off</v-checkbox><v-checkbox checked disabled>Disabled On</v-checkbox>` },
                    { title: 'Keyboard Hint', html: `<span class="variant-note">Focus with Tab and press <code>Space</code> to toggle.</span>` },
                ],
            };

        case 'switch':
            return {
                state: { checked: true, disabled: false, label: 'Auto save' },
                controls: [
                    { key: 'label', kind: 'input' },
                    { key: 'checked', kind: 'switch' },
                    { key: 'disabled', kind: 'switch' },
                ],
                render(stage, s, log) {
                    const el = document.createElement('v-switch');
                    el.checked = s.checked;
                    el.disabled = s.disabled;
                    el.textContent = s.label;
                    el.addEventListener('change', (e) => {
                        s.checked = e.detail.checked;
                        log('change', { checked: e.detail.checked });
                    });
                    stage.replaceChildren(el);
                },
                code(s) {
                    const attrs = [s.checked ? 'checked' : '', s.disabled ? 'disabled' : ''].filter(Boolean).join(' ');
                    return `<v-switch${attrs ? ' ' + attrs : ''}>${s.label}</v-switch>`;
                },
                variants: [
                    { title: 'On / Off', html: `<v-switch checked>Live</v-switch><v-switch>Paused</v-switch>` },
                    { title: 'Disabled States', html: `<v-switch disabled>Locked Off</v-switch><v-switch checked disabled>Locked On</v-switch>` },
                    { title: 'Keyboard Hint', html: `<span class="variant-note">Focus with Tab and press <code>Space</code> or <code>Enter</code>.</span>` },
                ],
            };

        case 'select':
            return {
                state: { value: 'orthogonal', placeholder: 'Choose line...', clearable: true, invalid: false, disabled: false },
                controls: [
                    { key: 'value', kind: 'select', options: ['', 'curve', 'orthogonal', 'straight'] },
                    { key: 'placeholder', kind: 'input' },
                    { key: 'clearable', kind: 'switch' },
                    { key: 'invalid', kind: 'switch' },
                    { key: 'disabled', kind: 'switch' },
                ],
                render(stage, s, log) {
                    const el = document.createElement('v-select');
                    el.style.width = '220px';
                    el.setAttribute('placeholder', s.placeholder);
                    el.toggleAttribute('clearable', s.clearable);
                    el.toggleAttribute('invalid', s.invalid);
                    el.toggleAttribute('disabled', s.disabled);
                    el.setOptions([
                        { value: 'curve', label: 'Bezier Curve' },
                        { value: 'orthogonal', label: 'Orthogonal' },
                        { value: 'straight', label: 'Straight Line' },
                        { value: 'obstacle', label: 'Auto Routing (disabled)', disabled: true },
                    ]);
                    el.value = s.value;
                    el.addEventListener('change', (e) => {
                        s.value = e.detail.value;
                        log('change', { value: e.detail.value });
                    });
                    el.addEventListener('open-changed', (e) => log('open-changed', { open: e.detail.open }));
                    el.addEventListener('clear', () => log('clear', {}));
                    stage.replaceChildren(el);
                },
                code(s) {
                    const attrs = [
                        s.value ? `value="${s.value}"` : '',
                        s.placeholder ? `placeholder="${s.placeholder}"` : '',
                        s.clearable ? 'clearable' : '',
                        s.invalid ? 'invalid' : '',
                        s.disabled ? 'disabled' : '',
                    ].filter(Boolean).join(' ');
                    return `<v-select${attrs ? ' ' + attrs : ''}>\n  <option value="curve">Bezier Curve</option>\n  <option value="orthogonal">Orthogonal</option>\n  <option value="straight">Straight Line</option>\n</v-select>`;
                },
                variants: [
                    { title: 'Declarative <option>', html: `<v-select style="width:100%"><option value="lr" selected>Left → Right</option><option value="tb">Top → Bottom</option></v-select>` },
                    { title: 'Invalid & Disabled', html: `<v-select placeholder="Required" invalid style="width:110px;min-width:96px;"></v-select><v-select value="locked" disabled style="width:110px;min-width:96px;"><option value="locked">Locked</option></v-select>` },
                    { title: 'Keyboard Navigation', html: `<span class="variant-note">Use <code>↑/↓</code>, <code>Enter</code>, <code>Esc</code>, or first letter.</span>` },
                ],
            };

        case 'popup':
            return {
                state: { placement: 'bottom-start', distance: 6, flip: true, shift: true, open: false },
                controls: [
                    { key: 'placement', kind: 'select', options: ['bottom-start', 'bottom', 'bottom-end', 'top-start', 'top', 'top-end', 'left', 'right'] },
                    { key: 'distance', kind: 'number', min: 0, max: 32, step: 2 },
                    { key: 'flip', kind: 'switch' },
                    { key: 'shift', kind: 'switch' },
                    { key: 'open', kind: 'switch' },
                ],
                render(stage, s, log) {
                    const pop = document.createElement('v-popup');
                    pop.setAttribute('placement', s.placement);
                    pop.setAttribute('distance', String(s.distance));
                    pop.setAttribute('flip', String(s.flip));
                    pop.setAttribute('shift', String(s.shift));
                    pop.innerHTML = `<v-button slot="anchor" color="primary">Toggle Popup</v-button><div class="popup-demo-box"><strong>Top-Layer Overlay</strong><div style="margin-top:4px;color:var(--doc-text-2);">Placement: <code>${esc(s.placement)}</code></div></div>`;
                    pop.open = s.open;
                    pop.querySelector('v-button').addEventListener('click', (e) => {
                        e.stopPropagation();
                        pop.open = !pop.open;
                        s.open = pop.open;
                        log('toggle', { open: pop.open, placement: s.placement });
                    });
                    stage.replaceChildren(pop);
                },
                code(s) {
                    const attrs = [
                        `placement="${s.placement}"`,
                        s.distance !== 4 ? `distance="${s.distance}"` : '',
                        !s.flip ? 'flip="false"' : '',
                        !s.shift ? 'shift="false"' : '',
                        s.open ? 'open' : '',
                    ].filter(Boolean).join(' ');
                    return `<v-popup ${attrs}>\n  <v-button slot="anchor">Toggle Popup</v-button>\n  <div class="card">Overlay content</div>\n</v-popup>`;
                },
                variants: [
                    { title: 'overflow:hidden Escape', html: `<div class="popup-clip-demo"><span>clipped box (60px)</span><v-select style="width:120px;min-width:100px;" value="ok"><option value="ok">Escapes!</option><option value="b">Second</option></v-select></div>` },
                    { title: 'Auto Flip & Shift', html: `<span class="variant-note">Switch <code>placement</code> near viewport edges; flips automatically without third-party deps.</span>` },
                    { title: 'Virtual Anchor', html: `<span class="variant-note">Assign <code>$popup.anchorElement = { getBoundingClientRect }</code> for context menus.</span>` },
                ],
            };

        default:
            return null;
    }
}

export function renderSimpleElementPage(container, id) {
    const meta = ELEMENTS[id];
    const spec = getElementSpec(id);
    if (!meta || !spec) {
        container.innerHTML = `<div class="simple-page"><h1>Element not found</h1></div>`;
        return;
    }

    const state = { ...spec.state };
    const eventLogs = [];
    let viewTab = 'preview';
    let apiTab = 'attrs';

    container.innerHTML = `
<div class="simple-page">
    <div class="page-header">
        <div class="page-title-row">
            <div class="page-title-left">
                <h1 class="page-title">${esc(meta.name)}</h1>
                <span class="tag-chip">${esc(meta.tag)}</span>
            </div>
            <div class="meta-badges">
                <span class="badge">${esc(meta.category)}</span>
                <span class="badge ${focusBadgeClass(meta.focusKey)}">${esc(meta.focusModel)}</span>
                <span class="badge badge-mono">${esc(meta.gzip)}</span>
            </div>
        </div>
        <p class="page-desc">${esc(meta.description)}</p>
    </div>

    <div class="import-bar" id="imp-bar">
        <span class="import-code">${esc(meta.importPath)}</span>
    </div>

    <div class="playground-card">
        <div class="playground-left">
            <div class="dot-stage" id="pg-stage"></div>
            <div class="code-stage" id="pg-code" hidden><pre id="pg-code-pre"></pre></div>
            <div class="stage-footer">
                <div class="underline-tabs">
                    <button class="u-tab active" data-vtab="preview" type="button">Preview</button>
                    <button class="u-tab" data-vtab="code" type="button">HTML Code</button>
                </div>
                <div class="mini-console">
                    <span class="mini-console-text" id="ev-text">Event Console · waiting...</span>
                    <button class="mini-console-clear" id="ev-clear" type="button" title="Clear log">Clear</button>
                </div>
            </div>
        </div>
        <div class="props-inspector" id="props-inspector"></div>
    </div>

    <div class="variants-grid">
        ${spec.variants
            .map(
                (v) => `
            <div class="variant-card">
                <h3 class="variant-title">${esc(v.title)}</h3>
                <div class="variant-body">${v.html}</div>
            </div>`,
            )
            .join('')}
    </div>

    <div class="api-section">
        <div class="api-tabs">
            <button class="u-tab active" data-atab="attrs" type="button">Attributes &amp; Props</button>
            <button class="u-tab" data-atab="parts" type="button">CSS ::part() &amp; Slots</button>
            <button class="u-tab" data-atab="events" type="button">Events &amp; Reflection</button>
        </div>
        <div class="api-table-wrap">
            <table class="bp-table" id="api-table">
                <thead>
                    <tr>
                        <th>Name</th>
                        <th>Type</th>
                        <th>Values / Detail</th>
                        <th>Default</th>
                        <th>Description</th>
                    </tr>
                </thead>
                <tbody id="api-tbody"></tbody>
            </table>
        </div>
    </div>
</div>`;

    container.querySelector('#imp-bar').appendChild(buildCopyBtn(() => meta.importPath));

    const $stage = container.querySelector('#pg-stage');
    const $codeBox = container.querySelector('#pg-code');
    const $codePre = container.querySelector('#pg-code-pre');
    $codeBox.appendChild(buildCopyBtn(() => spec.code(state)));

    const $evText = container.querySelector('#ev-text');
    const logEvent = (evName, detail) => {
        const line = `${nowTime()} ${evName} ${JSON.stringify(detail)}`;
        eventLogs.unshift(line);
        if (eventLogs.length > 5) eventLogs.length = 5;
        $evText.textContent = eventLogs[0];
        $evText.title = eventLogs.join('\n');
    };

    container.querySelector('#ev-clear').addEventListener('click', () => {
        eventLogs.length = 0;
        $evText.textContent = 'Event Console · cleared';
        $evText.title = '';
    });

    const refreshPreview = () => {
        spec.render($stage, state, logEvent);
        $codePre.textContent = spec.code(state);
    };

    // Build dogfooded Props Inspector using @itharbors/ui-primitives
    const $insp = container.querySelector('#props-inspector');
    for (const ctrl of spec.controls) {
        const row = document.createElement('div');
        row.className = 'prop-row';

        const lbl = document.createElement('span');
        lbl.className = 'prop-name';
        lbl.textContent = ctrl.key;

        const wrap = document.createElement('div');
        wrap.className = 'prop-ctrl';

        if (ctrl.kind === 'select') {
            const sel = document.createElement('v-select');
            sel.setOptions(ctrl.options.map((v) => ({ value: v, label: v === '' ? '(empty)' : v })));
            sel.value = state[ctrl.key];
            sel.addEventListener('change', (e) => {
                state[ctrl.key] = e.detail.value;
                refreshPreview();
            });
            wrap.appendChild(sel);
        } else if (ctrl.kind === 'switch') {
            const sw = document.createElement('v-switch');
            sw.checked = Boolean(state[ctrl.key]);
            sw.addEventListener('change', (e) => {
                state[ctrl.key] = e.detail.checked;
                refreshPreview();
            });
            wrap.appendChild(sw);
        } else if (ctrl.kind === 'input') {
            const inp = document.createElement('v-input');
            inp.value = String(state[ctrl.key] ?? '');
            inp.addEventListener('input', (e) => {
                state[ctrl.key] = e.detail.value;
                refreshPreview();
            });
            wrap.appendChild(inp);
        } else if (ctrl.kind === 'number') {
            const num = document.createElement('v-number');
            if (ctrl.min !== undefined) num.setAttribute('min', String(ctrl.min));
            if (ctrl.max !== undefined) num.setAttribute('max', String(ctrl.max));
            if (ctrl.step !== undefined) num.setAttribute('step', String(ctrl.step));
            num.value = state[ctrl.key];
            num.addEventListener('input', (e) => {
                if (e.detail.value !== null) {
                    state[ctrl.key] = e.detail.value;
                    refreshPreview();
                }
            });
            wrap.appendChild(num);
        }

        row.append(lbl, wrap);
        $insp.appendChild(row);
    }

    // View tabs (Preview | HTML Code)
    container.querySelectorAll('[data-vtab]').forEach((btn) => {
        btn.addEventListener('click', () => {
            viewTab = btn.getAttribute('data-vtab');
            container.querySelectorAll('[data-vtab]').forEach((b) => b.classList.toggle('active', b === btn));
            $stage.hidden = viewTab !== 'preview';
            $codeBox.hidden = viewTab !== 'code';
        });
    });

    // API tabs
    const $tbody = container.querySelector('#api-tbody');
    const renderApiTab = () => {
        if (apiTab === 'attrs') $tbody.innerHTML = renderRows(meta.attrs);
        else if (apiTab === 'parts') $tbody.innerHTML = renderRows(meta.parts);
        else $tbody.innerHTML = renderRows(meta.events);
    };
    container.querySelectorAll('[data-atab]').forEach((btn) => {
        btn.addEventListener('click', () => {
            apiTab = btn.getAttribute('data-atab');
            container.querySelectorAll('[data-atab]').forEach((b) => b.classList.toggle('active', b === btn));
            renderApiTab();
        });
    });

    refreshPreview();
    renderApiTab();
}
