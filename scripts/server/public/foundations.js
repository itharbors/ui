'use strict';

import { CEM_PACKAGE_SIZES, CEM_TOKENS, CEM_ELEMENTS_BY_TAG } from './registry.js';

export function renderOverview(container) {
    const totalElements = Object.keys(CEM_ELEMENTS_BY_TAG).length;
    container.innerHTML = `
<div class="foundation-page">
    <div class="page-header">
        <div class="page-title-row">
            <div class="page-title-left">
                <h1 class="page-title">Overview &amp; Taxonomy</h1>
                <span class="tag-chip">@itharbors/ui</span>
            </div>
            <div class="meta-badges">
                <span class="badge">Skeleton-First</span>
                <span class="badge">Zero Dependencies</span>
                <a class="badge badge-mono" href="/custom-elements.json" target="_blank" rel="noopener">CEM v2.1</a>
                <a class="badge badge-mono" href="/blueprints.json" target="_blank" rel="noopener">blueprints.json</a>
                <a class="badge badge-mono" href="/llms.txt" target="_blank" rel="noopener">llms.txt</a>
            </div>
        </div>
        <p class="page-desc">“给 UI 的框，把视觉样式权交给上层。” — 零外部运行时依赖、极简线框基态的通用 Web Components 框架。全站契约表与 Gzip 指标均由 TypeScript AST 构建期生成的 <code>custom-elements.json</code> 同源驱动。</p>
    </div>

    <div class="kpi-strip">
        <div class="kpi-box"><div class="kpi-val">${CEM_PACKAGE_SIZES.core.ownGzipKB} KB</div><div class="kpi-lbl">ui-core 底座 Gzip</div></div>
        <div class="kpi-box"><div class="kpi-val">${CEM_PACKAGE_SIZES.primitives.ownGzipKB} KB</div><div class="kpi-lbl">ui-primitives 10 原语合计 Gzip</div></div>
        <div class="kpi-box"><div class="kpi-val">6 / ${totalElements}</div><div class="kpi-lbl">正交元素分类 / 已注册 &lt;v-*&gt; 元素</div></div>
        <div class="kpi-box"><div class="kpi-val">0 deps</div><div class="kpi-lbl">纯浏览器原生标准实现</div></div>
    </div>

    <section class="spec-block">
        <h2>1. 节点怎么分类？（Node Taxonomy）</h2>
        <p>框架中的“节点”在两个正交维度上分层：<strong>DOM 渲染层节点（5 类）</strong>与 <strong>&lt;v-graph&gt; 画布拓扑节点（5 类）</strong>。</p>
        <div class="card-box">
            <table class="bp-table">
                <thead>
                    <tr>
                        <th>DOM 渲染层节点</th>
                        <th>所在 DOM 域</th>
                        <th>核心职责与定制通道</th>
                        <th>Tab 焦点</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td class="col-name">Host Element Node</td>
                        <td>业务文档树 (<code>v-*</code>)</td>
                        <td>唯一公开实例边界；承载属性、反射状态、派发 CustomEvent</td>
                        <td><span class="badge badge-focus-host">视分类而定</span></td>
                    </tr>
                    <tr>
                        <td class="col-name">Shadow Part Node</td>
                        <td>Shadow DOM 内部</td>
                        <td>封装盒模型与原生控件；通过 <code>::part()</code> / <code>exportparts</code> 暴露</td>
                        <td><span class="badge badge-focus-proxy">代理内聚焦</span></td>
                    </tr>
                    <tr>
                        <td class="col-name">Slotted Content Node</td>
                        <td>宿主 Light DOM</td>
                        <td>业务写入 <code>&lt;slot&gt;</code> 的图标/文本/选项，保留全局 CSS 作用域</td>
                        <td><span class="badge badge-focus-none">随投射元素</span></td>
                    </tr>
                    <tr>
                        <td class="col-name">Top-Layer Overlay Node</td>
                        <td>Top Layer (<code>popover</code>)</td>
                        <td>逃逸祖先 <code>overflow: hidden</code> 与 <code>z-index</code> 层叠上下文</td>
                        <td><span class="badge badge-focus-none">外壳不抢焦</span></td>
                    </tr>
                    <tr>
                        <td class="col-name">Virtualized Pool Node</td>
                        <td>引擎容器内部</td>
                        <td>恒定物理 DOM 池（如 <code>&lt;v-tree-item&gt;</code>），高频改绑数据切片</td>
                        <td><span class="badge badge-focus-roving">容器漫游</span></td>
                    </tr>
                </tbody>
            </table>
        </div>

        <div class="card-box">
            <table class="bp-table">
                <thead>
                    <tr>
                        <th>&lt;v-graph&gt; 画布拓扑节点</th>
                        <th>注册键</th>
                        <th>端口能力</th>
                        <th>职责定位</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td class="col-name">通用结构骨架节点</td>
                        <td class="col-mono">('*', 'node')</td>
                        <td>动态 inputs / outputs</td>
                        <td>全局内置三段式（header / body / ports）线框卡片节点</td>
                    </tr>
                    <tr>
                        <td class="col-name">通用文本批注节点</td>
                        <td class="col-mono">('*', 'text')</td>
                        <td>无默认端口</td>
                        <td>全局内置透明无框文字节点，用于画布注释与标题</td>
                    </tr>
                    <tr>
                        <td class="col-name">领域主题预设节点</td>
                        <td class="col-mono">(graphType, type)</td>
                        <td>按主题约定</td>
                        <td>如 <code>flow-chart</code> 流程图、<code>class-diagram</code> UML 类图节点</td>
                    </tr>
                    <tr>
                        <td class="col-name">端口锚点子节点</td>
                        <td class="col-mono">&lt;v-graph-node-param&gt;</td>
                        <td>自身为连接柄</td>
                        <td>声明 <code>direction</code>、切线朝向 <code>role</code> 与数据类型 <code>type</code></td>
                    </tr>
                    <tr>
                        <td class="col-name">容错兜底诊断节点</td>
                        <td class="col-mono">('*', 'unknown')</td>
                        <td>无</td>
                        <td>未注册 <code>node.type</code> 时安全降级展示，避免画布崩溃</td>
                    </tr>
                </tbody>
            </table>
        </div>
    </section>

    <section class="spec-block">
        <h2>2. 元素怎么分类？（6 大正交分类）</h2>
        <div class="cat-cards">
            <div class="cat-item">
                <div class="cat-item-head"><h3>1. Display</h3><span class="badge badge-focus-none">Non-Focusable</span></div>
                <p>排版与静态展示。无交互事件、不可聚焦，仅映射语义色阶与排版。</p>
                <div class="cat-links"><a href="#/elements/text">v-text</a></div>
            </div>
            <div class="cat-item">
                <div class="cat-item-head"><h3>2. Layout</h3><span class="badge badge-focus-none">Non-Focusable</span></div>
                <p>空间组织与分隔。被动容器不抢焦，通过命名插槽自动显隐头尾。</p>
                <div class="cat-links"><a href="#/elements/panel">v-panel</a><a href="#/elements/divider">v-divider</a></div>
            </div>
            <div class="cat-item">
                <div class="cat-item-head"><h3>3. Action</h3><span class="badge badge-focus-host">Host-Focusable</span></div>
                <p>瞬态动作触发，支持 Enter/Space 激活、禁用/加载拦截与表单联动。</p>
                <div class="cat-links"><a href="#/elements/button">v-button</a></div>
            </div>
            <div class="cat-item">
                <div class="cat-item-head"><h3>4. Forms</h3><span class="badge badge-focus-proxy">4A / 4B</span></div>
                <p>4A 文本/数值代理聚焦；4B 布尔/选择宿主或触发器单站聚焦。</p>
                <div class="cat-links"><a href="#/elements/input">v-input</a><a href="#/elements/number">v-number</a><a href="#/elements/checkbox">v-checkbox</a><a href="#/elements/switch">v-switch</a><a href="#/elements/select">v-select</a></div>
            </div>
            <div class="cat-item">
                <div class="cat-item-head"><h3>5. Overlays</h3><span class="badge badge-focus-none">Non-Focusable</span></div>
                <p>脱离普通文档流的浮层定位底座，支持 Top Layer 逃逸与 flip/shift。</p>
                <div class="cat-links"><a href="#/elements/popup">v-popup</a></div>
            </div>
            <div class="cat-item">
                <div class="cat-item-head"><h3>6. Engines</h3><span class="badge badge-focus-roving">Roving-Focus</span></div>
                <p>复合虚拟化树与三层混合画布引擎，单站聚焦配合快捷键漫游。</p>
                <div class="cat-links"><a href="#/elements/tree">v-tree</a><a href="#/elements/graph">v-graph</a></div>
            </div>
        </div>
    </section>

    <section class="spec-block">
        <h2>3. 行为与焦点矩阵（Behavioral Matrix）</h2>
        <div class="filter-pills" id="ov-filters">
            <button class="f-pill active" data-f="all" type="button">All (12)</button>
            <button class="f-pill" data-f="none" type="button">Non-Focusable (4)</button>
            <button class="f-pill" data-f="host" type="button">Host-Focusable (4)</button>
            <button class="f-pill" data-f="proxy" type="button">Delegated-Focus (2)</button>
            <button class="f-pill" data-f="roving" type="button">Composite-Roving (2)</button>
        </div>
        <div class="card-box">
            <table class="bp-table" id="ov-matrix">
                <thead>
                    <tr>
                        <th>Element</th>
                        <th>Focus Model</th>
                        <th>Keyboard</th>
                        <th>Reflected States</th>
                        <th>Events / ARIA</th>
                    </tr>
                </thead>
                <tbody>
                    <tr data-f="none"><td class="col-name"><a href="#/elements/text">v-text</a></td><td><span class="badge badge-focus-none">Non-Focusable</span></td><td>—</td><td><code>[disabled]</code></td><td>无事件</td></tr>
                    <tr data-f="none"><td class="col-name"><a href="#/elements/panel">v-panel</a></td><td><span class="badge badge-focus-none">Non-Focusable</span></td><td>—</td><td>—</td><td>无事件</td></tr>
                    <tr data-f="none"><td class="col-name"><a href="#/elements/divider">v-divider</a></td><td><span class="badge badge-focus-none">Non-Focusable</span></td><td>—</td><td><code>[empty]</code></td><td><code>role="separator"</code></td></tr>
                    <tr data-f="none"><td class="col-name"><a href="#/elements/popup">v-popup</a></td><td><span class="badge badge-focus-none">Non-Focusable</span></td><td>—</td><td><code>[open]</code></td><td><code>popover="manual"</code></td></tr>
                    <tr data-f="host"><td class="col-name"><a href="#/elements/button">v-button</a></td><td><span class="badge badge-focus-host">Host-Focusable</span></td><td><code>Enter</code> <code>Space</code></td><td><code>[focused]</code> <code>[active]</code> <code>[loading]</code></td><td><code>click</code> · button</td></tr>
                    <tr data-f="host"><td class="col-name"><a href="#/elements/checkbox">v-checkbox</a></td><td><span class="badge badge-focus-host">Host-Focusable</span></td><td><code>Space</code></td><td><code>[checked]</code> <code>[indeterminate]</code></td><td><code>change</code> · checkbox</td></tr>
                    <tr data-f="host"><td class="col-name"><a href="#/elements/switch">v-switch</a></td><td><span class="badge badge-focus-host">Host-Focusable</span></td><td><code>Space</code> <code>Enter</code></td><td><code>[checked]</code> <code>[focused]</code></td><td><code>change</code> · switch</td></tr>
                    <tr data-f="host"><td class="col-name"><a href="#/elements/select">v-select</a></td><td><span class="badge badge-focus-host">Host-Focusable</span></td><td><code>↑/↓</code> <code>Enter</code> <code>Esc</code></td><td><code>[open]</code> <code>[filled]</code> <code>[invalid]</code></td><td><code>change</code> · combobox</td></tr>
                    <tr data-f="proxy"><td class="col-name"><a href="#/elements/input">v-input</a></td><td><span class="badge badge-focus-proxy">Delegated-Focus</span></td><td>Native edit · <code>Enter</code></td><td><code>[focused]</code> <code>[filled]</code> <code>[readonly]</code></td><td><code>input</code> <code>change</code> <code>clear</code></td></tr>
                    <tr data-f="proxy"><td class="col-name"><a href="#/elements/number">v-number</a></td><td><span class="badge badge-focus-proxy">Delegated-Focus</span></td><td><code>↑/↓</code> · <code>Enter</code></td><td><code>[focused]</code> <code>[scrubbing]</code></td><td><code>input</code> <code>change</code></td></tr>
                    <tr data-f="roving"><td class="col-name"><a href="#/elements/tree">v-tree</a></td><td><span class="badge badge-focus-roving">Composite-Roving</span></td><td><code>↑/↓/←/→</code> <code>Home/End</code></td><td>row <code>[selected]</code> <code>[focused]</code></td><td><code>item-drop</code> · tree</td></tr>
                    <tr data-f="roving"><td class="col-name"><a href="#/elements/graph">v-graph</a></td><td><span class="badge badge-focus-roving">Composite-Roving</span></td><td><code>Space</code> <code>Esc</code> <code>Delete</code></td><td>node/line <code>[selected]</code></td><td><code>node-connected</code></td></tr>
                </tbody>
            </table>
        </div>
    </section>

    <section class="spec-block">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
            <h2 style="margin:0;">实时 Tab 焦点验证条</h2>
            <span id="ov-focus-live" class="mono-muted">当前焦点: none（点击任意项后按 Tab 观察跳过与聚焦顺序）</span>
        </div>
        <div class="focus-strip" id="ov-focus-strip">
            <div class="focus-cell"><span class="focus-cap">skip (display)</span><v-text type="secondary">v-text</v-text></div>
            <div class="focus-cell"><span class="focus-cap">skip (layout)</span><v-panel bordered padding="sm">v-panel</v-panel></div>
            <div class="focus-cell"><span class="focus-cap">skip (disabled -1)</span><v-button disabled size="sm">Disabled</v-button></div>
            <div class="focus-cell"><span class="focus-cap">1. host focus</span><v-button color="primary" size="sm">Button</v-button></div>
            <div class="focus-cell"><span class="focus-cap">2. delegated</span><v-input placeholder="Input" style="width:110px;min-width:100px;"></v-input></div>
            <div class="focus-cell"><span class="focus-cap">3. delegated</span><v-number value="10" style="width:92px;min-width:86px;"></v-number></div>
            <div class="focus-cell"><span class="focus-cap">4. host focus</span><v-checkbox>Check</v-checkbox></div>
            <div class="focus-cell"><span class="focus-cap">5. host focus</span><v-switch>Switch</v-switch></div>
            <div class="focus-cell"><span class="focus-cap">6. trigger stop</span><v-select placeholder="Select" style="width:104px;min-width:94px;"><option value="a">Alpha</option><option value="b">Beta</option></v-select></div>
        </div>
    </section>
</div>`;

    container.querySelectorAll('#ov-filters .f-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
            container.querySelectorAll('#ov-filters .f-pill').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            const f = btn.getAttribute('data-f');
            container.querySelectorAll('#ov-matrix tbody tr').forEach((row) => {
                row.hidden = f !== 'all' && row.getAttribute('data-f') !== f;
            });
        });
    });

    const $live = container.querySelector('#ov-focus-live');
    const onFocus = () => {
        const host = document.activeElement;
        if (!host || host === document.body) {
            $live.textContent = '当前焦点: none';
            return;
        }
        const inner = host.shadowRoot?.activeElement;
        $live.textContent = `当前焦点: <${host.tagName.toLowerCase()}>${inner ? ` → shadow ${inner.tagName.toLowerCase()}` : ''}`;
    };
    const ac = new AbortController();
    document.addEventListener('focusin', onFocus, { capture: true, signal: ac.signal });
    return () => ac.abort();
}

export function renderStyling(container) {
    const tokens = CEM_TOKENS.filter((t) =>
        [
            '--ui-color-bg',
            '--ui-color-surface',
            '--ui-color-surface-hover',
            '--ui-color-surface-selected',
            '--ui-color-border',
            '--ui-color-grid',
            '--ui-color-text',
            '--ui-color-text-secondary',
            '--ui-color-primary',
            '--ui-color-success',
            '--ui-color-warn',
            '--ui-color-danger',
        ].includes(t.name),
    ).map((t) => t.name);

    container.innerHTML = `
<div class="foundation-page">
    <div class="page-header">
        <div class="page-title-row">
            <div class="page-title-left">
                <h1 class="page-title">Styling &amp; Tokens</h1>
                <span class="tag-chip">4-Layer Contract</span>
            </div>
            <div class="meta-badges">
                <span class="badge">::part()</span>
                <span class="badge">CSS Variables</span>
                <span class="badge">registerStyle()</span>
            </div>
        </div>
        <p class="page-desc">全框架遵循由轻到重的四层开放样式定制契约，并提供静态防 FOUC <code>@itharbors/ui-core/theme.css</code> 与可插拔纯 CSS 主题包 <code>@itharbors/ui-themes</code>。点击顶栏 <code>Light / Dark</code> 与 <code>Skin: Wireframe / Modern / Cyber / IDE</code> 可实时体验无侵入换肤。</p>
    </div>

    <div class="cat-cards" style="grid-template-columns: repeat(2, minmax(0, 1fr));">
        <div class="cat-item">
            <div class="cat-item-head"><h3>Layer 1 · CSS Variable Tokens</h3><span class="badge badge-mono">--ui-*</span></div>
            <p>覆盖 <code>--ui-color-*</code>、<code>--ui-radius</code>、<code>--ui-line-height</code>、<code>--ui-font-size</code> 完成全局主题与明暗切换。</p>
        </div>
        <div class="cat-item">
            <div class="cat-item-head"><h3>Layer 2 · ::part() &amp; State Reflection</h3><span class="badge badge-mono">[focused] [open]</span></div>
            <p>通过标准 CSS 部件与宿主反射布尔属性直接定制任意皮肤，无需穿透 Shadow DOM hack。</p>
        </div>
        <div class="cat-item">
            <div class="cat-item-head"><h3>Layer 3 · Named &lt;slot&gt; Projection</h3><span class="badge badge-mono">slot="prefix"</span></div>
            <p>保留在外部业务 CSS 作用域内的结构替换通道：图标、前后缀标签、面板头尾、声明式选项与树模板。</p>
        </div>
        <div class="cat-item">
            <div class="cat-item-head"><h3>Layer 4 · Constructable Stylesheet</h3><span class="badge badge-mono">registerStyle()</span></div>
            <p>调用 <code>Class.registerClassStyle(css)</code>（类级共享）或 <code>$el.registerStyle(css)</code>（单实例覆盖）。</p>
        </div>
    </div>

    <section class="spec-block">
        <h2>Semantic Token Swatches（随顶栏明暗与皮肤预设实时变化）</h2>
        <div class="swatch-grid">
            ${tokens.map((t) => `<div class="swatch"><span class="swatch-dot" style="background:var(${t})"></span><span class="swatch-lbl">${t}</span></div>`).join('')}
        </div>
    </section>

    <section class="spec-block">
        <h2>Pluggable Pure-CSS Themes (<code>@itharbors/ui-themes</code> — Zero Shadow DOM Hacks)</h2>
        <div class="playground-card" style="grid-template-columns: 1fr;">
            <div class="code-stage" style="min-height: 180px;">
                <pre>/* 用法 ①：单主题直引即默认生效（支持 SSR 零 FOUC 配合 @itharbors/ui-core/theme.css） */
import '@itharbors/ui-core/theme.css';
import '@itharbors/ui-themes/ide.css'; // 或 modern.css / cyber.css

/* 用法 ②：聚合引入 skins.css 并通过 data-ui-skin="wireframe|modern|cyber|ide" 动态切换 */
import '@itharbors/ui-themes/skins.css';
import { setSkin } from '@itharbors/ui-themes';
setSkin('ide');</pre>
            </div>
        </div>
    </section>
</div>`;
}
