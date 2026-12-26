'use strict';

const assert = require('assert');
const { strictEqual, deepStrictEqual } = assert;
const path = require('path');

/**
 * 构建用于测试 <v-graph> / <v-graph-node> / <v-graph-node-param> 的轻量级 DOM + SVG + Canvas 2D 环境
 */
function createGraphDOMEnv(options = {}) {
    const { dpr = 2, width = 800, height = 600 } = options;
    const rafQueue = [];
    let nextRafId = 1;
    const resizeObservers = [];
    const canvasTransforms = [];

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
            this._rect = { x: 0, y: 0, left: 0, top: 0, right: 120, bottom: 40, width: 120, height: 40 };
            const styleProps = new Map();
            this.style = {
                setProperty: (k, v) => styleProps.set(k, String(v)),
                getPropertyValue: (k) => styleProps.get(k) || '',
                removeProperty: (k) => styleProps.delete(k),
            };
        }
        get firstChild() {
            return this.childNodes[0] || null;
        }
        get parentElement() {
            return this.parentNode && !String(this.parentNode.tagName).startsWith('#') ? this.parentNode : null;
        }
        getRootNode() {
            let cur = this;
            while (cur.parentNode) {
                cur = cur.parentNode;
            }
            return cur;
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
            return { ...this._rect };
        }
        addEventListener(type, fn, opts) {
            if (opts && typeof opts === 'object' && opts.signal) {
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
            const tag = this.tagName.toLowerCase();
            const Ctor = registry.get(tag);
            const copy = Ctor ? new Ctor() : createByTag(tag);
            copy.tagName = this.tagName;
            copy._textContent = this._textContent;
            copy._innerHTML = this._innerHTML;
            copy._rect = { ...this._rect };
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
            const parts = sel.split('>').map((s) => s.trim()).filter(Boolean);
            if (parts.length === 2) {
                const parents = this.querySelectorAll(parts[0]);
                const out = [];
                for (const p of parents) {
                    for (const child of p.childNodes) {
                        if (matchSingleSelector(child, parts[1])) {
                            out.push(child);
                        }
                    }
                }
                return out;
            }

            const out = [];
            const walk = (n) => {
                for (const c of n.childNodes) {
                    if (matchSingleSelector(c, sel)) {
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

    function matchSingleSelector(node, selector) {
        if (!node.tagName || node.tagName.startsWith('#')) {
            return false;
        }
        const s = selector.trim();
        if (s.includes('#')) {
            const [tagPart, idPart] = s.split('#');
            if (tagPart && node.tagName.toLowerCase() !== tagPart.toLowerCase()) {
                return false;
            }
            return node.getAttribute('id') === idPart;
        }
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

    function createCanvasElement() {
        const el = new MockHTMLElement();
        el.tagName = 'CANVAS';
        el.width = 0;
        el.height = 0;
        el.getContext = () => ({
            setTransform: (...args) => canvasTransforms.push(args),
            clearRect() {},
            beginPath() {},
            moveTo() {},
            lineTo() {},
            closePath() {},
            stroke() {},
            arc() {},
            fill() {},
        });
        return el;
    }

    function createByTag(lower) {
        if (lower === 'canvas') {
            return createCanvasElement();
        }
        if (lower === 'template') {
            return new MockTemplateElement();
        }
        const Ctor = registry.get(lower);
        const el = Ctor ? new Ctor() : new MockHTMLElement();
        el.tagName = lower.toUpperCase();
        if (lower === 'v-graph') {
            el._rect = { x: 0, y: 0, left: 0, top: 0, right: width, bottom: height, width, height };
            el.clientWidth = width;
            el.clientHeight = height;
        } else if (lower === 'v-graph-node') {
            el._rect = { x: 0, y: 0, left: 0, top: 0, right: 120, bottom: 40, width: 120, height: 40 };
        } else if (lower === 'v-graph-node-param') {
            el._rect = { x: 110, y: 15, left: 110, top: 15, right: 120, bottom: 25, width: 10, height: 10 };
        }
        return el;
    }

    function parseHTML(html) {
        const root = { childNodes: [] };
        const stack = [root];
        const tokenRe = /<!--[\s\S]*?-->|<\/([a-z0-9-]+)\s*>|<([a-z0-9-]+)([^>]*)>|([^<]+)/gi;
        let m;
        while ((m = tokenRe.exec(html)) !== null) {
            const [full, closeTag, openTag, rawAttrs, textNode] = m;
            if (full.startsWith('<!--')) {
                continue;
            }
            if (closeTag) {
                if (stack.length > 1) {
                    stack.pop();
                }
                continue;
            }
            if (openTag) {
                const selfClosing = /\/\s*$/.test(rawAttrs);
                const el = createByTag(openTag.toLowerCase());
                const ar = /([a-z0-9-]+)(?:=["']([^"']*)["'])?/gi;
                let am;
                while ((am = ar.exec(rawAttrs)) !== null) {
                    el._attrs.set(am[1], am[2] ?? '');
                }
                const parent = stack[stack.length - 1];
                el.parentNode = parent === root ? null : parent;
                parent.childNodes.push(el);
                if (!selfClosing) {
                    stack.push(el);
                }
                continue;
            }
            if (textNode && textNode.trim() && stack.length > 1) {
                const top = stack[stack.length - 1];
                if (top.childNodes.length === 0) {
                    top._textContent += textNode;
                }
            }
        }
        return root.childNodes;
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
        }
        attachShadow() {
            this.shadowRoot = new MockShadowRoot(this);
            return this.shadowRoot;
        }
        focus() {}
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
        unobserve(target) {
            this.targets.delete(target);
        }
        disconnect() {
            this.disconnected = true;
            this.targets.clear();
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

    const docListenerTarget = new MockHTMLElement();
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
            return createByTag(String(tag).toLowerCase());
        },
        createElementNS(_ns, tag) {
            return createByTag(String(tag).toLowerCase());
        },
        addEventListener: docListenerTarget.addEventListener.bind(docListenerTarget),
        removeEventListener: docListenerTarget.removeEventListener.bind(docListenerTarget),
        dispatchEvent: docListenerTarget.dispatchEvent.bind(docListenerTarget),
    };

    const window = {
        document,
        customElements,
        devicePixelRatio: dpr,
        HTMLElement: MockHTMLElement,
        CustomEvent: MockEvent,
        getComputedStyle: () => ({ getPropertyValue: () => '' }),
    };

    return {
        window,
        document,
        HTMLElement: MockHTMLElement,
        CustomEvent: MockEvent,
        PointerEvent: MockEvent,
        MouseEvent: MockEvent,
        WheelEvent: MockEvent,
        KeyboardEvent: MockEvent,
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
        canvasTransforms,
        resizeObservers,
    };
}

describe('@itharbors/ui-graph 节点图单元测试', () => {
    let env;
    let savedGlobals;
    let graphModule;

    const GLOBAL_KEYS = [
        'window',
        'document',
        'HTMLElement',
        'CustomEvent',
        'PointerEvent',
        'MouseEvent',
        'WheelEvent',
        'KeyboardEvent',
        'CSSStyleSheet',
        'ResizeObserver',
        'requestAnimationFrame',
        'cancelAnimationFrame',
    ];

    beforeEach(() => {
        env = createGraphDOMEnv({ dpr: 2, width: 800, height: 600 });
        savedGlobals = {};
        for (const k of GLOBAL_KEYS) {
            savedGlobals[k] = globalThis[k];
            globalThis[k] = env[k];
        }

        // 清理 core 与 graph 的 require 缓存以重新绑定当前测试桩环境
        for (const key of Object.keys(require.cache)) {
            if (key.includes(path.join('element', 'core', 'dist')) || key.includes(path.join('element', 'graph', 'dist'))) {
                delete require.cache[key];
            }
        }
        graphModule = require('../dist/index.js');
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

    describe('1. 几何交点、ParamConnectData 与正交曼哈顿折线算法', () => {
        it('intersect 对水平、垂直、斜向及重合中心均无 NaN 并精确返回命中边与主轴', () => {
            const { intersect } = graphModule;

            // 矩形 [0, 100] x [0, 60]，中心 (50, 30)
            // 1. 纯水平向右 -> 命中右边 x=100, y=30, axis=0
            deepStrictEqual(intersect(50, 30, 200, 30, 0, 0, 100, 60), [100, 30, 0]);
            // 2. 纯水平向左 -> 命中左边 x=0, y=30, axis=0
            deepStrictEqual(intersect(50, 30, -100, 30, 0, 0, 100, 60), [0, 30, 0]);
            // 3. 纯垂直向下 -> 命中底边 x=50, y=60, axis=1
            deepStrictEqual(intersect(50, 30, 50, 200, 0, 0, 100, 60), [50, 60, 1]);
            // 4. 纯垂直向上 -> 命中顶边 x=50, y=0, axis=1
            deepStrictEqual(intersect(50, 30, 50, -120, 0, 0, 100, 60), [50, 0, 1]);
            // 5. 两点重合 -> 安全返回原坐标，绝不产生 NaN
            const same = intersect(50, 30, 50, 30, 0, 0, 100, 60);
            strictEqual(Number.isNaN(same[0]), false);
            strictEqual(Number.isNaN(same[1]), false);
        });

        it('ParamConnectData 基于内存几何尺寸完成 shortest 与 snap 边框定位', () => {
            const { ParamConnectData } = graphModule;
            const nodeA = { type: 'a', position: { x: 0, y: 0 }, details: {} };
            const nodeB = { type: 'b', position: { x: 300, y: 0 }, details: {} };
            const line = { type: 'straight', details: {}, input: { node: 'a' }, output: { node: 'b' } };

            const data = new ParamConnectData(
                line,
                2, // scale = 2
                undefined,
                undefined,
                nodeA,
                nodeB,
                { width: 100, height: 60 },
                { width: 100, height: 60 },
            );

            // 初始中心：(50, 30) -> (350, 30)
            strictEqual(data.x1, 50);
            strictEqual(data.y1, 30);
            strictEqual(data.x2, 350);
            strictEqual(data.y2, 30);

            data.transform('shortest', 'shortest');
            // A 右边框 (100, 30) -> B 左边框 (300, 30)
            strictEqual(data.x1, 100);
            strictEqual(data.y1, 30);
            strictEqual(data.x2, 300);
            strictEqual(data.y2, 30);
        });

        it('computeOrthogonalWaypoints 生成严格正交折点，buildRoundedOrthogonalPath 生成二次贝塞尔圆角', () => {
            const { computeOrthogonalWaypoints, buildRoundedOrthogonalPath } = graphModule;

            const pts = computeOrthogonalWaypoints({
                x1: 100,
                y1: 50,
                x2: 320,
                y2: 210,
                r1: 'right',
                r2: 'left',
                d1: 0,
                d2: 0,
            });

            assert.ok(pts.length >= 4);
            // 验证每一段严格正交（dx === 0 或 dy === 0）
            for (let i = 1; i < pts.length; i++) {
                const dx = Math.abs(pts[i].x - pts[i - 1].x);
                const dy = Math.abs(pts[i].y - pts[i - 1].y);
                assert.ok(dx < 0.01 || dy < 0.01, `非正交线段: (${pts[i - 1].x},${pts[i - 1].y})->(${pts[i].x},${pts[i].y})`);
            }

            const svgPath = buildRoundedOrthogonalPath(pts, 8);
            assert.ok(svgPath.startsWith('M100,50 '));
            assert.ok(svgPath.includes(' Q'), '应包含二次贝塞尔圆角指令 Q');
            assert.ok(svgPath.endsWith('L320,210'));
        });
    });

    describe('2. 二级通配符注册表 (manager.ts)', () => {
        it('节点、连线与图配置遵循 (graphType, subType) -> (*, subType) -> (*, *) 三级回退链', () => {
            const {
                registerNode,
                queryNode,
                queryLine,
                registerGraphOption,
                queryGraphOption,
            } = graphModule;

            const globalWidget = { template: '<div>global</div>', style: '', onInit() {}, onUpdate() {} };
            const scopedWidget = { template: '<div>scoped</div>', style: '', onInit() {}, onUpdate() {} };

            registerNode('*', 'shared-widget', globalWidget);
            registerNode('blueprint', 'shared-widget', scopedWidget);

            // 1. 精确命中 (blueprint, shared-widget)
            strictEqual(queryNode('blueprint', 'shared-widget'), scopedWidget);
            // 2. 其他图类型回退至 (*, shared-widget)
            strictEqual(queryNode('other-graph', 'shared-widget'), globalWidget);
            // 3. 未知节点类型回退至 (*, *)
            strictEqual(queryNode('blueprint', 'non-existent'), queryNode('*', '*'));

            // 内置三种全局连线器 straight / curve / orthogonal 均已就绪
            assert.notStrictEqual(queryLine('any', 'orthogonal'), queryLine('any', 'straight'));
            assert.strictEqual(queryLine('any', 'unknown-line'), queryLine('*', 'curve'));

            // 图配置继承与覆盖
            registerGraphOption('*', { gridSize: 40, snapToGrid: true });
            registerGraphOption('shader-graph', { gridSize: 25 });
            const merged = queryGraphOption('shader-graph');
            strictEqual(merged.gridSize, 25);
            strictEqual(merged.snapToGrid, true);
        });
    });

    describe('3. 视口数学模型、光标中心缩放、HiDPI 网格与序列化导航', () => {
        it('convertCoordinate 与滚轮 Zoom-to-Cursor 保持光标下世界坐标恒定，Canvas 按 DPR 放大物理像素', () => {
            const $graph = document.createElement('v-graph');
            document.body.appendChild($graph);
            env.flushRAF();

            // 800x600 视口 + DPR=2 => Canvas 物理像素应为 1600x1200，且调用了 ctx.setTransform(2,0,0,2,0,0)
            const $canvas = $graph.shadowRoot.querySelector('canvas#meshes');
            strictEqual($canvas.width, 1600);
            strictEqual($canvas.height, 1200);
            assert.ok(env.canvasTransforms.some((t) => t[0] === 2 && t[3] === 2));

            // 光标位于 (sx=600, sy=450)，记录缩放前的世界坐标
            const beforeWorld = $graph.convertCoordinate(600, 450);
            strictEqual(beforeWorld.x, 200);
            strictEqual(beforeWorld.y, 150);

            // 触发向上滚轮放大（clientX=600, clientY=450）
            $graph.dispatchEvent(
                new WheelEvent('wheel', {
                    deltaY: -100,
                    clientX: 600,
                    clientY: 450,
                    cancelable: true,
                }),
            );
            env.flushRAF();

            assert.ok($graph.getProperty('scale') > 1);
            const afterWorld = $graph.convertCoordinate(600, 450);
            assert.ok(Math.abs(afterWorld.x - beforeWorld.x) < 1e-6);
            assert.ok(Math.abs(afterWorld.y - beforeWorld.y) < 1e-6);
        });

        it('reserves line IDs across frames and leaves the graph intact on invalid imports', () => {
            const graph = document.createElement('v-graph');
            document.body.appendChild(graph);
            const removed = [];
            graph.addEventListener('line-removed', e => removed.push(e.detail.id));
            for (const [i, id] of ['a', 'b', 'c', 'd'].entries()) {
                graph.addNode({ type: 'node', position: { x: i * 150, y: 0 }, details: { title: id } }, id);
            }
            const edge = (a, b) => ({ type: 'curve', details: {}, input: { node: a }, output: { node: b } });
            const ab = edge('a', 'b');
            const cd = edge('c', 'd');
            strictEqual(graph.addLine(ab, 'pending'), 'pending');
            strictEqual(graph.addLine(cd, 'pending'), undefined);
            strictEqual(graph.removeLine('pending'), ab);
            deepStrictEqual(removed, []);
            strictEqual(graph.addLine(ab, 'edge'), 'edge');
            env.flushRAF();
            strictEqual(graph.addLine(cd, 'edge'), undefined);
            strictEqual(graph.getLine('edge'), ab);
            const snapshot = graph.exportGraph();
            for (const data of [{}, { ...snapshot, version: 2 }, { ...snapshot, nodes: {} },
                { ...snapshot, lines: { broken: { type: 'curve' } } }]) {
                graph.importGraph(data);
                deepStrictEqual(graph.exportGraph(), snapshot);
            }
            strictEqual(graph.removeLine('edge'), ab);
            strictEqual(graph.addLine(cd, 'edge'), 'edge');
            graph.removeNode('a');
            env.flushRAF();
            strictEqual(graph.getLine('edge'), cd);
            deepStrictEqual(removed, ['edge']);
        });

        it('支持无 setTimeout(20) 同帧确定性 addNode + addLine、邻接级联删除、fitView/focusNode 与导入导出', () => {
            const { registerNode } = graphModule;

            registerNode('bp-test', 'math-node', {
                template: `
                    <div class="title"></div>
                    <v-graph-node-param name="inNum" direction="input" type="number" role="left"></v-graph-node-param>
                    <v-graph-node-param name="inStr" direction="input" type="string" role="left"></v-graph-node-param>
                    <v-graph-node-param name="outNum" direction="output" type="number" role="right"></v-graph-node-param>
                `,
                style: ':host { width: 120px; height: 40px; }',
                onInit(details) {
                    this.shadowRoot.querySelector('.title').textContent = details.title || '';
                },
                onUpdate() {},
            });

            const $graph = document.createElement('v-graph');
            $graph.setAttribute('type', 'bp-test');
            document.body.appendChild($graph);
            env.flushRAF();

            const events = [];
            $graph.addEventListener('node-added', (e) => events.push(['node-added', e.detail.id]));
            $graph.addEventListener('line-added', (e) => events.push(['line-added', e.detail.id]));
            $graph.addEventListener('line-removed', (e) => events.push(['line-removed', e.detail.id]));
            $graph.addEventListener('node-removed', (e) => events.push(['node-removed', e.detail.id]));

            // 同一同步代码块内连续调用 addNode 与 addLine（无任何 setTimeout 等待！）
            const n1 = $graph.addNode(
                { type: 'math-node', position: { x: -200, y: -100 }, details: { title: 'Add<T>' } },
                'n1',
            );
            const n2 = $graph.addNode(
                { type: 'math-node', position: { x: 200, y: 100 }, details: { title: 'Output' } },
                'n2',
            );

            // 合法连线：number -> number
            $graph.addLine(
                {
                    type: 'orthogonal',
                    details: { weight: 1 },
                    input: { node: n1, param: 'outNum' },
                    output: { node: n2, param: 'inNum' },
                },
                'valid-line',
            );

            // 非法连线：number -> string（应被默认 lineFilter 在单帧 Step 3 自动剔除）
            $graph.addLine(
                {
                    type: 'orthogonal',
                    details: {},
                    input: { node: n1, param: 'outNum' },
                    output: { node: n2, param: 'inStr' },
                },
                'invalid-type-line',
            );

            // 仅推进一帧 rAF，全部完成挂载与校验！
            env.flushRAF();

            strictEqual($graph.getLine('valid-line')?.type, 'orthogonal');
            strictEqual($graph.getLine('invalid-type-line'), undefined);
            deepStrictEqual(events, [
                ['node-added', 'n1'],
                ['node-added', 'n2'],
                ['line-added', 'valid-line'],
            ]);

            // 验证两个同类 <v-graph-node> 严格共享同一个 CSSStyleSheet
            const $el1 = $graph.queryNodeElement('n1');
            const $el2 = $graph.queryNodeElement('n2');
            strictEqual(
                $el1.shadowRoot.adoptedStyleSheets[0],
                $el2.shadowRoot.adoptedStyleSheets[0],
            );

            // 验证序列化快照 exportGraph & importGraph
            $graph.focusNode('n2');
            const snapshot = $graph.exportGraph();
            strictEqual(snapshot.version, 1);
            deepStrictEqual(Object.keys(snapshot.nodes), ['n1', 'n2']);
            deepStrictEqual(Object.keys(snapshot.lines), ['valid-line']);

            // 验证级联删除：删除 n1 时必须先派发关联边的 line-removed，再派发 node-removed，不留悬空边
            events.length = 0;
            $graph.removeNode('n1');
            strictEqual($graph.getLine('valid-line'), undefined);
            deepStrictEqual(events, [
                ['line-removed', 'valid-line'],
                ['node-removed', 'n1'],
            ]);

            // 从快照完整恢复并执行 fitView
            $graph.importGraph(snapshot);
            env.flushRAF();
            strictEqual(Object.keys($graph.exportGraph().nodes).length, 2);
            strictEqual(Object.keys($graph.exportGraph().lines).length, 1);

            $graph.fitView(40);
            assert.ok($graph.getProperty('scale') >= 0.2 && $graph.getProperty('scale') <= 3.0);
        });

        it('统一在 <v-graph> 宿主派发框选/取消选中/selection-changed 事件，并支持双模式连线与 Delete 键删除', () => {
            require('../dist/theme/flow-chart.js');

            const $graph = document.createElement('v-graph');
            $graph.setAttribute('type', 'flow-chart');
            $graph.setAttribute('auto-delete', '');
            document.body.appendChild($graph);

            $graph.addNode({ type: 'node', position: { x: 0, y: 0 }, details: { label: 'Map<string, Node>' } }, 'a');
            $graph.addNode({ type: 'node', position: { x: 300, y: 200 }, details: { label: 'Target' } }, 'b');
            env.flushRAF();

            // 验证内置主题 XSS 安全文本渲染：尖括号原样保留
            const $nodeA = $graph.queryNodeElement('a');
            strictEqual($nodeA.shadowRoot.querySelector('.content').textContent, 'Map<string, Node>');

            const hostEvents = [];
            for (const name of ['node-selected', 'node-unselected', 'selection-changed', 'node-connected', 'delete-requested']) {
                $graph.addEventListener(name, (e) => hostEvents.push([name, e.detail]));
            }

            // 1. 框选命中节点 a（世界坐标 (0,0)..(120,40) 对应画布屏幕坐标 (400,300)..(520,340)）
            $graph.setProperty('selectBox', { x: 390, y: 290, w: 150, h: 70 });
            env.flushRAF();
            $graph.setProperty('selectBox', { x: 0, y: 0, w: 0, h: 0 });
            env.flushRAF();

            deepStrictEqual($graph.getSelectedNodeList().map((x) => x.id), ['a']);
            strictEqual(hostEvents[0][0], 'node-selected');
            strictEqual(hostEvents[0][1].id, 'a');
            strictEqual(hostEvents[1][0], 'selection-changed');

            // 2. clearAllBlockSelected 统一在 <v-graph> 宿主触发 node-unselected（修复旧版派发在 $node 上的缺陷）
            hostEvents.length = 0;
            $graph.clearAllBlockSelected();
            strictEqual(hostEvents[0][0], 'node-unselected');
            strictEqual(hostEvents[0][1].id, 'a');
            strictEqual(hostEvents[1][0], 'selection-changed');

            // 3. Click-to-Connect 模式：先在 a 启动连接 -> 移动指针 -> 在 b 完成连接 -> 宿主触发 node-connected
            hostEvents.length = 0;
            $graph.startConnect('orthogonal', 'a');
            strictEqual($graph.hasConnect(), true);
            $graph.startConnect('orthogonal', 'b');
            strictEqual($graph.hasConnect(), false);
            strictEqual(hostEvents[0][0], 'node-connected');
            strictEqual(hostEvents[0][1].line.input.node, 'a');
            strictEqual(hostEvents[0][1].line.output.node, 'b');
            strictEqual('__fake' in hostEvents[0][1].line.output, false);

            // 4. 键盘 Delete 触发可取消的 delete-requested，配合 auto-delete 自动删除选中节点
            $nodeA.select({ clearLines: true, clearNodes: true });
            hostEvents.length = 0;

            // 先测试外部 preventDefault() 拦截自动删除
            const cancelOnce = (e) => e.preventDefault();
            $graph.addEventListener('delete-requested', cancelOnce);
            $graph.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', cancelable: true }));
            assert.ok($graph.getNode('a'), 'preventDefault 后不应自动删除');
            $graph.removeEventListener('delete-requested', cancelOnce);

            // 未拦截时 auto-delete 自动移除选中节点
            $graph.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', cancelable: true }));
            assert.ok(hostEvents.some((x) => x[0] === 'delete-requested'));
            strictEqual($graph.getNode('a'), undefined);
        });

        it('拖拽节点与 Space+左键平移全程保持 #lines 可见（无 hidden），支持 snapToGrid 吸附、Drag-to-Connect 与 Esc 取消', () => {
            const { registerGraphOption, registerNode } = graphModule;

            registerGraphOption('snap-graph', {
                snapToGrid: true,
                snapSize: 20,
            });
            registerNode('snap-graph', 'port-node', {
                template: `
                    <v-graph-node-param name="in" direction="input" type="exec" role="left"></v-graph-node-param>
                    <v-graph-node-param name="out" direction="output" type="exec" role="right"></v-graph-node-param>
                `,
                style: '',
                onInit() {
                    this.bindDefaultParamEvent();
                    this.bindDefaultMoveEvent();
                },
                onUpdate() {},
            });

            const $graph = document.createElement('v-graph');
            $graph.setAttribute('type', 'snap-graph');
            document.body.appendChild($graph);

            $graph.addNode({ type: 'port-node', position: { x: 0, y: 0 }, details: {} }, 'p1');
            $graph.addNode({ type: 'port-node', position: { x: 200, y: 0 }, details: {} }, 'p2');
            $graph.addLine(
                {
                    type: 'curve',
                    details: {},
                    input: { node: 'p1', param: 'out' },
                    output: { node: 'p2', param: 'in' },
                },
                'l1',
            );
            env.flushRAF();

            const $linesSvg = $graph.shadowRoot.querySelector('svg#lines');
            const $node1 = $graph.queryNodeElement('p1');
            const $node2 = $graph.queryNodeElement('p2');

            // 1. 拖拽节点 p1 移动 (33, 47) -> 开启 snapSize=20 后应吸附到 (40, 40)，且拖拽中 #lines 绝无 hidden 属性
            const moveRecords = [];
            $graph.addEventListener('node-position-changed', (e) => moveRecords.push(e.detail.moveList));

            $node1.dispatchEvent(new PointerEvent('pointerdown', { button: 0, clientX: 100, clientY: 100 }));
            document.dispatchEvent(new PointerEvent('pointermove', { clientX: 133, clientY: 147 }));
            strictEqual($linesSvg.hasAttribute('hidden'), false, '拖拽节点期间 #lines 必须保持可见');
            env.flushRAF();
            document.dispatchEvent(new PointerEvent('pointerup', { clientX: 133, clientY: 147 }));

            deepStrictEqual($graph.getNode('p1').position, { x: 40, y: 40 });
            strictEqual(moveRecords.length, 1);
            deepStrictEqual(moveRecords[0][0].target, { x: 40, y: 40 });

            // 2. Space + 左键拖拽平移画布：#lines 全程保持可见且 offset 准确更新
            $graph.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ' }));
            $graph.dispatchEvent(new PointerEvent('pointerdown', { button: 0, clientX: 200, clientY: 200 }));
            document.dispatchEvent(new PointerEvent('pointermove', { clientX: 250, clientY: 230 }));
            strictEqual($linesSvg.hasAttribute('hidden'), false, '平移画布期间 #lines 必须保持可见');
            document.dispatchEvent(new PointerEvent('pointerup', { clientX: 250, clientY: 230 }));
            $graph.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ' }));
            deepStrictEqual($graph.getProperty('offset'), { x: 50, y: 30 });

            // 3. Drag-to-Connect：从 p1 的 out 端口按住拖拽到 p2 的 in 端口释放 -> 直接触发 node-connected
            const connected = [];
            $graph.addEventListener('node-connected', (e) => connected.push(e.detail.line));

            const $p1Out = $node1.shadowRoot.querySelector('v-graph-node-param[name="out"]');
            const $p2In = $node2.shadowRoot.querySelector('v-graph-node-param[name="in"]');

            $p1Out.dispatchEvent(new PointerEvent('pointerdown', { button: 0, clientX: 150, clientY: 100 }));
            document.dispatchEvent(new PointerEvent('pointermove', { clientX: 300, clientY: 100 }));
            strictEqual($graph.hasConnect(), true);

            const upEvt = new PointerEvent('pointerup', { button: 0, clientX: 310, clientY: 100 });
            upEvt.target = $p2In;
            document.dispatchEvent(upEvt);

            strictEqual($graph.hasConnect(), false);
            strictEqual(connected.length, 1);
            deepStrictEqual(connected[0].input, { node: 'p1', param: 'out' });
            deepStrictEqual(connected[0].output, { node: 'p2', param: 'in' });

            // 4. Click-to-Connect 按下 Escape 取消预览线
            $p1Out.dispatchEvent(new PointerEvent('pointerdown', { button: 0, clientX: 150, clientY: 100 }));
            document.dispatchEvent(new PointerEvent('pointerup', { button: 0, clientX: 150, clientY: 100 }));
            strictEqual($graph.hasConnect(), true);
            $graph.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
            strictEqual($graph.hasConnect(), false);
        });

        it('开箱提供全局通用卡片骨架节点 (*, node) 与无边框文本批注节点 (*, text)', () => {
            const $graph = document.createElement('v-graph');
            $graph.setAttribute('type', 'unregistered-custom-canvas');
            document.body.appendChild($graph);

            $graph.addNode(
                {
                    type: 'node',
                    position: { x: 40, y: 60 },
                    details: {
                        title: 'Mapper Node',
                        content: 'Transform payload',
                        inputs: [{ name: 'inA', label: 'Input A' }, 'inB'],
                        outputs: [{ name: 'outX', label: 'Output X' }],
                    },
                },
                'g-card',
            );
            $graph.addNode(
                {
                    type: 'text',
                    position: { x: 40, y: 10 },
                    details: { text: 'Section Annotation' },
                },
                'g-note',
            );
            env.flushRAF();

            const $card = $graph.queryNodeElement('g-card');
            const $note = $graph.queryNodeElement('g-note');
            strictEqual(Boolean($card), true, '通用 node 节点应成功挂载');
            strictEqual(Boolean($note), true, '通用 text 节点应成功挂载');

            const $header = $card.shadowRoot.querySelector('[part="header"]');
            const $body = $card.shadowRoot.querySelector('[part="body"]');
            const $ports = $card.shadowRoot.querySelector('[part="ports"]');
            strictEqual($header.textContent, 'Mapper Node');
            strictEqual($body.textContent, 'Transform payload');
            strictEqual($ports.hasAttribute('hidden'), false);
            strictEqual($card.shadowRoot.querySelectorAll('v-graph-node-param[direction="input"]').length, 2);
            strictEqual($card.shadowRoot.querySelectorAll('v-graph-node-param[direction="output"]').length, 1);

            const $noteText = $note.shadowRoot.querySelector('[part="text"]');
            strictEqual($noteText.textContent, 'Section Annotation');
        });
    });
});
