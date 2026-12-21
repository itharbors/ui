'use strict';

export const NAV_GROUPS = [
    {
        label: 'FOUNDATIONS',
        items: [
            { route: '/overview', title: 'Overview & Taxonomy', tag: '', keywords: 'overview taxonomy nodes elements focus 规范 分类 焦点' },
            { route: '/styling', title: 'Styling & Tokens', tag: '', keywords: 'styling tokens css part theme 样式 令牌 换肤' },
        ],
    },
    {
        label: 'DISPLAY',
        items: [
            { id: 'text', route: '/elements/text', title: 'Text', tag: 'v-text', keywords: 'text typography code truncate 文本 排版' },
        ],
    },
    {
        label: 'LAYOUT',
        items: [
            { id: 'panel', route: '/elements/panel', title: 'Panel', tag: 'v-panel', keywords: 'panel box container card header footer 面板 容器' },
            { id: 'divider', route: '/elements/divider', title: 'Divider', tag: 'v-divider', keywords: 'divider separator line dashed 分割线' },
        ],
    },
    {
        label: 'ACTION',
        items: [
            { id: 'button', route: '/elements/button', title: 'Button', tag: 'v-button', keywords: 'button action submit loading 按钮' },
        ],
    },
    {
        label: 'FORMS',
        items: [
            { id: 'input', route: '/elements/input', title: 'Input', tag: 'v-input', keywords: 'input text field clearable 输入框' },
            { id: 'number', route: '/elements/number', title: 'Number', tag: 'v-number', keywords: 'number scrub step spinbutton 数值 拖拽' },
            { id: 'checkbox', route: '/elements/checkbox', title: 'Checkbox', tag: 'v-checkbox', keywords: 'checkbox indeterminate check 复选框 半选' },
            { id: 'switch', route: '/elements/switch', title: 'Switch', tag: 'v-switch', keywords: 'switch toggle boolean 开关' },
            { id: 'select', route: '/elements/select', title: 'Select', tag: 'v-select', keywords: 'select dropdown combobox listbox 下拉选择' },
        ],
    },
    {
        label: 'OVERLAYS',
        items: [
            { id: 'popup', route: '/elements/popup', title: 'Popup', tag: 'v-popup', keywords: 'popup popover top-layer flip shift 浮层' },
        ],
    },
    {
        label: 'ENGINES',
        items: [
            { id: 'tree', route: '/elements/tree', title: 'Tree', tag: 'v-tree', keywords: 'tree virtual scroll outline dnd 树 大纲' },
            { id: 'graph', route: '/elements/graph', title: 'Graph', tag: 'v-graph', keywords: 'graph node canvas flow uml 画布 流程图 类图' },
        ],
    },
];

export const ELEMENTS = {
    text: {
        id: 'text',
        name: 'Text',
        tag: '<v-text>',
        category: 'Display',
        focusModel: 'Non-Focusable',
        focusKey: 'none',
        gzip: '0.60 KB gzip',
        importPath: "import '@itharbors/ui-primitives/text'",
        description: 'Semantic typography skeleton mapping --ui-color-* palettes, scale sizes, font weights, monospace code framing, and single-line truncation.',
        attrs: [
            ['type', 'string', 'default | secondary | primary | success | warn | danger', "'default'", 'Semantic text color token'],
            ['size', 'string', 'sm | md | lg', "'md'", 'Font size step derived from --ui-font-size'],
            ['weight', 'string', 'normal | medium | bold', "'normal'", 'Font weight mapping'],
            ['code', 'boolean', 'true | false', 'false', 'Renders inline monospace code chip'],
            ['truncate', 'boolean', 'true | false', 'false', 'Single-line ellipsis overflow guard'],
            ['disabled', 'boolean', 'true | false', 'false', 'Visual dim only (no interaction block)'],
        ],
        parts: [
            ['base', 'CSS Part', '<span>', '—', 'Inner text container element'],
            ['default slot', 'Slot', '—', '—', 'Rendered inline text or child nodes'],
        ],
        events: [
            ['[disabled]', 'Reflected Attr', 'boolean', '—', 'Mirrored when disabled attribute is present'],
        ],
    },
    panel: {
        id: 'panel',
        name: 'Panel',
        tag: '<v-panel>',
        category: 'Layout',
        focusModel: 'Non-Focusable',
        focusKey: 'none',
        gzip: '0.78 KB gzip',
        importPath: "import '@itharbors/ui-primitives/panel'",
        description: 'Three-section header/body/footer container box with auto-collapsing optional slots and padding="none" bare box mode.',
        attrs: [
            ['title', 'string', 'string', "''", 'Quick header text (overridden by header slot)'],
            ['bordered', 'boolean', 'true | false', 'false', 'Draws 1px solid var(--ui-color-border) frame'],
            ['padding', 'string', 'none | sm | md | lg', "'md'", 'Controls body inner spacing'],
        ],
        parts: [
            ['base', 'CSS Part', '<div>', '—', 'Outer flex column box'],
            ['header', 'CSS Part', '<header>', '—', 'Auto-hidden when title and header slot are empty'],
            ['body', 'CSS Part', '<section>', '—', 'Main content slot area'],
            ['footer', 'CSS Part', '<footer>', '—', 'Auto-hidden when footer slot is empty'],
            ['header / footer', 'Slots', '—', '—', 'Optional named slots plus default body slot'],
        ],
        events: [
            ['—', 'Behavior', 'Non-Focusable', '—', 'Passive layout container; emits no interaction events'],
        ],
    },
    divider: {
        id: 'divider',
        name: 'Divider',
        tag: '<v-divider>',
        category: 'Layout',
        focusModel: 'Non-Focusable',
        focusKey: 'none',
        gzip: '0.69 KB gzip',
        importPath: "import '@itharbors/ui-primitives/divider'",
        description: 'Accessible separator skeleton supporting horizontal or vertical orientation, dashed wireframe lines, and embedded labels.',
        attrs: [
            ['orientation', 'string', 'horizontal | vertical', "'horizontal'", 'Updates layout direction and aria-orientation'],
            ['dashed', 'boolean', 'true | false', 'false', 'Switches border stroke style to dashed'],
        ],
        parts: [
            ['base', 'CSS Part', '<div>', '—', 'Flex separator root'],
            ['line-start', 'CSS Part', '<i>', '—', 'Leading line segment'],
            ['label', 'CSS Part', '<b>', '—', 'Embedded label (hidden when slot is empty)'],
            ['line-end', 'CSS Part', '<i>', '—', 'Trailing line segment'],
            ['default slot', 'Slot', '—', '—', 'Optional centered label text'],
        ],
        events: [
            ['[empty]', 'Reflected Attr', 'boolean', 'true', 'Set automatically when default slot has no content'],
            ['role="separator"', 'ARIA', '—', 'separator', 'Synced with aria-orientation attribute'],
        ],
    },
    button: {
        id: 'button',
        name: 'Button',
        tag: '<v-button>',
        category: 'Action',
        focusModel: 'Host-Focusable',
        focusKey: 'host',
        gzip: '1.43 KB gzip',
        importPath: "import '@itharbors/ui-primitives/button'",
        description: 'Interactive action trigger skeleton supporting keyboard activation (Enter/Space), loading guard, and native form submit/reset.',
        attrs: [
            ['variant', 'string', 'hollow | solid | ghost', "'hollow'", 'Visual style variant'],
            ['color', 'string', 'default | primary | success | warn | danger', "'default'", 'Semantic theme palette color'],
            ['size', 'string', 'sm | md | lg', "'md'", 'Height and padding scale'],
            ['disabled', 'boolean', 'true | false', 'false', 'Removes from Tab flow and blocks activation'],
            ['loading', 'boolean', 'true | false', 'false', 'Shows spinner, sets aria-busy, blocks click'],
            ['type', 'string', 'button | submit | reset', "'button'", 'Drives ancestor <form> submit/reset'],
        ],
        parts: [
            ['base', 'CSS Part', '<div>', '—', 'Primary button surface element for styling'],
            ['spinner', 'CSS Part', '<i>', '—', 'Loading indicator ring'],
            ['prefix / suffix', 'CSS Part + Slot', '<span>', '—', 'Leading and trailing icon containers'],
            ['label', 'CSS Part', '<span>', '—', 'Default slot label wrapper'],
        ],
        events: [
            ['click', 'Event', 'MouseEvent', '—', 'Guarded against disabled and loading states'],
            ['[focused]', 'Reflected Attr', 'boolean', 'false', 'Mirrored while host receives keyboard focus'],
            ['[active]', 'Reflected Attr', 'boolean', 'false', 'Mirrored during pointer press or Enter/Space hold'],
        ],
    },
    input: {
        id: 'input',
        name: 'Input',
        tag: '<v-input>',
        category: 'Form 4A',
        focusModel: 'Delegated-Focus',
        focusKey: 'proxy',
        gzip: '1.46 KB gzip',
        importPath: "import '@itharbors/ui-primitives/input'",
        description: 'Single-line text field skeleton delegating focus to its internal <input> while reflecting [focused], [filled]/[empty], and [invalid] on the host.',
        attrs: [
            ['value', 'string', 'string', "''", 'Controlled or uncontrolled text value'],
            ['placeholder', 'string', 'string', "''", 'Placeholder text forwarded to inner input'],
            ['type', 'string', 'text | password | search | url | email', "'text'", 'Native input type'],
            ['clearable', 'boolean', 'true | false', 'false', 'Shows clear button when filled and editable'],
            ['invalid', 'boolean', 'true | false', 'false', 'Applies danger border state'],
            ['readonly', 'boolean', 'true | false', 'false', 'Allows focus & copy while preventing edits'],
            ['disabled', 'boolean', 'true | false', 'false', 'Disables inner input and dims host'],
        ],
        parts: [
            ['base', 'CSS Part', '<div>', '—', 'Outer field border and focus container'],
            ['input', 'CSS Part', '<input>', '—', 'Inner native text input'],
            ['clear', 'CSS Part', '<b>', '—', 'Clear trigger button'],
            ['prefix / suffix', 'CSS Part + Slot', '<span>', '—', 'Leading and trailing slot containers'],
        ],
        events: [
            ['input', 'CustomEvent', '{ value, originalEvent }', '—', 'Fires on each keystroke or clear'],
            ['change', 'CustomEvent', '{ value, originalEvent }', '—', 'Fires on blur/Enter commit when value changes'],
            ['clear', 'CustomEvent', '{}', '—', 'Fires when clear trigger or clear() is invoked'],
        ],
    },
    number: {
        id: 'number',
        name: 'Number',
        tag: '<v-number>',
        category: 'Form 4A',
        focusModel: 'Delegated-Focus',
        focusKey: 'proxy',
        gzip: '2.00 KB gzip',
        importPath: "import '@itharbors/ui-primitives/number'",
        description: 'Numeric field with floating-point safe clamping, precision formatting, arrow stepping, and horizontal prefix scrub-dragging.',
        attrs: [
            ['value', 'number | null', 'number | null', 'null', 'Parsed numeric value (empty string -> null)'],
            ['min / max', 'number', 'number', '—', 'Inclusive clamp bounds'],
            ['step', 'number', 'number', '1', 'Increment delta for arrows, stepper, and scrub'],
            ['precision', 'number', 'integer', 'auto', 'Fixed decimal display digits'],
            ['controls', 'boolean', 'true | false', 'true', 'Shows or hides stepper up/down buttons'],
            ['scrub', 'boolean', 'true | false', 'false', 'Enables horizontal drag scrubbing on prefix slot'],
            ['invalid / readonly / disabled', 'boolean', 'true | false', 'false', 'Standard form validation & lock flags'],
        ],
        parts: [
            ['base', 'CSS Part', '<div>', '—', 'Outer field container'],
            ['prefix', 'CSS Part + Slot', '<i>', '—', 'Drag scrub handle & parameter label'],
            ['input', 'CSS Part', '<input>', '—', 'Inner decimal text input'],
            ['suffix', 'CSS Part + Slot', '<b>', '—', 'Unit label (e.g. px, deg, %)'],
            ['stepper / step-up / step-down', 'CSS Part', '<aside>/<button>', '—', 'Non-tabbable (-1) stepper controls'],
        ],
        events: [
            ['input', 'CustomEvent', '{ value: number | null }', '—', 'Fires on edit, step, or scrub move'],
            ['change', 'CustomEvent', '{ value: number | null }', '—', 'Fires on commit, step, or scrub pointerup'],
            ['[scrubbing]', 'Reflected Attr', 'boolean', 'false', 'Active during horizontal prefix scrub drag'],
        ],
    },
    checkbox: {
        id: 'checkbox',
        name: 'Checkbox',
        tag: '<v-checkbox>',
        category: 'Form 4B',
        focusModel: 'Host-Focusable',
        focusKey: 'host',
        gzip: '1.10 KB gzip',
        importPath: "import '@itharbors/ui-primitives/checkbox'",
        description: 'Tri-state boolean control supporting checked, unchecked, and indeterminate states with Space activation and WAI-ARIA sync.',
        attrs: [
            ['checked', 'boolean', 'true | false', 'false', 'Checked state reflected on host'],
            ['indeterminate', 'boolean', 'true | false', 'false', 'Mixed state; auto-clears on user toggle'],
            ['disabled', 'boolean', 'true | false', 'false', 'Sets tabindex="-1" and blocks toggling'],
            ['value', 'string', 'string', "'on'", 'Form value descriptor'],
        ],
        parts: [
            ['base', 'CSS Part', '<div>', '—', 'Row flex wrapper'],
            ['control', 'CSS Part', '<span>', '—', 'Square checkbox frame'],
            ['indicator', 'CSS Part', '<span>', '—', 'Checkmark or mixed dash mark'],
            ['label', 'CSS Part + Slot', '<span>', '—', 'Associated text label'],
        ],
        events: [
            ['change', 'CustomEvent', '{ checked: boolean }', '—', 'Fires on user click or Space key toggle'],
            ['aria-checked', 'ARIA', 'true | false | mixed', 'false', 'Automatically synced with state'],
        ],
    },
    switch: {
        id: 'switch',
        name: 'Switch',
        tag: '<v-switch>',
        category: 'Form 4B',
        focusModel: 'Host-Focusable',
        focusKey: 'host',
        gzip: '0.99 KB gzip',
        importPath: "import '@itharbors/ui-primitives/switch'",
        description: 'Immediate binary toggle switch exposing role="switch", supporting Space and Enter activation, and reflecting [checked].',
        attrs: [
            ['checked', 'boolean', 'true | false', 'false', 'On/off toggle state reflected on host'],
            ['disabled', 'boolean', 'true | false', 'false', 'Sets tabindex="-1" and blocks toggling'],
            ['value', 'string', 'string', "'on'", 'Form value descriptor'],
        ],
        parts: [
            ['base', 'CSS Part', '<div>', '—', 'Row flex wrapper'],
            ['track', 'CSS Part', '<i>', '—', 'Pill track container'],
            ['thumb', 'CSS Part', '<b>', '—', 'Sliding circular knob'],
            ['label', 'CSS Part + Slot', '<span>', '—', 'Associated text label'],
        ],
        events: [
            ['change', 'CustomEvent', '{ checked: boolean }', '—', 'Fires on user click, Space, or Enter'],
            ['aria-checked', 'ARIA', 'true | false', 'false', 'Synced with checked property'],
        ],
    },
    select: {
        id: 'select',
        name: 'Select',
        tag: '<v-select>',
        category: 'Form 4B',
        focusModel: 'Host-Focusable',
        focusKey: 'host',
        gzip: '2.50 KB gzip',
        importPath: "import '@itharbors/ui-primitives/select'",
        description: 'Combobox dropdown composing <v-popup sync-width="min" exportparts="popup"> with declarative <option> parsing and full keyboard navigation.',
        attrs: [
            ['value', 'string', 'string', "''", 'Currently selected option value'],
            ['placeholder', 'string', 'string', "''", 'Shown when value is empty'],
            ['clearable', 'boolean', 'true | false', 'false', 'Shows clear trigger when filled'],
            ['invalid', 'boolean', 'true | false', 'false', 'Marks trigger with danger border'],
            ['disabled', 'boolean', 'true | false', 'false', 'Disables opening and removes focus stop'],
            ['open', 'boolean', 'true | false', 'false', 'Controls dropdown popup visibility'],
            ['options (JS)', 'SelectOption[]', '{ value, label, disabled? }[]', '[]', 'Programmatic option list via setOptions()'],
        ],
        parts: [
            ['base / trigger', 'CSS Part', '<div>/<header>', '—', 'Single-stop combobox trigger'],
            ['value / prefix / clear / arrow', 'CSS Part', '—', '—', 'Display label, icon slot, clear, chevron'],
            ['popup', 'exportparts', '<div>', '—', 'Forwarded Top-Layer layer from <v-popup>'],
            ['listbox / option / empty', 'CSS Part', '<section>/<div>', '—', 'Dropdown list container and item nodes'],
        ],
        events: [
            ['change', 'CustomEvent', '{ value, option }', '—', 'Fires when selection changes or clears'],
            ['open-changed', 'CustomEvent', '{ open: boolean }', '—', 'Fires on user open/dismiss toggle'],
            ['clear', 'CustomEvent', '{}', '—', 'Fires when selection is cleared'],
        ],
    },
    popup: {
        id: 'popup',
        name: 'Popup',
        tag: '<v-popup>',
        category: 'Overlay',
        focusModel: 'Non-Focusable',
        focusKey: 'none',
        gzip: '1.77 KB gzip',
        importPath: "import '@itharbors/ui-primitives/popup'",
        description: 'Zero-dependency positioning shell with Top-Layer popover escape (immune to overflow:hidden) plus viewport flip and shift avoidance.',
        attrs: [
            ['open', 'boolean', 'true | false', 'false', 'Shows/hides positioned floating layer'],
            ['placement', 'string', 'bottom-start | bottom | bottom-end | top-start | top | top-end | left | right', "'bottom-start'", 'Preferred anchor side and alignment'],
            ['distance', 'number', 'px', '4', 'Main-axis gap between anchor and popup'],
            ['skidding', 'number', 'px', '0', 'Cross-axis offset adjustment'],
            ['flip', 'boolean', 'true | false', 'true', 'Auto-flips side when viewport space runs out'],
            ['shift', 'boolean', 'true | false', 'true', 'Clamps cross-axis inside viewport padding'],
            ['sync-width', 'string', 'none | min | exact', "'none'", 'Matches popup width to anchor rect'],
        ],
        parts: [
            ['anchor', 'CSS Part + Slot', '<span>', '—', 'Reference trigger wrapper'],
            ['popup', 'CSS Part', '<div>', '—', 'Top-Layer fixed overlay container'],
            ['anchorElement (JS)', 'Property', '{ getBoundingClientRect() }', 'null', 'Virtual or external DOM anchor override'],
        ],
        events: [
            ['[open]', 'Reflected Attr', 'boolean', 'false', 'Tracks open lifecycle and scroll/resize listeners'],
            ['data-placement', 'Data Attr', 'PopupPlacement', '—', 'Final computed placement after flip'],
        ],
    },
};

export function findNavItemByRoute(route) {
    for (const g of NAV_GROUPS) {
        for (const item of g.items) {
            if (item.route === route) return item;
        }
    }
    return null;
}
