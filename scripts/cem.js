'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const ts = require('typescript');
const esbuild = require('esbuild');
const { getBlueprintsSource } = require('./blueprints-source');

const ROOT_DIR = path.resolve(__dirname, '..');
const ELEMENT_DIR = path.join(ROOT_DIR, 'element');

/**
 * Taxonomy, focus model, and concise semantic metadata enrichment (aligned with docs/architecture/taxonomy.md).
 * Structural contracts (tagName, className, observedAttributes, properties, methods, parts, exportparts, slots,
 * reflectedStates, events, tokens, and Gzip sizes) are extracted directly from TypeScript AST & built bundles.
 */
const ELEMENT_TAXONOMY_META = {
    'v-text': {
        shortId: 'text',
        title: 'Text',
        package: '@itharbors/ui-primitives',
        pkgFolder: 'primitives',
        modulePath: 'source/text/index.ts',
        category: 'Display',
        focusModel: 'Non-Focusable',
        focusKey: 'none',
        budgetKB: 0.6,
        bundleEntry: 'element/primitives/source/text/index.ts',
        bundleFile: 'element/primitives/bundle/text.esm.js',
        summary: 'Semantic typography skeleton mapping --ui-color-* palettes, scale sizes, font weights, monospace code framing, and single-line truncation.',
        attrMeta: {
            type: { type: 'TextType', values: "'default' | 'secondary' | 'primary' | 'success' | 'warn' | 'danger'", default: "'default'", description: 'Semantic text color token' },
            size: { type: 'TextSize', values: "'sm' | 'md' | 'lg'", default: "'md'", description: 'Font size step derived from --ui-font-size' },
            weight: { type: 'TextWeight', values: "'normal' | 'medium' | 'bold'", default: "'normal'", description: 'Font weight mapping' },
            code: { type: 'boolean', values: 'true | false', default: 'false', description: 'Renders inline monospace code chip' },
            truncate: { type: 'boolean', values: 'true | false', default: 'false', description: 'Single-line ellipsis overflow guard' },
            disabled: { type: 'boolean', values: 'true | false', default: 'false', description: 'Visual dim only (no interaction block)' },
        },
        partDescriptions: {
            base: 'Inner text container <span> element',
        },
        slotDescriptions: {
            '': 'Rendered inline text or child nodes',
        },
    },
    'v-panel': {
        shortId: 'panel',
        title: 'Panel',
        package: '@itharbors/ui-primitives',
        pkgFolder: 'primitives',
        modulePath: 'source/panel/index.ts',
        category: 'Layout',
        focusModel: 'Non-Focusable',
        focusKey: 'none',
        budgetKB: 0.8,
        bundleEntry: 'element/primitives/source/panel/index.ts',
        bundleFile: 'element/primitives/bundle/panel.esm.js',
        summary: 'Three-section header/body/footer container box with auto-collapsing optional slots and padding="none" bare box mode.',
        attrMeta: {
            title: { type: 'string', values: 'string', default: "''", description: 'Quick header text (overridden by header slot)' },
            bordered: { type: 'boolean', values: 'true | false', default: 'false', description: 'Draws 1px solid var(--ui-color-border) frame' },
            padding: { type: 'PanelPadding', values: "'none' | 'sm' | 'md' | 'lg'", default: "'md'", description: 'Controls body inner spacing' },
        },
        partDescriptions: {
            base: 'Outer flex column container <div>',
            header: 'Auto-hidden <header> when title and header slot are empty',
            body: 'Main content <section> area',
            footer: 'Auto-hidden <footer> when footer slot is empty',
        },
        slotDescriptions: {
            '': 'Default body content slot',
            header: 'Optional custom header slot',
            footer: 'Optional custom footer slot',
        },
    },
    'v-divider': {
        shortId: 'divider',
        title: 'Divider',
        package: '@itharbors/ui-primitives',
        pkgFolder: 'primitives',
        modulePath: 'source/divider/index.ts',
        category: 'Layout',
        focusModel: 'Non-Focusable',
        focusKey: 'none',
        budgetKB: 0.8,
        bundleEntry: 'element/primitives/source/divider/index.ts',
        bundleFile: 'element/primitives/bundle/divider.esm.js',
        summary: 'Accessible separator skeleton supporting horizontal or vertical orientation, dashed wireframe lines, and embedded labels.',
        attrMeta: {
            orientation: { type: 'DividerOrientation', values: "'horizontal' | 'vertical'", default: "'horizontal'", description: 'Updates layout direction and aria-orientation' },
            dashed: { type: 'boolean', values: 'true | false', default: 'false', description: 'Switches border stroke style to dashed' },
        },
        partDescriptions: {
            base: 'Flex separator root <div>',
            'line-start': 'Leading separator line segment <i>',
            label: 'Embedded label <b> (hidden when default slot is empty)',
            'line-end': 'Trailing separator line segment <i>',
        },
        slotDescriptions: {
            '': 'Optional centered label text',
        },
    },
    'v-button': {
        shortId: 'button',
        title: 'Button',
        package: '@itharbors/ui-primitives',
        pkgFolder: 'primitives',
        modulePath: 'source/button/index.ts',
        category: 'Action',
        focusModel: 'Host-Focusable',
        focusKey: 'host',
        budgetKB: 1.5,
        bundleEntry: 'element/primitives/source/button/index.ts',
        bundleFile: 'element/primitives/bundle/button.esm.js',
        summary: 'Interactive action trigger skeleton supporting keyboard activation (Enter/Space), loading guard, and native form submit/reset.',
        implicitAttributes: ['form'],
        attrMeta: {
            tabindex: { type: 'number', values: 'integer', default: '0', description: 'Author tab order restored after disabled or loading; -1 allows focus without a Tab stop' },
            form: { type: 'string', values: 'string', default: '—', description: 'ID of the associated form' },
            variant: { type: 'ButtonVariant', values: "'hollow' | 'solid' | 'ghost'", default: "'hollow'", description: 'Visual style variant' },
            color: { type: 'ButtonColor', values: "'default' | 'primary' | 'success' | 'warn' | 'danger'", default: "'default'", description: 'Semantic theme palette color' },
            size: { type: 'ButtonSize', values: "'sm' | 'md' | 'lg'", default: "'md'", description: 'Height and padding scale' },
            disabled: { type: 'boolean', values: 'true | false', default: 'false', description: 'Removes from Tab flow and blocks activation' },
            loading: { type: 'boolean', values: 'true | false', default: 'false', description: 'Shows spinner, sets aria-busy, blocks click' },
            type: { type: 'ButtonType', values: "'button' | 'submit' | 'reset'", default: "'button'", description: 'Cancel-aware submit/reset for ancestor or associated form' },
        },
        partDescriptions: {
            base: 'Primary button surface <div> element for styling',
            spinner: 'Loading indicator ring <i>',
            prefix: 'Leading icon container <span>',
            label: 'Default slot label wrapper <span>',
            suffix: 'Trailing icon container <span>',
        },
        slotDescriptions: {
            '': 'Primary button text or content',
            prefix: 'Leading icon or badge slot',
            suffix: 'Trailing icon or shortcut badge slot',
        },
    },
    'v-input': {
        shortId: 'input',
        title: 'Input',
        package: '@itharbors/ui-primitives',
        pkgFolder: 'primitives',
        modulePath: 'source/input/index.ts',
        category: 'Form 4A',
        focusModel: 'Delegated-Focus',
        focusKey: 'proxy',
        budgetKB: 1.5,
        bundleEntry: 'element/primitives/source/input/index.ts',
        bundleFile: 'element/primitives/bundle/input.esm.js',
        summary: 'Single-line text field skeleton delegating focus to its internal <input> while reflecting [focused], [filled]/[empty], and [invalid] on the host.',
        implicitAttributes: ['form'],
        attrMeta: {
            enterkeyhint: { type: 'string', values: 'string', default: '—', description: 'Native virtual keyboard Enter hint' },
            inputmode: { type: 'string', values: 'string', default: '—', description: 'Native keyboard hint without numeric coercion' },
            form: { type: 'string', values: 'string', default: '—', description: 'ID of the associated form' },
            value: { type: 'string', values: 'string', default: "''", description: 'Controlled or uncontrolled text value' },
            placeholder: { type: 'string', values: 'string', default: "''", description: 'Placeholder text forwarded to inner input' },
            name: { type: 'string', values: 'string', default: "''", description: 'Form data key' },
            required: { type: 'boolean', values: 'true | false', default: 'false', description: 'Enables native required validation' },
            autocomplete: { type: 'string', values: 'string', default: '—', description: 'Native autocomplete hint' },
            'aria-label': { type: 'string', values: 'string', default: '—', description: 'Accessible input name' },
            maxlength: { type: 'number', values: 'integer', default: '—', description: 'Maximum character length forwarded to inner input' },
            type: { type: 'InputType', values: "'text' | 'password' | 'search' | 'url' | 'email'", default: "'text'", description: 'Native input type' },
            clearable: { type: 'boolean', values: 'true | false', default: 'false', description: 'Shows clear button when filled and editable' },
            invalid: { type: 'boolean', values: 'true | false', default: 'false', description: 'Applies danger border state' },
            readonly: { type: 'boolean', values: 'true | false', default: 'false', description: 'Allows focus & copy while preventing edits' },
            disabled: { type: 'boolean', values: 'true | false', default: 'false', description: 'Disables inner input and dims host' },
        },
        partDescriptions: {
            base: 'Outer field border and focus container <div>',
            prefix: 'Leading slot wrapper <span>',
            input: 'Inner native <input> element',
            clear: 'Clear trigger button <b>',
            suffix: 'Trailing slot wrapper <span>',
        },
        slotDescriptions: {
            prefix: 'Leading icon or adornment',
            suffix: 'Trailing icon, unit, or adornment',
        },
        eventDescriptions: {
            input: 'Fires on each keystroke or clear action',
            change: 'Fires on blur/Enter commit when value changes',
            clear: 'Fires on clear. After mount, disabled or read-only inputs ignore clear().',
        },
    },
    'v-number': {
        shortId: 'number',
        title: 'Number',
        package: '@itharbors/ui-primitives',
        pkgFolder: 'primitives',
        modulePath: 'source/number/index.ts',
        category: 'Form 4A',
        focusModel: 'Delegated-Focus',
        focusKey: 'proxy',
        budgetKB: 2.0,
        bundleEntry: 'element/primitives/source/number/index.ts',
        bundleFile: 'element/primitives/bundle/number.esm.js',
        summary: 'Numeric field with floating-point safe clamping, precision formatting, arrow stepping, and horizontal prefix scrub-dragging.',
        implicitAttributes: ['form', 'name'],
        attrMeta: {
            form: { type: 'string', values: 'string', default: '—', description: 'ID of the associated form' },
            required: { type: 'boolean', values: 'true | false', default: 'false', description: 'Requires a value or checked state for form validation' },
            name: { type: 'string', values: 'string', default: "''", description: 'Form data key' },
            enterkeyhint: { type: 'string', values: 'string', default: '—', description: 'Native virtual keyboard Enter hint' },
            'aria-label': { type: 'string', values: 'string', default: '—', description: 'Accessible input name' },
            value: { type: 'number | null', values: 'number | null', default: 'null', description: 'Parsed numeric value (empty string -> null)' },
            min: { type: 'number', values: 'number', default: '—', description: 'Inclusive minimum clamp bound' },
            max: { type: 'number', values: 'number', default: '—', description: 'Inclusive maximum clamp bound' },
            step: { type: 'number', values: 'number', default: '1', description: 'Increment delta for arrows, stepper, and scrub' },
            precision: { type: 'number', values: 'integer', default: 'auto', description: 'Decimal digits (0–100), inferred from step by default. Bounds take precedence.' },
            placeholder: { type: 'string', values: 'string', default: "''", description: 'Placeholder text forwarded to inner input' },
            controls: { type: 'boolean', values: 'true | false', default: 'true', description: 'Shows or hides stepper up/down buttons' },
            scrub: { type: 'boolean', values: 'true | false', default: 'false', description: 'Drag the prefix with one pointer. Locking or cancelling ends the drag without committing.' },
            invalid: { type: 'boolean', values: 'true | false', default: 'false', description: 'Applies danger validation border' },
            readonly: { type: 'boolean', values: 'true | false', default: 'false', description: 'Allows focus & copy while blocking edits/stepping' },
            disabled: { type: 'boolean', values: 'true | false', default: 'false', description: 'Disables input, stepper, and scrub' },
        },
        partDescriptions: {
            base: 'Outer numeric field container <div>',
            prefix: 'Drag scrub handle & parameter label <i>',
            input: 'Inner decimal text <input>',
            suffix: 'Unit label container <b> (e.g. px, deg, %)',
            stepper: 'Right-hand vertical stepper button group <aside>',
            'step-up': 'Non-tabbable (-1) increment <button>',
            'step-down': 'Non-tabbable (-1) decrement <button>',
        },
        slotDescriptions: {
            prefix: 'Parameter label or scrub handle content (e.g. X, Y, W)',
            suffix: 'Unit label content (e.g. px, %, deg)',
        },
        eventDescriptions: {
            input: 'Fires on text edit, step, or scrub pointermove',
            change: 'Fires on blur/Enter commit, step, or scrub pointerup',
        },
    },
    'v-checkbox': {
        shortId: 'checkbox',
        title: 'Checkbox',
        package: '@itharbors/ui-primitives',
        pkgFolder: 'primitives',
        modulePath: 'source/checkbox/index.ts',
        category: 'Form 4B',
        focusModel: 'Host-Focusable',
        focusKey: 'host',
        budgetKB: 1.2,
        bundleEntry: 'element/primitives/source/checkbox/index.ts',
        bundleFile: 'element/primitives/bundle/checkbox.esm.js',
        summary: 'Tri-state boolean control supporting checked, unchecked, and indeterminate states with Space activation and WAI-ARIA sync.',
        implicitAttributes: ['form'],
        attrMeta: {
            form: { type: 'string', values: 'string', default: '—', description: 'ID of the associated form' },
            required: { type: 'boolean', values: 'true | false', default: 'false', description: 'Requires a value or checked state for form validation' },
            checked: { type: 'boolean', values: 'true | false', default: 'false', description: 'Checked state reflected on host' },
            indeterminate: { type: 'boolean', values: 'true | false', default: 'false', description: 'Mixed state; auto-clears on user toggle' },
            disabled: { type: 'boolean', values: 'true | false', default: 'false', description: 'Sets tabindex="-1" and blocks toggling' },
            name: { type: 'string', values: 'string', default: "''", description: 'Optional form field identifier' },
            value: { type: 'string', values: 'string', default: "'on'", description: 'Form value descriptor' },
        },
        partDescriptions: {
            base: 'Row flex wrapper <div>',
            control: 'Square checkbox frame <span>',
            indicator: 'Checkmark or indeterminate dash <span>',
            label: 'Associated text label wrapper <span>',
        },
        slotDescriptions: {
            '': 'Associated checkbox label content',
        },
        eventDescriptions: {
            change: 'Fires on user click or Space key toggle',
        },
    },
    'v-switch': {
        shortId: 'switch',
        title: 'Switch',
        package: '@itharbors/ui-primitives',
        pkgFolder: 'primitives',
        modulePath: 'source/switch/index.ts',
        category: 'Form 4B',
        focusModel: 'Host-Focusable',
        focusKey: 'host',
        budgetKB: 1.0,
        bundleEntry: 'element/primitives/source/switch/index.ts',
        bundleFile: 'element/primitives/bundle/switch.esm.js',
        summary: 'Immediate binary toggle switch exposing role="switch", supporting Space and Enter activation, and reflecting [checked].',
        implicitAttributes: ['form'],
        attrMeta: {
            form: { type: 'string', values: 'string', default: '—', description: 'ID of the associated form' },
            required: { type: 'boolean', values: 'true | false', default: 'false', description: 'Requires a value or checked state for form validation' },
            checked: { type: 'boolean', values: 'true | false', default: 'false', description: 'On/off toggle state reflected on host' },
            disabled: { type: 'boolean', values: 'true | false', default: 'false', description: 'Sets tabindex="-1" and blocks toggling' },
            name: { type: 'string', values: 'string', default: "''", description: 'Optional form field identifier' },
            value: { type: 'string', values: 'string', default: "'on'", description: 'Form value descriptor' },
        },
        partDescriptions: {
            base: 'Row flex wrapper <div>',
            track: 'Pill track container <i>',
            thumb: 'Sliding circular knob <b>',
            label: 'Associated text label wrapper <span>',
        },
        slotDescriptions: {
            '': 'Associated switch label content',
        },
        eventDescriptions: {
            change: 'Fires on user click, Space, or Enter toggle',
        },
    },
    'v-popup': {
        shortId: 'popup',
        title: 'Popup',
        package: '@itharbors/ui-primitives',
        pkgFolder: 'primitives',
        modulePath: 'source/popup/index.ts',
        category: 'Overlay',
        focusModel: 'Non-Focusable',
        focusKey: 'none',
        budgetKB: 2.0,
        bundleEntry: 'element/primitives/source/popup/index.ts',
        bundleFile: 'element/primitives/bundle/popup.esm.js',
        summary: 'Zero-dependency positioning shell with Top-Layer popover escape (immune to overflow:hidden) plus visual viewport flip and shift avoidance.',
        attrMeta: {
            open: { type: 'boolean', values: 'true | false', default: 'false', description: 'Shows/hides positioned floating layer' },
            placement: { type: 'PopupPlacement', values: "'bottom-start' | 'bottom' | 'bottom-end' | 'top-start' | 'top' | 'top-end' | 'left' | 'right'", default: "'bottom-start'", description: 'Preferred anchor side and alignment' },
            distance: { type: 'number', values: 'px', default: '4', description: 'Main-axis gap between anchor and popup' },
            skidding: { type: 'number', values: 'px', default: '0', description: 'Cross-axis offset adjustment' },
            flip: { type: 'boolean', values: 'true | false', default: 'true', description: 'Auto-flips side when viewport space runs out' },
            shift: { type: 'boolean', values: 'true | false', default: 'true', description: 'Clamps cross-axis inside viewport padding' },
            'sync-width': { type: 'PopupSyncWidth', values: "'none' | 'min' | 'exact'", default: "'none'", description: 'Matches popup width to anchor rect' },
        },
        partDescriptions: {
            anchor: 'Reference trigger wrapper <span>',
            popup: 'Top-Layer fixed overlay container <div> (popover="manual")',
        },
        slotDescriptions: {
            '': 'Floating overlay body content',
            anchor: 'Reference anchor trigger element',
        },
    },
    'v-select': {
        shortId: 'select',
        title: 'Select',
        package: '@itharbors/ui-primitives',
        pkgFolder: 'primitives',
        modulePath: 'source/select/index.ts',
        category: 'Form 4B',
        focusModel: 'Host-Focusable',
        focusKey: 'host',
        budgetKB: 2.5,
        peerMatch: '/popup/',
        bundleEntry: 'element/primitives/source/select/index.ts',
        bundleFile: 'element/primitives/bundle/select.esm.js',
        summary: 'Combobox dropdown composing <v-popup sync-width="min" exportparts="popup"> with keyboard navigation, option descriptions and render callbacks.',
        implicitAttributes: ['form', 'name'],
        attrMeta: {
            form: { type: 'string', values: 'string', default: '—', description: 'ID of the associated form' },
            required: { type: 'boolean', values: 'true | false', default: 'false', description: 'Requires a value or checked state for form validation' },
            name: { type: 'string', values: 'string', default: "''", description: 'Form data key' },
            placement: { type: 'string', values: 'string', default: "'bottom-start'", description: 'Popup side and alignment' },
            value: { type: 'string', values: 'string', default: "''", description: 'Selected value. The empty string clears selection and displays the placeholder.' },
            placeholder: { type: 'string', values: 'string', default: "''", description: 'Shown when value is empty' },
            clearable: { type: 'boolean', values: 'true | false', default: 'false', description: 'Shows clear trigger when filled' },
            invalid: { type: 'boolean', values: 'true | false', default: 'false', description: 'Marks trigger with danger border' },
            disabled: { type: 'boolean', values: 'true | false', default: 'false', description: 'Disables opening and removes focus stop' },
            open: { type: 'boolean', values: 'true | false', default: 'false', description: 'Controls dropdown popup visibility' },
        },
        partDescriptions: {
            base: 'Outer select wrapper <div>',
            trigger: 'Single-stop combobox trigger <header>',
            prefix: 'Leading icon wrapper <span>',
            value: 'Selected option label or placeholder <em>',
            clear: 'Clear selection trigger <b>',
            arrow: 'Rotating dropdown chevron <i>',
            popup: 'Forwarded Top-Layer container from internal <v-popup> via exportparts',
            listbox: 'Dropdown option list <section role="listbox">',
            option: 'Individual option row <div role="option">',
            empty: 'Empty placeholder row when options list is empty',
        },
        slotDescriptions: {
            '': 'Declarative <option value="...">Label</option> children',
            prefix: 'Leading icon inside combobox trigger',
        },
        eventDescriptions: {
            change: 'Fires when user selects a new option or clears value',
            'open-changed': 'Fires on user open or dismiss toggle',
            clear: 'Fires when selection is cleared',
        },
    },
    'v-tree': {
        shortId: 'tree',
        title: 'Tree',
        package: '@itharbors/ui-tree',
        pkgFolder: 'tree',
        modulePath: 'source/index.ts',
        category: 'Composite & Engine',
        focusModel: 'Composite-Roving-Focus',
        focusKey: 'roving',
        budgetKB: 7.0,
        bundleEntry: 'element/tree/source/index.ts',
        bundleFile: 'element/tree/bundle/ui-tree.esm.js',
        summary: '100k-node pooled virtual scrolling tree engine with 1M-px height normalization, single/multiple selection, 4-way keyboard roving focus, filtering, and controlled DnD.',
        attrMeta: {
            'selection-mode': { type: 'SelectionMode', values: "'single' | 'multiple' | 'none'", default: "'single'", description: 'Controls click/Ctrl/Shift selection behavior' },
            'draggable-items': { type: 'boolean', values: 'true | false', default: 'false', description: 'Enables controlled drag-and-drop intents unless absent or set to false' },
            'line-height': { type: 'number', values: 'px', default: '24', description: 'Row height in pixels used for virtual scroll pool math' },
        },
        partDescriptions: {
            base: 'Virtual scroll content viewport <section class="content">',
        },
        slotDescriptions: {
            '': 'Optional declarative <v-tree-item> Light DOM row template cloned by the virtual pool',
        },
        eventDescriptions: {
            'selection-changed': 'Fires when user interaction changes selected node IDs',
            'fold-changed': 'Fires when user expands or collapses a branch via arrow, dblclick, or ←/→',
            'item-click': 'Fires when a non-disabled tree row is clicked',
            'item-dblclick': 'Cancelable double-click event before default branch fold toggle',
            'item-contextmenu': 'Fires on right-click contextmenu over a non-disabled tree row',
            'item-drop': 'Controlled drag-and-drop intent ({ sourceIds, targetId, position }); mutates no external data automatically',
        },
    },
    'v-tree-item': {
        shortId: 'tree-item',
        title: 'Tree Item',
        package: '@itharbors/ui-tree',
        pkgFolder: 'tree',
        modulePath: 'source/index.ts',
        category: 'Composite & Engine',
        focusModel: 'Composite-Roving-Focus',
        focusKey: 'roving',
        budgetKB: 7.0,
        bundleEntry: 'element/tree/source/index.ts',
        bundleFile: 'element/tree/bundle/ui-tree.esm.js',
        summary: 'Pooled virtualized row unit managed by <v-tree> or projected as a custom Light DOM row template.',
        attrMeta: {},
        extraReflectedStates: ['selected', 'focused', 'disabled', 'custom', 'drop-position'],
        slotDescriptions: {
            '': 'Optional custom row template content (sets [custom] on host and binds via registerUpdateItem)',
        },
        eventDescriptions: {
            'change-fold': 'Internal row arrow fold toggle notification consumed by <v-tree>',
        },
    },
    'v-graph': {
        shortId: 'graph',
        title: 'Graph',
        package: '@itharbors/ui-graph',
        pkgFolder: 'graph',
        modulePath: 'source/index.ts',
        category: 'Composite & Engine',
        focusModel: 'Composite-Roving-Focus',
        focusKey: 'roving',
        budgetKB: 16.5,
        bundleEntry: 'element/graph/source/index.ts',
        bundleFile: 'element/graph/bundle/ui-graph.esm.js',
        summary: 'Three-layer hybrid node graph canvas (HiDPI Canvas grid + SVG edges + Shadow DOM nodes) with wildcard type registry, GeometryCache, incremental incident-edge updates, and version 1 JSON serialization. Duplicate line IDs are rejected.',
        attrMeta: {
            type: { type: 'string', values: "'default' | 'flow-chart' | 'class-diagram' | string", default: "'default'", description: 'Active graph registry namespace' },
            'auto-delete': { type: 'boolean', values: 'true | false', default: 'false', description: 'Automatically deletes selected lines/nodes on Delete/Backspace unless delete-requested is preventDefault()ed' },
        },
        eventDescriptions: {
            'node-added': 'Fires on <v-graph> host (bubbles: false) after added node mounts in render frame',
            'node-removed': 'Fires on <v-graph> host (bubbles: false) after node and incident lines are removed',
            'node-changed': 'Fires on <v-graph> host (bubbles: false) after setNodeDetail(id, details)',
            'node-position-changed': 'Fires on <v-graph> host (bubbles: false) when node drag finishes with non-zero delta',
            'node-selected': 'Fires on <v-graph> host (bubbles: false) when a node enters selected state',
            'node-unselected': 'Fires on <v-graph> host (bubbles: false) when a node leaves selected state',
            'node-connected': 'Controlled connection gesture intent (bubbles: false); call graph.addLine(e.detail.line) to commit',
            'line-added': 'Fires on <v-graph> host (bubbles: false) after addLine passes lineFilter and mounts',
            'line-removed': 'Fires on <v-graph> (bubbles: false) when an accepted line is removed directly or via a node. Cancelling a queued line is silent.',
            'line-changed': 'Fires on <v-graph> host (bubbles: false) after setLineDetail(id, details)',
            'line-selected': 'Fires on <v-graph> host (bubbles: false) when an SVG edge enters selected state',
            'line-unselected': 'Fires on <v-graph> host (bubbles: false) when an SVG edge leaves selected state',
            'selection-changed': 'Aggregated selection summary ({ nodes, lines }) on <v-graph> host (bubbles: false)',
            'delete-requested': 'Cancelable Delete/Backspace intent ({ nodes, lines }) on <v-graph> host (bubbles: false, cancelable: true)',
        },
    },
    'v-graph-node': {
        shortId: 'graph-node',
        title: 'Graph Node',
        package: '@itharbors/ui-graph',
        pkgFolder: 'graph',
        modulePath: 'source/index.ts',
        category: 'Composite & Engine',
        focusModel: 'Composite-Roving-Focus',
        focusKey: 'roving',
        budgetKB: 16.5,
        bundleEntry: 'element/graph/source/index.ts',
        bundleFile: 'element/graph/bundle/ui-graph.esm.js',
        summary: 'Dynamic Shadow DOM node container rendered inside <v-graph>, sharing Constructable Stylesheets per (graphType, nodeType) template.',
        implicitAttributes: ['node-uuid'],
        attrMeta: {
            'node-uuid': { type: 'string', values: 'UUID', default: "''", description: 'Managed node identifier assigned by <v-graph>' },
        },
        extraReflectedStates: ['selected', 'moving'],
        partDescriptions: {
            base: 'Built-in (*, node) / (*, text) outer card frame',
            header: 'Built-in (*, node) title header bar',
            body: 'Built-in (*, node) body content area',
            ports: 'Built-in (*, node) two-column input/output port container',
            text: 'Built-in (*, text) inline text span',
        },
    },
    'v-graph-node-param': {
        shortId: 'graph-node-param',
        title: 'Graph Node Param',
        package: '@itharbors/ui-graph',
        pkgFolder: 'graph',
        modulePath: 'source/index.ts',
        category: 'Composite & Engine',
        focusModel: 'Non-Focusable',
        focusKey: 'none',
        budgetKB: 16.5,
        bundleEntry: 'element/graph/source/index.ts',
        bundleFile: 'element/graph/bundle/ui-graph.esm.js',
        summary: 'Declarative port anchor element inside <v-graph-node> templates defining connection name, flow direction, tangent role, and data type.',
        implicitAttributes: ['name', 'direction', 'role', 'type'],
        attrMeta: {
            name: { type: 'string', values: 'string', default: "''", description: 'Unique port identifier within the parent node' },
            direction: { type: "'input' | 'output'", values: "'input' | 'output'", default: '—', description: 'Port data flow direction' },
            role: { type: 'PathParamRole', values: "'up' | 'down' | 'left' | 'right' | 'all'", default: "'all'", description: 'Edge exit/entry tangent direction' },
            type: { type: 'string', values: 'string', default: '—', description: 'Port payload type checked by GraphFilter.lineFilter' },
        },
        slotDescriptions: {
            '': 'Optional custom port anchor indicator content',
        },
    },
};

const TAG_ORDER = Object.keys(ELEMENT_TAXONOMY_META);

const SKIP_CLASS_MEMBERS = new Set([
    'DEBUG',
    'data',
    'shadowRoot',
    'HTMLTemplate',
    'HTMLStyle',
    'defaultData',
    'createDefaultData',
    'connectedCallback',
    'disconnectedCallback',
    'attributeChangedCallback',
    'onInit',
    'onMounted',
    'onRender',
    'onRemoved',
    '__selectLines__',
]);

// ---- Bundle Size Measurement (Matches Subpackage Minification Rules) ----

function minifyTemplatePreservingExpressions(raw, minifyStatic) {
    const expressions = [];
    let masked = '';
    let i = 0;
    while (i < raw.length) {
        if (raw[i] === '$' && raw[i + 1] === '{') {
            let depth = 1;
            let j = i + 2;
            while (j < raw.length && depth > 0) {
                const ch = raw[j];
                if (ch === "'" || ch === '"' || ch === '`') {
                    const quote = ch;
                    j += 1;
                    while (j < raw.length && raw[j] !== quote) {
                        if (raw[j] === '\\') j += 1;
                        j += 1;
                    }
                } else if (ch === '{') {
                    depth += 1;
                } else if (ch === '}') {
                    depth -= 1;
                }
                j += 1;
            }
            const token = `__UI_TPL_EXPR_${expressions.length}__`;
            expressions.push(raw.slice(i, j));
            masked += token;
            i = j;
        } else {
            masked += raw[i];
            i += 1;
        }
    }
    let minified = minifyStatic(masked);
    expressions.forEach((expr, idx) => {
        minified = minified.replace(`__UI_TPL_EXPR_${idx}__`, () => expr);
    });
    return minified;
}

function createInlineMinifyPlugin(aggressiveAttrUnquote = false) {
    return {
        name: 'cem-inline-template-minify',
        setup(build) {
            build.onLoad({ filter: /\.(ts|js)$/ }, (args) => {
                let src = fs.readFileSync(args.path, 'utf8');
                src = src.replace(/\/\*css\*\/`([\s\S]*?)`/g, (_m, css) => {
                    const minCss = minifyTemplatePreservingExpressions(css, (s) => {
                        let r = s
                            .replace(/\/\*[\s\S]*?\*\//g, '')
                            .replace(/\s+/g, ' ')
                            .replace(/\s*([{}:;,>])\s*/g, '$1')
                            .replace(/;}/g, '}');
                        if (aggressiveAttrUnquote) {
                            r = r.replace(/="([a-zA-Z_-][a-zA-Z0-9_-]*)"/g, '=$1');
                        }
                        return r.trim();
                    });
                    return '`' + minCss + '`';
                });
                src = src.replace(/\/\*(?:html|svg)\*\/`([\s\S]*?)`/g, (_m, html) => {
                    const minHtml = minifyTemplatePreservingExpressions(html, (s) => {
                        let r = s
                            .replace(/<!--[\s\S]*?-->/g, '')
                            .replace(/>\s+</g, '><')
                            .replace(/\s+/g, ' ');
                        if (aggressiveAttrUnquote) {
                            r = r.replace(/="([a-zA-Z0-9_-]+)"/g, '=$1');
                        }
                        return r.trim();
                    });
                    return '`' + minHtml + '`';
                });
                return { contents: src, loader: args.path.endsWith('.ts') ? 'ts' : 'js' };
            });
        },
    };
}

async function measureOwnEntry(relEntry, peerMatch = null, aggressive = false) {
    const absEntry = path.join(ROOT_DIR, relEntry);
    const plugins = [createInlineMinifyPlugin(aggressive)];
    if (peerMatch) {
        plugins.unshift({
            name: 'peer-external',
            setup(b) {
                b.onResolve({ filter: /.*/ }, (args) => {
                    if (args.importer && args.path.includes(peerMatch)) {
                        return { path: args.path, external: true };
                    }
                    return null;
                });
            },
        });
    }
    const res = await esbuild.build({
        entryPoints: [absEntry],
        bundle: true,
        minify: true,
        target: 'es2022',
        format: 'esm',
        external: ['@itharbors/ui-core'],
        plugins,
        write: false,
    });
    const minBuf = Buffer.from(res.outputFiles[0].contents);
    const gzBuf = zlib.gzipSync(minBuf, { level: 9 });
    return {
        ownMinBytes: minBuf.length,
        ownGzipBytes: gzBuf.length,
        ownMinKB: (minBuf.length / 1024).toFixed(2),
        ownGzipKB: (gzBuf.length / 1024).toFixed(2),
    };
}

function measureDiskFile(relFile) {
    const abs = path.join(ROOT_DIR, relFile);
    if (!fs.existsSync(abs)) return null;
    const buf = fs.readFileSync(abs);
    const gz = zlib.gzipSync(buf, { level: 9 });
    return {
        bytes: buf.length,
        gzipBytes: gz.length,
        minKB: (buf.length / 1024).toFixed(2),
        gzipKB: (gz.length / 1024).toFixed(2),
    };
}

// ---- TypeScript AST Helpers ----

function collectTsFiles(dir) {
    const out = [];
    if (!fs.existsSync(dir)) return out;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            out.push(...collectTsFiles(full));
        } else if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) {
            out.push(full);
        }
    }
    return out;
}

function getStringLiteralText(node) {
    if (!node) return null;
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
        return node.text;
    }
    return null;
}

function hasModifier(node, kind) {
    const mods = ts.canHaveModifiers(node) ? ts.getModifiers(node) : undefined;
    return Boolean(mods && mods.some((m) => m.kind === kind));
}

function isInternalJSDoc(node) {
    const tags = ts.getJSDocTags(node) || [];
    return tags.some((t) => t.tagName && t.tagName.text === 'internal');
}

function getSymbolDoc(symbol, checker) {
    if (!symbol) return '';
    return ts.displayPartsToString(symbol.getDocumentationComment(checker)).trim();
}

function parseHtmlAnatomy(htmlStr) {
    const parts = new Set();
    const exportparts = new Set();
    const slots = new Set();
    if (!htmlStr) return { parts: [], exportparts: [], slots: [] };

    const partRe = /\bpart="([^"]+)"/g;
    let m;
    while ((m = partRe.exec(htmlStr)) !== null) {
        m[1].split(/\s+/).filter(Boolean).forEach((p) => parts.add(p));
    }

    const exportRe = /\bexportparts="([^"]+)"/g;
    while ((m = exportRe.exec(htmlStr)) !== null) {
        m[1].split(/[\s,]+/).filter(Boolean).forEach((ep) => {
            const exposed = ep.includes(':') ? ep.split(':')[1].trim() : ep.trim();
            if (exposed) {
                exportparts.add(exposed);
                parts.add(exposed);
            }
        });
    }

    const slotTagRe = /<slot\b([^>]*)>/g;
    while ((m = slotTagRe.exec(htmlStr)) !== null) {
        const attrs = m[1] || '';
        const nameMatch = attrs.match(/\bname="([^"]+)"/);
        slots.add(nameMatch ? nameMatch[1] : '');
    }

    return {
        parts: Array.from(parts),
        exportparts: Array.from(exportparts),
        slots: Array.from(slots),
    };
}

function extractDesignTokensFromThemeAST(program) {
    const themePath = path.join(ELEMENT_DIR, 'core/source/theme.ts');
    const sf = program.getSourceFile(themePath);
    if (!sf) throw new Error(`Missing theme source file: ${themePath}`);

    let rawCss = '';
    ts.forEachChild(sf, (node) => {
        if (ts.isVariableStatement(node)) {
            for (const decl of node.declarationList.declarations) {
                if (ts.isIdentifier(decl.name) && decl.name.text === 'THEME_CSS' && decl.initializer) {
                    const txt = getStringLiteralText(decl.initializer);
                    if (txt) rawCss = txt;
                }
            }
        }
    });

    if (!rawCss) throw new Error('Failed to extract THEME_CSS string from element/core/source/theme.ts');

    const darkIdx = rawCss.indexOf('[data-ui-theme="dark"]');
    const lightBlock = darkIdx >= 0 ? rawCss.slice(0, darkIdx) : rawCss;
    const darkBlock = darkIdx >= 0 ? rawCss.slice(darkIdx) : '';

    const parseVars = (cssText) => {
        const map = new Map();
        const re = /(--ui-[a-z0-9-]+)\s*:\s*([^;]+);/g;
        let m;
        while ((m = re.exec(cssText)) !== null) {
            map.set(m[1].trim(), m[2].trim());
        }
        return map;
    };

    const lightMap = parseVars(lightBlock);
    const darkMap = parseVars(darkBlock);

    const tokens = [];
    for (const [name, lightVal] of lightMap.entries()) {
        const darkVal = darkMap.get(name) || lightVal;
        let category = 'metric';
        if (name.includes('-contrast')) category = 'contrast';
        else if (name.includes('-line') || name.includes('-border')) category = 'border';
        else if (name.startsWith('--ui-color-')) category = 'color';
        tokens.push({
            name,
            light: lightVal,
            dark: darkVal,
            category,
        });
    }
    return tokens;
}

function resolveTemplateStringFromGetter(classDecl, checker) {
    for (const member of classDecl.members) {
        if (ts.isGetAccessorDeclaration(member) && member.name && member.name.getText() === 'HTMLTemplate' && member.body) {
            for (const stmt of member.body.statements) {
                if (ts.isReturnStatement(stmt) && stmt.expression) {
                    const direct = getStringLiteralText(stmt.expression);
                    if (direct !== null) return direct;
                    if (ts.isIdentifier(stmt.expression)) {
                        let sym = checker.getSymbolAtLocation(stmt.expression);
                        if (sym && (sym.flags & ts.SymbolFlags.Alias)) {
                            sym = checker.getAliasedSymbol(sym);
                        }
                        const decl = sym && sym.valueDeclaration;
                        if (decl && ts.isVariableDeclaration(decl) && decl.initializer) {
                            const refText = getStringLiteralText(decl.initializer);
                            if (refText !== null) return refText;
                        }
                    }
                }
            }
        }
    }
    return '';
}

function extractWildcardGraphNodeParts(program) {
    const mgrPath = path.join(ELEMENT_DIR, 'graph/source/manager.ts');
    const sf = program.getSourceFile(mgrPath);
    const parts = new Set();
    if (!sf) return [];

    function visit(node) {
        if (
            ts.isCallExpression(node) &&
            ts.isIdentifier(node.expression) &&
            node.expression.text === 'registerNode' &&
            node.arguments.length >= 3
        ) {
            const ns = getStringLiteralText(node.arguments[0]);
            const opt = node.arguments[2];
            if (ns === '*' && ts.isObjectLiteralExpression(opt)) {
                for (const prop of opt.properties) {
                    if (
                        ts.isPropertyAssignment(prop) &&
                        prop.name.getText() === 'template'
                    ) {
                        const tpl = getStringLiteralText(prop.initializer);
                        if (tpl) {
                            parseHtmlAnatomy(tpl).parts.forEach((p) => parts.add(p));
                        }
                    }
                }
            }
        }
        ts.forEachChild(node, visit);
    }
    visit(sf);
    return Array.from(parts);
}

function extractObservedAttributes(classDecl) {
    for (const member of classDecl.members) {
        if (
            ts.isGetAccessorDeclaration(member) &&
            hasModifier(member, ts.SyntaxKind.StaticKeyword) &&
            member.name &&
            member.name.getText() === 'observedAttributes' &&
            member.body
        ) {
            for (const stmt of member.body.statements) {
                if (ts.isReturnStatement(stmt) && stmt.expression && ts.isArrayLiteralExpression(stmt.expression)) {
                    return stmt.expression.elements
                        .map((el) => getStringLiteralText(el))
                        .filter((v) => typeof v === 'string');
                }
            }
        }
    }
    return [];
}

function OverridesBubblesFalse(classDecl) {
    for (const member of classDecl.members) {
        if (ts.isMethodDeclaration(member) && member.name && member.name.getText() === 'dispatch' && member.body) {
            const text = member.body.getText();
            if (/bubbles\s*:\s*false/.test(text)) return true;
        }
    }
    return false;
}

function formatResolvedTypeShape(resolved, fallbackName, checker, enclosingDecl) {
    const props = resolved.getProperties ? resolved.getProperties() : [];
    if (!props || props.length === 0) {
        const str = checker.typeToString(resolved, enclosingDecl, ts.TypeFormatFlags.NoTruncation);
        return { typeName: fallbackName || str, shape: str };
    }
    const fields = props.map((p) => {
        const decl = p.valueDeclaration || (p.declarations && p.declarations[0]);
        const pType = decl ? checker.getTypeOfSymbolAtLocation(p, decl) : checker.getAnyType();
        const opt = (p.flags & ts.SymbolFlags.Optional) !== 0 ? '?' : '';
        let tStr = checker.typeToString(pType, enclosingDecl, ts.TypeFormatFlags.NoTruncation);
        if (opt && tStr.endsWith(' | undefined')) {
            tStr = tStr.slice(0, -' | undefined'.length);
        }
        return `${p.getName()}${opt}: ${tStr}`;
    });
    const shape = `{ ${fields.join('; ')} }`;
    return {
        typeName: fallbackName || shape,
        shape,
    };
}

function formatDetailShape(typeNode, detailExpr, checker, enclosingDecl) {
    if (typeNode) {
        const typeName = typeNode.getText();
        const resolved = checker.getTypeFromTypeNode(typeNode);
        return formatResolvedTypeShape(resolved, typeName, checker, enclosingDecl);
    }
    if (detailExpr) {
        const inferred = checker.getTypeAtLocation(detailExpr);
        return formatResolvedTypeShape(inferred, null, checker, enclosingDecl);
    }
    return { typeName: 'Record<string, never>', shape: '{}' };
}

function scanClassBodyAndHelpers(classDecl, allSourceFiles, checker) {
    const reflectedStates = new Set();
    const dynamicParts = new Set();
    const eventsMap = new Map();
    const defaultBubbles = !OverridesBubblesFalse(classDecl);
    const defaultCancelable = defaultBubbles; // BaseElement defaults cancelable:true, GraphElement defaults cancelable:false
    let hasNativeClickMethod = false;

    const classType = checker.getTypeAtLocation(classDecl);
    const className = classDecl.name ? classDecl.name.text : '';
    const elementPrefix = className.replace(/Element$/, '');
    const classSf = classDecl.getSourceFile();

    // Index exported *Detail interfaces in the element's source file (e.g. SelectChangeDetail, NumberValueDetail)
    const localDetailInterfaces = new Map();
    ts.forEachChild(classSf, (node) => {
        if (ts.isInterfaceDeclaration(node) && node.name && node.name.text.endsWith('Detail')) {
            localDetailInterfaces.set(node.name.text, node);
        }
    });

    function inspectDispatchCall(callNode) {
        const args = callNode.arguments;
        if (!args || args.length === 0) return;
        const evName = getStringLiteralText(args[0]);
        if (!evName) return;

        if (evName === 'click') {
            eventsMap.set('click', {
                name: 'click',
                detailType: 'MouseEvent',
                detailShape: 'MouseEvent',
                bubbles: true,
                cancelable: true,
                isNativeEvent: true,
            });
            return;
        }

        const typeArg = callNode.typeArguments && callNode.typeArguments[0];
        let detailExpr = null;
        let bubbles = defaultBubbles;
        let cancelable = defaultCancelable;
        if (args[1] && ts.isObjectLiteralExpression(args[1])) {
            for (const prop of args[1].properties) {
                if (ts.isPropertyAssignment(prop)) {
                    const pName = prop.name.getText();
                    if (pName === 'detail') {
                        detailExpr = prop.initializer;
                    } else if (pName === 'bubbles') {
                        if (prop.initializer.kind === ts.SyntaxKind.FalseKeyword) bubbles = false;
                        if (prop.initializer.kind === ts.SyntaxKind.TrueKeyword) bubbles = true;
                    } else if (pName === 'cancelable') {
                        if (prop.initializer.kind === ts.SyntaxKind.FalseKeyword) cancelable = false;
                        if (prop.initializer.kind === ts.SyntaxKind.TrueKeyword) cancelable = true;
                    }
                }
            }
        }

        let typeName;
        let shape;
        if (typeArg) {
            ({ typeName, shape } = formatDetailShape(typeArg, detailExpr, checker, classDecl));
        } else {
            const evPascal = kebabToPascal(evName);
            const matchedIface =
                localDetailInterfaces.get(`${elementPrefix}${evPascal}Detail`) ||
                ((evName === 'input' || evName === 'change') && localDetailInterfaces.get(`${elementPrefix}ValueDetail`)) ||
                null;
            if (matchedIface) {
                const resolved = checker.getTypeAtLocation(matchedIface);
                ({ typeName, shape } = formatResolvedTypeShape(resolved, matchedIface.name.text, checker, classDecl));
            } else {
                ({ typeName, shape } = formatDetailShape(null, detailExpr, checker, classDecl));
            }
        }

        const existing = eventsMap.get(evName);
        if (!existing || ((existing.detailShape === '{}' || existing.detailType === 'Record<string, never>') && shape !== '{}')) {
            eventsMap.set(evName, {
                name: evName,
                detailType: typeName,
                detailShape: shape,
                bubbles,
                cancelable,
            });
        }
    }

    function visitClassNode(node) {
        if (ts.isMethodDeclaration(node) && node.name && node.name.getText() === 'click') {
            hasNativeClickMethod = true;
        }
        if (ts.isCallExpression(node)) {
            const expr = node.expression;
            if (
                ts.isPropertyAccessExpression(expr) &&
                expr.expression.kind === ts.SyntaxKind.ThisKeyword
            ) {
                const mName = expr.name.text;
                if (mName === 'reflectState' && node.arguments.length >= 1) {
                    const stateAttr = getStringLiteralText(node.arguments[0]);
                    if (stateAttr) reflectedStates.add(stateAttr);
                } else if (mName === 'dispatch') {
                    inspectDispatchCall(node);
                }
            } else if (
                ts.isPropertyAccessExpression(expr) &&
                expr.name.text === 'setAttribute' &&
                node.arguments.length >= 2 &&
                getStringLiteralText(node.arguments[0]) === 'part'
            ) {
                const dynPart = getStringLiteralText(node.arguments[1]);
                if (dynPart) dynamicParts.add(dynPart);
            }
        }
        ts.forEachChild(node, visitClassNode);
    }

    visitClassNode(classDecl);

    // Also inspect helper files in the same package that call `<elem>.dispatch(...)` where `<elem>` is typed as this class
    const classDir = path.dirname(classDecl.getSourceFile().fileName);
    for (const sf of allSourceFiles) {
        if (!sf.fileName.startsWith(classDir) || sf === classDecl.getSourceFile()) continue;
        const visitHelper = (node) => {
            if (
                ts.isCallExpression(node) &&
                ts.isPropertyAccessExpression(node.expression) &&
                node.expression.name.text === 'dispatch'
            ) {
                const recvType = checker.getTypeAtLocation(node.expression.expression);
                const recvSym = recvType.getSymbol();
                if (recvSym && recvSym.getName() === className) {
                    inspectDispatchCall(node);
                } else if (recvType === classType) {
                    inspectDispatchCall(node);
                }
            }
            ts.forEachChild(node, visitHelper);
        };
        visitHelper(sf);
    }

    if (hasNativeClickMethod && !eventsMap.has('click')) {
        eventsMap.set('click', {
            name: 'click',
            detailType: 'MouseEvent',
            detailShape: 'MouseEvent',
            bubbles: true,
            cancelable: true,
            isNativeEvent: true,
        });
    }

    return {
        reflectedStates: Array.from(reflectedStates),
        dynamicParts: Array.from(dynamicParts),
        events: Array.from(eventsMap.values()),
    };
}

function extractPublicMembers(classDecl, checker, observedSet) {
    const fields = new Map();
    const methods = [];

    for (const member of classDecl.members) {
        if (!member.name || ts.isPrivateIdentifier(member.name)) continue;
        if (hasModifier(member, ts.SyntaxKind.PrivateKeyword)) continue;
        if (hasModifier(member, ts.SyntaxKind.ProtectedKeyword)) continue;
        if (hasModifier(member, ts.SyntaxKind.StaticKeyword)) continue;
        if (isInternalJSDoc(member)) continue;

        const name = member.name.getText();
        if (name.startsWith('_') || SKIP_CLASS_MEMBERS.has(name)) continue;

        if (ts.isGetAccessorDeclaration(member) || ts.isSetAccessorDeclaration(member) || ts.isPropertyDeclaration(member)) {
            const existing = fields.get(name) || {
                kind: 'field',
                name,
                privacy: 'public',
                hasGetter: false,
                hasSetter: false,
                isProp: false,
                typeText: 'any',
                description: '',
            };
            const sym = checker.getSymbolAtLocation(member.name);
            const doc = getSymbolDoc(sym, checker);
            if (doc && !existing.description) existing.description = doc;

            if (ts.isGetAccessorDeclaration(member)) {
                existing.hasGetter = true;
                const sig = checker.getSignatureFromDeclaration(member);
                if (sig) {
                    existing.typeText = checker.typeToString(
                        checker.getReturnTypeOfSignature(sig),
                        classDecl,
                        ts.TypeFormatFlags.NoTruncation,
                    );
                }
            } else if (ts.isSetAccessorDeclaration(member)) {
                existing.hasSetter = true;
                if (!existing.hasGetter && member.parameters[0]) {
                    const pType = checker.getTypeAtLocation(member.parameters[0]);
                    existing.typeText = checker.typeToString(pType, classDecl, ts.TypeFormatFlags.NoTruncation);
                }
            } else if (ts.isPropertyDeclaration(member)) {
                existing.isProp = true;
                existing.readonly = hasModifier(member, ts.SyntaxKind.ReadonlyKeyword);
                const pType = checker.getTypeAtLocation(member);
                existing.typeText = checker.typeToString(pType, classDecl, ts.TypeFormatFlags.NoTruncation);
            }
            fields.set(name, existing);
        } else if (ts.isMethodDeclaration(member)) {
            const sym = checker.getSymbolAtLocation(member.name);
            const doc = getSymbolDoc(sym, checker);
            const sig = checker.getSignatureFromDeclaration(member);
            const returnType = sig
                ? checker.typeToString(checker.getReturnTypeOfSignature(sig), classDecl, ts.TypeFormatFlags.NoTruncation)
                : 'void';
            const parameters = member.parameters.map((param) => {
                const pName = param.name.getText();
                const pType = checker.getTypeAtLocation(param);
                let typeStr = checker.typeToString(pType, classDecl, ts.TypeFormatFlags.NoTruncation);
                const optional = Boolean(param.questionToken || param.initializer);
                if (optional && typeStr.endsWith(' | undefined')) {
                    typeStr = typeStr.slice(0, -' | undefined'.length);
                }
                const entry = {
                    name: pName,
                    type: { text: typeStr },
                };
                if (optional) entry.optional = true;
                if (param.dotDotDotToken) entry.rest = true;
                if (param.initializer) entry.default = param.initializer.getText();
                return entry;
            });

            const mEntry = {
                kind: 'method',
                name,
                privacy: 'public',
                parameters,
                return: {
                    type: { text: returnType },
                },
            };
            if (doc) mEntry.description = doc;
            methods.push(mEntry);
        }
    }

    // Add inherited BaseElement.registerStyle escape hatch so CEM consumers see Layer 4 capability
    methods.push({
        kind: 'method',
        name: 'registerStyle',
        privacy: 'public',
        inheritedFrom: { name: 'BaseElement', package: '@itharbors/ui-core' },
        parameters: [{ name: 'cssText', type: { text: 'string' } }],
        return: { type: { text: 'void' } },
        description: 'Injects an instance-scoped Constructable Stylesheet (CSSStyleSheet) into this element shadowRoot.',
    });

    const formattedFields = Array.from(fields.values()).map((f) => {
        const item = {
            kind: 'field',
            name: f.name,
            privacy: 'public',
            type: { text: f.typeText },
        };
        const readonly = f.isProp ? Boolean(f.readonly) : (f.hasGetter && !f.hasSetter);
        if (readonly) item.readonly = true;
        if (observedSet.has(f.name)) {
            item.attribute = f.name;
            if (f.typeText === 'boolean') item.reflects = true;
        }
        if (f.description) item.description = f.description;
        return item;
    });

    return [...formattedFields, ...methods];
}

// ---- Main CEM + llms.txt + JSX Types + Preview Data Generator ----

async function generateCEM(options = {}) {
    const writeFiles = options.write !== false;

    const sourceFiles = [
        ...collectTsFiles(path.join(ELEMENT_DIR, 'core/source')),
        ...collectTsFiles(path.join(ELEMENT_DIR, 'primitives/source')),
        ...collectTsFiles(path.join(ELEMENT_DIR, 'tree/source')),
        ...collectTsFiles(path.join(ELEMENT_DIR, 'graph/source')),
    ];

    const compilerOptions = {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.NodeJs,
        strict: true,
        baseUrl: ROOT_DIR,
        paths: {
            '@itharbors/ui-core': ['element/core/source/index.ts'],
        },
    };

    const program = ts.createProgram(sourceFiles, compilerOptions);
    const checker = program.getTypeChecker();
    const userSourceFiles = program
        .getSourceFiles()
        .filter((sf) => !sf.isDeclarationFile && sf.fileName.startsWith(ELEMENT_DIR));

    // 1. Extract Design Tokens from element/core/source/theme.ts
    const designTokens = extractDesignTokensFromThemeAST(program);
    const wildcardGraphParts = extractWildcardGraphNodeParts(program);

    // 2. Discover all registerElement(shortName, ClassIdentifier) calls across AST
    const registeredMap = new Map(); // tagName -> { tagName, shortName, classDecl, defineFnName, sourceFile }

    for (const sf of userSourceFiles) {
        if (sf.fileName.includes(path.join('element', 'core', 'source'))) continue;

        let enclosingFunctionName = null;
        const visit = (node) => {
            const prevFn = enclosingFunctionName;
            if (ts.isFunctionDeclaration(node) && node.name) {
                enclosingFunctionName = node.name.text;
            }
            if (
                ts.isCallExpression(node) &&
                ts.isIdentifier(node.expression) &&
                node.expression.text === 'registerElement' &&
                node.arguments.length >= 2
            ) {
                const shortName = getStringLiteralText(node.arguments[0]);
                const classArg = node.arguments[1];
                if (shortName && ts.isIdentifier(classArg)) {
                    let sym = checker.getSymbolAtLocation(classArg);
                    if (sym && (sym.flags & ts.SymbolFlags.Alias)) {
                        sym = checker.getAliasedSymbol(sym);
                    }
                    const decl = sym && sym.declarations && sym.declarations.find((d) => ts.isClassDeclaration(d));
                    if (decl) {
                        const tagName = `v-${shortName}`;
                        registeredMap.set(tagName, {
                            tagName,
                            shortName,
                            className: decl.name ? decl.name.text : classArg.text,
                            classDecl: decl,
                            defineFnName: enclosingFunctionName,
                            sourceFile: decl.getSourceFile(),
                        });
                    }
                }
            }
            ts.forEachChild(node, visit);
            enclosingFunctionName = prevFn;
        };
        visit(sf);
    }

    // Verify all 15 custom elements were discovered from AST
    const discoveredTags = Array.from(registeredMap.keys()).sort();
    const expectedTags = [...TAG_ORDER].sort();
    if (discoveredTags.length !== expectedTags.length || discoveredTags.some((t, i) => t !== expectedTags[i])) {
        throw new Error(
            `AST element discovery mismatch! Expected [${expectedTags.join(', ')}], got [${discoveredTags.join(', ')}]`,
        );
    }

    // 3. Measure package-level and element-level Gzip sizes
    const coreDisk = measureDiskFile('element/core/bundle/ui-core.esm.js');
    const formDisk = measureDiskFile('element/core/bundle/form.esm.js');
    const coreThemeCssDisk = measureDiskFile('element/core/bundle/theme.css');
    const primitivesFullOwn = await measureOwnEntry('element/primitives/source/index.ts', null, true);
    const primitivesFullDisk = measureDiskFile('element/primitives/bundle/ui-primitives.esm.js');
    const treeOwn = await measureOwnEntry('element/tree/source/index.ts', null, false);
    const treeDisk = measureDiskFile('element/tree/bundle/ui-tree.esm.js');
    const graphOwn = await measureOwnEntry('element/graph/source/index.ts', null, false);
    const graphDisk = measureDiskFile('element/graph/bundle/ui-graph.esm.js');
    const flowOwn = await measureOwnEntry('element/graph/source/theme/flow-chart.ts', null, false);
    const flowDisk = measureDiskFile('element/graph/bundle/flow-chart.esm.js');
    const classOwn = await measureOwnEntry('element/graph/source/theme/class-diagram.ts', null, false);
    const classDisk = measureDiskFile('element/graph/bundle/class-diagram.esm.js');
    const themesEsmDisk = measureDiskFile('element/themes/bundle/ui-themes.esm.js');
    const themesSkinsDisk = measureDiskFile('element/themes/bundle/skins.css');

    const packageSizes = {
        core: {
            package: '@itharbors/ui-core',
            ownGzipKB: coreDisk ? coreDisk.gzipKB : '3.50',
            ownMinKB: coreDisk ? coreDisk.minKB : '9.62',
            budgetGzipKB: '3.50',
            formGzipKB: formDisk?.gzipKB ?? null,
            themeCssGzipKB: coreThemeCssDisk ? coreThemeCssDisk.gzipKB : null,
        },
        primitives: {
            package: '@itharbors/ui-primitives',
            ownGzipKB: primitivesFullOwn.ownGzipKB,
            ownMinKB: primitivesFullOwn.ownMinKB,
            standaloneGzipKB: primitivesFullDisk ? primitivesFullDisk.gzipKB : null,
            budgetGzipKB: '10.00',
        },
        tree: {
            package: '@itharbors/ui-tree',
            ownGzipKB: treeOwn.ownGzipKB,
            ownMinKB: treeOwn.ownMinKB,
            standaloneGzipKB: treeDisk ? treeDisk.gzipKB : null,
            budgetGzipKB: '7.00',
        },
        graph: {
            package: '@itharbors/ui-graph',
            ownGzipKB: graphOwn.ownGzipKB,
            ownMinKB: graphOwn.ownMinKB,
            standaloneGzipKB: graphDisk ? graphDisk.gzipKB : null,
            budgetGzipKB: '16.50',
            presets: {
                'flow-chart': {
                    ownGzipKB: flowOwn.ownGzipKB,
                    standaloneGzipKB: flowDisk ? flowDisk.gzipKB : null,
                    budgetGzipKB: '17.50',
                },
                'class-diagram': {
                    ownGzipKB: classOwn.ownGzipKB,
                    standaloneGzipKB: classDisk ? classDisk.gzipKB : null,
                    budgetGzipKB: '18.00',
                },
            },
        },
        ...(themesEsmDisk
            ? {
                  themes: {
                      package: '@itharbors/ui-themes',
                      ownGzipKB: themesEsmDisk.gzipKB,
                      ownMinKB: themesEsmDisk.minKB,
                      skinsCssGzipKB: themesSkinsDisk ? themesSkinsDisk.gzipKB : null,
                      budgetGzipKB: '1.50',
                  },
              }
            : {}),
    };

    const elementSizeCache = new Map();
    for (const tagName of TAG_ORDER) {
        const meta = ELEMENT_TAXONOMY_META[tagName];
        const cacheKey = `${meta.bundleEntry}::${meta.peerMatch || ''}`;
        if (!elementSizeCache.has(cacheKey)) {
            const isPrim = meta.pkgFolder === 'primitives';
            const own = await measureOwnEntry(meta.bundleEntry, meta.peerMatch || null, isPrim);
            const disk = measureDiskFile(meta.bundleFile);
            elementSizeCache.set(cacheKey, {
                ownMinBytes: own.ownMinBytes,
                ownGzipBytes: own.ownGzipBytes,
                ownMinKB: own.ownMinKB,
                ownGzipKB: own.ownGzipKB,
                standaloneGzipKB: disk ? disk.gzipKB : null,
                budgetGzipKB: meta.budgetKB.toFixed(2),
            });
        }
    }

    // 4. Build unified element descriptors & CEM v2.1.0 declarations
    const elementsByTag = {};
    const modulesByPackage = {
        primitives: [],
        tree: [],
        graph: [],
    };

    // Group tree and graph elements into their single entry module while primitives have per-subpath modules
    const pkgModuleMap = {
        primitives: new Map(),
        tree: new Map(),
        graph: new Map(),
    };

    for (const tagName of TAG_ORDER) {
        const reg = registeredMap.get(tagName);
        const meta = ELEMENT_TAXONOMY_META[tagName];
        const { classDecl, className, defineFnName } = reg;

        const observedAttributes = extractObservedAttributes(classDecl);
        const observedSet = new Set(observedAttributes);
        const allAttrNames = [
            ...observedAttributes,
            ...(meta.implicitAttributes || []).filter((a) => !observedSet.has(a)),
        ];

        const templateStr = resolveTemplateStringFromGetter(classDecl, checker);
        const tplAnatomy = parseHtmlAnatomy(templateStr);
        const bodyScan = scanClassBodyAndHelpers(classDecl, userSourceFiles, checker);

        const allParts = Array.from(
            new Set([
                ...tplAnatomy.parts,
                ...bodyScan.dynamicParts,
                ...(tagName === 'v-graph-node' ? wildcardGraphParts : []),
            ]),
        );

        const booleanObservedStates = observedAttributes.filter((attrName) => {
            const am = meta.attrMeta && meta.attrMeta[attrName];
            return am && am.type === 'boolean' && attrName !== 'controls' && attrName !== 'flip' && attrName !== 'shift';
        });

        const allReflectedStates = Array.from(
            new Set([
                ...bodyScan.reflectedStates,
                ...booleanObservedStates,
                ...(meta.extraReflectedStates || []),
            ]),
        );

        const attributes = allAttrNames.map((attrName) => {
            const am = (meta.attrMeta && meta.attrMeta[attrName]) || {};
            const entry = {
                name: attrName,
                type: { text: am.values || am.type || 'string' },
            };
            if (am.default && am.default !== '—') entry.default = am.default;
            if (am.description) entry.description = am.description;
            if (!observedSet.has(attrName)) entry.observed = false;
            return entry;
        });

        const members = extractPublicMembers(classDecl, checker, observedSet);

        const cssParts = allParts.map((partName) => ({
            name: partName,
            description:
                (meta.partDescriptions && meta.partDescriptions[partName]) ||
                `Exposed Shadow DOM "${partName}" part`,
        }));

        const slots = tplAnatomy.slots.map((slotName) => ({
            name: slotName,
            description:
                (meta.slotDescriptions && meta.slotDescriptions[slotName]) ||
                (slotName ? `Named "${slotName}" slot` : 'Default content slot'),
        }));

        const events = bodyScan.events.map((ev) => {
            const evDesc =
                (meta.eventDescriptions && meta.eventDescriptions[ev.name]) ||
                `Dispatched "${ev.name}" interaction event`;
            return {
                name: ev.name,
                type: {
                    text: ev.isNativeEvent
                        ? ev.detailType
                        : `CustomEvent<${ev.detailType}>`,
                },
                description: evDesc,
                detailType: ev.detailType,
                detailShape: ev.detailShape,
                bubbles: ev.bubbles,
                cancelable: ev.cancelable,
                isNativeEvent: Boolean(ev.isNativeEvent),
            };
        });

        const cacheKey = `${meta.bundleEntry}::${meta.peerMatch || ''}`;
        const sizeInfo = elementSizeCache.get(cacheKey);

        const imports =
            meta.pkgFolder === 'primitives'
                ? {
                      subpath: `@itharbors/ui-primitives/${meta.shortId}`,
                      pure: `import { ${className}${defineFnName ? `, ${defineFnName}` : ''} } from '@itharbors/ui-primitives/pure'`,
                      package: '@itharbors/ui-primitives',
                  }
                : {
                      subpath: meta.package,
                      pure: null,
                      package: meta.package,
                  };

        const cemDeclaration = {
            kind: 'class',
            name: className,
            tagName,
            customElement: true,
            summary: meta.summary,
            description: meta.summary,
            superclass: {
                name: 'BaseElement',
                package: '@itharbors/ui-core',
            },
            attributes: attributes.map(({ observed: _obs, ...rest }) => rest),
            members,
            events: events.map(({ name, type, description }) => ({ name, type, description })),
            slots,
            cssParts,
            metadata: {
                package: meta.package,
                category: meta.category,
                focusModel: meta.focusModel,
                focusKey: meta.focusKey,
                imports,
                bundleSize: sizeInfo,
                observedAttributes,
                reflectedStates: allReflectedStates,
                exportparts: tplAnatomy.exportparts,
                eventContracts: events,
            },
        };

        const pkgModBucket = pkgModuleMap[meta.pkgFolder];
        if (!pkgModBucket.has(meta.modulePath)) {
            pkgModBucket.set(meta.modulePath, {
                kind: 'javascript-module',
                path: meta.modulePath,
                declarations: [],
                exports: [],
            });
        }
        const modObj = pkgModBucket.get(meta.modulePath);
        modObj.declarations.push(cemDeclaration);
        modObj.exports.push(
            {
                kind: 'js',
                name: className,
                declaration: { name: className, module: meta.modulePath },
            },
            {
                kind: 'custom-element-definition',
                name: tagName,
                declaration: { name: className, module: meta.modulePath },
            },
        );
        if (defineFnName && meta.pkgFolder === 'primitives') {
            modObj.exports.push({
                kind: 'js',
                name: defineFnName,
                declaration: { name: defineFnName, module: `source/${meta.shortId}/element.ts` },
            });
        }

        elementsByTag[tagName] = {
            id: meta.shortId,
            title: meta.title,
            tagName,
            className,
            defineFnName: defineFnName || null,
            package: meta.package,
            pkgFolder: meta.pkgFolder,
            modulePath: meta.modulePath,
            sourcePath: path.relative(ROOT_DIR, reg.sourceFile.fileName).replace(/\\/g, '/'),
            category: meta.category,
            focusModel: meta.focusModel,
            focusKey: meta.focusKey,
            summary: meta.summary,
            imports,
            bundleSize: sizeInfo,
            observedAttributes,
            attributes: allAttrNames.map((attrName) => {
                const am = (meta.attrMeta && meta.attrMeta[attrName]) || {};
                return {
                    name: attrName,
                    observed: observedSet.has(attrName),
                    tsType: am.type || 'string',
                    values: am.values || am.type || 'string',
                    default: am.default || '—',
                    description: am.description || '',
                };
            }),
            properties: members.filter((m) => m.kind === 'field'),
            methods: members.filter((m) => m.kind === 'method'),
            parts: cssParts,
            exportparts: tplAnatomy.exportparts,
            slots,
            reflectedStates: allReflectedStates,
            events,
        };
    }

    for (const pkgKey of Object.keys(pkgModuleMap)) {
        modulesByPackage[pkgKey] = Array.from(pkgModuleMap[pkgKey].values());
    }

    // 5. Assemble CEM v2.1.0 JSON manifests (subpackages + root aggregate)
    const buildPackageCEM = (pkgKey) => ({
        schemaVersion: '2.1.0',
        readme: 'README.md',
        modules: modulesByPackage[pkgKey],
    });

    const coreModuleForRootCEM = {
        kind: 'javascript-module',
        path: 'element/core/source/index.ts',
        summary: 'Zero-dependency Web Components micro-kernel BaseElement, ShadowCache, DataManager, and SSR-safe THEME_CSS design tokens.',
        declarations: [
            {
                kind: 'class',
                name: 'BaseElement',
                superclass: { name: 'HTMLElement' },
                description: 'Micro-kernel base custom element with ShadowCache adoptedStyleSheets pooling, frame-batched onRender, registerStyle, and reflectState.',
                cssProperties: designTokens.map((t) => ({
                    name: t.name,
                    default: t.light,
                    description: `Light: ${t.light} | Dark: ${t.dark}`,
                })),
            },
        ],
        exports: [
            { kind: 'js', name: 'BaseElement', declaration: { name: 'BaseElement', module: 'element/core/source/index.ts' } },
            { kind: 'js', name: 'DataManager', declaration: { name: 'DataManager', module: 'element/core/source/element.ts' } },
            { kind: 'js', name: 'registerElement', declaration: { name: 'registerElement', module: 'element/core/source/index.ts' } },
            { kind: 'js', name: 'setTheme', declaration: { name: 'setTheme', module: 'element/core/source/theme.ts' } },
            { kind: 'js', name: 'THEME_CSS', declaration: { name: 'THEME_CSS', module: 'element/core/source/theme.ts' } },
        ],
    };

    const rootModules = [
        coreModuleForRootCEM,
        ...['primitives', 'tree', 'graph'].flatMap((pkgKey) =>
            modulesByPackage[pkgKey].map((m) => {
                const prefixedPath = `element/${pkgKey}/${m.path}`;
                return {
                    ...m,
                    path: prefixedPath,
                    exports: m.exports.map((ex) => ({
                        ...ex,
                        declaration: {
                            ...ex.declaration,
                            module: `element/${pkgKey}/${ex.declaration.module}`,
                        },
                    })),
                };
            }),
        ),
    ];

    const rootCEM = {
        schemaVersion: '2.1.0',
        readme: 'README.md',
        packageSizes,
        designTokens,
        modules: rootModules,
    };

    const primitivesCEM = buildPackageCEM('primitives');
    const treeCEM = buildPackageCEM('tree');
    const graphCEM = buildPackageCEM('graph');

    // 6. Build & Validate Domain Composition Blueprints (blueprints.json)
    const blueprintsManifest = buildBlueprintsManifest(elementsByTag, packageSizes);

    // 7. Generate llms.txt (High Signal-to-Noise AI Coding Agent Reference)
    const llmsTxt = buildLlmsTxt(elementsByTag, designTokens, packageSizes, blueprintsManifest);

    // 8. Generate TypeScript HTMLElementTagNameMap & JSX IntrinsicElements .d.ts files
    const primitivesJsxDts = buildPackageJsxDts('primitives', 'UiPrimitives', elementsByTag);
    const treeJsxDts = buildPackageJsxDts('tree', 'UiTree', elementsByTag);
    const graphJsxDts = buildPackageJsxDts('graph', 'UiGraph', elementsByTag);
    const rootJsxDts = [
        '/* Auto-generated by scripts/cem.js — DO NOT EDIT MANUALLY */',
        '/// <reference path="./element/primitives/custom-elements-jsx.d.ts" />',
        '/// <reference path="./element/tree/custom-elements-jsx.d.ts" />',
        '/// <reference path="./element/graph/custom-elements-jsx.d.ts" />',
        'export {};',
        '',
    ].join('\n');

    // 9. Generate scripts/server/public/cem-data.js for Preview Site single-source linkage
    const previewCemDataJs = buildPreviewCemDataModule(elementsByTag, designTokens, packageSizes, blueprintsManifest);

    const rootCEMJson = JSON.stringify(rootCEM, null, 2) + '\n';
    const blueprintsJson = JSON.stringify(blueprintsManifest, null, 2) + '\n';

    if (writeFiles) {
        fs.writeFileSync(path.join(ELEMENT_DIR, 'primitives/custom-elements.json'), JSON.stringify(primitivesCEM, null, 2) + '\n');
        fs.writeFileSync(path.join(ELEMENT_DIR, 'tree/custom-elements.json'), JSON.stringify(treeCEM, null, 2) + '\n');
        fs.writeFileSync(path.join(ELEMENT_DIR, 'graph/custom-elements.json'), JSON.stringify(graphCEM, null, 2) + '\n');
        fs.writeFileSync(path.join(ROOT_DIR, 'custom-elements.json'), rootCEMJson);
        fs.writeFileSync(path.join(ROOT_DIR, 'blueprints.json'), blueprintsJson);

        fs.writeFileSync(path.join(ROOT_DIR, 'llms.txt'), llmsTxt);

        // Synchronize self-contained contract snapshots into @itharbors/ui-cli (element/cli/data/)
        const cliDataDir = path.join(ELEMENT_DIR, 'cli/data');
        if (fs.existsSync(path.join(ELEMENT_DIR, 'cli')) || fs.existsSync(cliDataDir)) {
            fs.mkdirSync(cliDataDir, { recursive: true });
            fs.writeFileSync(path.join(cliDataDir, 'custom-elements.json'), rootCEMJson);
            fs.writeFileSync(path.join(cliDataDir, 'blueprints.json'), blueprintsJson);
            fs.writeFileSync(path.join(cliDataDir, 'llms.txt'), llmsTxt);
        }

        fs.writeFileSync(path.join(ELEMENT_DIR, 'primitives/custom-elements-jsx.d.ts'), primitivesJsxDts);
        fs.writeFileSync(path.join(ELEMENT_DIR, 'tree/custom-elements-jsx.d.ts'), treeJsxDts);
        fs.writeFileSync(path.join(ELEMENT_DIR, 'graph/custom-elements-jsx.d.ts'), graphJsxDts);
        fs.writeFileSync(path.join(ROOT_DIR, 'custom-elements-jsx.d.ts'), rootJsxDts);

        // Link generated JSX & HTMLElementTagNameMap declarations into built dist/index.d.ts if present
        for (const pkgKey of ['primitives', 'tree', 'graph']) {
            const distDts = path.join(ELEMENT_DIR, pkgKey, 'dist/index.d.ts');
            if (fs.existsSync(distDts)) {
                const refLine = '/// <reference path="../custom-elements-jsx.d.ts" />';
                const cur = fs.readFileSync(distDts, 'utf8');
                if (!cur.includes(refLine)) {
                    fs.writeFileSync(distDts, `${refLine}\n${cur}`);
                }
            }
        }

        fs.writeFileSync(path.join(ROOT_DIR, 'scripts/server/public/cem-data.js'), previewCemDataJs);
        console.log(
            `[cem] Generated CEM v2.1.0 (15 elements, ${designTokens.length} --ui-* tokens, ${blueprintsManifest.blueprints.length} blueprints), llms.txt, JSX .d.ts, preview cem-data.js & CLI snapshots`,
        );
    }

    return {
        rootCEM,
        primitivesCEM,
        treeCEM,
        graphCEM,
        elementsByTag,
        designTokens,
        packageSizes,
        blueprintsManifest,
        llmsTxt,
        primitivesJsxDts,
        treeJsxDts,
        graphJsxDts,
        rootJsxDts,
    };
}

function kebabToPascal(str) {
    return str
        .split('-')
        .filter(Boolean)
        .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
        .join('');
}

function mapAttrToTsType(attr) {
    const v = attr.values;
    if (attr.tsType === 'boolean' || v === 'true | false') {
        return "boolean | 'true' | 'false' | ''";
    }
    if (attr.tsType === 'number') {
        return 'number | string';
    }
    if (attr.tsType === 'number | null') {
        return 'number | string | null';
    }
    if (v && v.includes('|') && v.includes("'")) {
        return `${v} | (string & {})`;
    }
    return 'string';
}

function buildPackageJsxDts(pkgFolder, prefix, elementsByTag) {
    const pkgTags = TAG_ORDER.filter((t) => elementsByTag[t].pkgFolder === pkgFolder);
    const lines = [
        '/* Auto-generated by scripts/cem.js from TypeScript AST — DO NOT EDIT MANUALLY */',
    ];

    // Import public element & detail types from ./dist/index
    const importTypes = new Set();
    for (const tag of pkgTags) {
        const el = elementsByTag[tag];
        importTypes.add(el.className);
        for (const ev of el.events) {
            if (ev.detailType && ev.detailType !== 'any' && ev.detailType !== 'MouseEvent' && /^[A-Z][A-Za-z0-9_]*$/.test(ev.detailType)) {
                importTypes.add(ev.detailType);
            }
        }
    }

    if (pkgFolder === 'primitives') {
        importTypes.add('SelectOption');
        importTypes.add('RectLike');
    }

    lines.push(`import type { ${Array.from(importTypes).sort().join(', ')} } from './dist/index';`);
    lines.push('');
    lines.push(`export interface ${prefix}BaseHTMLAttributes<E extends HTMLElement> {`);
    lines.push('    id?: string;');
    lines.push('    class?: string;');
    lines.push('    className?: string;');
    lines.push('    style?: string | Record<string, string | number | undefined>;');
    lines.push('    slot?: string;');
    lines.push('    part?: string;');
    lines.push('    exportparts?: string;');
    lines.push('    title?: string;');
    lines.push('    role?: string;');
    lines.push('    tabIndex?: number;');
    lines.push('    tabindex?: number | string;');
    lines.push('    hidden?: boolean;');
    lines.push('    draggable?: boolean | "true" | "false";');
    lines.push('    children?: any;');
    lines.push('    key?: string | number | bigint;');
    lines.push('    ref?: ((instance: E | null) => void) | { current: E | null } | null;');
    lines.push('    onClick?: (event: MouseEvent) => void;');
    lines.push('    onclick?: (event: MouseEvent) => void;');
    lines.push('    onkeydown?: (event: KeyboardEvent & { currentTarget: E }) => void;');
    lines.push('    onkeyup?: (event: KeyboardEvent & { currentTarget: E }) => void;');
    lines.push('    onKeyDown?: (event: KeyboardEvent) => void;');
    const delegated = ['ContextMenu', 'PointerDown', 'PointerMove', 'PointerUp', 'PointerCancel',
        'PointerEnter', 'PointerLeave', 'PointerOver', 'PointerOut', 'GotPointerCapture', 'LostPointerCapture'];
    for (const name of delegated) {
        const event = name === 'ContextMenu' ? 'MouseEvent' : 'PointerEvent';
        lines.push(`    on${name}?: (event: ${event}) => void;`);
        if (!['PointerEnter', 'PointerLeave'].includes(name))
            lines.push(`    on${name}Capture?: (event: ${event}) => void;`);
    }
    lines.push('    onFocus?: (event: FocusEvent) => void;');
    lines.push('    onBlur?: (event: FocusEvent) => void;');
    lines.push('    [attr: `data-${string}`]: any;');
    lines.push('    [attr: `aria-${string}`]: any;');
    lines.push('}');
    lines.push('');

    const jsxEntries = [];
    for (const tag of pkgTags) {
        const el = elementsByTag[tag];
        const propsInterfaceName = `${el.className}JSXProps`;
        lines.push(`export interface ${propsInterfaceName} extends Omit<${prefix}BaseHTMLAttributes<${el.className}>, ${
            el.attributes.some((a) => a.name === 'title') ? "'title'" : 'never'
        }> {`);

        const emittedKeys = new Set();

        for (const attr of el.attributes) {
            const key = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(attr.name) ? attr.name : `'${attr.name}'`;
            emittedKeys.add(attr.name);
            if (attr.description) lines.push(`    /** ${attr.description} */`);
            lines.push(`    ${key}?: ${mapAttrToTsType(attr)};`);
        }

        for (const prop of el.properties) {
            if (prop.readonly || emittedKeys.has(prop.name)) continue;
            emittedKeys.add(prop.name);
            if (prop.description) lines.push(`    /** ${prop.description} */`);
            lines.push(`    ${prop.name}?: ${prop.type.text};`);
        }

        for (const ev of el.events) {
            if (ev.isNativeEvent) continue;
            const detailT =
                ev.detailType && ev.detailType !== 'any' && /^[A-Z][A-Za-z0-9_]*$/.test(ev.detailType)
                    ? ev.detailType
                    : ev.detailShape && ev.detailShape !== '{}'
                      ? ev.detailShape
                      : 'Record<string, never>';
            const evType = `CustomEvent<${detailT}>`;
            const lowerHandler = `on${ev.name}`;
            const react19Handler = `on${kebabToPascal(ev.name)}`;
            const lowerKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(lowerHandler) ? lowerHandler : `'${lowerHandler}'`;
            if (!emittedKeys.has(lowerHandler)) {
                emittedKeys.add(lowerHandler);
                lines.push(`    ${lowerKey}?: (event: ${evType}) => void;`);
            }
            if (!emittedKeys.has(react19Handler)) {
                emittedKeys.add(react19Handler);
                if (ev.name !== 'input' && ev.name !== 'change') {
                    lines.push(`    /** @deprecated React does not bind this spelling. Use ${lowerHandler}. */`);
                }
                lines.push(`    ${react19Handler}?: (event: ${evType}) => void;`);
            }
        }

        lines.push('}');
        lines.push('');
        jsxEntries.push({ tag, className: el.className, propsInterfaceName });
    }

    // No React import is needed for global JSX or projects without @types/react.
    lines.push(`type ReactEvent<E, T> = Pick<Event, 'type' | 'bubbles' | 'cancelable' | 'defaultPrevented' |
    'eventPhase' | 'preventDefault' | 'stopPropagation' | 'timeStamp' | 'isTrusted'> & {
    currentTarget: E;
    target: EventTarget;
    nativeEvent: T;
    isDefaultPrevented(): boolean;
    isPropagationStopped(): boolean;
    persist(): void;
};

type ReactMouse<E, T> = ReactEvent<E, T> & Pick<MouseEvent, 'altKey' | 'button' | 'buttons' | 'clientX' |
    'clientY' | 'ctrlKey' | 'detail' | 'getModifierState' | 'metaKey' | 'movementX' | 'movementY' |
    'pageX' | 'pageY' | 'relatedTarget' | 'screenX' | 'screenY' | 'shiftKey'> & {
    view: Window & { styleMedia: StyleMedia };
};

type ReactPointer<E> = ReactMouse<E, PointerEvent> & Pick<PointerEvent, 'pointerId' | 'pressure' |
    'tangentialPressure' | 'tiltX' | 'tiltY' | 'twist' | 'width' | 'height' | 'isPrimary'> & {
    pointerType: 'mouse' | 'pen' | 'touch';
};

type ReactProps<P, E> = {
    [K in keyof P]: K extends 'onInput' | 'onChange'
        ? NonNullable<P[K]> extends (event: infer T) => void ? (event: ReactEvent<E, T>) => void : never
        : K extends 'onContextMenu' | 'onContextMenuCapture' ? (event: ReactMouse<E, MouseEvent>) => void
        : K extends \`onPointer\${string}\` | \`onGotPointerCapture\${string}\` | \`onLostPointerCapture\${string}\` ? (event: ReactPointer<E>) => void
        : P[K];
};`);
    lines.push('');
    lines.push('declare global {');
    lines.push('    interface HTMLElementTagNameMap {');
    for (const item of jsxEntries) {
        lines.push(`        '${item.tag}': ${item.className};`);
    }
    lines.push('    }');
    lines.push('    namespace JSX {');
    lines.push('        interface IntrinsicElements {');
    for (const item of jsxEntries) {
        lines.push(`            '${item.tag}': ${item.propsInterfaceName};`);
    }
    lines.push('        }');
    lines.push('    }');
    lines.push('    namespace React {');
    lines.push('        namespace JSX {');
    lines.push('            interface IntrinsicElements {');
    for (const item of jsxEntries) {
        const props = `ReactProps<${item.propsInterfaceName}, ${item.className}>`;
        lines.push(`                '${item.tag}': ${props};`);
    }
    lines.push('            }');
    lines.push('        }');
    lines.push('    }');
    lines.push('}');
    lines.push('');

    return lines.join('\n');
}

function buildBlueprintsManifest(elementsByTag, packageSizes) {
    const validTags = new Set(TAG_ORDER);
    const rawBlueprints = getBlueprintsSource();
    const seenIds = new Set();

    const blueprints = rawBlueprints.map((bp) => {
        if (!bp.id || seenIds.has(bp.id)) {
            throw new Error(`Invalid or duplicate blueprint id: "${bp.id}"`);
        }
        seenIds.add(bp.id);

        for (const tag of bp.elements || []) {
            if (!validTags.has(tag)) {
                throw new Error(`Blueprint "${bp.id}" references unregistered custom element "<${tag}>"`);
            }
        }

        // Also scan HTML/JS template code for any <v-*> tag occurrences to prevent fictional elements
        const codeTagMatches = bp.code ? Array.from(bp.code.matchAll(/<(v-[a-z][a-z0-9-]*)\b/g)).map((m) => m[1]) : [];
        for (const tag of codeTagMatches) {
            if (tag === 'v-tag') continue;
            if (!validTags.has(tag)) {
                throw new Error(`Blueprint "${bp.id}" code template uses fictional tag "<${tag}>"`);
            }
        }

        // Estimate combined net Gzip footprint of core + distinct engine/primitive bundles used
        let gzipSum = parseFloat(packageSizes.core.ownGzipKB || '3.49');
        if (bp.elements.some(tag => ['v-button', 'v-input', 'v-number', 'v-checkbox', 'v-switch', 'v-select'].includes(tag)))
            gzipSum += Number(packageSizes.core.formGzipKB);
        const countedBundles = new Set();
        for (const tag of bp.elements) {
            const el = elementsByTag[tag];
            if (!el) continue;
            const bKey = el.pkgFolder === 'primitives' ? `prim:${el.id}` : el.pkgFolder;
            if (!countedBundles.has(bKey)) {
                countedBundles.add(bKey);
                gzipSum += parseFloat(el.bundleSize.ownGzipKB || '0');
                if (tag === 'v-select' && !countedBundles.has('prim:popup')) {
                    countedBundles.add('prim:popup');
                    gzipSum += parseFloat(elementsByTag['v-popup'].bundleSize.ownGzipKB || '0');
                }
            }
        }

        return {
            ...bp,
            estimatedGzipKB: gzipSum.toFixed(2),
        };
    });

    return {
        schemaVersion: '1.0.0',
        package: '@itharbors/ui',
        totalBlueprints: blueprints.length,
        blueprints,
    };
}

function buildLlmsTxt(elementsByTag, designTokens, packageSizes, blueprintsManifest) {
    const lines = [
        '# @itharbors/ui — Machine-Readable Web Components Contract (llms.txt)',
        '',
        '> Zero-dependency, framework-agnostic, Skeleton-first ("Frame for UI, Skin by Consumer") native Web Components (`<v-*>`) UI primitives, pluggable pure-CSS themes, 100k-node virtualized tree (`<v-tree>`), and 3-layer hybrid Canvas/SVG/Shadow-DOM node graph (`<v-graph>`).',
        '> Generated automatically from TypeScript AST & built bundles via `scripts/cem.js` (Custom Elements Manifest v2.1.0 & `blueprints.json` companion).',
        '',
        '## 1. Packages & Measured Gzip Footprint',
        '',
        `- \`@itharbors/ui-core\`: \`${packageSizes.core.ownGzipKB} KB gzip\` (budget <= ${packageSizes.core.budgetGzipKB} KB) — BaseElement, ShadowCache, DataManager, registerStyle, reflectState, setTheme, plus static \`@itharbors/ui-core/theme.css\` (SSR zero-FOUC). Optional \`@itharbors/ui-core/form\` adds \`${packageSizes.core.formGzipKB} KB gzip\` for form controls.`,
        `- \`@itharbors/ui-primitives\`: \`${packageSizes.primitives.ownGzipKB} KB gzip\` all 10 primitives (budget <= ${packageSizes.primitives.budgetGzipKB} KB) — Subpath auto-register (\`@itharbors/ui-primitives/<name>\`) & 100% tree-shakeable pure classes (\`@itharbors/ui-primitives/pure\`).`,
        `- \`@itharbors/ui-tree\`: \`${packageSizes.tree.ownGzipKB} KB gzip\` (budget <= ${packageSizes.tree.budgetGzipKB} KB) — \`<v-tree>\`, \`<v-tree-item>\` virtualized tree view.`,
        `- \`@itharbors/ui-graph\`: \`${packageSizes.graph.ownGzipKB} KB gzip\` (budget <= ${packageSizes.graph.budgetGzipKB} KB) — \`<v-graph>\`, \`<v-graph-node>\`, \`<v-graph-node-param>\`, plus \`flow-chart\` (\`${packageSizes.graph.presets['flow-chart'].ownGzipKB} KB\`) & \`class-diagram\` (\`${packageSizes.graph.presets['class-diagram'].ownGzipKB} KB\`) presets.`,
        `- \`@itharbors/ui-themes\`:${packageSizes.themes ? ` \`${packageSizes.themes.ownGzipKB} KB gzip\` helper ESM (budget <= ${packageSizes.themes.budgetGzipKB} KB) —` : ''} Pluggable pure-CSS \`@layer\` skins (\`modern.css\`, \`cyber.css\`, \`ide.css\`, and dynamic switcher \`skins.css\`).`,
        '- `@itharbors/ui-cli` (`itharbors-ui`): Zero-dependency Agent-Ready CLI (`search`, `component`, `tokens`, `themes`, `blueprint`, `build`, `init`, `manifest`) & local `stdio` MCP Server (`itharbors-ui mcp`).',
        '',
        '## 2. Critical AI & Consumer Guardrails',
        '',
        'Prefer native semantics, existing elements, CSS and blueprints. Import bindPopup, bindSplit, bindTextarea and bindDialog from @itharbors/ui-primitives/behaviors/{popup,split,textarea,dialog} respectively. Share bindRovingFocus and bindToggle via @itharbors/ui-primitives/behaviors/controls for toolbars and tabs. Dispose bindings before unmounting. Add tags only for independent semantics or lifecycles that composition cannot support.',
        '',
        '1. **NEVER pierce Shadow DOM**: Selectors like `v-button div`, `v-input input`, or `/deep/` fail 100%. Use the **4-Layer Open Styling Contract**:',
        '   - **Layer 1 (`--ui-*` CSS Tokens)**: Override tokens on `:root`, `[data-ui-theme="dark"]`, or container/host elements; toggle dark mode via `setTheme("light" | "dark")` or pre-load `@itharbors/ui-core/theme.css`.',
        '   - **Layer 2 (`::part()` + `exportparts` + Host Reflected States)**: Style exposed parts (`v-button::part(base)`, `v-input[focused]::part(base)`, `v-select[open]::part(trigger)`, `v-switch[checked]::part(track)`). Or drop in `@itharbors/ui-themes/ide.css` (`modern.css` / `cyber.css`) or `@itharbors/ui-themes/skins.css` with `data-ui-skin="modern|cyber|ide"`.',
        '   - **Layer 3 (`<slot>` & Declarative Templates)**: Project `slot="prefix|suffix|header|footer|anchor"`, `<v-select>` `<option>` children, `<v-tree>` `<v-tree-item>` template + `registerUpdateItem`, or `<v-graph>` `registerNode` / `registerLine`.',
        '   - **Layer 4 (`registerStyle` / `registerClassStyle`)**: Call `$el.registerStyle(cssText)` or `ElementClass.registerClassStyle(cssText)` to append a `CSSStyleSheet` to `shadowRoot.adoptedStyleSheets`.',
        '2. **Dual-Channel Attributes vs JS Properties**:',
        '   - Pass scalar strings/booleans via HTML Attributes (`variant="solid"`, `color="primary"`, `disabled`, `clearable`, `selection-mode="multiple"`, `auto-delete`). NEVER `JSON.stringify` arrays/objects into HTML Attributes.',
        '   - Pass structured data & controlled values via JS Properties / Methods: `$input.value`, `$number.value`, `$select.options = [...]`, `$popup.anchorElement = el`, `$tree.setTreeData(items)`, `$graph.importGraph(data)` / `$graph.addNode(node)` / `$graph.addLine(line)`.',
        '3. **Event Payloads, Silent Programmatic Updates & `<v-graph>` Non-Bubbling Host Isolation**:',
        '   - Read payloads from `event.detail` (e.g. `e.detail.value`, `e.detail.checked`, `e.detail.selectedIds`). Programmatic property/method writes NEVER misfire user `change` / `selection-changed` events.',
        '   - In React 19 use exact names (oninput, onchange, onclear, onopen-changed). React wraps onInput/onChange, so read event.nativeEvent.detail there. Do not bind both forms to one action.',
        '   - **All `<v-graph>` events have `bubbles: false`** and are dispatched directly on the `<v-graph>` host element. Bind listeners directly with `$graph.addEventListener(...)`, never via ancestor delegation.',
        '   - **Controlled Intent Events**: `<v-graph>` `node-connected` requires calling `$graph.addLine(e.detail.line)` to commit; `<v-tree draggable-items>` `item-drop` requires reordering data and calling `$tree.setTreeData(nextTree)`.',
        '4. **TypeScript & React 19 JSX Types**:',
        '   - `HTMLElementTagNameMap` and `JSX.IntrinsicElements` / `React.JSX.IntrinsicElements` are built into `@itharbors/ui-{primitives,tree,graph}` (`./jsx` or root `custom-elements-jsx.d.ts`).',
        '',
        '## 3. Design Tokens (`--ui-*` from `@itharbors/ui-core`)',
        '',
        '| CSS Custom Property | Light Default | Dark (`[data-ui-theme="dark"]`) |',
        '| :--- | :--- | :--- |',
    ];

    for (const t of designTokens) {
        lines.push(`| \`${t.name}\` | \`${t.light}\` | \`${t.dark}\` |`);
    }

    lines.push('');
    lines.push('## 4. Custom Elements Reference (All 15 `<v-*>` Elements)');
    lines.push('');

    for (const tag of TAG_ORDER) {
        const el = elementsByTag[tag];
        lines.push(`### \`<${el.tagName}>\` (\`${el.className}\`)`);
        lines.push(`- **Package**: \`${el.package}\` | **Category**: ${el.category} | **Focus Model**: \`${el.focusModel}\` | **Net Gzip**: \`${el.bundleSize.ownGzipKB} KB\``);
        lines.push(
            `- **Import**: \`import '${el.imports.subpath}';\`${
                el.imports.pure ? ` (Pure tree-shakeable: \`${el.imports.pure};\`)` : ''
            }`,
        );
        lines.push(`- **Summary**: ${el.summary}`);

        if (el.attributes.length > 0) {
            const attrList = el.attributes
                .map((a) => `\`${a.name}\` (${a.values}${a.default && a.default !== '—' ? ` = ${a.default}` : ''})`)
                .join(', ');
            lines.push(`- **Attributes**: ${attrList}`);
        } else {
            lines.push('- **Attributes**: *(none — data driven via parent engine / DataManager)*');
        }

        if (el.properties.length > 0) {
            const propList = el.properties
                .map((p) => `\`${p.name}: ${p.type.text}\`${p.readonly ? ' (readonly)' : ''}`)
                .join(', ');
            lines.push(`- **JS Properties**: ${propList}`);
        }

        const ownMethods = el.methods.filter((m) => !m.inheritedFrom);
        if (ownMethods.length > 0) {
            const mList = ownMethods
                .map((m) => {
                    const params = (m.parameters || [])
                        .map((p) => `${p.rest ? '...' : ''}${p.name}${p.optional ? '?' : ''}: ${p.type.text}`)
                        .join(', ');
                    return `\`${m.name}(${params}): ${m.return.type.text}\``;
                })
                .join(', ');
            lines.push(`- **Methods**: ${mList}`);
        }

        if (el.parts.length > 0) {
            const pList = el.parts
                .map((p) => (el.exportparts.includes(p.name) ? `\`${p.name}\` (exportparts)` : `\`${p.name}\``))
                .join(', ');
            lines.push(`- **CSS \`::part()\`**: ${pList}`);
        }

        if (el.slots.length > 0) {
            const sList = el.slots.map((s) => (s.name ? `\`${s.name}\`` : '`(default)`')).join(', ');
            lines.push(`- **Slots**: ${sList}`);
        }

        if (el.reflectedStates.length > 0) {
            lines.push(`- **Reflected Host States**: ${el.reflectedStates.map((s) => `\`[${s}]\``).join(', ')}`);
        }

        if (el.events.length > 0) {
            const evList = el.events
                .map((ev) => {
                    const flags = !ev.bubbles ? `, bubbles: false${ev.cancelable ? ', cancelable: true' : ''}` : '';
                    return `\`${ev.name}\` -> \`${ev.detailShape}\`${flags ? ` (${flags.slice(2)})` : ''}`;
                })
                .join('; ');
            lines.push(`- **Events**: ${evList}`);
        }

        lines.push('');
    }

    if (blueprintsManifest && Array.isArray(blueprintsManifest.blueprints)) {
        lines.push('## 5. UI Composition Blueprints (`blueprints.json`)');
        lines.push('');
        lines.push('> Query full runnable HTML+ESM templates via `npx @itharbors/ui-cli blueprint <id>`, `npx @itharbors/ui-cli build "<intent>"`, MCP tool `ui_get_blueprint` / `ui_compose_kit`, or HTTP `/blueprints.json`.');
        lines.push('');
        lines.push('Combine Composition IDs in order, including repeats, with `itharbors-ui blueprint tab-panels textarea-field --layout grid --density compact --json` or ui_get_blueprint with additionalIds. Layout accepts stack or grid.');
        lines.push('');
        for (const bp of blueprintsManifest.blueprints) {
            lines.push(`### \`${bp.id}\` — ${bp.title} (${bp.titleZh})`);
            lines.push(`- **Recommended Skin**: \`${bp.recommendedSkin}\` | **Combined Net Gzip**: \`~${bp.estimatedGzipKB} KB\` | **Packages**: ${bp.packages.map((p) => `\`${p}\``).join(', ')}`);
            lines.push(`- **Elements**: ${bp.elements.map((e) => `\`<${e}>\``).join(', ')}`);
            if (bp.densities) lines.push(`- **Layout**: @itharbors/ui-themes/layout.css (.ui-row, .ui-stack, .ui-grid). CLI --density ${bp.densities.join('|')} or MCP density.`);
            lines.push(`- **Summary**: ${bp.summary}`);
            lines.push(`- **Key Guardrails**: ${bp.guardrails.join(' ')}`);
            lines.push('');
        }
    }

    return lines.join('\n');
}

function buildPreviewCemDataModule(elementsByTag, designTokens, packageSizes, blueprintsManifest) {
    const elementsById = {};
    for (const tag of TAG_ORDER) {
        const el = elementsByTag[tag];
        elementsById[el.id] = el;
    }

    const blueprintsList = blueprintsManifest ? blueprintsManifest.blueprints : [];

    return [
        "'use strict';",
        '',
        '// Auto-generated by scripts/cem.js from TypeScript AST & built bundles — DO NOT EDIT MANUALLY',
        "export const CEM_SCHEMA_VERSION = '2.1.0';",
        '',
        `export const CEM_PACKAGE_SIZES = ${JSON.stringify(packageSizes, null, 4)};`,
        '',
        `export const CEM_TOKENS = ${JSON.stringify(designTokens, null, 4)};`,
        '',
        `export const CEM_ELEMENTS_BY_TAG = ${JSON.stringify(elementsByTag, null, 4)};`,
        '',
        `export const CEM_ELEMENTS = ${JSON.stringify(elementsById, null, 4)};`,
        '',
        esbuild.transformSync(fs.readFileSync(path.join(ELEMENT_DIR, 'cli/source/assemble.ts'), 'utf8'), {
            loader: 'ts', format: 'esm', target: 'es2022',
        }).code,
        `export const CEM_BLUEPRINTS = ${JSON.stringify(blueprintsList, null, 4)};`,
        '',
    ].join('\n');
}

module.exports = {
    generateCEM,
    ELEMENT_TAXONOMY_META,
    TAG_ORDER,
};

if (require.main === module) {
    generateCEM({ write: true }).catch((err) => {
        console.error(err.stack || err.message || err);
        process.exit(1);
    });
}
