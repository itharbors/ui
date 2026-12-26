'use strict';

const assert = require('assert');
const path = require('path');

const CORE_DIR = path.resolve(__dirname, '../../core/dist');
const PRIMITIVES_DIR = path.resolve(__dirname, '../dist');

function clearPrimitivesCache() {
    for (const k of Object.keys(require.cache)) {
        if (k.startsWith(CORE_DIR) || k.startsWith(PRIMITIVES_DIR)) {
            delete require.cache[k];
        }
    }
}

function createPrimitivesTestDOM(viewport = { width: 800, height: 600 }) {
    const registry = new Map();
    let defineCount = 0;

    class MockEvent {
        constructor(type, init = {}) {
            this.type = type;
            this.bubbles = Boolean(init.bubbles);
            this.cancelable = Boolean(init.cancelable);
            this.detail = init.detail;
            this.key = init.key || '';
            this.button = init.button ?? 0;
            this.clientX = init.clientX ?? 0;
            this.clientY = init.clientY ?? 0;
            this.ctrlKey = Boolean(init.ctrlKey);
            this.metaKey = Boolean(init.metaKey);
            this.defaultPrevented = false;
            this.propagationStopped = false;
            this.immediateStopped = false;
            this.target = null;
        }
        preventDefault() {
            if (this.cancelable !== false) this.defaultPrevented = true;
        }
        stopPropagation() {
            this.propagationStopped = true;
        }
        stopImmediatePropagation() {
            this.immediateStopped = true;
            this.propagationStopped = true;
        }
    }

    class MockEventTarget {
        constructor() {
            this._ls = new Map();
        }
        addEventListener(type, fn, opts) {
            const capture = typeof opts === 'boolean' ? opts : Boolean(opts && opts.capture);
            if (opts && typeof opts === 'object' && opts.signal) {
                if (opts.signal.aborted) return;
                opts.signal.addEventListener('abort', () => this.removeEventListener(type, fn, capture), { once: true });
            }
            const list = this._ls.get(type) || [];
            list.push({ fn, capture });
            this._ls.set(type, list);
        }
        removeEventListener(type, fn) {
            const list = this._ls.get(type);
            if (!list) return;
            const idx = list.findIndex((item) => item.fn === fn);
            if (idx !== -1) list.splice(idx, 1);
        }
        dispatchEvent(event) {
            if (!event.target) event.target = this;
            const list = this._ls.get(event.type);
            if (list) {
                for (const entry of [...list]) {
                    if (event.immediateStopped) break;
                    entry.fn.call(this, event);
                }
            }
            if (event.bubbles && !event.propagationStopped && this.parentNode) {
                this.parentNode.dispatchEvent(event);
            }
            return !event.defaultPrevented;
        }
    }

    class MockCSSStyleSheet {
        constructor() {
            this.cssText = '';
        }
        replaceSync(css) {
            this.cssText = String(css);
        }
    }

    function matchSingleSelector(node, sel) {
        if (!node || !node.tagName || node.tagName.startsWith('#')) return false;
        let rest = sel.trim();
        if (!rest) return false;
        // strip :not(...)
        const notRe = /:not\(([^)]+)\)/g;
        let nm;
        while ((nm = notRe.exec(rest)) !== null) {
            if (matchSingleSelector(node, nm[1])) return false;
        }
        rest = rest.replace(notRe, '');

        const attrRe = /\[([a-z0-9_-]+)(?:([~$^|*=]?=)["']?([^"'\]]*)["']?)?\]/gi;
        let am;
        while ((am = attrRe.exec(rest)) !== null) {
            const [, name, op, expected] = am;
            if (!node.hasAttribute(name)) return false;
            if (op) {
                const actual = node.getAttribute(name) || '';
                if (op === '=' && actual !== expected) return false;
                if (op === '^=' && !actual.startsWith(expected)) return false;
                if (op === '$=' && !actual.endsWith(expected)) return false;
            }
        }
        rest = rest.replace(attrRe, '');

        const clsRe = /\.([a-z0-9_-]+)/gi;
        let cm;
        while ((cm = clsRe.exec(rest)) !== null) {
            const classes = (node.getAttribute('class') || '').split(/\s+/);
            if (!classes.includes(cm[1])) return false;
        }
        rest = rest.replace(clsRe, '').trim();

        if (rest && rest !== '*') {
            if (node.tagName.toLowerCase() !== rest.toLowerCase()) return false;
        }
        return true;
    }

    function matchesSelector(node, selectorGroup) {
        return selectorGroup.split(',').some((part) => {
            const chain = part.trim().split(/\s+>\s+|\s+/).filter(Boolean);
            if (chain.length === 1) return matchSingleSelector(node, chain[0]);
            let cur = node;
            for (let i = chain.length - 1; i >= 0; i--) {
                if (!cur || !matchSingleSelector(cur, chain[i])) return false;
                cur = cur.parentNode;
            }
            return true;
        });
    }

    class MockNode extends MockEventTarget {
        constructor(tagName = 'div') {
            super();
            this.tagName = tagName.toUpperCase();
            this.nodeType = tagName.startsWith('#') ? 11 : 1;
            this.childNodes = [];
            this.parentNode = null;
            this.isConnected = false;
            this._attrs = new Map();
            this._text = '';
            this.style = {
                _map: new Map(),
                setProperty(k, v) { this._map.set(k, String(v)); this[k] = String(v); },
                getPropertyValue(k) { return this._map.get(k) || ''; },
            };
            this._rect = { left: 0, top: 0, width: 120, height: 28 };
        }
        get children() {
            return this.childNodes.filter((c) => c.nodeType === 1);
        }
        get className() {
            return this._attrs.get('class') || '';
        }
        set className(v) {
            this.setAttribute('class', v);
        }
        get textContent() {
            if (this.childNodes.length > 0) return this.childNodes.map((c) => c.textContent).join('');
            return this._text;
        }
        set textContent(v) {
            this.childNodes = [];
            this._text = String(v ?? '');
        }
        get innerHTML() {
            return this._innerHTML || '';
        }
        set innerHTML(html) {
            this._innerHTML = String(html);
            this.childNodes = parseHTML(this._innerHTML);
            for (const c of this.childNodes) c.parentNode = this;
        }
        getBoundingClientRect() {
            return { ...this._rect };
        }
        hasAttribute(k) {
            return this._attrs.has(k);
        }
        getAttribute(k) {
            return this._attrs.has(k) ? this._attrs.get(k) : null;
        }
        setAttribute(k, v) {
            const prev = this.getAttribute(k);
            const next = String(v);
            this._attrs.set(k, next);
            const obs = this.constructor && this.constructor.observedAttributes;
            if (Array.isArray(obs) && obs.includes(k) && typeof this.attributeChangedCallback === 'function') {
                this.attributeChangedCallback(k, prev, next);
            }
        }
        removeAttribute(k) {
            if (!this._attrs.has(k)) return;
            const prev = this.getAttribute(k);
            this._attrs.delete(k);
            const obs = this.constructor && this.constructor.observedAttributes;
            if (Array.isArray(obs) && obs.includes(k) && typeof this.attributeChangedCallback === 'function') {
                this.attributeChangedCallback(k, prev, null);
            }
        }
        toggleAttribute(k, force) {
            const on = force === undefined ? !this.hasAttribute(k) : Boolean(force);
            if (on) this.setAttribute(k, '');
            else this.removeAttribute(k);
            return on;
        }
        appendChild(child) {
            if (child.tagName === '#DOCUMENT-FRAGMENT') {
                for (const c of [...child.childNodes]) this.appendChild(c);
                return child;
            }
            child.parentNode = this;
            this.childNodes.push(child);
            if (this.isConnected) connectTree(child);
            return child;
        }
        removeChild(child) {
            const idx = this.childNodes.indexOf(child);
            if (idx !== -1) {
                this.childNodes.splice(idx, 1);
                child.parentNode = null;
                if (child.isConnected) disconnectTree(child);
            }
            return child;
        }
        replaceChildren(...nodes) {
            this.childNodes = [];
            for (const n of nodes) this.appendChild(n);
        }
        cloneNode(deep) {
            if (this.tagName === '#DOCUMENT-FRAGMENT') {
                const frag = new MockNode('#document-fragment');
                if (deep) {
                    for (const c of this.childNodes) frag.appendChild(c.cloneNode(true));
                }
                return frag;
            }
            const copy = createByTag(this.tagName.toLowerCase());
            for (const [k, v] of this._attrs.entries()) copy._attrs.set(k, v);
            copy._text = this._text;
            if (deep) {
                for (const c of this.childNodes) copy.appendChild(c.cloneNode(true));
            }
            return copy;
        }
        closest(sel) {
            let cur = this;
            while (cur) {
                if (matchesSelector(cur, sel)) return cur;
                cur = cur.parentNode;
            }
            return null;
        }
        querySelectorAll(sel) {
            const out = [];
            const walk = (n) => {
                for (const c of n.childNodes) {
                    if (matchesSelector(c, sel)) out.push(c);
                    walk(c);
                }
            };
            walk(this);
            return out;
        }
        querySelector(sel) {
            return this.querySelectorAll(sel)[0] || null;
        }
    }

    function connectTree(node) {
        if (node.isConnected) return;
        node.isConnected = true;
        if (node.shadowRoot) {
            node.shadowRoot.isConnected = true;
            for (const c of node.shadowRoot.childNodes) connectTree(c);
        }
        if (typeof node.connectedCallback === 'function') node.connectedCallback();
        for (const c of node.childNodes) connectTree(c);
    }

    function disconnectTree(node) {
        if (!node.isConnected) return;
        node.isConnected = false;
        if (node.shadowRoot) {
            node.shadowRoot.isConnected = false;
            for (const c of node.shadowRoot.childNodes) disconnectTree(c);
        }
        if (typeof node.disconnectedCallback === 'function') node.disconnectedCallback();
        for (const c of node.childNodes) disconnectTree(c);
    }

    class MockShadowRoot extends MockNode {
        constructor(host) {
            super('#shadow-root');
            this.host = host;
            this.adoptedStyleSheets = [];
        }
    }

    class MockHTMLElement extends MockNode {
        constructor() {
            super('div');
            this.shadowRoot = null;
            this.focused = false;
            this.popoverShown = false;
        }
        attachShadow() {
            this.shadowRoot = new MockShadowRoot(this);
            this.shadowRoot.isConnected = this.isConnected;
            return this.shadowRoot;
        }
        focus() {
            this.focused = true;
            this.dispatchEvent(new MockEvent('focus'));
        }
        blur() {
            this.focused = false;
            this.dispatchEvent(new MockEvent('blur'));
        }
        select() {
            this.selected = true;
        }
        click() {
            this.dispatchEvent(new MockEvent('click', { bubbles: true, cancelable: true }));
        }
        showPopover() {
            this.popoverShown = true;
        }
        hidePopover() {
            this.popoverShown = false;
        }
    }

    class MockTemplateElement extends MockNode {
        constructor() {
            super('template');
            this.content = new MockNode('#document-fragment');
        }
        get innerHTML() {
            return this.content.innerHTML;
        }
        set innerHTML(v) {
            this.content.innerHTML = v;
        }
    }

    function createByTag(lower) {
        if (lower === 'template') return new MockTemplateElement();
        const Ctor = registry.get(lower);
        const el = Ctor ? new Ctor() : new MockHTMLElement();
        el.tagName = lower.toUpperCase();
        if (lower === 'input') el.value = '';
        return el;
    }

    function parseHTML(html) {
        const root = { childNodes: [] };
        const stack = [root];
        const VOID_TAGS = new Set(['input', 'br', 'hr', 'img', 'meta', 'link']);
        const re = /<!--[\s\S]*?-->|<\/([a-z0-9-]+)\s*>|<([a-z0-9-]+)([^>]*)>|([^<]+)/gi;
        let m;
        while ((m = re.exec(html)) !== null) {
            const [full, closeTag, openTag, rawAttrs, txt] = m;
            if (full.startsWith('<!--')) continue;
            if (closeTag) {
                if (stack.length > 1) stack.pop();
                continue;
            }
            if (openTag) {
                const lower = openTag.toLowerCase();
                const selfClose = VOID_TAGS.has(lower) || /\/\s*$/.test(rawAttrs);
                const el = createByTag(lower);
                const ar = /([a-z0-9_-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/gi;
                let am;
                while ((am = ar.exec(rawAttrs)) !== null) {
                    if (am[1] === '/') continue;
                    el._attrs.set(am[1], am[2] ?? am[3] ?? am[4] ?? '');
                }
                const parent = stack[stack.length - 1];
                el.parentNode = parent === root ? null : parent;
                parent.childNodes.push(el);
                if (!selfClose) stack.push(el);
                continue;
            }
            if (txt && txt.trim() && stack.length > 1) {
                const top = stack[stack.length - 1];
                if (top.childNodes.length === 0) top._text += txt;
            }
        }
        return root.childNodes;
    }

    const head = new MockNode('head');
    head.isConnected = true;
    const body = new MockNode('body');
    body.isConnected = true;
    const documentElement = new MockNode('html');
    documentElement.isConnected = true;

    const document = Object.assign(new MockEventTarget(), {
        head,
        body,
        documentElement,
        createElement(tag) {
            return createByTag(String(tag).toLowerCase());
        },
    });

    const customElements = {
        define(name, ctor) {
            defineCount += 1;
            registry.set(name, ctor);
        },
        get(name) {
            return registry.get(name);
        },
    };

    const window = Object.assign(new MockEventTarget(), {
        innerWidth: viewport.width,
        innerHeight: viewport.height,
        document,
        customElements,
        HTMLElement: MockHTMLElement,
        CSSStyleSheet: MockCSSStyleSheet,
        CustomEvent: MockEvent,
        Event: MockEvent,
    });

    return {
        window,
        document,
        customElements,
        HTMLElement: MockHTMLElement,
        CSSStyleSheet: MockCSSStyleSheet,
        CustomEvent: MockEvent,
        MockEvent,
        getDefineCount: () => defineCount,
    };
}

function installDOM(env) {
    const keys = ['window', 'document', 'customElements', 'HTMLElement', 'CSSStyleSheet', 'CustomEvent'];
    const prev = {};
    for (const k of keys) {
        prev[k] = Object.getOwnPropertyDescriptor(global, k);
        Object.defineProperty(global, k, { value: env[k], configurable: true, writable: true });
    }
    return () => {
        for (const k of keys) {
            if (prev[k]) Object.defineProperty(global, k, prev[k]);
            else delete global[k];
        }
    };
}

describe('@itharbors/ui-primitives 通用 UI 骨架组件单元测试 (Batch 1)', () => {
    let env;
    let restore;

    beforeEach(() => {
        clearPrimitivesCache();
        env = createPrimitivesTestDOM();
        restore = installDOM(env);
    });

    afterEach(() => {
        clearPrimitivesCache();
        restore();
    });

    it('1. ./pure 纯类入口（CJS 与原生 ESM）顶层零副作用、导出完整且支持按需 Tree-shaking', async () => {
        const EXPECTED_EXPORTS = [
            'ButtonElement',
            'CheckboxElement',
            'DividerElement',
            'InputElement',
            'NumberElement',
            'PanelElement',
            'PopupElement',
            'SelectElement',
            'SwitchElement',
            'TextElement',
            'computePopupPosition',
            'defineButton',
            'defineCheckbox',
            'defineDivider',
            'defineInput',
            'defineNumber',
            'definePanel',
            'definePopup',
            'defineSelect',
            'defineSwitch',
            'defineText',
            'normalizeNumericValue',
        ];

        // 1) CJS 入口校验
        const cjsPure = require('@itharbors/ui-primitives/pure');
        assert.strictEqual(env.getDefineCount(), 0, 'CJS pure 入口不得在模块加载期注册任何自定义元素');
        const cjsKeys = Object.keys(cjsPure)
            .filter((k) => k !== '__esModule')
            .sort();
        assert.deepStrictEqual(cjsKeys, EXPECTED_EXPORTS);

        // 2) 原生 ESM 产物入口校验（通过包名子路径与 bundle/pure.esm.js 双重验证）
        const esmPkgPure = await import('@itharbors/ui-primitives/pure');
        const { pathToFileURL } = require('url');
        const pureEsmUrl = pathToFileURL(path.resolve(__dirname, '../bundle/pure.esm.js')).href;
        const esmDirectPure = await import(`${pureEsmUrl}?t=${Date.now()}`);

        assert.strictEqual(env.getDefineCount(), 0, 'ESM pure 入口不得在模块加载期注册任何自定义元素');
        assert.deepStrictEqual(Object.keys(esmPkgPure).sort(), EXPECTED_EXPORTS);
        assert.deepStrictEqual(Object.keys(esmDirectPure).sort(), EXPECTED_EXPORTS);

        for (const key of EXPECTED_EXPORTS) {
            assert.strictEqual(typeof esmPkgPure[key], 'function', `ESM 导出项 ${key} 应为函数或类构造器`);
        }

        // 手动按需调用 defineButton 后才执行幂等注册
        esmPkgPure.defineButton();
        assert.strictEqual(env.getDefineCount(), 1);
        assert.strictEqual(customElements.get('v-button'), esmPkgPure.ButtonElement);

        // 3) 校验跨包 ESM 单例一致性：@itharbors/ui-primitives/pure 与 @itharbors/ui-core 必须共享唯一 BaseElement 与 ShadowCache
        const coreEsm = await import('@itharbors/ui-core');
        assert.strictEqual(
            esmPkgPure.ButtonElement.prototype instanceof coreEsm.BaseElement,
            true,
            'ESM 下 ButtonElement 必须继承自 @itharbors/ui-core 的同一 BaseElement 单例',
        );

        const customCss = '[part="base"] { border-radius: 999px; }';
        coreEsm.ShadowCache.setClassStyle(esmPkgPure.ButtonElement, customCss);
        try {
            const cachedEntry = coreEsm.ShadowCache.getClassStyle(esmPkgPure.ButtonElement);
            assert.ok(cachedEntry, 'coreEsm.ShadowCache 应命中 ButtonElement 类样式条目');

            const $btn = document.createElement('v-button');
            document.body.appendChild($btn);
            assert.strictEqual(
                $btn.shadowRoot.adoptedStyleSheets.some((sheet) => sheet.cssText.includes('999px')),
                true,
                '通过 @itharbors/ui-core ShadowCache.setClassStyle 设置的类级样式必须跨包作用于 pure ButtonElement 实例',
            );
        } finally {
            esmPkgPure.ButtonElement.registerClassStyle('');
        }

        // 4) 验证下游打包器基于 exports["./pure"].import + sideEffects 可物理摇树剔除未引用组件且仅保留单份 ui-core
        const esbuild = require('esbuild');
        const treeShaken = await esbuild.build({
            stdin: {
                contents:
                    "import { BaseElement } from '@itharbors/ui-core'; import { ButtonElement, defineButton } from '@itharbors/ui-primitives/pure'; defineButton(); export { BaseElement, ButtonElement };",
                resolveDir: path.resolve(__dirname, '..'),
                loader: 'js',
            },
            bundle: true,
            minify: true,
            format: 'esm',
            target: 'es2022',
            write: false,
        });
        const outputText = treeShaken.outputFiles[0].text;
        assert.strictEqual(outputText.includes('showPopover'), false, '仅导入 Button 时不应打入 Popup 组件代码');
        assert.strictEqual(outputText.includes('aria-haspopup'), false, '仅导入 Button 时不应打入 Select 组件代码');
        assert.strictEqual(
            outputText.split('data-itharbors-ui-theme').length - 1,
            1,
            '同时导入 @itharbors/ui-core 与 @itharbors/ui-primitives/pure 时下游产物仅能包含唯一一份 ui-core',
        );
    });

    it('2. <v-text>、<v-panel> 与 <v-divider> 排版及结构原语契约', () => {
        require('../dist/index.js');

        // v-text
        const $txt = document.createElement('v-text');
        $txt.setAttribute('type', 'primary');
        $txt.setAttribute('code', '');
        document.body.appendChild($txt);
        assert.ok($txt.shadowRoot.querySelector('[part="base"]'));

        // v-panel: 无 title 时隐藏 header/footer，设置 title 后自动显现 header
        const $panel = document.createElement('v-panel');
        $panel.setAttribute('bordered', '');
        document.body.appendChild($panel);
        const $pHeader = $panel.shadowRoot.querySelector('[part="header"]');
        const $pFooter = $panel.shadowRoot.querySelector('[part="footer"]');
        assert.strictEqual($pHeader.hasAttribute('hidden'), true);
        assert.strictEqual($pFooter.hasAttribute('hidden'), true);

        $panel.setAttribute('title', 'Inspector');
        assert.strictEqual($pHeader.hasAttribute('hidden'), false);
        assert.strictEqual($pHeader.textContent, 'Inspector');

        // v-divider: ARIA role="separator"、水平/垂直切换与空标签反射
        const $div = document.createElement('v-divider');
        document.body.appendChild($div);
        assert.strictEqual($div.getAttribute('role'), 'separator');
        assert.strictEqual($div.getAttribute('aria-orientation'), 'horizontal');
        assert.strictEqual($div.hasAttribute('empty'), true);

        $div.setAttribute('orientation', 'vertical');
        assert.strictEqual($div.getAttribute('aria-orientation'), 'vertical');
    });

    it('v-button preserves explicit tab order and updates while blocked', () => {
        require('../dist/button/index.js');
        const button = document.createElement('v-button');
        const tab = () => button.getAttribute('tabindex');
        button.setAttribute('tabindex', '-1');
        document.body.appendChild(button);
        assert.equal(tab(), '-1');
        button.disabled = button.loading = true;
        button.setAttribute('tabindex', '2');
        assert.equal(tab(), '-1');
        button.disabled = false;
        assert.equal(tab(), '-1');
        button.loading = false;
        assert.equal(tab(), '2');
        button.loading = true;
        button.setAttribute('tabindex', '-1');
        button.loading = false;
        assert.equal(tab(), '-1');
        button.removeAttribute('tabindex');
        assert.equal(tab(), '0');
    });

    it('3. <v-button> 键盘 Enter/Space 激活、disabled/loading 拦截与宿主 <form> 提交联动', async () => {
        require('../dist/button/index.js');

        const $btn = document.createElement('v-button');
        document.body.appendChild($btn);
        assert.strictEqual($btn.getAttribute('role'), 'button');
        assert.strictEqual($btn.getAttribute('tabindex'), '0');

        let clicks = 0;
        $btn.addEventListener('click', () => { clicks += 1; });

        // Enter 与 Space 激活并同步 [active] 反射态
        $btn.dispatchEvent(new env.MockEvent('keydown', { key: 'Enter' }));
        assert.strictEqual($btn.hasAttribute('active'), true);
        assert.strictEqual(clicks, 1);
        $btn.dispatchEvent(new env.MockEvent('keyup', { key: 'Enter' }));
        assert.strictEqual($btn.hasAttribute('active'), false);

        $btn.dispatchEvent(new env.MockEvent('keydown', { key: ' ' }));
        assert.strictEqual($btn.hasAttribute('active'), true);
        $btn.dispatchEvent(new env.MockEvent('keyup', { key: ' ' }));
        assert.strictEqual(clicks, 2);

        // loading 与 disabled 拦截点击和键盘激活，并移出 Tab 焦点流 (tabindex="-1")
        $btn.loading = true;
        assert.strictEqual($btn.getAttribute('aria-busy'), 'true');
        assert.strictEqual($btn.getAttribute('aria-disabled'), 'true');
        assert.strictEqual($btn.getAttribute('tabindex'), '-1');
        $btn.click();
        $btn.dispatchEvent(new env.MockEvent('keydown', { key: 'Enter' }));
        assert.strictEqual(clicks, 2);

        $btn.loading = false;
        assert.strictEqual($btn.getAttribute('tabindex'), '0');
        $btn.disabled = true;
        assert.strictEqual($btn.getAttribute('tabindex'), '-1');
        $btn.click();
        assert.strictEqual(clicks, 2);

        // 宿主 <form> submit 触发
        const $form = document.createElement('form');
        let submitted = 0;
        $form.requestSubmit = () => { submitted += 1; };
        const $submitBtn = document.createElement('v-button');
        $submitBtn.setAttribute('type', 'submit');
        $form.appendChild($submitBtn);
        document.body.appendChild($form);

        $submitBtn.click();
        await new Promise(resolve => setTimeout(resolve));
        assert.strictEqual(submitted, 1);
    });

    for (const [tag, initial, edit, saved] of [['v-input', 'server', 'a', 'A'], ['v-number', 10, 7, 42]]) {
        it(`<${tag}> 程序赋值静默，同值回写保留提交，确认后回填不重复提交`, () => {
            require('../dist/index.js');
            const host = document.createElement(tag);
            host.value = saved;
            document.body.appendChild(host);
            assert.strictEqual(host.value, saved);
            const inner = host.shadowRoot.querySelector('[part="input"]');
            const events = [];
            host.addEventListener('input', e => {
                events.push(['input', e.detail.value]);
                host.value = e.detail.value;
            });
            host.addEventListener('change', e => {
                events.push(['change', e.detail.value]);
                host.value = saved;
            });
            const enter = () => inner.dispatchEvent(new env.MockEvent('keydown', { key: 'Enter' }));
            host.focus();
            host.value = initial;
            host.blur();
            host.focus();
            host.value = saved;
            enter();
            assert.deepStrictEqual(events, []);

            inner.value = String(edit);
            inner.dispatchEvent(new env.MockEvent('input', { bubbles: true }));
            host.setAttribute('invalid', '');
            assert.deepStrictEqual(events, [['input', edit]]);
            enter();
            enter();
            host.blur();
            assert.strictEqual(host.value, saved);
            assert.deepStrictEqual(events, [['input', edit], ['change', edit]]);
        });
    }

    it('<v-number> 同值属性回写保留待提交编辑', () => {
        require('../dist/number/index.js');
        const host = document.createElement('v-number');
        document.body.appendChild(host);
        const input = host.shadowRoot.querySelector('[part="input"]');
        const changes = [];
        host.addEventListener('input', e => host.setAttribute('value', String(e.detail.value)));
        host.addEventListener('change', e => changes.push(e.detail.value));
        host.focus();
        input.value = '7';
        input.dispatchEvent(new env.MockEvent('input'));
        input.dispatchEvent(new env.MockEvent('keydown', { key: 'Enter' }));
        host.blur();
        assert.deepStrictEqual(changes, [7]);
    });

    it('<v-number> 拖动时程序回填不在松开或失焦时提交', () => {
        require('../dist/number/index.js');
        const host = document.createElement('v-number');
        host.setAttribute('scrub', '');
        document.body.appendChild(host);
        const events = [];
        for (const type of ['input', 'change']) host.addEventListener(type, e => events.push([type, e.detail.value]));
        host.focus();
        host.shadowRoot.querySelector('[part="prefix"]').dispatchEvent(new env.MockEvent('pointerdown'));
        document.dispatchEvent(new env.MockEvent('pointermove', { clientX: 4 }));
        host.value = 42;
        document.dispatchEvent(new env.MockEvent('pointerup'));
        host.blur();
        assert.deepStrictEqual(events, [['input', 1]]);
    });

    it('4. <v-input> 受控/非受控值同步、[filled]/[empty]/[focused] 状态反射与一键清空', () => {
        require('../dist/input/index.js');

        const $inp = document.createElement('v-input');
        $inp.setAttribute('value', 'init');
        $inp.setAttribute('clearable', '');
        document.body.appendChild($inp);

        assert.strictEqual($inp.value, 'init');
        assert.strictEqual($inp.hasAttribute('filled'), true);
        assert.strictEqual($inp.hasAttribute('empty'), false);

        const events = [];
        $inp.addEventListener('input', (e) => events.push(['input', e.detail.value]));
        $inp.addEventListener('change', (e) => events.push(['change', e.detail.value]));
        $inp.addEventListener('clear', () => events.push(['clear']));

        const $inner = $inp.shadowRoot.querySelector('input');
        $inner.focus();
        assert.strictEqual($inp.hasAttribute('focused'), true);

        $inner.value = 'updated';
        $inner.dispatchEvent(new env.MockEvent('input', { bubbles: true }));
        $inner.blur();
        assert.strictEqual($inp.hasAttribute('focused'), false);
        assert.deepStrictEqual(events, [
            ['input', 'updated'],
            ['change', 'updated'],
        ]);

        // clear() 清空并派发 clear / input / change
        $inp.clear();
        assert.strictEqual($inp.value, '');
        assert.strictEqual($inp.hasAttribute('empty'), true);
        assert.deepStrictEqual(events.slice(2), [
            ['clear'],
            ['input', ''],
            ['change', ''],
        ]);
        events.length = 0;
        $inp.clear();
        assert.deepStrictEqual(events, [['clear']]);
    });

    it('5. <v-number> 范围精度约束、上下步进与前缀横向拖拽微调 (Scrubbing)', () => {
        const { normalizeNumericValue } = require('../dist/number/index.js');

        assert.strictEqual(normalizeNumericValue(0.1 + 0.2, 0, 10, null, 0.1), 0.3);
        assert.strictEqual(normalizeNumericValue(99, -10, 50, 2, 1), 50);
        assert.strictEqual(normalizeNumericValue(1, null, 0.95, null, 0.1), 0.95);
        assert.strictEqual(normalizeNumericValue(0.94, null, 0.94, null, 0.1), 0.94);
        assert.strictEqual(normalizeNumericValue(-1, -0.95, null, null, 0.1), -0.95);
        assert.strictEqual(normalizeNumericValue(1.23e-7, null, null, null, 1.2e-7), 1.2e-7);
        assert.strictEqual(normalizeNumericValue(1.6, null, null, null, 1), 2);
        assert.strictEqual(normalizeNumericValue(1.6, null, null, 1, 1), 1.6);

        const $num = document.createElement('v-number');
        $num.setAttribute('value', '10');
        $num.setAttribute('min', '0');
        $num.setAttribute('max', '20');
        $num.setAttribute('step', '2');
        $num.setAttribute('scrub', '');
        document.body.appendChild($num);

        assert.strictEqual($num.value, 10);
        $num.stepUp();
        assert.strictEqual($num.value, 12);
        $num.stepDown();
        assert.strictEqual($num.value, 10);

        // Scrub 横向拖拽 prefix：向右移动 16px (16 / 4 = 4 步 * step 2 = +8 -> 18)
        const changes = [];
        $num.addEventListener('change', (e) => changes.push(e.detail.value));
        const $prefix = $num.shadowRoot.querySelector('[part="prefix"]');

        $prefix.dispatchEvent(new env.MockEvent('pointerdown', { button: 0, clientX: 100 }));
        assert.strictEqual($num.hasAttribute('scrubbing'), true);

        document.dispatchEvent(new env.MockEvent('pointermove', { clientX: 116 }));
        assert.strictEqual($num.value, 18);

        document.dispatchEvent(new env.MockEvent('pointerup', { clientX: 116 }));
        assert.strictEqual($num.hasAttribute('scrubbing'), false);
        assert.deepStrictEqual(changes, [18]);
    });

    it('IME, legacy 229 and repeated activation never toggle or commit', () => {
        require('../dist/index.js');
        for (const tag of ['v-number', 'v-checkbox', 'v-switch']) {
            const field = document.createElement(tag);
            document.body.appendChild(field);
            let count = 0;
            field.addEventListener('change', () => count++);
            const input = tag === 'v-number' ? field.shadowRoot.querySelector('[part="input"]') : field;
            const key = tag === 'v-checkbox' ? ' ' : 'Enter';
            const send = extra => input.dispatchEvent(Object.assign(new env.MockEvent('keydown', { key }), extra));
            if (field !== input) {
                field.focus();
                input.value = '12';
                input.dispatchEvent(new env.MockEvent('input'));
            }
            send({ isComposing: true });
            send({ keyCode: 229 });
            if (field !== input) send({ key: 'ArrowUp', isComposing: true });
            else send({ repeat: true });
            assert.strictEqual(count, 0);
            send({});
            send({ repeat: true });
            assert.strictEqual(count, 1);
        }
    });

    it('6. <v-checkbox> 半选 (indeterminate) 切换与 <v-switch> 键盘无障碍切换', () => {
        require('../dist/checkbox/index.js');
        require('../dist/switch/index.js');

        const $cb = document.createElement('v-checkbox');
        $cb.setAttribute('indeterminate', '');
        document.body.appendChild($cb);
        assert.strictEqual($cb.getAttribute('aria-checked'), 'mixed');

        // 点击半选态复选框：自动清除 indeterminate 并置为 checked=true
        $cb.click();
        assert.strictEqual($cb.indeterminate, false);
        assert.strictEqual($cb.checked, true);
        assert.strictEqual($cb.getAttribute('aria-checked'), 'true');

        const $sw = document.createElement('v-switch');
        document.body.appendChild($sw);
        assert.strictEqual($sw.getAttribute('role'), 'switch');
        assert.strictEqual($sw.checked, false);

        $sw.dispatchEvent(new env.MockEvent('keydown', { key: 'Enter' }));
        assert.strictEqual($sw.checked, true);
        assert.strictEqual($sw.getAttribute('aria-checked'), 'true');
        assert.strictEqual($sw.getAttribute('tabindex'), '0');

        $sw.disabled = true;
        assert.strictEqual($sw.getAttribute('tabindex'), '-1');
        $cb.disabled = true;
        assert.strictEqual($cb.getAttribute('tabindex'), '-1');
    });

    it('7. <v-popup> 零依赖视口边缘翻转 (flip)、次轴避障平移 (shift) 与 Top Layer 逃逸', () => {
        const { computePopupPosition } = require('../dist/popup/index.js');

        // 底部剩余空间不足 (600 - 540 = 60 < 180) 且上方空间充足 -> 自动从 bottom-start 翻转为 top-start
        const flipped = computePopupPosition(
            { left: 720, top: 510, width: 100, height: 30 },
            { width: 200, height: 180 },
            { width: 800, height: 600 },
            { placement: 'bottom-start', distance: 6, syncWidth: 'min' },
        );
        assert.strictEqual(flipped.placement, 'top-start');
        assert.strictEqual(flipped.top, 510 - 180 - 6);
        // 右侧超出视口 (720 + 200 > 800 - 8) -> 自动 shift 左移防裁切至 800 - 200 - 8 = 592
        assert.strictEqual(flipped.left, 592);
        assert.strictEqual(flipped.minWidth, '100px');

        const $pop = document.createElement('v-popup');
        $pop.setAttribute('sync-width', 'exact');
        document.body.appendChild($pop);

        $pop.anchorElement = {
            getBoundingClientRect: () => ({ left: 50, top: 40, width: 160, height: 24 }),
        };
        $pop.open = true;

        const $layer = $pop.shadowRoot.querySelector('[part="popup"]');
        assert.strictEqual($layer.popoverShown, true, '支持 Popover API 时应自动调用 showPopover() 进入 Top Layer');
        assert.strictEqual($layer.style.getPropertyValue('width'), '160px');

        $pop.open = false;
        assert.strictEqual($layer.popoverShown, false);
    });

    it('8. <v-select> 声明式/编程式选项、键盘 ArrowDown/Enter/Escape 导航、清空与外部点击自动收起', () => {
        require('../dist/select/index.js');

        const $sel = document.createElement('v-select');
        $sel.setAttribute('clearable', '');
        const $opt1 = document.createElement('option');
        $opt1.setAttribute('value', 'curve');
        $opt1.textContent = 'Bezier Curve';
        const $opt2 = document.createElement('option');
        $opt2.setAttribute('value', 'ortho');
        $opt2.setAttribute('selected', '');
        $opt2.textContent = 'Orthogonal';
        $sel.appendChild($opt1);
        $sel.appendChild($opt2);
        document.body.appendChild($sel);

        // 挂载时自动解析声明式 <option selected>
        assert.strictEqual($sel.value, 'ortho');
        assert.strictEqual($sel.hasAttribute('filled'), true);

        // 切换为编程式 options 并测试键盘导航
        $sel.setOptions([
            { value: 'a', label: 'Alpha' },
            { value: 'b', label: 'Beta (Disabled)', disabled: true },
            { value: 'g', label: 'Gamma' },
        ]);
        $sel.value = 'a';

        const changes = [];
        $sel.addEventListener('change', (e) => changes.push(e.detail.value));

        const $trigger = $sel.shadowRoot.querySelector('[part="trigger"]');
        // ArrowDown 打开浮层 -> 再按 ArrowDown 自动跳过 disabled 的 Beta 高亮 Gamma -> Enter 确认选中
        $trigger.dispatchEvent(new env.MockEvent('keydown', { key: 'ArrowDown' }));
        assert.strictEqual($sel.open, true);
        $trigger.dispatchEvent(new env.MockEvent('keydown', { key: 'ArrowDown' }));
        $trigger.dispatchEvent(new env.MockEvent('keydown', { key: 'Enter' }));

        assert.strictEqual($sel.open, false);
        assert.strictEqual($sel.value, 'g');
        assert.deepStrictEqual(changes, ['g']);

        // 打开后点击外部 document 自动收起
        $trigger.click();
        assert.strictEqual($sel.open, true);
        document.dispatchEvent(new env.MockEvent('pointerdown', { bubbles: true }));
        assert.strictEqual($sel.open, false);

        // 一键清空
        $sel.clear();
        assert.strictEqual($sel.value, '');
        assert.strictEqual($sel.hasAttribute('empty'), true);
    });
});
