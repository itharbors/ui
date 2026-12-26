'use strict';

const assert = require('assert');
const { deepStrictEqual, strictEqual } = assert;
const path = require('path');

const {
    convertTreeToList,
    buildIdMap,
    buildVisibleList,
    normalizeFilter,
    isDescendantOrSelf,
} = require('../dist/utils');

/**
 * 构建用于测试 <v-tree> / <v-tree-item> 交互的轻量级 DOM 桩环境
 */
function createTreeDOMEnv(viewportHeight = 120) {
    const rafQueue = [];
    let nextRafId = 1;
    const resizeObservers = [];

    class MockEvent {
        constructor(type, init = {}) {
            this.type = type;
            this.bubbles = Boolean(init.bubbles);
            this.cancelable = Boolean(init.cancelable);
            this.detail = init.detail;
            this.defaultPrevented = false;
            this.propagationStopped = false;
            this.target = null;
            Object.assign(this, init);
        }
        preventDefault() {
            if (this.cancelable !== false) {
                this.defaultPrevented = true;
            }
        }
        stopPropagation() {
            this.propagationStopped = true;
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

    class MockNode {
        constructor(tagName = 'div') {
            this.tagName = tagName.toUpperCase();
            this.childNodes = [];
            this.parentNode = null;
            this.isConnected = false;
            this._attrs = new Map();
            this._listeners = new Map();
            this._textContent = '';
            this._innerHTML = '';
            this.scrollTop = 0;
            this.scrollHeight = 0;
            this.clientHeight = 0;
            this._rect = { top: 0, left: 0, width: 300, height: 24 };
            const styleMap = new Map();
            this.style = {
                height: '',
                setProperty: (k, v) => {
                    styleMap.set(k, String(v));
                },
                getPropertyValue: (k) => styleMap.get(k) || '',
            };
        }
        get children() {
            return this.childNodes.filter((c) => !c.tagName.startsWith('#'));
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
            this._innerHTML = '';
        }
        get innerHTML() {
            if (this.childNodes.length > 0) {
                return this.childNodes.map((c) => c.outerHTML).join('');
            }
            return this._innerHTML || this._textContent;
        }
        set innerHTML(html) {
            this._innerHTML = String(html ?? '');
            this._textContent = '';
            this.childNodes = parseHTML(this._innerHTML);
            for (const c of this.childNodes) {
                c.parentNode = this;
                setConnected(c, this.isConnected);
            }
        }
        get outerHTML() {
            const tag = this.tagName.toLowerCase();
            if (tag.startsWith('#')) {
                return this.innerHTML;
            }
            let attrs = '';
            for (const [k, v] of this._attrs.entries()) {
                attrs += v === '' ? ` ${k}` : ` ${k}="${v}"`;
            }
            return `<${tag}${attrs}>${this.innerHTML}</${tag}>`;
        }
        getBoundingClientRect() {
            return this._rect;
        }
        addEventListener(type, fn, opts) {
            if (opts && opts.signal) {
                if (opts.signal.aborted) {
                    return;
                }
                opts.signal.addEventListener('abort', () => this.removeEventListener(type, fn));
            }
            const list = this._listeners.get(type) || [];
            list.push(fn);
            this._listeners.set(type, list);
        }
        removeEventListener(type, fn) {
            const list = this._listeners.get(type);
            if (!list) {
                return;
            }
            const idx = list.indexOf(fn);
            if (idx !== -1) {
                list.splice(idx, 1);
            }
        }
        dispatchEvent(event) {
            if (!event.target) {
                event.target = this;
            }
            let cur = this;
            while (cur) {
                const list = cur._listeners.get(event.type);
                if (list) {
                    for (const fn of [...list]) {
                        fn.call(cur, event);
                    }
                }
                if (!event.bubbles || event.propagationStopped) {
                    break;
                }
                cur = cur.parentNode || null;
            }
            return !event.defaultPrevented;
        }
        appendChild(child) {
            if (child.tagName === '#DOCUMENT-FRAGMENT') {
                for (const c of [...child.childNodes]) {
                    child.childNodes = [];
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
            setConnected(child, this.isConnected);
            if (!wasConnected && child.isConnected) {
                fireConnected(child);
            }
            return child;
        }
        removeChild(child) {
            const idx = this.childNodes.indexOf(child);
            if (idx !== -1) {
                this.childNodes.splice(idx, 1);
                child.parentNode = null;
                const wasConnected = child.isConnected;
                setConnected(child, false);
                if (wasConnected) {
                    fireDisconnected(child);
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
            for (const c of [...this.childNodes]) {
                this.removeChild(c);
            }
            for (const n of nodes) {
                this.appendChild(n);
            }
        }
        cloneNode(deep = false) {
            const Ctor = registry.get(this.tagName.toLowerCase());
            const copy = Ctor ? new Ctor() : new MockNode(this.tagName);
            copy.tagName = this.tagName;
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
        getAttribute(k) {
            return this._attrs.has(k) ? this._attrs.get(k) : null;
        }
        hasAttribute(k) {
            return this._attrs.has(k);
        }
        setAttribute(k, v) {
            const next = String(v);
            const prev = this.getAttribute(k);
            this._attrs.set(k, next);
            const obs = this.constructor && this.constructor.observedAttributes;
            if (Array.isArray(obs) && obs.includes(k) && typeof this.attributeChangedCallback === 'function') {
                this.attributeChangedCallback(k, prev, next);
            }
        }
        removeAttribute(k) {
            if (!this._attrs.has(k)) {
                return;
            }
            const prev = this.getAttribute(k);
            this._attrs.delete(k);
            const obs = this.constructor && this.constructor.observedAttributes;
            if (Array.isArray(obs) && obs.includes(k) && typeof this.attributeChangedCallback === 'function') {
                this.attributeChangedCallback(k, prev, null);
            }
        }
        querySelector(sel) {
            return this.querySelectorAll(sel)[0] || null;
        }
        querySelectorAll(sel) {
            const out = [];
            const walk = (n) => {
                for (const c of n.childNodes) {
                    if (matchSelector(c, sel)) {
                        out.push(c);
                    }
                    walk(c);
                }
            };
            walk(this);
            return out;
        }
    }

    function setConnected(node, val) {
        node.isConnected = val;
        if (node.shadowRoot) {
            setConnected(node.shadowRoot, val);
        }
        for (const c of node.childNodes) {
            setConnected(c, val);
        }
    }
    function fireConnected(node) {
        if (typeof node.connectedCallback === 'function') {
            node.connectedCallback();
        }
        if (node.shadowRoot) {
            for (const c of node.shadowRoot.childNodes) {
                fireConnected(c);
            }
        }
        for (const c of node.childNodes) {
            fireConnected(c);
        }
    }
    function fireDisconnected(node) {
        if (typeof node.disconnectedCallback === 'function') {
            node.disconnectedCallback();
        }
        if (node.shadowRoot) {
            for (const c of node.shadowRoot.childNodes) {
                fireDisconnected(c);
            }
        }
        for (const c of node.childNodes) {
            fireDisconnected(c);
        }
    }

    function matchSelector(node, selector) {
        if (!node.tagName || node.tagName.startsWith('#')) {
            return false;
        }
        const s = selector.trim();
        if (s.includes('.')) {
            const [tagPart, clsPart] = s.split('.');
            if (tagPart && node.tagName.toLowerCase() !== tagPart.toLowerCase()) {
                return false;
            }
            return (node.getAttribute('class') || '').split(/\s+/).includes(clsPart);
        }
        const m = s.match(/^([a-z0-9-]*)?(?:\[([a-z0-9-]+)(?:=["']?([^"'\]]*)["']?)?\])?$/i);
        if (m && (m[1] || m[2])) {
            const [, tag, attr, val] = m;
            if (tag && node.tagName.toLowerCase() !== tag.toLowerCase()) {
                return false;
            }
            if (attr) {
                if (!node.hasAttribute(attr)) {
                    return false;
                }
                if (val !== undefined && val !== '' && node.getAttribute(attr) !== val) {
                    return false;
                }
            }
            return true;
        }
        return node.tagName.toLowerCase() === s.toLowerCase();
    }

    function parseHTML(html) {
        const res = [];
        const re = /<([a-z0-9-]+)([^>]*)>([\s\S]*?)<\/\1>/gi;
        let m;
        while ((m = re.exec(html)) !== null) {
            const [, tag, rawAttrs, inner] = m;
            const Ctor = registry.get(tag.toLowerCase());
            const el = Ctor ? new Ctor() : new MockNode(tag);
            el.tagName = tag.toUpperCase();
            const ar = /([a-z0-9-]+)(?:=["']([^"']*)["'])?/gi;
            let am;
            while ((am = ar.exec(rawAttrs)) !== null) {
                el._attrs.set(am[1], am[2] ?? '');
            }
            if (/<[a-z0-9-]+/i.test(inner)) {
                el.innerHTML = inner;
            } else {
                el._textContent = inner;
            }
            res.push(el);
        }
        return res;
    }

    class MockShadowRoot extends MockNode {
        constructor(host) {
            super('#shadow-root');
            this.host = host;
            this.isConnected = host.isConnected;
            this.adoptedStyleSheets = [];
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
        set innerHTML(val) {
            this.content.innerHTML = val;
        }
    }

    class MockHTMLElement extends MockNode {
        constructor() {
            super('div');
            this.shadowRoot = null;
            this.clientHeight = viewportHeight;
            this._rect = { top: 0, left: 0, width: 300, height: viewportHeight };
        }
        attachShadow() {
            this.shadowRoot = new MockShadowRoot(this);
            return this.shadowRoot;
        }
    }

    class MockResizeObserver {
        constructor(cb) {
            this.cb = cb;
            this.targets = new Set();
            this.disconnected = false;
            resizeObservers.push(this);
        }
        observe(target) {
            this.targets.add(target);
        }
        disconnect() {
            this.disconnected = true;
            this.targets.clear();
        }
        trigger(target) {
            if (!this.disconnected && this.targets.has(target)) {
                this.cb([{ target }]);
            }
        }
    }

    const registry = new Map();
    const customElements = {
        define(name, ctor) {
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
                return new MockTemplateElement();
            }
            const Ctor = registry.get(lower);
            const el = Ctor ? new Ctor() : new MockHTMLElement();
            el.tagName = lower.toUpperCase();
            if (lower === 'v-tree-item') {
                el.clientHeight = 24;
                el._rect = { top: 0, left: 0, width: 300, height: 24 };
            }
            return el;
        },
    };

    return {
        window: { document, customElements, HTMLElement: MockHTMLElement, CustomEvent: MockEvent },
        document,
        HTMLElement: MockHTMLElement,
        CustomEvent: MockEvent,
        MouseEvent: MockEvent,
        KeyboardEvent: MockEvent,
        DragEvent: MockEvent,
        CSSStyleSheet: MockCSSStyleSheet,
        ResizeObserver: MockResizeObserver,
        requestAnimationFrame: (cb) => {
            const id = nextRafId++;
            rafQueue.push({ id, cb });
            return id;
        },
        cancelAnimationFrame: (id) => {
            const idx = rafQueue.findIndex((x) => x.id === id);
            if (idx !== -1) {
                rafQueue.splice(idx, 1);
            }
        },
        flushRAF() {
            while (rafQueue.length > 0) {
                const batch = rafQueue.splice(0, rafQueue.length);
                for (const item of batch) {
                    item.cb(16);
                }
            }
        },
        resizeObservers,
    };
}

describe('@itharbors/ui-tree 单元测试', () => {
    describe('1. 数据扁平化与工具函数 (convertTreeToList / buildVisibleList / isDescendantOrSelf)', () => {
        const illegalList = [
            true, false,
            0, 1, 100,
            null, undefined,
            '', 'abc',
            {}, new ArrayBuffer(0), new Function(),
        ];

        illegalList.forEach((item) => {
            const str = (item + '').replace(/\n/g, '');
            it(`传入非法根对象返回空数组: ${str}`, () => {
                const list = convertTreeToList(item);
                deepStrictEqual(list, []);
            });
        });

        illegalList.forEach((item) => {
            const str = (item + '').replace(/\n/g, '');
            it(`数组内传入非法元素规范化为空节点: ${str}`, () => {
                const list = convertTreeToList([item]);
                deepStrictEqual(list[0], {
                    id: '0',
                    name: '',
                    fold: false,
                    arrow: false,
                    disabled: false,
                    tab: 0,
                    parentId: null,
                    index: 0,
                    data: typeof item === 'object' && item !== null ? item : {},
                });
            });
        });

        it('自动按树路径生成稳定 id（如 "0"、"0/0"、"0/0/0"）并维护 parentId 链与 index', () => {
            const treeList = [
                {
                    name: 'root0',
                    fold: true,
                    children: [
                        {
                            name: 'c0_0',
                            fold: true,
                            children: [
                                { name: 'c0_0_0', children: [] },
                            ],
                        },
                        { name: 'c0_1', children: [] },
                    ],
                },
                {
                    id: 'custom-root',
                    name: 'root1',
                    disabled: true,
                    children: [
                        { name: 'c1_0' },
                    ],
                },
            ];

            const list = convertTreeToList(treeList);
            strictEqual(list.length, 6);

            deepStrictEqual(
                list.map((x) => ({
                    id: x.id,
                    name: x.name,
                    tab: x.tab,
                    parentId: x.parentId,
                    index: x.index,
                    arrow: x.arrow,
                    disabled: x.disabled,
                })),
                [
                    { id: '0', name: 'root0', tab: 0, parentId: null, index: 0, arrow: true, disabled: false },
                    { id: '0/0', name: 'c0_0', tab: 1, parentId: '0', index: 1, arrow: true, disabled: false },
                    { id: '0/0/0', name: 'c0_0_0', tab: 2, parentId: '0/0', index: 2, arrow: true, disabled: false },
                    { id: '0/1', name: 'c0_1', tab: 1, parentId: '0', index: 3, arrow: true, disabled: false },
                    { id: 'custom-root', name: 'root1', tab: 0, parentId: null, index: 4, arrow: true, disabled: true },
                    { id: '1/0', name: 'c1_0', tab: 1, parentId: 'custom-root', index: 5, arrow: false, disabled: false },
                ],
            );
        });

        it('支持 isLeaf 显式控制折叠箭头（isLeaf=false 预留懒加载箭头，isLeaf=true 强制隐藏箭头）', () => {
            const list = convertTreeToList([
                { id: 'lazy', name: 'LazyNode', isLeaf: false },
                { id: 'forced-leaf', name: 'ForcedLeaf', isLeaf: true, children: [{ name: 'hidden' }] },
            ]);
            strictEqual(list[0].arrow, true);
            strictEqual(list[1].arrow, false);
        });

        it('buildVisibleList 支持折叠裁剪、关键字/谓词过滤（自动保留祖先链并展开命中路径，清空后恢复原 fold）', () => {
            const tree = [
                {
                    id: 'a',
                    name: 'SceneRoot',
                    fold: true, // 默认折叠
                    children: [
                        {
                            id: 'a1',
                            name: 'PlayerGroup',
                            fold: true,
                            children: [
                                { id: 'a1_1', name: 'EnergySword' },
                            ],
                        },
                        { id: 'a2', name: 'Camera' },
                    ],
                },
                { id: 'b', name: 'AudioManager' },
            ];

            const cache = convertTreeToList(tree);
            const idMap = buildIdMap(cache);

            // 1. 无过滤时：a 处于折叠态，仅显示根级 a 与 b
            const initialVisible = buildVisibleList(cache, idMap, null);
            deepStrictEqual(initialVisible.map((x) => x.id), ['a', 'b']);

            // 2. 关键字过滤（大小写不敏感匹配 "sword"）：自动保留并展开祖先链 a -> a1 -> a1_1
            const filtered = buildVisibleList(cache, idMap, normalizeFilter('SWORD'));
            deepStrictEqual(filtered.map((x) => x.id), ['a', 'a1', 'a1_1']);

            // 3. 清除过滤后：原 fold=true 未被破坏，恢复为 ['a', 'b']
            const restored = buildVisibleList(cache, idMap, normalizeFilter(null));
            deepStrictEqual(restored.map((x) => x.id), ['a', 'b']);
        });

        it('isDescendantOrSelf 准确识别自身与任意层级子孙节点', () => {
            const cache = convertTreeToList([
                {
                    id: 'p',
                    children: [
                        { id: 'c', children: [{ id: 'gc' }] },
                    ],
                },
                { id: 'other' },
            ]);
            const idMap = buildIdMap(cache);

            strictEqual(isDescendantOrSelf('p', 'p', idMap), true);
            strictEqual(isDescendantOrSelf('p', 'c', idMap), true);
            strictEqual(isDescendantOrSelf('p', 'gc', idMap), true);
            strictEqual(isDescendantOrSelf('c', 'p', idMap), false);
            strictEqual(isDescendantOrSelf('p', 'other', idMap), false);
        });
    });

    describe('2. <v-tree> 组件交互、虚拟滚动、选中、键盘导航与受控拖拽', () => {
        let env;
        let savedGlobals;

        const GLOBAL_KEYS = [
            'window',
            'document',
            'HTMLElement',
            'CustomEvent',
            'MouseEvent',
            'KeyboardEvent',
            'DragEvent',
            'CSSStyleSheet',
            'ResizeObserver',
            'requestAnimationFrame',
            'cancelAnimationFrame',
        ];

        beforeEach(() => {
            env = createTreeDOMEnv(120); // 120px / 24px = 5 行 + overscan 4 = 9 个池节点
            savedGlobals = {};
            for (const k of GLOBAL_KEYS) {
                savedGlobals[k] = globalThis[k];
                globalThis[k] = env[k];
            }
            for (const mod of [
                path.resolve(__dirname, '../../core/dist/index.js'),
                path.resolve(__dirname, '../../core/dist/element.js'),
                path.resolve(__dirname, '../../core/dist/theme.js'),
                path.resolve(__dirname, '../../core/dist/shadow-cache.js'),
                path.resolve(__dirname, '../dist/index.js'),
                path.resolve(__dirname, '../dist/element-tree.js'),
                path.resolve(__dirname, '../dist/element-item.js'),
            ]) {
                delete require.cache[mod];
            }
            require('../dist/index.js');
        });

        afterEach(() => {
            for (const k of GLOBAL_KEYS) {
                if (savedGlobals[k] === undefined) {
                    delete globalThis[k];
                } else {
                    globalThis[k] = savedGlobals[k];
                }
            }
        });

        it('虚拟滚动 DOM 池 = ceil(height/lineHeight) + overscan，支持 ResizeObserver 动态扩容与 XSS 安全文本渲染', () => {
            const $tree = document.createElement('v-tree');
            document.body.appendChild($tree);

            const items = Array.from({ length: 50 }, (_, i) => ({
                id: `item-${i}`,
                name: i === 0 ? '<img src=x onerror=alert(1)>' : `Row ${i}`,
            }));
            $tree.setTreeData(items);
            env.flushRAF();

            const $section = $tree.shadowRoot.querySelector('section.content');
            // 120 / 24 = 5 + overscan(4) = 9 个池化节点
            strictEqual($section.querySelectorAll('v-tree-item').length, 9);

            // 验证默认 textContent 安全写入（未解析为 <img> 子元素）
            const firstItem = $section.querySelectorAll('v-tree-item')[0];
            const $name = firstItem.shadowRoot.querySelector('[ref=name]');
            strictEqual($name.textContent, '<img src=x onerror=alert(1)>');
            strictEqual($name.querySelector('img'), null);

            // 容器高度变大为 240px -> 240 / 24 = 10 + 4 = 14 个池化节点
            $tree.clientHeight = 240;
            $tree._rect.height = 240;
            env.resizeObservers[0].trigger($tree);
            env.flushRAF();
            strictEqual($section.querySelectorAll('v-tree-item').length, 14);

            // 卸载后 ResizeObserver 自动 disconnect
            $tree.remove();
            strictEqual(env.resizeObservers[0].disconnected, true);
        });

        it('支持 single / multiple（Ctrl 切换、Shift 区间跳过 disabled）选中、折叠展开、过滤与 scrollToItem', () => {
            const $tree = document.createElement('v-tree');
            $tree.setAttribute('selection-mode', 'multiple');
            document.body.appendChild($tree);

            const selectionEvents = [];
            const foldEvents = [];
            $tree.addEventListener('selection-changed', (e) => selectionEvents.push(e.detail.selectedIds));
            $tree.addEventListener('fold-changed', (e) => foldEvents.push([e.detail.id, e.detail.fold]));

            $tree.setTreeData([
                { id: 'n1', name: 'Node 1' },
                { id: 'n2', name: 'Node 2 (disabled)', disabled: true },
                { id: 'n3', name: 'Node 3' },
                {
                    id: 'n4',
                    name: 'Folder 4',
                    fold: true,
                    children: [
                        { id: 'n4_1', name: 'Deep Child' },
                    ],
                },
            ]);
            env.flushRAF();

            const getRow = (id) =>
                $tree.shadowRoot
                    .querySelectorAll('v-tree-item')
                    .find((el) => el.getAttribute('data-item-id') === id);

            // 普通单击 n1
            getRow('n1').dispatchEvent(new MouseEvent('click', { bubbles: true }));
            deepStrictEqual($tree.getSelectedIds(), ['n1']);

            // Shift + 单击 n3：应选中 n1..n3 并自动跳过 disabled 的 n2
            getRow('n3').dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
            deepStrictEqual($tree.getSelectedIds(), ['n1', 'n3']);

            // Ctrl + 单击 n1：取消选中 n1，仅剩 n3
            getRow('n1').dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
            deepStrictEqual($tree.getSelectedIds(), ['n3']);
            strictEqual(selectionEvents.length, 3);

            // 定位失败不能展开被过滤的祖先。
            $tree.setFilter('Node 1');
            strictEqual($tree.scrollToItem('n4_1'), false);
            $tree.setFilter(null);
            env.flushRAF();
            strictEqual(getRow('n4_1'), undefined);

            // scrollToItem 自动展开折叠祖先 n4 并定位至 n4_1
            strictEqual($tree.scrollToItem('n4_1'), true);
            env.flushRAF();
            assert.ok(getRow('n4_1'), '展开后 n4_1 应出现在渲染池中');

            // 点击 n4 的折叠箭头收起子节点并触发 fold-changed
            const $arrow = getRow('n4').shadowRoot.querySelector('[ref=arrow]');
            $arrow.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
            env.flushRAF();
            deepStrictEqual(foldEvents, [['n4', true]]);
            strictEqual(getRow('n4_1'), undefined);
        });

        it('支持键盘导航（ArrowDown/Up/Right/Left/Home/End/Space）与受控拖拽 item-drop 事件（拦截自身及子孙落点）', () => {
            const $tree = document.createElement('v-tree');
            $tree.setAttribute('selection-mode', 'multiple');
            $tree.setAttribute('draggable-items', '');
            document.body.appendChild($tree);

            const drops = [];
            $tree.addEventListener('item-drop', (e) => drops.push(e.detail));

            $tree.setTreeData([
                {
                    id: 'folder',
                    name: 'Folder',
                    fold: true,
                    children: [
                        { id: 'child', name: 'Child' },
                    ],
                },
                { id: 'target', name: 'Target' },
            ]);
            env.flushRAF();

            // 键盘导航：ArrowDown 聚焦首行 folder -> ArrowRight 展开 folder -> ArrowRight 进入 child -> Space 选中 child
            $tree.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
            $tree.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
            $tree.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
            $tree.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', cancelable: true }));
            env.flushRAF();

            deepStrictEqual($tree.getSelectedIds(), ['child']);

            const getRow = (id) =>
                $tree.shadowRoot
                    .querySelectorAll('v-tree-item')
                    .find((el) => el.getAttribute('data-item-id') === id);

            const folderRow = getRow('folder');
            const childRow = getRow('child');
            const targetRow = getRow('target');
            targetRow._rect = { top: 100, left: 0, width: 300, height: 24 };

            // 1. 尝试把 folder 拖入其自身子节点 child：应被防环逻辑拦截，不触发 item-drop
            folderRow.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true }));
            childRow.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, clientY: 12 }));
            childRow.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true }));
            strictEqual(drops.length, 0);

            // 2. 把 folder 拖到 target 底部（80% 高度 -> position: 'after'）：成功派发受控 item-drop
            folderRow.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true }));
            targetRow.dispatchEvent(
                new DragEvent('dragover', { bubbles: true, cancelable: true, clientY: 100 + 21 }),
            );
            strictEqual(targetRow.getAttribute('drop-position'), 'after');
            targetRow.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true }));

            strictEqual(drops.length, 1);
            deepStrictEqual(drops[0].sourceIds, ['folder']);
            strictEqual(drops[0].targetId, 'target');
            strictEqual(drops[0].position, 'after');
        });
    });
});
