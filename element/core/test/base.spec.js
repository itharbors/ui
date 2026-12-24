'use strict';

const assert = require('assert');
const path = require('path');

const CORE_DIST_INDEX = path.resolve(__dirname, '../dist/index.js');
const CORE_DIST_ELEMENT = path.resolve(__dirname, '../dist/element.js');
const CORE_DIST_THEME = path.resolve(__dirname, '../dist/theme.js');
const CORE_DIST_CACHE = path.resolve(__dirname, '../dist/shadow-cache.js');

function clearCoreRequireCache() {
    for (const modPath of [CORE_DIST_INDEX, CORE_DIST_ELEMENT, CORE_DIST_THEME, CORE_DIST_CACHE]) {
        delete require.cache[modPath];
    }
}

/**
 * 构建符合 W3C Custom Elements / Shadow DOM / Constructable Stylesheets 规范的轻量级测试 DOM 环境
 */
function createMockDOMEnvironment(options = {}) {
    const {
        supportCSSStyleSheet = true,
        supportAdoptedStyleSheets = true,
        supportRAF = true,
    } = options;

    const rafQueue = [];
    let nextRafId = 1;

    class MockEvent {
        constructor(type, init = {}) {
            this.type = type;
            this.bubbles = Boolean(init.bubbles);
            this.cancelable = Boolean(init.cancelable);
            this.detail = init.detail;
            this.defaultPrevented = false;
            this.target = null;
        }
        preventDefault() {
            if (this.cancelable) {
                this.defaultPrevented = true;
            }
        }
    }

    class MockEventTarget {
        constructor() {
            this._listeners = new Map();
        }
        addEventListener(type, listener, opts) {
            if (opts && typeof opts === 'object' && opts.signal) {
                if (opts.signal.aborted) {
                    return;
                }
                opts.signal.addEventListener('abort', () => {
                    this.removeEventListener(type, listener);
                }, { once: true });
            }
            const list = this._listeners.get(type) || [];
            if (!list.includes(listener)) {
                list.push(listener);
            }
            this._listeners.set(type, list);
        }
        removeEventListener(type, listener) {
            const list = this._listeners.get(type);
            if (!list) {
                return;
            }
            const idx = list.indexOf(listener);
            if (idx !== -1) {
                list.splice(idx, 1);
            }
        }
        dispatchEvent(event) {
            event.target = this;
            const list = this._listeners.get(event.type);
            if (list) {
                for (const fn of [...list]) {
                    fn.call(this, event);
                }
            }
            return !event.defaultPrevented;
        }
    }

    class MockCSSStyleSheet {
        constructor() {
            this.cssText = '';
            this.replaceSyncCalls = 0;
        }
        replaceSync(css) {
            this.cssText = String(css);
            this.replaceSyncCalls += 1;
        }
    }

    class MockNode extends MockEventTarget {
        constructor(tagName = '#node') {
            super();
            this.tagName = tagName.toUpperCase();
            this.childNodes = [];
            this.parentNode = null;
            this.isConnected = false;
            this._textContent = '';
            this._innerHTML = '';
            this._attrs = new Map();
        }
        get firstChild() {
            return this.childNodes[0] || null;
        }
        get textContent() {
            if (this.childNodes.length > 0) {
                return this.childNodes.map((c) => c.textContent).join('');
            }
            return this._textContent;
        }
        set textContent(val) {
            this.childNodes = [];
            this._textContent = String(val ?? '');
            this._innerHTML = this._textContent;
        }
        get innerHTML() {
            if (this.childNodes.length > 0) {
                return this.childNodes.map((c) => c.outerHTML || c.innerHTML || c.textContent).join('');
            }
            return this._innerHTML;
        }
        set innerHTML(html) {
            this._innerHTML = String(html ?? '');
            this._textContent = '';
            this.childNodes = parseSimpleHTML(this._innerHTML);
            for (const c of this.childNodes) {
                c.parentNode = this;
                propagateConnected(c, this.isConnected);
            }
        }
        get outerHTML() {
            const tag = this.tagName.toLowerCase();
            if (tag.startsWith('#')) {
                return this.innerHTML;
            }
            let attrStr = '';
            for (const [k, v] of this._attrs.entries()) {
                attrStr += v === '' ? ` ${k}` : ` ${k}="${v}"`;
            }
            return `<${tag}${attrStr}>${this.innerHTML}</${tag}>`;
        }
        appendChild(child) {
            if (child.tagName === '#DOCUMENT-FRAGMENT') {
                const moved = [...child.childNodes];
                child.childNodes = [];
                for (const c of moved) {
                    this.appendChild(c);
                }
                return child;
            }
            if (child.parentNode) {
                child.parentNode.removeChild(child);
            }
            child.parentNode = this;
            this.childNodes.push(child);
            const wasConnected = child.isConnected;
            propagateConnected(child, this.isConnected);
            if (!wasConnected && child.isConnected) {
                notifyConnectedTree(child);
            }
            return child;
        }
        removeChild(child) {
            const idx = this.childNodes.indexOf(child);
            if (idx !== -1) {
                this.childNodes.splice(idx, 1);
                child.parentNode = null;
                const wasConnected = child.isConnected;
                propagateConnected(child, false);
                if (wasConnected) {
                    notifyDisconnectedTree(child);
                }
            }
            return child;
        }
        remove() {
            if (this.parentNode) {
                this.parentNode.removeChild(this);
            }
        }
        replaceChildren(...nodes) {
            for (const existing of [...this.childNodes]) {
                this.removeChild(existing);
            }
            this._innerHTML = '';
            this._textContent = '';
            for (const n of nodes) {
                this.appendChild(n);
            }
        }
        cloneNode(deep = false) {
            const copy = new MockNode(this.tagName);
            copy._textContent = this._textContent;
            copy._innerHTML = this._innerHTML;
            for (const [k, v] of this._attrs.entries()) {
                copy._attrs.set(k, v);
            }
            if (deep) {
                for (const c of this.childNodes) {
                    const cc = c.cloneNode(true);
                    cc.parentNode = copy;
                    copy.childNodes.push(cc);
                }
            }
            return copy;
        }
        getAttribute(key) {
            return this._attrs.has(key) ? this._attrs.get(key) : null;
        }
        hasAttribute(key) {
            return this._attrs.has(key);
        }
        setAttribute(key, value) {
            const strVal = String(value);
            const oldVal = this.getAttribute(key);
            this._attrs.set(key, strVal);
            const observed = this.constructor && this.constructor.observedAttributes;
            if (
                Array.isArray(observed) &&
                observed.includes(key) &&
                typeof this.attributeChangedCallback === 'function'
            ) {
                this.attributeChangedCallback(key, oldVal, strVal);
            }
        }
        removeAttribute(key) {
            if (!this._attrs.has(key)) {
                return;
            }
            const oldVal = this.getAttribute(key);
            this._attrs.delete(key);
            const observed = this.constructor && this.constructor.observedAttributes;
            if (
                Array.isArray(observed) &&
                observed.includes(key) &&
                typeof this.attributeChangedCallback === 'function'
            ) {
                this.attributeChangedCallback(key, oldVal, null);
            }
        }
        querySelector(selector) {
            return this.querySelectorAll(selector)[0] || null;
        }
        querySelectorAll(selector) {
            const results = [];
            const visit = (node) => {
                for (const child of node.childNodes) {
                    if (matchesSimpleSelector(child, selector)) {
                        results.push(child);
                    }
                    visit(child);
                }
            };
            visit(this);
            return results;
        }
    }

    function propagateConnected(node, connected) {
        node.isConnected = connected;
        for (const c of node.childNodes) {
            propagateConnected(c, connected);
        }
    }

    function notifyConnectedTree(node) {
        if (typeof node.connectedCallback === 'function') {
            node.connectedCallback();
        }
        for (const c of node.childNodes) {
            notifyConnectedTree(c);
        }
    }

    function notifyDisconnectedTree(node) {
        if (typeof node.disconnectedCallback === 'function') {
            node.disconnectedCallback();
        }
        for (const c of node.childNodes) {
            notifyDisconnectedTree(c);
        }
    }

    function matchesSimpleSelector(node, selector) {
        if (!node.tagName || node.tagName.startsWith('#')) {
            return false;
        }
        const trimmed = selector.trim();
        // tag[attr="val"] or tag[attr] or .class or #id or tag
        const attrMatch = trimmed.match(/^([a-z0-9-]*)?(?:\[([a-z0-9-]+)(?:=["']?([^"'\]]*)["']?)?\])?$/i);
        if (attrMatch && (attrMatch[1] || attrMatch[2])) {
            const [, tag, attrName, attrVal] = attrMatch;
            if (tag && node.tagName.toLowerCase() !== tag.toLowerCase()) {
                return false;
            }
            if (attrName) {
                if (!node.hasAttribute(attrName)) {
                    return false;
                }
                if (attrVal !== undefined && attrVal !== '' && node.getAttribute(attrName) !== attrVal) {
                    return false;
                }
            }
            return true;
        }
        if (trimmed.startsWith('.')) {
            const cls = trimmed.slice(1);
            return (node.getAttribute('class') || '').split(/\s+/).includes(cls);
        }
        if (trimmed.startsWith('#')) {
            return node.getAttribute('id') === trimmed.slice(1);
        }
        return node.tagName.toLowerCase() === trimmed.toLowerCase();
    }

    function parseSimpleHTML(html) {
        const nodes = [];
        const regex = /<([a-z0-9-]+)([^>]*)>([\s\S]*?)<\/\1>/gi;
        let match;
        while ((match = regex.exec(html)) !== null) {
            const [, tag, rawAttrs, inner] = match;
            const el = new MockNode(tag);
            const attrRegex = /([a-z0-9-]+)(?:=["']([^"']*)["'])?/gi;
            let am;
            while ((am = attrRegex.exec(rawAttrs)) !== null) {
                el._attrs.set(am[1], am[2] ?? '');
            }
            if (/<[a-z0-9-]+/i.test(inner)) {
                el.innerHTML = inner;
            } else {
                el._textContent = inner;
                el._innerHTML = inner;
            }
            nodes.push(el);
        }
        return nodes;
    }

    class MockShadowRoot extends MockNode {
        constructor(host) {
            super('#shadow-root');
            this.host = host;
            if (supportAdoptedStyleSheets) {
                this.adoptedStyleSheets = [];
            }
        }
    }

    class MockTemplateElement extends MockNode {
        constructor() {
            super('template');
            this.content = new MockNode('#document-fragment');
            this.cloneCount = 0;
            const origClone = this.content.cloneNode.bind(this.content);
            this.content.cloneNode = (deep) => {
                this.cloneCount += 1;
                return origClone(deep);
            };
        }
        get innerHTML() {
            return this.content.innerHTML;
        }
        set innerHTML(val) {
            this.content.innerHTML = val;
        }
    }

    class MockHTMLElement extends MockNode {
        constructor() {
            super('div');
            this.shadowRoot = null;
        }
        attachShadow() {
            this.shadowRoot = new MockShadowRoot(this);
            return this.shadowRoot;
        }
    }

    const registry = new Map();
    const createdTemplates = [];

    const customElements = {
        define(name, ctor) {
            if (registry.has(name)) {
                throw new Error(`NotSupportedError: "${name}" has already been defined`);
            }
            registry.set(name, ctor);
        },
        get(name) {
            return registry.get(name);
        },
    };

    const documentElement = new MockHTMLElement();
    documentElement.tagName = 'HTML';
    documentElement.isConnected = true;

    const head = new MockHTMLElement();
    head.tagName = 'HEAD';
    documentElement.appendChild(head);

    const body = new MockHTMLElement();
    body.tagName = 'BODY';
    documentElement.appendChild(body);

    const document = {
        documentElement,
        head,
        body,
        createElement(tag) {
            const lower = String(tag).toLowerCase();
            if (lower === 'template') {
                const tpl = new MockTemplateElement();
                createdTemplates.push(tpl);
                return tpl;
            }
            const Ctor = registry.get(lower);
            if (Ctor) {
                const inst = new Ctor();
                inst.tagName = lower.toUpperCase();
                return inst;
            }
            const el = new MockHTMLElement();
            el.tagName = lower.toUpperCase();
            return el;
        },
    };

    const window = {
        document,
        customElements,
        HTMLElement: MockHTMLElement,
        CustomEvent: MockEvent,
    };

    const requestAnimationFrame = supportRAF
        ? (cb) => {
              const id = nextRafId++;
              rafQueue.push({ id, cb });
              return id;
          }
        : undefined;

    const cancelAnimationFrame = supportRAF
        ? (id) => {
              const idx = rafQueue.findIndex((item) => item.id === id);
              if (idx !== -1) {
                  rafQueue.splice(idx, 1);
              }
          }
        : undefined;

    function flushRAF() {
        const batch = rafQueue.splice(0, rafQueue.length);
        for (const item of batch) {
            item.cb(16.67);
        }
    }

    return {
        window,
        document,
        HTMLElement: MockHTMLElement,
        CustomEvent: MockEvent,
        CSSStyleSheet: supportCSSStyleSheet ? MockCSSStyleSheet : undefined,
        requestAnimationFrame,
        cancelAnimationFrame,
        flushRAF,
        createdTemplates,
        rafQueue,
    };
}

function installGlobals(env) {
    const keys = [
        'window',
        'document',
        'HTMLElement',
        'CustomEvent',
        'CSSStyleSheet',
        'requestAnimationFrame',
        'cancelAnimationFrame',
    ];
    const saved = {};
    for (const k of keys) {
        saved[k] = Object.prototype.hasOwnProperty.call(globalThis, k)
            ? { exists: true, value: globalThis[k] }
            : { exists: false, value: undefined };
        if (env && env[k] !== undefined) {
            globalThis[k] = env[k];
        } else {
            delete globalThis[k];
        }
    }
    return () => {
        for (const k of keys) {
            if (saved[k].exists) {
                globalThis[k] = saved[k].value;
            } else {
                delete globalThis[k];
            }
        }
    };
}

describe('@itharbors/ui-core 底座单元测试', () => {
    describe('1. SSR / 无 DOM 环境安全导入', () => {
        let restoreGlobals;

        beforeEach(() => {
            restoreGlobals = installGlobals(null);
            clearCoreRequireCache();
        });

        afterEach(() => {
            clearCoreRequireCache();
            restoreGlobals();
        });

        it('在无 window / document / HTMLElement 的纯 Node.js 环境下导入零副作用且不抛错', () => {
            assert.strictEqual(typeof globalThis.window, 'undefined');
            assert.strictEqual(typeof globalThis.document, 'undefined');
            assert.strictEqual(typeof globalThis.HTMLElement, 'undefined');

            const core = require(CORE_DIST_INDEX);
            assert.strictEqual(typeof core.BaseElement, 'function');
            assert.strictEqual(typeof core.DataManager, 'function');
            assert.strictEqual(typeof core.registerElement, 'function');
            assert.strictEqual(typeof core.ensureThemeInjected, 'function');
            assert.strictEqual(typeof core.setTheme, 'function');
            assert.strictEqual(typeof core.style.solid, 'string');

            // 在无 DOM 环境下调用主题注入与组件注册均安全跳过
            assert.doesNotThrow(() => {
                core.ensureThemeInjected();
                core.setTheme('dark');
                class DummySSRElement extends core.BaseElement {}
                core.registerElement('ssr-dummy', DummySSRElement);
            });
        });
    });

    describe('2. ShadowCache 静态与动态两级缓存池', () => {
        let env;
        let restoreGlobals;
        let core;

        beforeEach(() => {
            env = createMockDOMEnvironment({
                supportCSSStyleSheet: true,
                supportAdoptedStyleSheets: true,
            });
            restoreGlobals = installGlobals(env);
            clearCoreRequireCache();
            core = require(CORE_DIST_INDEX);
        });

        afterEach(() => {
            clearCoreRequireCache();
            restoreGlobals();
        });

        it('同类多实例共享单例 CSSStyleSheet 并通过预解析 <template> 克隆 DOM', () => {
            class CardElement extends core.BaseElement {
                get HTMLTemplate() {
                    return '<div class="title">Hello</div>';
                }
                get HTMLStyle() {
                    return ':host { display: block; }';
                }
            }
            core.registerElement('cache-card', CardElement);

            const el1 = document.createElement('v-cache-card');
            const el2 = document.createElement('v-cache-card');
            const el3 = document.createElement('v-cache-card');

            document.body.appendChild(el1);
            document.body.appendChild(el2);
            document.body.appendChild(el3);

            assert.strictEqual(el1.shadowRoot.adoptedStyleSheets.length, 1);
            const sharedSheet = el1.shadowRoot.adoptedStyleSheets[0];
            assert.strictEqual(sharedSheet.cssText, ':host { display: block; }');
            assert.strictEqual(sharedSheet.replaceSyncCalls, 1);

            // 三个实例严格共享同一个 CSSStyleSheet 对象引用
            assert.strictEqual(el2.shadowRoot.adoptedStyleSheets[0], sharedSheet);
            assert.strictEqual(el3.shadowRoot.adoptedStyleSheets[0], sharedSheet);

            // 仅创建 1 个离屏 <template> 并执行 3 次 cloneNode
            assert.strictEqual(env.createdTemplates.length, 1);
            assert.strictEqual(env.createdTemplates[0].cloneCount, 3);
            assert.strictEqual(el1.deepQuerySelector('.title').textContent, 'Hello');
            assert.strictEqual(el2.deepQuerySelector('.title').textContent, 'Hello');
        });

        it('applyShadowContent(template, style, cacheKey) 支持动态换肤与按键共享缓存', () => {
            class DynamicNodeElement extends core.BaseElement {
                switchSkin(tpl, css, key) {
                    this.applyShadowContent(tpl, css, key);
                }
            }
            core.registerElement('dyn-node', DynamicNodeElement);

            const n1 = document.createElement('v-dyn-node');
            const n2 = document.createElement('v-dyn-node');
            document.body.appendChild(n1);
            document.body.appendChild(n2);

            n1.switchSkin('<span class="a">A</span>', '.a { color: red; }', 'flow:node-a');
            n2.switchSkin('<span class="a">A</span>', '.a { color: red; }', 'flow:node-a');

            assert.strictEqual(
                n1.shadowRoot.adoptedStyleSheets[0],
                n2.shadowRoot.adoptedStyleSheets[0],
            );
            assert.strictEqual(n1.deepQuerySelector('.a').textContent, 'A');

            // 切换为另一套皮肤时旧子节点被清理、新样式表生效
            n1.switchSkin('<div class="b">B</div>', '.b { color: blue; }', 'flow:node-b');
            assert.strictEqual(n1.deepQuerySelector('.a'), null);
            assert.strictEqual(n1.deepQuerySelector('.b').textContent, 'B');
            assert.notStrictEqual(
                n1.shadowRoot.adoptedStyleSheets[0],
                n2.shadowRoot.adoptedStyleSheets[0],
            );
        });

        it('不支持 adoptedStyleSheets 的环境自动降级为 <style> 节点注入', () => {
            clearCoreRequireCache();
            restoreGlobals();

            const fallbackEnv = createMockDOMEnvironment({
                supportCSSStyleSheet: false,
                supportAdoptedStyleSheets: false,
            });
            restoreGlobals = installGlobals(fallbackEnv);
            core = require(CORE_DIST_INDEX);

            class FallbackElement extends core.BaseElement {
                get HTMLTemplate() {
                    return '<p class="msg">Fallback</p>';
                }
                get HTMLStyle() {
                    return '.msg { font-size: 12px; }';
                }
            }
            core.registerElement('fallback-el', FallbackElement);

            const el = document.createElement('v-fallback-el');
            document.body.appendChild(el);

            const styleNode = el.deepQuerySelector('style');
            assert.ok(styleNode, '应降级注入 <style> 元素');
            assert.strictEqual(styleNode.textContent, '.msg { font-size: 12px; }');
            assert.strictEqual(el.deepQuerySelector('.msg').textContent, 'Fallback');
        });
    });

    describe('3. 规范化生命周期与自动资源回收', () => {
        let env;
        let restoreGlobals;
        let core;

        beforeEach(() => {
            env = createMockDOMEnvironment();
            restoreGlobals = installGlobals(env);
            clearCoreRequireCache();
            core = require(CORE_DIST_INDEX);
        });

        afterEach(() => {
            clearCoreRequireCache();
            restoreGlobals();
        });

        it('constructor 纯净无 DOM 读写；onInit 仅在首次挂载执行一次；onMounted/onRemoved 随进出 DOM 对称触发', () => {
            const events = [];

            class LifecycleElement extends core.BaseElement {
                static get observedAttributes() {
                    return ['mode'];
                }
                get HTMLTemplate() {
                    return '<section class="box"></section>';
                }
                onInit() {
                    events.push(`init:light=${this.innerHTML}:mode=${this.getAttribute('mode')}`);
                    this.data.addAttributeListener('mode', (val, legacy) => {
                        events.push(`attr:mode=${val}(from:${legacy})`);
                    });
                }
                onMounted(signal) {
                    events.push(`mounted:aborted=${signal.aborted}`);
                }
                onRemoved() {
                    events.push('removed');
                }
            }
            core.registerElement('lifecycle-el', LifecycleElement);

            // 1. 创建实例但尚未挂载：不得触发 onInit 或 onMounted，Shadow DOM 尚未渲染模板
            const el = document.createElement('v-lifecycle-el');
            assert.deepStrictEqual(events, []);
            assert.strictEqual(el.shadowRoot.childNodes.length, 0);

            // 挂载前设置宿主属性与 Light DOM 子内容
            el.setAttribute('mode', 'compact');
            el.innerHTML = '<span>slot-item</span>';
            assert.deepStrictEqual(events, []);

            // 2. 首次插入文档树：onInit 执行 1 次（可读到完整 Light DOM 与属性），随后同步初始属性并触发 1 次 onMounted
            document.body.appendChild(el);
            assert.deepStrictEqual(events, [
                'init:light=<span>slot-item</span>:mode=compact',
                'attr:mode=compact(from:)',
                'mounted:aborted=false',
            ]);

            // 3. 移出文档树并再次挂载：onInit 不再重复执行，onMounted 再次执行
            el.remove();
            assert.deepStrictEqual(events, [
                'init:light=<span>slot-item</span>:mode=compact',
                'attr:mode=compact(from:)',
                'mounted:aborted=false',
                'removed',
            ]);

            document.body.appendChild(el);
            assert.deepStrictEqual(events, [
                'init:light=<span>slot-item</span>:mode=compact',
                'attr:mode=compact(from:)',
                'mounted:aborted=false',
                'removed',
                'mounted:aborted=false',
            ]);
        });

        it('disconnectedCallback 自动 abort mountSignal 并按逆序执行 addDisposer 清理回调', () => {
            const logs = [];
            const globalBus = new env.HTMLElement();

            class DisposableElement extends core.BaseElement {
                onMounted(signal) {
                    globalBus.addEventListener(
                        'ping',
                        () => {
                            logs.push('bus-ping');
                        },
                        { signal },
                    );
                    this.addDisposer(() => logs.push('dispose-1'));
                    this.addDisposer(() => logs.push('dispose-2'));
                }
                onRemoved() {
                    logs.push('onRemoved');
                }
            }
            core.registerElement('disposable-el', DisposableElement);

            const el = document.createElement('v-disposable-el');
            document.body.appendChild(el);

            globalBus.dispatchEvent(new CustomEvent('ping'));
            assert.deepStrictEqual(logs, ['bus-ping']);

            // 卸载后：逆序执行 disposer -> onRemoved，且 signal 绑定的全局监听器已自动解绑
            el.remove();
            assert.deepStrictEqual(logs, ['bus-ping', 'dispose-2', 'dispose-1', 'onRemoved']);

            globalBus.dispatchEvent(new CustomEvent('ping'));
            assert.deepStrictEqual(logs, ['bus-ping', 'dispose-2', 'dispose-1', 'onRemoved']);

            // 再次挂载与卸载：上一轮 disposers 已被清空，不会重复执行旧回调
            logs.length = 0;
            document.body.appendChild(el);
            el.remove();
            assert.deepStrictEqual(logs, ['dispose-2', 'dispose-1', 'onRemoved']);
        });
    });

    describe('4. DataManager 双通道状态与帧合并渲染调度', () => {
        let env;
        let restoreGlobals;
        let core;

        beforeEach(() => {
            env = createMockDOMEnvironment();
            restoreGlobals = installGlobals(env);
            clearCoreRequireCache();
            core = require(CORE_DIST_INDEX);
        });

        afterEach(() => {
            clearCoreRequireCache();
            restoreGlobals();
        });

        it('createDefaultData 原生支持 undefined、Map、Set、函数引用与实例隔离（无 JSON 序列化丢失）', () => {
            const sharedFn = () => 'ok';
            const staticFallback = { nested: { count: 1 }, list: [1, 2] };

            class RichDataElement extends core.BaseElement {
                get defaultData() {
                    return {
                        optional: undefined,
                        callback: sharedFn,
                        lookup: new Map([['a', 1]]),
                        tags: new Set(['x']),
                        sharedObj: staticFallback.nested,
                        sharedArr: staticFallback.list,
                    };
                }
            }
            core.registerElement('rich-data-el', RichDataElement);

            const el1 = document.createElement('v-rich-data-el');
            const el2 = document.createElement('v-rich-data-el');

            assert.strictEqual(el1.getProperty('optional'), undefined);
            assert.strictEqual(el1.getProperty('callback'), sharedFn);
            assert.ok(el1.getProperty('lookup') instanceof Map);
            assert.strictEqual(el1.getProperty('lookup').get('a'), 1);
            assert.ok(el1.getProperty('tags') instanceof Set);
            assert.strictEqual(el1.getProperty('tags').has('x'), true);

            // 实例间复杂容器与纯对象互相隔离
            el1.getProperty('lookup').set('b', 2);
            el1.getProperty('sharedObj').count = 99;
            el1.getProperty('sharedArr').push(3);

            assert.strictEqual(el2.getProperty('lookup').has('b'), false);
            assert.strictEqual(el2.getProperty('sharedObj').count, 1);
            assert.deepStrictEqual(el2.getProperty('sharedArr'), [1, 2]);
        });

        it('setProperty / touchProperty 同步触发监听器，并在同一帧合并为单次 onRender(changedProps)', () => {
            const syncCalls = [];
            const renderSnapshots = [];

            class BatchRenderElement extends core.BaseElement {
                get defaultData() {
                    return {
                        x: 0,
                        y: 0,
                        meta: { label: 'init' },
                        nanVal: NaN,
                    };
                }
                onInit() {
                    this.data.addPropertyListener('x', (v, l) => syncCalls.push(['x', v, l]));
                    this.data.addPropertyListener('meta', (v) => syncCalls.push(['meta', v.label]));
                }
                onRender(changedProps) {
                    renderSnapshots.push(Array.from(changedProps));
                }
            }
            core.registerElement('batch-render-el', BatchRenderElement);

            const el = document.createElement('v-batch-render-el');
            // 挂载前修改属性：应在挂载后合并调度一次初始 onRender
            el.setProperty('y', 10);

            document.body.appendChild(el);
            assert.strictEqual(renderSnapshots.length, 0);

            // 同一帧内连续修改多个属性，以及使用 Object.is 过滤相同值和 NaN
            el.setProperty('x', 1);
            el.setProperty('x', 2);
            el.setProperty('x', 2); // 值未变，短路
            el.setProperty('nanVal', NaN); // Object.is(NaN, NaN) === true，短路
            el.getProperty('meta').label = 'updated';
            el.data.touchProperty('meta');

            // 同步监听器已即时按序触发
            assert.deepStrictEqual(syncCalls, [
                ['x', 1, 0],
                ['x', 2, 1],
                ['meta', 'updated'],
            ]);
            // rAF 尚未执行，onRender 仍为 0 次
            assert.strictEqual(renderSnapshots.length, 0);

            // 执行一帧 rAF：所有脏属性合并为 1 次 onRender
            env.flushRAF();
            assert.strictEqual(renderSnapshots.length, 1);
            assert.deepStrictEqual(renderSnapshots[0].sort(), ['meta', 'x', 'y']);

            // 卸载前若存在未执行的 rAF，在 disconnectedCallback 时应被取消
            el.setProperty('x', 99);
            assert.strictEqual(env.rafQueue.length, 1);
            el.remove();
            env.flushRAF();
            assert.strictEqual(renderSnapshots.length, 1);
        });

        it('无 requestAnimationFrame 环境自动降级为 queueMicrotask 合并渲染', async () => {
            clearCoreRequireCache();
            restoreGlobals();

            const noRafEnv = createMockDOMEnvironment({ supportRAF: false });
            restoreGlobals = installGlobals(noRafEnv);
            core = require(CORE_DIST_INDEX);

            const renders = [];
            class MicrotaskElement extends core.BaseElement {
                get defaultData() {
                    return { a: 0, b: 0 };
                }
                onRender(changed) {
                    renders.push(Array.from(changed));
                }
            }
            core.registerElement('microtask-el', MicrotaskElement);

            const el = document.createElement('v-microtask-el');
            document.body.appendChild(el);

            el.setProperty('a', 1);
            el.setProperty('b', 2);
            el.setProperty('a', 3);
            assert.strictEqual(renders.length, 0);

            await Promise.resolve();
            assert.strictEqual(renders.length, 1);
            assert.deepStrictEqual(renders[0].sort(), ['a', 'b']);
        });

        it('Attribute 通道单一事件源：observedAttributes 与普通属性在 setAttribute / removeAttribute 下均严格只触发一次', () => {
            const observedLogs = [];
            const customLogs = [];

            class AttrElement extends core.BaseElement {
                static get observedAttributes() {
                    return ['type', 'selected'];
                }
            }
            core.registerElement('attr-el', AttrElement);

            const el = document.createElement('v-attr-el');
            document.body.appendChild(el);

            el.data.addAttributeListener('type', (v, l) => observedLogs.push(['type', v, l]));
            el.data.addAttributeListener('selected', (v, l) => observedLogs.push(['selected', v, l]));
            el.data.addAttributeListener('custom-key', (v, l) => customLogs.push([v, l]));

            // 1. observedAttribute 通过 data.setAttribute 修改：严格只触发 1 次（修复旧版双重回调）
            el.data.setAttribute('type', 'flow-chart');
            assert.deepStrictEqual(observedLogs, [['type', 'flow-chart', '']]);

            // 相同值重复设置：直接短路，0 次触发
            el.data.setAttribute('type', 'flow-chart');
            assert.strictEqual(observedLogs.length, 1);

            // 布尔空字符串属性（null -> ""）：不应被误判短路
            el.data.setAttribute('selected', '');
            assert.strictEqual(el.hasAttribute('selected'), true);
            assert.deepStrictEqual(observedLogs[1], ['selected', '', '']);

            // 2. observedAttribute 通过 data.removeAttribute 移除：严格只触发 1 次
            el.data.removeAttribute('type');
            assert.strictEqual(el.hasAttribute('type'), false);
            assert.deepStrictEqual(observedLogs[2], ['type', '', 'flow-chart']);
            assert.strictEqual(observedLogs.length, 3);

            // 3. 非 observedAttribute 通过 data.setAttribute / removeAttribute：同样严格触发 1 次
            el.data.setAttribute('custom-key', 'v1');
            el.data.setAttribute('custom-key', 'v1');
            el.data.removeAttribute('custom-key');
            assert.deepStrictEqual(customLogs, [
                ['v1', ''],
                ['', 'v1'],
            ]);
        });
    });

    describe('5. 主题令牌、幂等注册与可取消事件派发', () => {
        let env;
        let restoreGlobals;
        let core;

        beforeEach(() => {
            env = createMockDOMEnvironment();
            restoreGlobals = installGlobals(env);
            clearCoreRequireCache();
            core = require(CORE_DIST_INDEX);
        });

        afterEach(() => {
            clearCoreRequireCache();
            restoreGlobals();
        });

        it('ensureThemeInjected 幂等注入 Light/Dark 双主题设计令牌，setTheme 切换 data-ui-theme', () => {
            assert.strictEqual(document.head.querySelectorAll('style[data-itharbors-ui-theme]').length, 0);

            core.ensureThemeInjected();
            core.ensureThemeInjected();
            const styles = document.head.querySelectorAll('style[data-itharbors-ui-theme]');
            assert.strictEqual(styles.length, 1);

            const css = styles[0].textContent;
            assert.ok(css.includes('@layer ui-base, ui-themes;'));
            assert.ok(css.includes('@layer ui-base'));
            assert.ok(css.includes('--ui-color-bg: #f5f5f5;'));
            assert.ok(css.includes('--ui-color-bg: #1f1f1f;'));
            assert.ok(css.includes('--ui-color-surface: #ffffff;'));
            assert.ok(css.includes('--ui-color-surface: #2b2b2b;'));
            assert.ok(css.includes('--ui-color-default: var(--ui-color-surface);'));
            assert.ok(css.includes('--ui-line-height: 24px;'));

            core.setTheme('dark');
            assert.strictEqual(document.documentElement.getAttribute('data-ui-theme'), 'dark');
            core.setTheme('light');
            assert.strictEqual(document.documentElement.getAttribute('data-ui-theme'), 'light');
        });

        it('registerElement 自动注入主题并保证同名重复注册幂等安全，dispatch 返回 preventDefault 状态', () => {
            const warnings = [];
            const origWarn = console.warn;
            console.warn = (...args) => warnings.push(args.join(' '));

            try {
                class ButtonA extends core.BaseElement {}
                class ButtonB extends core.BaseElement {}

                core.registerElement('idempotent-btn', ButtonA);
                // 同构造器重复注册：不报错、不警告
                assert.doesNotThrow(() => {
                    core.registerElement('idempotent-btn', ButtonA);
                });
                assert.strictEqual(warnings.length, 0);

                // 不同构造器同名注册：不抛错中断主线程，仅在 DEBUG 下 warn
                assert.doesNotThrow(() => {
                    core.registerElement('idempotent-btn', ButtonB);
                });
                assert.strictEqual(warnings.length, 1);
                assert.strictEqual(window.customElements.get('v-idempotent-btn'), ButtonA);

                // 验证自动触发了全局主题注入
                assert.strictEqual(
                    document.head.querySelectorAll('style[data-itharbors-ui-theme]').length,
                    1,
                );

                // 验证 dispatch 返回 boolean 以支持外部 preventDefault
                const btn = document.createElement('v-idempotent-btn');
                document.body.appendChild(btn);

                assert.strictEqual(btn.dispatch('before-close', { detail: { id: 1 } }), true);

                btn.addEventListener('before-close', (e) => e.preventDefault());
                assert.strictEqual(btn.dispatch('before-close', { detail: { id: 1 } }), false);
            } finally {
                console.warn = origWarn;
            }
        });
    });

    describe('6. 开放样式定制层 (registerStyle / registerClassStyle) 与状态属性反射 (reflectState)', () => {
        let restoreGlobals;

        afterEach(() => {
            clearCoreRequireCache();
            if (restoreGlobals) {
                restoreGlobals();
                restoreGlobals = null;
            }
        });

        it('支持基态、类级 (registerClassStyle) 与实例级 (registerStyle) 三层 Constructable Stylesheet 实时合并及清空', () => {
            const env = createMockDOMEnvironment({ supportCSSStyleSheet: true, supportAdoptedStyleSheets: true });
            restoreGlobals = installGlobals(env);
            clearCoreRequireCache();
            const core = require(CORE_DIST_INDEX);

            class SkinBox extends core.BaseElement {
                get HTMLTemplate() {
                    return '<div part="base">box</div>';
                }
                get HTMLStyle() {
                    return ':host { display: block; }';
                }
                setFlag(name, active) {
                    this.reflectState(name, active);
                }
            }
            core.registerElement('skin-box', SkinBox);

            const box1 = document.createElement('v-skin-box');
            const box2 = document.createElement('v-skin-box');
            // 挂载前预调实例级样式
            box2.registerStyle('[part="base"] { color: red; }');

            document.body.appendChild(box1);
            document.body.appendChild(box2);

            assert.strictEqual(box1.shadowRoot.adoptedStyleSheets.length, 1);
            assert.strictEqual(box2.shadowRoot.adoptedStyleSheets.length, 2);
            assert.ok(box2.shadowRoot.adoptedStyleSheets[1].cssText.includes('color: red'));

            // 类级样式动态注入：已挂载实例立即同步生效，后续新挂载实例自动继承
            SkinBox.registerClassStyle('[part="base"] { border-radius: 12px; }');
            assert.strictEqual(box1.shadowRoot.adoptedStyleSheets.length, 2);
            assert.strictEqual(box2.shadowRoot.adoptedStyleSheets.length, 3);
            assert.strictEqual(
                box1.shadowRoot.adoptedStyleSheets[1],
                box2.shadowRoot.adoptedStyleSheets[1],
                '同构造器实例必须零拷贝共享同一个类级 CSSStyleSheet 引用',
            );

            const box3 = document.createElement('v-skin-box');
            document.body.appendChild(box3);
            assert.strictEqual(box3.shadowRoot.adoptedStyleSheets.length, 2);

            // 传空字符串卸载对应自定义样式层
            box2.registerStyle('   ');
            assert.strictEqual(box2.shadowRoot.adoptedStyleSheets.length, 2);
            SkinBox.registerClassStyle('');
            assert.strictEqual(box1.shadowRoot.adoptedStyleSheets.length, 1);
            assert.strictEqual(box2.shadowRoot.adoptedStyleSheets.length, 1);

            // 验证 reflectState 幂等切换宿主布尔状态属性
            box1.setFlag('focused', true);
            assert.strictEqual(box1.hasAttribute('focused'), true);
            box1.setFlag('focused', true);
            assert.strictEqual(box1.getAttribute('focused'), '');
            box1.setFlag('focused', false);
            assert.strictEqual(box1.hasAttribute('focused'), false);
        });

        it('在不支持 adoptedStyleSheets 的降级环境下按基态 -> 类级 -> 实例级顺序同步 <style> 节点', () => {
            const env = createMockDOMEnvironment({ supportCSSStyleSheet: false, supportAdoptedStyleSheets: false });
            restoreGlobals = installGlobals(env);
            clearCoreRequireCache();
            const core = require(CORE_DIST_INDEX);

            class LegacySkin extends core.BaseElement {
                get HTMLTemplate() {
                    return '<span part="base">ok</span>';
                }
                get HTMLStyle() {
                    return ':host { opacity: 1; }';
                }
            }
            core.registerElement('legacy-skin', LegacySkin);

            const el = document.createElement('v-legacy-skin');
            document.body.appendChild(el);
            assert.strictEqual(el.shadowRoot.querySelectorAll('style').length, 1);

            LegacySkin.registerClassStyle(':host { border: 1px solid blue; }');
            el.registerStyle(':host { color: green; }');

            const styles = el.shadowRoot.querySelectorAll('style');
            assert.strictEqual(styles.length, 3);
            assert.ok(styles[1].textContent.includes('solid blue'));
            assert.ok(styles[2].textContent.includes('green'));

            el.registerStyle('');
            assert.strictEqual(el.shadowRoot.querySelectorAll('style').length, 2);
        });
    });

    describe('7. 原生 ESM 入口 (import("@itharbors/ui-core")) 导出完整性与子类属性无碰撞保证', () => {
        let restoreGlobals;

        afterEach(() => {
            clearCoreRequireCache();
            if (restoreGlobals) {
                restoreGlobals();
                restoreGlobals = null;
            }
        });

        it('支持原生 ESM 导入且完整导出全部公开 API，继承 BaseElement 自定义短字段或 _ 前缀字段无碰撞', async () => {
            const env = createMockDOMEnvironment({ supportCSSStyleSheet: true, supportAdoptedStyleSheets: true });
            restoreGlobals = installGlobals(env);

            const cjsCore = require(CORE_DIST_INDEX);
            const esmCore = await import('@itharbors/ui-core');

            const expectedKeys = Object.keys(cjsCore)
                .filter((k) => k !== '__esModule')
                .sort();
            assert.deepStrictEqual(Object.keys(esmCore).sort(), expectedKeys);

            for (const key of expectedKeys) {
                assert.strictEqual(typeof esmCore[key], typeof cjsCore[key], `ESM 导出项 ${key} 类型应与 CJS 一致`);
            }

            // 验证移除 mangleProps 并改用词法私有槽后，下游子类定义任意单字母或 _ 前缀属性不会污染 BaseElement 内部状态
            let renderedCount = 0;
            class SubWidget extends esmCore.BaseElement {
                constructor() {
                    super();
                    this.a = 'user-a';
                    this.o = 'user-o';
                    this._inited = 'user-inited';
                    this._dirty = 'user-dirty';
                }
                get defaultData() {
                    return { count: 0 };
                }
                get HTMLTemplate() {
                    return '<span part="base">ok</span>';
                }
                get HTMLStyle() {
                    return ':host { display: inline-block; }';
                }
                onRender() {
                    renderedCount += 1;
                }
            }

            esmCore.registerElement('esm-sub-widget', SubWidget);
            const inst = document.createElement('v-esm-sub-widget');
            document.body.appendChild(inst);

            assert.strictEqual(inst.a, 'user-a');
            assert.strictEqual(inst.o, 'user-o');
            assert.strictEqual(inst._inited, 'user-inited');
            assert.strictEqual(inst._dirty, 'user-dirty');

            inst.setProperty('count', 1);
            env.flushRAF();
            assert.strictEqual(renderedCount, 1);
        });

        it('静态导出 bundle/theme.css（@itharbors/ui-core/theme.css）包含全部 Light/Dark 令牌且零 JS 体积膨胀', () => {
            const fs = require('fs');
            const pkgJson = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../package.json'), 'utf8'));
            assert.strictEqual(pkgJson.exports['./theme.css'], './bundle/theme.css');

            const themeCssPath = path.resolve(__dirname, '../bundle/theme.css');
            assert.ok(fs.existsSync(themeCssPath), 'element/core/bundle/theme.css should be emitted during build');
            const staticCss = fs.readFileSync(themeCssPath, 'utf8');
            const { THEME_CSS } = require(CORE_DIST_INDEX);

            const expectedVars = Array.from(new Set(Array.from(THEME_CSS.matchAll(/(--ui-[a-z0-9-]+)\s*:/g)).map((m) => m[1])));
            assert.ok(expectedVars.length >= 25);
            for (const token of expectedVars) {
                assert.ok(staticCss.includes(`${token}:`), `bundle/theme.css missing token ${token}`);
            }
            assert.ok(staticCss.includes('@layer ui-base,ui-themes;'), 'bundle/theme.css must declare @layer ui-base, ui-themes order');
            assert.ok(staticCss.includes('@layer ui-base{'), 'bundle/theme.css must wrap base tokens in @layer ui-base');
            assert.ok(staticCss.includes('data-ui-theme'), 'bundle/theme.css must include light/dark theme selectors');
        });
    });
});
