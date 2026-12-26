'use strict';

/**
 * Single Source of Truth (SSOT) for @itharbors/ui Domain Composition Blueprints.
 * Consumed by scripts/cem.js to emit root blueprints.json, llms.txt blueprint index,
 * scripts/server/public/cem-data.js, and element/cli/data/blueprints.json.
 *
 * STRICT GUARDRAIL: Only references real published <v-*> elements and @itharbors/ui-* packages.
 */

function asset(pkg, file) {
    const { name, version } = require(`../element/${pkg}/package.json`);
    return `https://unpkg.com/${name}@${version}/bundle/${file}`;
}

const imports = {
    '@itharbors/ui-core': asset('core', 'ui-core.esm.js'),
    '@itharbors/ui-themes': asset('themes', 'ui-themes.esm.js'),
    '@itharbors/ui-primitives': asset('primitives', 'ui-primitives.esm.js'),
    '@itharbors/ui-primitives/text': asset('primitives', 'text.esm.js'),
    '@itharbors/ui-primitives/panel': asset('primitives', 'panel.esm.js'),
    '@itharbors/ui-primitives/divider': asset('primitives', 'divider.esm.js'),
    '@itharbors/ui-primitives/button': asset('primitives', 'button.esm.js'),
    '@itharbors/ui-primitives/input': asset('primitives', 'input.esm.js'),
    '@itharbors/ui-primitives/number': asset('primitives', 'number.esm.js'),
    '@itharbors/ui-primitives/checkbox': asset('primitives', 'checkbox.esm.js'),
    '@itharbors/ui-primitives/switch': asset('primitives', 'switch.esm.js'),
    '@itharbors/ui-primitives/popup': asset('primitives', 'popup.esm.js'),
    '@itharbors/ui-primitives/select': asset('primitives', 'select.esm.js'),
    '@itharbors/ui-tree': asset('tree', 'ui-tree.esm.js'),
    '@itharbors/ui-graph': asset('graph', 'ui-graph.esm.js'),
    '@itharbors/ui-graph/flow-chart': asset('graph', 'flow-chart.preset.js'),
    '@itharbors/ui-graph/class-diagram': asset('graph', 'class-diagram.preset.js'),
};
const IMPORT_MAP_HEAD = `  <link rel="stylesheet" href="${asset('core', 'theme.css')}" />
  <link rel="stylesheet" href="${asset('themes', 'skins.css')}" />
  <script type="importmap">
  ${JSON.stringify({ imports }, null, 2).replace(/\n/g, '\n  ')}
  </script>`;

const BLUEPRINTS_SOURCE = [
    {
        id: 'ide-workbench-shell',
        title: 'Three-Column Web IDE Workbench',
        titleZh: '三栏 Web IDE 工作台',
        category: 'IDE Workbench',
        recommendedSkin: 'ide',
        summary:
            'Full three-column visual IDE shell combining a left <v-tree> resource outline, a center <v-graph> node canvas with action toolbar, and a right <v-panel> property inspector synchronized via silent programmatic updates.',
        summaryZh:
            '高密度三栏可视化 IDE 工作台外壳：左侧 <v-tree> 资源大纲 + 中央 <v-graph> 节点画布与顶部工具栏 + 右侧 <v-panel> 属性检查器选中与调参实时联动。',
        keywords: [
            'ide',
            'workbench',
            'shell',
            'editor',
            'studio',
            'three-column',
            '3-column',
            'layout',
            'explorer',
            'outline',
            'tree',
            'graph',
            'canvas',
            'inspector',
            'toolbar',
            '三栏',
            '工作台',
            '编辑器',
            '开发环境',
            '资源大纲',
            '节点画布',
            '属性面板',
            '检查器',
        ],
        synonyms: {
            en: ['visual ide', 'three pane editor', 'shader studio', 'node editor workbench', 'inspector tree graph'],
            zh: ['三栏编辑器', '可视化工作台', '节点编辑器外壳', '带大纲树与属性检查器的工作台', 'IDE主框架'],
        },
        packages: [
            '@itharbors/ui-core',
            '@itharbors/ui-themes',
            '@itharbors/ui-primitives',
            '@itharbors/ui-tree',
            '@itharbors/ui-graph',
        ],
        imports: [
            "import '@itharbors/ui-core/theme.css';",
            "import '@itharbors/ui-themes/skins.css';",
            "import { setSkin } from '@itharbors/ui-themes';",
            "import '@itharbors/ui-primitives/panel';",
            "import '@itharbors/ui-primitives/divider';",
            "import '@itharbors/ui-primitives/text';",
            "import '@itharbors/ui-primitives/button';",
            "import '@itharbors/ui-primitives/input';",
            "import '@itharbors/ui-primitives/number';",
            "import '@itharbors/ui-primitives/select';",
            "import '@itharbors/ui-primitives/switch';",
            "import '@itharbors/ui-tree';",
            "import '@itharbors/ui-graph';",
        ],
        elements: [
            'v-panel',
            'v-divider',
            'v-text',
            'v-button',
            'v-input',
            'v-number',
            'v-select',
            'v-switch',
            'v-tree',
            'v-graph',
        ],
        elementRoles: {
            'v-panel': 'Frames the left Explorer pane and right Inspector pane with bordered header/body anatomy',
            'v-divider': 'Separates toolbar actions and groups Inspector sections cleanly',
            'v-text': 'Renders monospace node ID badges and secondary field captions',
            'v-button': 'Drives toolbar actions (+ Add Pass, Fit View) with keyboard Enter/Space support',
            'v-input': 'Filters Explorer outline and edits selected node title via controlled JS value property',
            'v-number': 'Adjusts selected node X/Y world coordinates with horizontal prefix scrub dragging',
            'v-select': 'Selects node execution stage via JS setOptions() / value property',
            'v-switch': 'Toggles active state metadata on the currently selected graph node',
            'v-tree': 'Renders virtualized scene resource outline and drives focusNode() on selection',
            'v-graph': 'Hosts 3-layer hybrid node canvas with auto-delete and controlled node-connected commits',
        },
        guardrails: [
            'Bind all <v-graph> listeners (selection-changed, node-connected, node-position-changed, node-removed) directly on the <v-graph> host element because bubbles is false.',
            'Pass tree hierarchy via $tree.setTreeData(items) and graph topology via $graph.importGraph(snapshot) — never JSON.stringify objects into HTML attributes.',
            'Programmatic calls like $tree.setSelectedIds([id]) and $input.value = title update view state silently without re-firing user change events, preventing infinite sync loops.',
            'Commit user wire gestures inside node-connected by calling $graph.addLine(e.detail.line).',
        ],
        code: `<!DOCTYPE html>
<html lang="en" data-ui-theme="dark" data-ui-skin="ide">
<head>
  <meta charset="UTF-8" />
  <title>Three-Column Web IDE Workbench — @itharbors/ui</title>
${IMPORT_MAP_HEAD}
  <style>
    html, body { margin: 0; height: 100%; background: var(--ui-color-bg); color: var(--ui-color-text); font-family: Inter, system-ui, sans-serif; }
    .ide-shell { display: grid; grid-template-rows: 40px 1fr; height: 100vh; }
    .ide-toolbar { display: flex; align-items: center; gap: 8px; padding: 0 12px; background: var(--ui-color-surface); border-bottom: 1px solid var(--ui-color-border); }
    .ide-columns { display: grid; grid-template-columns: 230px 1fr 270px; min-height: 0; }
    .ide-pane { min-height: 0; display: flex; flex-direction: column; border-radius: 0; }
    .ide-pane::part(base) { height: 100%; border-radius: 0; border-top: 0; border-bottom: 0; }
    .ide-pane::part(body) { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; overflow: auto; }
    #explorer-tree { flex: 1; min-height: 0; border: 0; border-radius: 0; }
    #stage-graph { width: 100%; height: 100%; border: 0; border-radius: 0; }
    .field { display: flex; flex-direction: column; gap: 4px; }
    .xy-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
    .spacer { flex: 1; }
  </style>
</head>
<body>
  <div class="ide-shell">
    <header class="ide-toolbar">
      <v-text weight="bold">RenderGraph IDE</v-text>
      <v-divider orientation="vertical" style="height: 16px;"></v-divider>
      <v-button id="btn-add" size="sm" variant="solid" color="primary"><span slot="prefix">+</span>Add Pass</v-button>
      <v-button id="btn-fit" size="sm">Fit View</v-button>
      <span class="spacer"></span>
      <v-text id="status-chip" type="secondary" code>Selected: pass_shader</v-text>
    </header>

    <section class="ide-columns">
      <v-panel class="ide-pane" title="Explorer" bordered padding="none">
        <div style="padding: 8px; border-bottom: 1px solid var(--ui-color-border);">
          <v-input id="tree-filter" type="search" clearable placeholder="Filter passes..."></v-input>
        </div>
        <v-tree id="explorer-tree" selection-mode="single"></v-tree>
      </v-panel>

      <main style="min-width: 0; min-height: 0;">
        <v-graph id="stage-graph" auto-delete></v-graph>
      </main>

      <v-panel class="ide-pane" title="Inspector" bordered padding="sm">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <v-text type="secondary" size="sm">Active Node</v-text>
          <v-text id="insp-id" type="primary" code>pass_shader</v-text>
        </div>
        <div class="field">
          <v-text type="secondary" size="sm">Title</v-text>
          <v-input id="insp-title" clearable placeholder="Node title"></v-input>
        </div>
        <v-divider dashed>Transform</v-divider>
        <div class="xy-grid">
          <v-number id="insp-x" scrub step="10"><span slot="prefix">X</span></v-number>
          <v-number id="insp-y" scrub step="10"><span slot="prefix">Y</span></v-number>
        </div>
        <v-divider dashed>Pipeline Stage</v-divider>
        <div class="field">
          <v-text type="secondary" size="sm">Queue</v-text>
          <v-select id="insp-stage"></v-select>
        </div>
        <v-switch id="insp-enabled" checked>Pass Enabled</v-switch>
      </v-panel>
    </section>
  </div>

  <script type="module">
    import { setSkin } from '@itharbors/ui-themes';
    import '@itharbors/ui-primitives/panel';
    import '@itharbors/ui-primitives/divider';
    import '@itharbors/ui-primitives/text';
    import '@itharbors/ui-primitives/button';
    import '@itharbors/ui-primitives/input';
    import '@itharbors/ui-primitives/number';
    import '@itharbors/ui-primitives/select';
    import '@itharbors/ui-primitives/switch';
    import '@itharbors/ui-tree';
    import '@itharbors/ui-graph';

    setSkin('ide');

    const $tree = document.querySelector('#explorer-tree');
    const $graph = document.querySelector('#stage-graph');
    const $filter = document.querySelector('#tree-filter');
    const $status = document.querySelector('#status-chip');
    const $inspId = document.querySelector('#insp-id');
    const $inspTitle = document.querySelector('#insp-title');
    const $inspX = document.querySelector('#insp-x');
    const $inspY = document.querySelector('#insp-y');
    const $inspStage = document.querySelector('#insp-stage');
    const $inspEnabled = document.querySelector('#insp-enabled');

    $inspStage.setOptions([
      { value: 'geometry', label: 'Geometry Queue' },
      { value: 'lighting', label: 'Lighting Pass' },
      { value: 'postfx', label: 'Post-FX Composite' },
    ]);

    let activeId = 'pass_shader';
    let seq = 4;

    const initialGraph = {
      version: 1,
      scale: 1,
      offset: { x: 0, y: 0 },
      option: { snapToGrid: true, snapSize: 10 },
      nodes: {
        cam_in: {
          type: 'node',
          position: { x: -230, y: -40 },
          details: { title: 'Camera GBuffer', stage: 'geometry', enabled: true, outputs: [{ name: 'gbuf', label: 'gbuf' }] },
        },
        pass_shader: {
          type: 'node',
          position: { x: -10, y: -40 },
          details: { title: 'PBR Lighting', stage: 'lighting', enabled: true, inputs: [{ name: 'in', label: 'gbuf' }], outputs: [{ name: 'hdr', label: 'hdr' }] },
        },
        out_frame: {
          type: 'node',
          position: { x: 210, y: -40 },
          details: { title: 'ToneMap Output', stage: 'postfx', enabled: true, inputs: [{ name: 'hdr', label: 'hdr' }] },
        },
      },
      lines: {
        e1: { type: 'orthogonal', details: {}, input: { node: 'cam_in', param: 'gbuf' }, output: { node: 'pass_shader', param: 'in' } },
        e2: { type: 'orthogonal', details: {}, input: { node: 'pass_shader', param: 'hdr' }, output: { node: 'out_frame', param: 'hdr' } },
      },
    };

    function rebuildTreeFromGraph() {
      const snap = $graph.exportGraph();
      const children = Object.entries(snap.nodes).map(([id, n]) => ({
        id,
        name: String(n?.details?.title || id),
      }));
      $tree.setTreeData([{ id: 'pipeline_root', name: 'RenderPipeline.graph', fold: false, children }]);
      if (activeId && snap.nodes[activeId]) {
        $tree.setSelectedIds([activeId]);
      }
    }

    function syncInspector(id) {
      const node = id ? $graph.getNode(id) : null;
      if (!node) {
        activeId = '';
        $inspId.textContent = 'none';
        $inspTitle.value = '';
        $inspX.value = null;
        $inspY.value = null;
        $status.textContent = 'Selected: none';
        return;
      }
      activeId = id;
      $inspId.textContent = id;
      $inspTitle.value = String(node.details?.title || '');
      $inspX.value = Math.round(node.position?.x || 0);
      $inspY.value = Math.round(node.position?.y || 0);
      $inspStage.value = String(node.details?.stage || 'lighting');
      $inspEnabled.checked = node.details?.enabled !== false;
      $status.textContent = 'Selected: ' + id;
    }

    function mutateActiveNode(mutator) {
      if (!activeId) return;
      const snap = $graph.exportGraph();
      const target = snap.nodes[activeId];
      if (!target) return;
      target.details = target.details || {};
      target.position = target.position || { x: 0, y: 0 };
      mutator(target);
      $graph.importGraph(snap);
      rebuildTreeFromGraph();
      syncInspector(activeId);
    }

    $graph.importGraph(initialGraph);
    rebuildTreeFromGraph();
    requestAnimationFrame(() => {
      $graph.fitView(48);
      syncInspector(activeId);
    });

    $filter.addEventListener('input', (e) => $tree.setFilter(e.detail.value || null));

    $tree.addEventListener('selection-changed', (e) => {
      const picked = e.detail.selectedIds[0];
      if (!picked || picked === 'pipeline_root') return;
      $graph.focusNode(picked);
      $graph.queryNodeElement(picked)?.select({ clearLines: true, clearNodes: true });
      syncInspector(picked);
    });

    // Direct host listeners on <v-graph> (bubbles: false)
    $graph.addEventListener('selection-changed', (e) => {
      const id = e.detail.nodes[0]?.id || '';
      if (id) {
        $tree.setSelectedIds([id]);
        syncInspector(id);
      }
    });
    $graph.addEventListener('node-position-changed', (e) => {
      const moved = e.detail.moveList.find((m) => m.id === activeId);
      if (moved) syncInspector(activeId);
    });
    $graph.addEventListener('node-connected', (e) => {
      e.detail.line.type = 'orthogonal';
      $graph.addLine(e.detail.line);
    });
    $graph.addEventListener('node-removed', () => {
      rebuildTreeFromGraph();
      const firstRemaining = Object.keys($graph.exportGraph().nodes)[0] || '';
      syncInspector(firstRemaining);
    });

    $inspTitle.addEventListener('input', (e) => mutateActiveNode((n) => { n.details.title = e.detail.value; }));
    $inspX.addEventListener('change', (e) => e.detail.value !== null && mutateActiveNode((n) => { n.position.x = e.detail.value; }));
    $inspY.addEventListener('change', (e) => e.detail.value !== null && mutateActiveNode((n) => { n.position.y = e.detail.value; }));
    $inspStage.addEventListener('change', (e) => mutateActiveNode((n) => { n.details.stage = e.detail.value; }));
    $inspEnabled.addEventListener('change', (e) => mutateActiveNode((n) => { n.details.enabled = e.detail.checked; }));

    document.querySelector('#btn-add').addEventListener('click', () => {
      const id = 'pass_' + (seq++);
      $graph.addNode({
        type: 'node',
        position: { x: 40, y: 90 },
        details: {
          title: 'Bloom Pass #' + (seq - 1),
          stage: 'postfx',
          enabled: true,
          inputs: [{ name: 'in', label: 'in' }],
          outputs: [{ name: 'out', label: 'out' }],
        },
      }, id);
      rebuildTreeFromGraph();
      syncInspector(id);
    });
    document.querySelector('#btn-fit').addEventListener('click', () => $graph.fitView(48));
  </script>
</body>
</html>`,
    },
    {
        id: 'property-inspector',
        title: 'Precision Property Inspector Panel',
        titleZh: '高精度属性检查器面板（Inspector）',
        category: 'Form & Inspector',
        recommendedSkin: 'ide',
        summary:
            'Compact editor property inspector built with <v-panel> + <v-divider> sections, <v-number scrub> horizontal axis drag-scrubbing, <v-input clearable> identifier validation ([invalid]), <v-select> blend modes, and <v-switch> / <v-checkbox> state controls.',
        summaryZh:
            '高密度可视化编辑器属性检查器：<v-panel> + <v-divider> 分组、<v-number scrub> 坐标与尺寸前缀拖拽微调、<v-input clearable> 标识符实时校验反馈 [invalid]、<v-select> 混合模式与 <v-switch> / <v-checkbox> 状态联动。',
        keywords: [
            'inspector',
            'property',
            'properties',
            'form',
            'panel',
            'scrub',
            'number',
            'coordinates',
            'transform',
            'validation',
            'invalid',
            'select',
            'switch',
            'checkbox',
            'divider',
            '属性面板',
            '属性检查器',
            '检查器',
            '调参面板',
            '数值微调',
            '横向拖拽',
            '坐标尺寸',
            '表单校验',
        ],
        synonyms: {
            en: ['figma inspector', 'transform panel', 'parameter sidebar', 'scrubbing number input', 'settings pane'],
            zh: ['右侧属性栏', '参数调节面板', '坐标变换检查器', '带拖拽数值与校验的属性框'],
        },
        packages: [
            '@itharbors/ui-core',
            '@itharbors/ui-themes',
            '@itharbors/ui-primitives',
        ],
        imports: [
            "import '@itharbors/ui-core/theme.css';",
            "import '@itharbors/ui-themes/ide.css';",
            "import '@itharbors/ui-primitives/panel';",
            "import '@itharbors/ui-primitives/divider';",
            "import '@itharbors/ui-primitives/text';",
            "import '@itharbors/ui-primitives/input';",
            "import '@itharbors/ui-primitives/number';",
            "import '@itharbors/ui-primitives/select';",
            "import '@itharbors/ui-primitives/checkbox';",
            "import '@itharbors/ui-primitives/switch';",
            "import '@itharbors/ui-primitives/button';",
        ],
        elements: [
            'v-panel',
            'v-divider',
            'v-text',
            'v-input',
            'v-number',
            'v-select',
            'v-checkbox',
            'v-switch',
            'v-button',
        ],
        elementRoles: {
            'v-panel': 'Provides bordered header/body/footer container shell for the inspector',
            'v-divider': 'Renders labeled dashed section dividers (Identity, Transform, Material)',
            'v-text': 'Displays field labels, validation hints, and live monospace state summary',
            'v-input': 'Edits entity identifier with clearable button and [invalid] host state reflection',
            'v-number': 'Provides float-safe X/Y/W/H/Rotation numeric fields with slot="prefix" horizontal scrub drag',
            'v-select': 'Chooses blend mode via single-stop accessible combobox trigger',
            'v-checkbox': 'Controls aspect-ratio lock and snap-to-pixel flags',
            'v-switch': 'Toggles immediate visibility and shadow-casting states',
            'v-button': 'Resets inspector parameters back to baseline defaults',
        },
        guardrails: [
            'Enable horizontal drag-scrubbing on <v-number scrub> by projecting an axis label into <span slot="prefix">X</span>.',
            'Read numeric changes from e.detail.value (number | null) rather than parsing string attributes.',
            'Reflect validation errors cleanly by toggling $input.toggleAttribute("invalid", !isValid) — never pierce Shadow DOM to color internal <input> borders.',
            'Delegated-Focus elements (<v-input>, <v-number>) must never be given a manual host tabindex attribute so hardware Tab stops only once per field.',
        ],
        code: `<!DOCTYPE html>
<html lang="en" data-ui-theme="dark" data-ui-skin="ide">
<head>
  <meta charset="UTF-8" />
  <title>Precision Property Inspector — @itharbors/ui</title>
${IMPORT_MAP_HEAD}
  <style>
    html, body { margin: 0; min-height: 100vh; background: var(--ui-color-bg); color: var(--ui-color-text); font-family: Inter, system-ui, sans-serif; }
    .demo-wrap { display: grid; grid-template-columns: 1fr 310px; gap: 16px; max-width: 920px; margin: 24px auto; padding: 0 16px; align-items: start; }
    .preview-stage { height: 380px; border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius); background: var(--ui-color-surface); position: relative; overflow: hidden; display: flex; align-items: center; justify-content: center; }
    .preview-entity { background: var(--ui-color-primary); color: #fff; display: flex; align-items: center; justify-content: center; font-family: monospace; font-size: 12px; border-radius: 6px; user-select: none; transition: opacity 0.12s; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .row-between { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .stack { display: flex; flex-direction: column; gap: 8px; }
  </style>
</head>
<body>
  <div class="demo-wrap">
    <div class="preview-stage">
      <div id="target-box" class="preview-entity">hero_sprite</div>
    </div>

    <v-panel title="Entity Inspector" bordered padding="md">
      <div class="stack">
        <div class="stack" style="gap: 4px;">
          <div class="row-between">
            <v-text size="sm" type="secondary">Entity ID (^[a-zA-Z_][a-zA-Z0-9_]*$)</v-text>
            <v-text id="id-error" size="sm" type="danger" hidden>Invalid ID</v-text>
          </div>
          <v-input id="prop-id" value="hero_sprite" clearable placeholder="e.g. hero_sprite"></v-input>
        </div>

        <v-divider dashed>Transform (Drag Axis Prefix)</v-divider>
        <div class="grid-2">
          <v-number id="prop-x" value="0" min="-200" max="200" step="2" scrub><span slot="prefix">X</span><span slot="suffix">px</span></v-number>
          <v-number id="prop-y" value="0" min="-140" max="140" step="2" scrub><span slot="prefix">Y</span><span slot="suffix">px</span></v-number>
          <v-number id="prop-w" value="140" min="40" max="280" step="4" scrub><span slot="prefix">W</span><span slot="suffix">px</span></v-number>
          <v-number id="prop-h" value="88" min="32" max="220" step="4" scrub><span slot="prefix">H</span><span slot="suffix">px</span></v-number>
        </div>
        <div class="row-between">
          <v-number id="prop-rot" value="0" min="-180" max="180" step="5" scrub style="flex: 1;"><span slot="prefix">R</span><span slot="suffix">deg</span></v-number>
          <v-checkbox id="prop-lock">Lock Ratio</v-checkbox>
        </div>

        <v-divider dashed>Render &amp; State</v-divider>
        <div class="stack" style="gap: 4px;">
          <v-text size="sm" type="secondary">Blend Mode</v-text>
          <v-select id="prop-blend" value="normal">
            <option value="normal">Normal</option>
            <option value="multiply">Multiply</option>
            <option value="screen">Screen</option>
          </v-select>
        </div>
        <div class="row-between">
          <v-switch id="prop-visible" checked>Visible</v-switch>
          <v-switch id="prop-wire">Outline</v-switch>
        </div>
      </div>

      <div slot="footer" class="row-between">
        <v-text id="prop-readout" size="sm" type="secondary" code>140x88 @ (0,0)</v-text>
        <v-button id="prop-reset" size="sm">Reset</v-button>
      </div>
    </v-panel>
  </div>

  <script type="module">
    import { setSkin } from '@itharbors/ui-themes';
    import '@itharbors/ui-primitives/panel';
    import '@itharbors/ui-primitives/divider';
    import '@itharbors/ui-primitives/text';
    import '@itharbors/ui-primitives/input';
    import '@itharbors/ui-primitives/number';
    import '@itharbors/ui-primitives/select';
    import '@itharbors/ui-primitives/checkbox';
    import '@itharbors/ui-primitives/switch';
    import '@itharbors/ui-primitives/button';

    setSkin('ide');

    const state = { id: 'hero_sprite', x: 0, y: 0, w: 140, h: 88, rot: 0, lock: false, blend: 'normal', visible: true, wire: false };
    const $box = document.querySelector('#target-box');
    const $id = document.querySelector('#prop-id');
    const $err = document.querySelector('#id-error');
    const $x = document.querySelector('#prop-x');
    const $y = document.querySelector('#prop-y');
    const $w = document.querySelector('#prop-w');
    const $h = document.querySelector('#prop-h');
    const $rot = document.querySelector('#prop-rot');
    const $lock = document.querySelector('#prop-lock');
    const $blend = document.querySelector('#prop-blend');
    const $vis = document.querySelector('#prop-visible');
    const $wire = document.querySelector('#prop-wire');
    const $readout = document.querySelector('#prop-readout');

    function applyPreview() {
      $box.textContent = state.id || '(unnamed)';
      $box.style.width = state.w + 'px';
      $box.style.height = state.h + 'px';
      $box.style.transform = 'translate(' + state.x + 'px, ' + state.y + 'px) rotate(' + state.rot + 'deg)';
      $box.style.mixBlendMode = state.blend;
      $box.style.opacity = state.visible ? '1' : '0.18';
      $box.style.outline = state.wire ? '2px dashed var(--ui-color-warn)' : 'none';
      $readout.textContent = state.w + 'x' + state.h + ' @ (' + state.x + ',' + state.y + ')';
    }

    $id.addEventListener('input', (e) => {
      const val = e.detail.value.trim();
      const valid = /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(val);
      $id.toggleAttribute('invalid', !valid);
      $err.hidden = valid;
      if (valid) state.id = val;
      applyPreview();
    });

    $x.addEventListener('input', (e) => { if (e.detail.value !== null) { state.x = e.detail.value; applyPreview(); } });
    $y.addEventListener('input', (e) => { if (e.detail.value !== null) { state.y = e.detail.value; applyPreview(); } });
    $w.addEventListener('input', (e) => {
      if (e.detail.value === null) return;
      const ratio = state.h / (state.w || 1);
      state.w = e.detail.value;
      if (state.lock) { state.h = Math.round(state.w * ratio); $h.value = state.h; }
      applyPreview();
    });
    $h.addEventListener('input', (e) => {
      if (e.detail.value === null) return;
      const ratio = state.w / (state.h || 1);
      state.h = e.detail.value;
      if (state.lock) { state.w = Math.round(state.h * ratio); $w.value = state.w; }
      applyPreview();
    });
    $rot.addEventListener('input', (e) => { if (e.detail.value !== null) { state.rot = e.detail.value; applyPreview(); } });
    $lock.addEventListener('change', (e) => { state.lock = e.detail.checked; });
    $blend.addEventListener('change', (e) => { state.blend = e.detail.value || 'normal'; applyPreview(); });
    $vis.addEventListener('change', (e) => { state.visible = e.detail.checked; applyPreview(); });
    $wire.addEventListener('change', (e) => { state.wire = e.detail.checked; applyPreview(); });

    document.querySelector('#prop-reset').addEventListener('click', () => {
      Object.assign(state, { id: 'hero_sprite', x: 0, y: 0, w: 140, h: 88, rot: 0, lock: false, blend: 'normal', visible: true, wire: false });
      $id.value = state.id;
      $id.removeAttribute('invalid');
      $err.hidden = true;
      $x.value = 0; $y.value = 0; $w.value = 140; $h.value = 88; $rot.value = 0;
      $lock.checked = false; $blend.value = 'normal'; $vis.checked = true; $wire.checked = false;
      applyPreview();
    });

    applyPreview();
  </script>
</body>
</html>`,
    },
    {
        id: 'tree-graph-sync',
        title: 'Bidirectional Outline Tree & Node Graph Sync',
        titleZh: '大纲树与节点画布双向联动工作台',
        category: 'Engine Composition',
        recommendedSkin: 'ide',
        summary:
            'Synchronizes <v-tree selection-mode="multiple" draggable-items> filtering, controlled drag-reorder (item-drop), and multi-selection with <v-graph auto-delete> controlled wiring (node-connected), cascade deletion, and fitView() navigation.',
        summaryZh:
            '大纲树与节点画布双向受控同步：<v-tree selection-mode="multiple" draggable-items> 搜索过滤、拖拽重排（item-drop）、多选定位与 <v-graph auto-delete> 受控连线（node-connected）、级联删除与 fitView() 联动。',
        keywords: [
            'tree',
            'graph',
            'sync',
            'bidirectional',
            'outline',
            'hierarchy',
            'drag-and-drop',
            'dnd',
            'item-drop',
            'node-connected',
            'multi-select',
            'filter',
            'virtual-scroll',
            '大纲树',
            '节点图',
            '双向联动',
            '双向同步',
            '拖拽排序',
            '多选同步',
            '连线落盘',
            '层级大纲',
        ],
        synonyms: {
            en: ['scene hierarchy and node graph', 'tree canvas synchronization', 'outline to graph focus', 'controlled dnd tree'],
            zh: ['树和图联动', '场景树与节点画布同步', '大纲过滤拖拽与画布连线'],
        },
        packages: [
            '@itharbors/ui-core',
            '@itharbors/ui-themes',
            '@itharbors/ui-primitives',
            '@itharbors/ui-tree',
            '@itharbors/ui-graph',
        ],
        imports: [
            "import '@itharbors/ui-core/theme.css';",
            "import '@itharbors/ui-themes/ide.css';",
            "import '@itharbors/ui-primitives/input';",
            "import '@itharbors/ui-primitives/button';",
            "import '@itharbors/ui-primitives/text';",
            "import '@itharbors/ui-tree';",
            "import '@itharbors/ui-graph';",
        ],
        elements: [
            'v-input',
            'v-button',
            'v-text',
            'v-tree',
            'v-graph',
        ],
        elementRoles: {
            'v-input': 'Drives real-time $tree.setFilter(keyword) while preserving ancestor branches',
            'v-button': 'Triggers node creation, fitView() framing, and selection clearing',
            'v-text': 'Displays bidirectional sync status and controlled intent telemetry',
            'v-tree': 'Provides multi-select outline with controlled item-drop drag reordering',
            'v-graph': 'Renders interactive node topology with auto-delete and host-isolated events',
        },
        guardrails: [
            'Both <v-tree> item-drop and <v-graph> node-connected follow the Controlled Intent pattern: reorder external tree array and call $tree.setTreeData(nextTree), and validate/commit wires via $graph.addLine(e.detail.line).',
            'Attach <v-graph> listeners directly to the <v-graph> element (bubbles: false); never rely on event delegation from an outer wrapper.',
            'Use $tree.setSelectedIds(ids) when reflecting graph selection into the tree so selection-changed does not echo back.',
        ],
        code: `<!DOCTYPE html>
<html lang="en" data-ui-theme="dark" data-ui-skin="ide">
<head>
  <meta charset="UTF-8" />
  <title>Tree & Graph Bidirectional Sync — @itharbors/ui</title>
${IMPORT_MAP_HEAD}
  <style>
    html, body { margin: 0; height: 100%; background: var(--ui-color-bg); color: var(--ui-color-text); font-family: Inter, system-ui, sans-serif; }
    .sync-layout { display: grid; grid-template-columns: 260px 1fr; height: 100vh; }
    .left-col { display: flex; flex-direction: column; border-right: 1px solid var(--ui-color-border); background: var(--ui-color-surface); min-height: 0; }
    .bar { display: flex; align-items: center; gap: 6px; padding: 8px; border-bottom: 1px solid var(--ui-color-border); }
    #sync-tree { flex: 1; min-height: 0; border: 0; border-radius: 0; }
    .right-col { display: grid; grid-template-rows: 40px 1fr 32px; min-height: 0; }
    #sync-graph { width: 100%; height: 100%; border: 0; border-radius: 0; }
    .status-strip { display: flex; align-items: center; justify-content: space-between; padding: 0 12px; border-top: 1px solid var(--ui-color-border); background: var(--ui-color-surface); }
  </style>
</head>
<body>
  <div class="sync-layout">
    <aside class="left-col">
      <div class="bar">
        <v-input id="outline-search" type="search" clearable placeholder="Filter hierarchy..." style="flex: 1;"></v-input>
      </div>
      <v-tree id="sync-tree" selection-mode="multiple" draggable-items></v-tree>
    </aside>

    <section class="right-col">
      <div class="bar" style="background: var(--ui-color-surface);">
        <v-button id="add-node" size="sm" variant="solid" color="primary">+ Add Node</v-button>
        <v-button id="fit-graph" size="sm">Fit View</v-button>
        <span style="flex: 1;"></span>
        <v-text id="sync-count" size="sm" type="secondary" code>4 nodes · 3 edges</v-text>
      </div>
      <v-graph id="sync-graph" auto-delete></v-graph>
      <footer class="status-strip">
        <v-text id="sync-log" size="sm" type="secondary" code>Ready: click or drag nodes in Tree or Graph</v-text>
      </footer>
    </section>
  </div>

  <script type="module">
    import { setSkin } from '@itharbors/ui-themes';
    import '@itharbors/ui-primitives/input';
    import '@itharbors/ui-primitives/button';
    import '@itharbors/ui-primitives/text';
    import '@itharbors/ui-tree';
    import '@itharbors/ui-graph';

    setSkin('ide');

    const $tree = document.querySelector('#sync-tree');
    const $graph = document.querySelector('#sync-graph');
    const $search = document.querySelector('#outline-search');
    const $count = document.querySelector('#sync-count');
    const $log = document.querySelector('#sync-log');

    let nodeOrder = ['ingest_1', 'transform_2', 'validate_3', 'sink_4'];
    let seq = 5;

    $graph.importGraph({
      version: 1,
      scale: 1,
      offset: { x: 0, y: 0 },
      option: { snapToGrid: true, snapSize: 10 },
      nodes: {
        ingest_1: { type: 'node', position: { x: -240, y: -60 }, details: { title: 'Ingest Stream', outputs: [{ name: 'out', label: 'raw' }] } },
        transform_2: { type: 'node', position: { x: -20, y: -90 }, details: { title: 'Normalize AST', inputs: [{ name: 'in', label: 'raw' }], outputs: [{ name: 'out', label: 'ast' }] } },
        validate_3: { type: 'node', position: { x: -20, y: 50 }, details: { title: 'Schema Guard', inputs: [{ name: 'in', label: 'raw' }], outputs: [{ name: 'out', label: 'ok' }] } },
        sink_4: { type: 'node', position: { x: 210, y: -20 }, details: { title: 'Bundle Writer', inputs: [{ name: 'a', label: 'ast' }, { name: 'b', label: 'ok' }] } },
      },
      lines: {
        l1: { type: 'orthogonal', details: {}, input: { node: 'ingest_1', param: 'out' }, output: { node: 'transform_2', param: 'in' } },
        l2: { type: 'orthogonal', details: {}, input: { node: 'ingest_1', param: 'out' }, output: { node: 'validate_3', param: 'in' } },
        l3: { type: 'orthogonal', details: {}, input: { node: 'transform_2', param: 'out' }, output: { node: 'sink_4', param: 'a' } },
      },
    });

    function syncTreeStructure() {
      const snap = $graph.exportGraph();
      nodeOrder = nodeOrder.filter((id) => Boolean(snap.nodes[id]));
      for (const id of Object.keys(snap.nodes)) {
        if (!nodeOrder.includes(id)) nodeOrder.push(id);
      }
      $tree.setTreeData(
        nodeOrder.map((id) => ({
          id,
          name: String(snap.nodes[id]?.details?.title || id),
        })),
      );
      $count.textContent = Object.keys(snap.nodes).length + ' nodes · ' + Object.keys(snap.lines).length + ' edges';
    }

    syncTreeStructure();
    requestAnimationFrame(() => $graph.fitView(44));

    $search.addEventListener('input', (e) => $tree.setFilter(e.detail.value || null));

    $tree.addEventListener('selection-changed', (e) => {
      const ids = e.detail.selectedIds;
      $graph.clearAllBlockSelected();
      $graph.clearAllLineSelected();
      ids.forEach((id, idx) => {
        $graph.queryNodeElement(id)?.select({ clearLines: false, clearNodes: false });
        if (idx === 0) $graph.focusNode(id);
      });
      $log.textContent = 'Tree -> Graph selected: [' + ids.join(', ') + ']';
    });

    // Controlled drag-and-drop reorder intent
    $tree.addEventListener('item-drop', (e) => {
      const { sourceIds, targetId, position } = e.detail;
      const moving = sourceIds.filter((id) => id !== targetId);
      if (!moving.length) return;
      const rest = nodeOrder.filter((id) => !moving.includes(id));
      const idx = rest.indexOf(targetId);
      const insertAt = position === 'before' ? Math.max(0, idx) : idx + 1;
      rest.splice(insertAt, 0, ...moving);
      nodeOrder = rest;
      syncTreeStructure();
      $tree.setSelectedIds(moving);
      $log.textContent = 'Tree reordered: ' + moving.join(',') + ' ' + position + ' ' + targetId;
    });

    // Direct host bindings on <v-graph> (bubbles: false)
    $graph.addEventListener('selection-changed', (e) => {
      const ids = e.detail.nodes.map((n) => n.id);
      $tree.setSelectedIds(ids);
      if (ids[0]) $tree.scrollToItem(ids[0]);
      $log.textContent = 'Graph -> Tree selected: [' + ids.join(', ') + ']';
    });

    $graph.addEventListener('node-connected', (e) => {
      e.detail.line.type = 'orthogonal';
      const lineId = $graph.addLine(e.detail.line);
      syncTreeStructure();
      $log.textContent = 'Committed edge ' + lineId + ': ' + e.detail.line.input.node + ' -> ' + e.detail.line.output.node;
    });

    $graph.addEventListener('node-removed', (e) => {
      syncTreeStructure();
      $log.textContent = 'Removed node ' + e.detail.id + ' (incident edges auto-cleaned)';
    });

    document.querySelector('#add-node').addEventListener('click', () => {
      const id = 'stage_' + (seq++);
      $graph.addNode({
        type: 'node',
        position: { x: 40, y: 110 },
        details: { title: 'Stage #' + (seq - 1), inputs: [{ name: 'in', label: 'in' }], outputs: [{ name: 'out', label: 'out' }] },
      }, id);
      syncTreeStructure();
      $tree.setSelectedIds([id]);
      $log.textContent = 'Added node ' + id;
    });
    document.querySelector('#fit-graph').addEventListener('click', () => $graph.fitView(44));
  </script>
</body>
</html>`,
    },
    {
        id: 'floating-command-toolbar',
        title: 'Top-Layer Floating Command Palette & Quick Toolbar',
        titleZh: 'Top-Layer 悬浮快捷命令面板',
        category: 'Overlay & Action',
        recommendedSkin: 'modern',
        summary:
            'Escapes strict overflow:hidden editor panes using <v-popup> Top-Layer (popover="manual") with auto flip/shift, <v-input type="search" clearable> instant command filtering, and keyboard-accessible <v-button> action dispatch.',
        summaryZh:
            '基于 <v-popup> 原生 Top-Layer（popover="manual"）突破祖先 overflow:hidden 裁切的悬浮快捷命令面板，集成 <v-input type="search" clearable> 实时检索过滤与 <v-button> 快捷动作派发。',
        keywords: [
            'popup',
            'popover',
            'top-layer',
            'floating',
            'command',
            'palette',
            'toolbar',
            'menu',
            'quick-actions',
            'search',
            'overflow-hidden',
            'overlay',
            'cmd-k',
            '悬浮',
            '命令面板',
            '快捷工具栏',
            '浮层',
            '气泡',
            '弹窗',
            '突破裁切',
            '快捷键面板',
        ],
        synonyms: {
            en: ['cmd+k command palette', 'floating action menu', 'context popover toolbar', 'overflow escape popup'],
            zh: ['悬浮命令框', '快捷动作浮层', '防裁切弹出菜单', 'Cmd+K搜索命令栏'],
        },
        packages: [
            '@itharbors/ui-core',
            '@itharbors/ui-themes',
            '@itharbors/ui-primitives',
        ],
        imports: [
            "import '@itharbors/ui-core/theme.css';",
            "import '@itharbors/ui-themes/modern.css';",
            "import '@itharbors/ui-primitives/popup';",
            "import '@itharbors/ui-primitives/input';",
            "import '@itharbors/ui-primitives/button';",
            "import '@itharbors/ui-primitives/select';",
            "import '@itharbors/ui-primitives/divider';",
            "import '@itharbors/ui-primitives/text';",
        ],
        elements: [
            'v-popup',
            'v-input',
            'v-button',
            'v-select',
            'v-divider',
            'v-text',
        ],
        elementRoles: {
            'v-popup': 'Positions floating command surface in browser Top Layer (popover="manual") with flip & shift collision avoidance',
            'v-input': 'Filters command items on every keystroke via type="search" and clearable trigger',
            'v-button': 'Serves as both anchor trigger and keyboard-focusable command action rows',
            'v-select': 'Switches preferred anchor placement dynamically and invokes reposition()',
            'v-divider': 'Separates search header from command list and status footer',
            'v-text': 'Renders shortcut key hints and last executed command telemetry',
        },
        guardrails: [
            '<v-popup> renders its overlay inside [part="popup"] with native popover="manual", escaping ancestor overflow:hidden and z-index stacking traps without portal hacks.',
            'Project the reference trigger into slot="anchor" (or assign $popup.anchorElement = targetEl for virtual/dynamic anchors) and call $popup.reposition() when anchor layout changes.',
            'Style the floating container externally via v-popup::part(popup) — never reach into shadowRoot.',
        ],
        code: `<!DOCTYPE html>
<html lang="en" data-ui-theme="light" data-ui-skin="modern">
<head>
  <meta charset="UTF-8" />
  <title>Top-Layer Floating Command Toolbar — @itharbors/ui</title>
${IMPORT_MAP_HEAD}
  <style>
    html, body { margin: 0; min-height: 100vh; background: var(--ui-color-bg); color: var(--ui-color-text); font-family: Inter, system-ui, sans-serif; display: grid; place-items: center; }
    /* Deliberately tight overflow:hidden container to prove Top-Layer popover escape */
    .clipped-editor-header {
      width: 560px;
      height: 54px;
      overflow: hidden;
      border: 1px dashed var(--ui-color-danger);
      border-radius: var(--ui-radius);
      background: var(--ui-color-surface);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 14px;
      gap: 10px;
    }
    v-popup::part(popup) {
      border-radius: 8px;
      border: 1px solid var(--ui-color-border);
      background: var(--ui-color-surface);
      padding: 8px;
      width: 300px;
      box-sizing: border-box;
    }
    .cmd-list { display: flex; flex-direction: column; gap: 4px; max-height: 210px; overflow-y: auto; margin-top: 6px; }
    .cmd-btn::part(base) { width: 100%; justify-content: space-between; }
  </style>
</head>
<body>
  <div style="display: flex; flex-direction: column; gap: 12px;">
    <v-text size="sm" type="secondary">Red dashed box has height: 54px &amp; overflow: hidden — &lt;v-popup&gt; escapes via Top Layer:</v-text>

    <div class="clipped-editor-header">
      <v-popup id="cmd-popup" open placement="bottom-start" distance="8" flip shift>
        <v-button id="cmd-trigger" slot="anchor" variant="solid" color="primary" size="sm">
          Commands
          <span slot="suffix">⌘K</span>
        </v-button>

        <div>
          <v-input id="cmd-search" type="search" clearable placeholder="Filter actions..."></v-input>
          <div id="cmd-items" class="cmd-list"></div>
          <v-divider style="margin: 6px 0;"></v-divider>
          <v-text id="cmd-count" size="sm" type="secondary" code>5 actions available</v-text>
        </div>
      </v-popup>

      <div style="display: flex; align-items: center; gap: 8px;">
        <v-select id="cmd-placement" value="bottom-start" style="width: 132px;">
          <option value="bottom-start">bottom-start</option>
          <option value="top-start">top-start</option>
          <option value="right">right</option>
          <option value="bottom-end">bottom-end</option>
        </v-select>
        <v-text id="cmd-last" size="sm" code>Last: none</v-text>
      </div>
    </div>
  </div>

  <script type="module">
    import { setSkin } from '@itharbors/ui-themes';
    import '@itharbors/ui-primitives/popup';
    import '@itharbors/ui-primitives/input';
    import '@itharbors/ui-primitives/button';
    import '@itharbors/ui-primitives/select';
    import '@itharbors/ui-primitives/divider';
    import '@itharbors/ui-primitives/text';

    setSkin('modern');

    const COMMANDS = [
      { id: 'align-x', label: 'Align Nodes Horizontally', shortcut: '⇧A' },
      { id: 'fit-canvas', label: 'Zoom Canvas to Fit', shortcut: '⌘1' },
      { id: 'format-json', label: 'Format Graph Schema JSON', shortcut: '⌥⇧F' },
      { id: 'toggle-grid', label: 'Toggle Snap-to-Grid', shortcut: '⌘G' },
      { id: 'export-svg', label: 'Export Viewport Snapshot', shortcut: '⌘E' },
    ];

    const $popup = document.querySelector('#cmd-popup');
    const $trigger = document.querySelector('#cmd-trigger');
    const $search = document.querySelector('#cmd-search');
    const $list = document.querySelector('#cmd-items');
    const $count = document.querySelector('#cmd-count');
    const $last = document.querySelector('#cmd-last');
    const $placement = document.querySelector('#cmd-placement');

    function renderCommands(keyword = '') {
      const q = keyword.trim().toLowerCase();
      const matched = COMMANDS.filter((c) => !q || c.label.toLowerCase().includes(q) || c.id.includes(q));
      $list.replaceChildren();

      for (const cmd of matched) {
        const btn = document.createElement('v-button');
        btn.className = 'cmd-btn';
        btn.setAttribute('variant', 'ghost');
        btn.setAttribute('size', 'sm');
        btn.textContent = cmd.label;
        const kbd = document.createElement('v-text');
        kbd.setAttribute('slot', 'suffix');
        kbd.setAttribute('size', 'sm');
        kbd.setAttribute('type', 'secondary');
        kbd.setAttribute('code', '');
        kbd.textContent = cmd.shortcut;
        btn.appendChild(kbd);
        btn.addEventListener('click', () => {
          $last.textContent = 'Last: ' + cmd.id;
        });
        $list.appendChild(btn);
      }
      $count.textContent = matched.length + ' action(s) matched';
    }

    renderCommands();

    $trigger.addEventListener('click', () => {
      $popup.open = !$popup.open;
      if ($popup.open) requestAnimationFrame(() => $search.focus());
    });

    $search.addEventListener('input', (e) => renderCommands(e.detail.value));
    $placement.addEventListener('change', (e) => {
      $popup.setAttribute('placement', e.detail.value || 'bottom-start');
      $popup.reposition();
    });

    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        $popup.open = !$popup.open;
      } else if (e.key === 'Escape' && $popup.open) {
        $popup.open = false;
      }
    });
  </script>
</body>
</html>`,
    },
    {
        id: 'schema-flow-builder',
        title: 'Visual Flowchart / UML Modeler & JSON Serializer',
        titleZh: '可视化流程图 / 类图建模与 JSON 序列化工作台',
        category: 'Modeling & Serialization',
        recommendedSkin: 'ide',
        summary:
            'Domain diagramming & schema builder switching between flow-chart and class-diagram presets on <v-graph>, supporting dynamic node/edge editing, exportGraph() / importGraph() JSON round-trip serialization, and live setTheme() + setSkin() switching.',
        summaryZh:
            '基于 @itharbors/ui-graph 的 flow-chart 流程图与 class-diagram UML 类图双预设建模工作台，支持动态增删节点连线、exportGraph() / importGraph() JSON 往返序列化闭环及 setTheme + setSkin 实时换肤。',
        keywords: [
            'flowchart',
            'flow-chart',
            'class-diagram',
            'uml',
            'schema',
            'modeler',
            'diagram',
            'json',
            'serialize',
            'serialization',
            'exportGraph',
            'importGraph',
            'setTheme',
            'setSkin',
            '流程图',
            '类图',
            '建模',
            '架构图',
            '序列化',
            '导入导出',
            '主题切换',
        ],
        synonyms: {
            en: ['uml class diagram editor', 'workflow builder json export', 'visual schema designer', 'graph import export'],
            zh: ['可视化流程图编辑器', 'UML类图建模器', '节点图JSON导入导出工作台'],
        },
        packages: [
            '@itharbors/ui-core',
            '@itharbors/ui-themes',
            '@itharbors/ui-primitives',
            '@itharbors/ui-graph',
        ],
        imports: [
            "import '@itharbors/ui-core/theme.css';",
            "import { setTheme } from '@itharbors/ui-core';",
            "import '@itharbors/ui-themes/skins.css';",
            "import { setSkin } from '@itharbors/ui-themes';",
            "import '@itharbors/ui-primitives/panel';",
            "import '@itharbors/ui-primitives/button';",
            "import '@itharbors/ui-primitives/select';",
            "import '@itharbors/ui-primitives/switch';",
            "import '@itharbors/ui-primitives/text';",
            "import '@itharbors/ui-graph/flow-chart';",
            "import '@itharbors/ui-graph/class-diagram';",
        ],
        elements: [
            'v-panel',
            'v-button',
            'v-select',
            'v-switch',
            'v-text',
            'v-graph',
        ],
        elementRoles: {
            'v-panel': 'Frames the live GraphInfo JSON serializer & round-trip importer drawer',
            'v-button': 'Adds domain nodes/classes, fits viewport, exports snapshot, and applies edited JSON',
            'v-select': 'Switches active graph preset namespace (flow-chart vs class-diagram) and active UI skin',
            'v-switch': 'Toggles global Light/Dark theme mode via setTheme("light" | "dark")',
            'v-text': 'Displays serialized node/line counts and JSON validation feedback',
            'v-graph': 'Executes flow-chart and class-diagram renderers with XSS-safe textContent labels and JSON round-trip APIs',
        },
        guardrails: [
            'Render UML generic signatures (such as Map<string, Node>) safely via textContent inside node templates — never assign unescaped user strings to innerHTML.',
            'Use $graph.exportGraph() and $graph.importGraph(snapshot) for deterministic deep-cloned serialization (temporary preview connection lines are automatically excluded).',
            'Listen to node-connected, node-added, node-removed, and line-added directly on the <v-graph> host element (bubbles: false).',
        ],
        code: `<!DOCTYPE html>
<html lang="en" data-ui-theme="dark" data-ui-skin="ide">
<head>
  <meta charset="UTF-8" />
  <title>Schema & Flow Builder — @itharbors/ui</title>
${IMPORT_MAP_HEAD}
  <style>
    html, body { margin: 0; height: 100%; background: var(--ui-color-bg); color: var(--ui-color-text); font-family: Inter, system-ui, sans-serif; }
    .builder-shell { display: grid; grid-template-rows: 42px 1fr; height: 100vh; }
    .toolbar { display: flex; align-items: center; gap: 8px; padding: 0 12px; background: var(--ui-color-surface); border-bottom: 1px solid var(--ui-color-border); }
    .workspace { display: grid; grid-template-columns: 1fr 340px; min-height: 0; }
    #builder-graph { width: 100%; height: 100%; border: 0; border-radius: 0; }
    .json-pane::part(base) { height: 100%; border-radius: 0; border-top: 0; border-bottom: 0; border-right: 0; }
    .json-pane::part(body) { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; }
    #json-editor {
      flex: 1; width: 100%; min-height: 240px; resize: none; box-sizing: border-box;
      font-family: "JetBrains Mono", ui-monospace, monospace; font-size: 11.5px;
      background: var(--ui-color-bg); color: var(--ui-color-text);
      border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius); padding: 8px;
    }
  </style>
</head>
<body>
  <div class="builder-shell">
    <header class="toolbar">
      <v-select id="preset-select" value="flow-chart" style="width: 148px;">
        <option value="flow-chart">Flow Chart</option>
        <option value="class-diagram">UML Class Diagram</option>
      </v-select>
      <v-button id="btn-add-entity" size="sm" variant="solid" color="primary">+ Add Node</v-button>
      <v-button id="btn-fit-view" size="sm">Fit View</v-button>
      <span style="flex: 1;"></span>
      <v-select id="skin-select" value="ide" style="width: 118px;">
        <option value="ide">Skin: IDE</option>
        <option value="modern">Skin: Modern</option>
        <option value="cyber">Skin: Cyber</option>
        <option value="wireframe">Skin: Wireframe</option>
      </v-select>
      <v-switch id="dark-toggle" checked>Dark</v-switch>
    </header>

    <section class="workspace">
      <v-graph id="builder-graph" type="flow-chart" auto-delete></v-graph>

      <v-panel class="json-pane" title="GraphInfo JSON Loop" bordered padding="sm">
        <textarea id="json-editor" spellcheck="false"></textarea>
        <div slot="footer" style="display: flex; align-items: center; justify-content: space-between; gap: 6px;">
          <v-text id="json-meta" size="sm" type="secondary" code>3 nodes · 2 lines</v-text>
          <div style="display: flex; gap: 6px;">
            <v-button id="btn-export" size="sm">Export</v-button>
            <v-button id="btn-import" size="sm" variant="solid" color="primary">Import JSON</v-button>
          </div>
        </div>
      </v-panel>
    </section>
  </div>

  <script type="module">
    import { setTheme } from '@itharbors/ui-core';
    import { setSkin } from '@itharbors/ui-themes';
    import '@itharbors/ui-primitives/panel';
    import '@itharbors/ui-primitives/button';
    import '@itharbors/ui-primitives/select';
    import '@itharbors/ui-primitives/switch';
    import '@itharbors/ui-primitives/text';
    import '@itharbors/ui-graph/flow-chart';
    import '@itharbors/ui-graph/class-diagram';

    setTheme('dark');
    setSkin('ide');

    const PRESETS = {
      'flow-chart': {
        version: 1,
        scale: 1,
        offset: { x: 0, y: 0 },
        option: {},
        nodes: {
          start: { type: 'node', position: { x: -200, y: -40 }, details: { label: 'Receive Webhook' } },
          verify: { type: 'node', position: { x: 0, y: -40 }, details: { label: 'Validate Signature' } },
          dispatch: { type: 'node', position: { x: 210, y: -40 }, details: { label: 'Enqueue Worker' } },
        },
        lines: {
          f1: { type: 'curve', details: {}, input: { node: 'start', param: '' }, output: { node: 'verify', param: '' } },
          f2: { type: 'curve', details: {}, input: { node: 'verify', param: '' }, output: { node: 'dispatch', param: '' } },
        },
      },
      'class-diagram': {
        version: 1,
        scale: 1,
        offset: { x: 0, y: 0 },
        option: {},
        nodes: {
          base_el: {
            type: 'class-node',
            position: { x: -180, y: -60 },
            details: {
              name: 'BaseElement',
              property: ['+ data: DataManager', '# shadowRoot: ShadowRoot'],
              function: ['+ registerStyle(css: string): void', '+ reflectState(attr: string, on: boolean): void'],
            },
          },
          graph_el: {
            type: 'class-node',
            position: { x: 160, y: -60 },
            details: {
              name: 'GraphElement',
              property: ['+ geometryCache: Map<string, NodeRect>'],
              function: ['+ exportGraph(): GraphInfo', '+ importGraph(data: GraphInfo): void'],
            },
          },
        },
        lines: {
          u1: { type: 'inheritance', details: {}, input: { node: 'graph_el', param: '' }, output: { node: 'base_el', param: '' } },
        },
      },
    };

    const $graph = document.querySelector('#builder-graph');
    const $preset = document.querySelector('#preset-select');
    const $skin = document.querySelector('#skin-select');
    const $dark = document.querySelector('#dark-toggle');
    const $editor = document.querySelector('#json-editor');
    const $meta = document.querySelector('#json-meta');
    let seq = 4;

    function refreshSerializedJson() {
      const snap = $graph.exportGraph();
      $editor.value = JSON.stringify(snap, null, 2);
      $meta.textContent = Object.keys(snap.nodes).length + ' nodes · ' + Object.keys(snap.lines).length + ' lines';
    }

    function loadPreset(presetType) {
      $graph.setAttribute('type', presetType);
      $graph.importGraph(JSON.parse(JSON.stringify(PRESETS[presetType])));
      refreshSerializedJson();
      requestAnimationFrame(() => $graph.fitView(48));
    }

    loadPreset('flow-chart');

    $preset.addEventListener('change', (e) => loadPreset(e.detail.value || 'flow-chart'));
    $skin.addEventListener('change', (e) => setSkin(e.detail.value || 'ide'));
    $dark.addEventListener('change', (e) => setTheme(e.detail.checked ? 'dark' : 'light'));

    $graph.addEventListener('node-connected', (e) => {
      const mode = $graph.getAttribute('type');
      if (!e.detail.line.type) {
        e.detail.line.type = mode === 'class-diagram' ? 'association' : 'curve';
      }
      $graph.addLine(e.detail.line);
      refreshSerializedJson();
    });
    $graph.addEventListener('node-position-changed', refreshSerializedJson);
    $graph.addEventListener('node-removed', refreshSerializedJson);
    $graph.addEventListener('line-removed', refreshSerializedJson);

    document.querySelector('#btn-add-entity').addEventListener('click', () => {
      const mode = $graph.getAttribute('type');
      const id = 'entity_' + (seq++);
      if (mode === 'class-diagram') {
        $graph.addNode({
          type: 'class-node',
          position: { x: 0, y: 110 },
          details: { name: 'Service' + seq, property: ['+ store: Map<string, Item>'], function: ['+ execute(): Promise<void>'] },
        }, id);
      } else {
        $graph.addNode({
          type: 'node',
          position: { x: 0, y: 90 },
          details: { label: 'Step #' + seq },
        }, id);
      }
      refreshSerializedJson();
    });

    document.querySelector('#btn-fit-view').addEventListener('click', () => $graph.fitView(48));
    document.querySelector('#btn-export').addEventListener('click', refreshSerializedJson);
    document.querySelector('#btn-import').addEventListener('click', () => {
      try {
        const parsed = JSON.parse($editor.value);
        $graph.importGraph(parsed);
        refreshSerializedJson();
      } catch (err) {
        $meta.textContent = 'Invalid JSON: ' + err.message;
      }
    });
  </script>
</body>
</html>`,
    },
];

// Inline local sources so copied examples can run before a package release.
function recipeScript(kind) {
    const source = file => require('fs').readFileSync(require('path').join(__dirname, file), 'utf8');
    const layerSource = file => source('../element/primitives/behaviors/' + file + '.mjs')
        .replace("import { layerFor } from './layers.mjs';", source('../element/primitives/behaviors/layers.mjs'));
    const root = `for (const root of document.querySelectorAll('[data-behavior="${kind}"]'))`;
    if (kind === 'controls') return [
        source('../element/primitives/behaviors/controls.mjs'),
        source('server/public/recipe-controls.mjs'),
        `${root} mountControls(root, bindRovingFocus, bindToggle);`,
    ].join('\n');
    if (kind === 'popup') return [
        layerSource('popup'),
        source('server/public/recipe-layers.mjs'),
        `${root} mountLayers(root, bindPopup);`,
    ].join('\n');
    if (kind === 'split') return source('../element/primitives/behaviors/split.mjs') +
        `\n${root} bindSplit(root.querySelector('v-divider'));`;
    if (kind === 'textarea') return source('../element/primitives/behaviors/textarea.mjs') +
        `\n${root} bindTextarea(root.querySelector('textarea'));`;
    if (kind === 'actions') return [
        layerSource('dialog'),
        source('server/public/recipe-actions.mjs'),
        `${root} mountActions(root, bindDialog);`,
    ].join('\n');
    return '';
}

// All compositions share the exact same markup with the local preview.
function composition({ markup, styles, ...meta }) {
    const elements = Object.keys(meta.elementRoles);
    const imports = elements.map(tag => `import '@itharbors/ui-primitives/${tag.slice(2)}';`);
    return {
        ...meta, elements,
        category: 'Composition',
        densities: ['auto', 'compact', 'comfortable'],
        recommendedSkin: 'modern',
        packages: ['@itharbors/ui-core', '@itharbors/ui-themes', '@itharbors/ui-primitives'],
        imports: ["import '@itharbors/ui-core/theme.css';", "import '@itharbors/ui-themes/modern.css';", "import '@itharbors/ui-themes/layout.css';", ...imports],
        code: `<!DOCTYPE html>
<html lang="zh-CN" data-ui-skin="modern">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${meta.titleZh}</title>
${IMPORT_MAP_HEAD}
<style>body { background: var(--ui-color-bg); }</style>
<link rel="stylesheet" href="${asset('themes', 'layout.css')}" />
<style data-recipe>
.ui-recipe { margin: auto; padding: calc(2 * var(--ui-layout-gap)); max-width: 32rem; color: var(--ui-color-text); font: 1rem/1.6 system-ui; }
${styles.replaceAll('.ui-recipe', `.ui-recipe[data-recipe-id="${meta.id}"]`)}
</style>
<script type="module">
${imports.join('\n')}
</script>
<script type="module" data-bind>
${recipeScript(meta.behavior)}
</script>
</head>
<body>
<div class="ui-recipe" data-recipe-id="${meta.id}" data-behavior="${meta.behavior || ''}" data-ui-density="auto">${markup}</div>
</body>
</html>`,
    };
}

const controlsStyle = `.ui-recipe :is([role=tablist],[role=toolbar]) { margin-block:var(--ui-layout-gap); }
.ui-recipe button { font:inherit; padding:.25em .75em; border:1px solid var(--ui-color-border); border-radius:var(--ui-radius); background:var(--ui-color-surface); color:inherit; cursor:pointer; }
.ui-recipe button:is([aria-selected=true],[aria-pressed=true]) { background:var(--ui-color-surface-selected); border-color:var(--ui-color-primary); box-shadow:inset 0 -2px var(--ui-color-primary); }
.ui-recipe button:focus-visible { outline:2px solid var(--ui-color-primary); outline-offset:2px; }
.ui-recipe .bold { font-weight:700; }
.ui-recipe .italic { font-style:italic; }
.ui-recipe .underline { text-decoration:underline; }`;

function formatToolbar(label, text) {
    return `<div class="ui-row" role="toolbar" aria-label="${label}">
      <button type="button" data-format="bold" aria-pressed="false">加粗</button>
      <button type="button" data-format="italic" aria-pressed="false">斜体</button>
      <button type="button" data-format="underline" aria-pressed="false">下划线</button>
    </div>
    <p>${text}</p>`;
}

BLUEPRINTS_SOURCE.push(
    composition({
        id: 'status-feedback',
        title: 'Status Banner & Badge',
        titleZh: '状态提示与徽标',
        summary: 'Combine a status dot, badge, banner and native disclosure.',
        summaryZh: '用文字与圆点共同表达状态，展开详情查看影响。',
        keywords: ['badge', 'banner', 'disclosure', 'statusdot', '徽标', '提示条', '折叠', '状态点'],
        synonyms: { en: ['status dot'], zh: ['状态提示'] },
        elementRoles: { 'v-panel': 'Groups feedback', 'v-text': 'Labels status and impact' },
        guardrails: ['Keep visible status text alongside color. Use a polite live region for routine updates.'],
        styles: `.ui-recipe .status-badge { display:inline-flex; align-items:center; gap:.5em; padding:0 .6em; border:1px solid currentColor; border-radius:2em; }
.ui-recipe .status-badge::before { content:""; width:.5em; height:.5em; background:currentColor; border-radius:50%; }
.ui-recipe summary { cursor:pointer; margin-top:var(--ui-layout-gap); }`,
        markup: `
  <v-panel bordered>
    <div class="ui-row" role="status">
      <v-text class="status-badge" type="warn" size="sm">离线</v-text>
      <v-text>同步已暂停</v-text>
    </div>
    <details>
      <summary>查看影响</summary>
      <v-text type="secondary">本地修改已保留，恢复连接后将继续同步。</v-text>
    </details>
  </v-panel>`,
    }),
    composition({
        id: 'segmented-filter',
        title: 'Segmented Filter & Empty State',
        titleZh: '分段筛选与空状态',
        summary: 'Filter a list with a native radio group and show an empty state.',
        summaryZh: '通过方向键切换筛选条件，查看列表和无匹配结果的提示。',
        keywords: ['segmented', 'filter', 'radio', 'empty', '分段', '筛选', '空状态'],
        synonyms: { en: ['segmented control', 'empty state'], zh: ['分段选择'] },
        elementRoles: { 'v-panel': 'Frames results', 'v-text': 'Explains empty results' },
        guardrails: ['Use a unique radio name per group. Use for filters, not tab navigation. CSS :has() is required.'],
        styles: `.ui-recipe fieldset { border:0; padding:0; margin:0 0 var(--ui-layout-gap); min-width:0; }
.ui-recipe .segments { display:inline-flex; flex-wrap:wrap; }
.ui-recipe .segments label { position:relative; cursor:pointer; }
.ui-recipe .segments input { position:absolute; opacity:0; width:1px; height:1px; }
.ui-recipe .segments span { display:block; padding:.45em 1em; border:1px solid var(--ui-color-border); }
.ui-recipe input:checked + span { color:var(--ui-color-primary); box-shadow:inset 0 -3px currentColor; font-weight:bold; }
.ui-recipe input:focus-visible + span { outline:2px solid currentColor; outline-offset:2px; }
.ui-recipe:has([value="all"]:checked) .empty, .ui-recipe:has([value="pending"]:checked) .results { display:none; }`,
        markup: `
  <fieldset>
    <legend>任务状态</legend>
    <div class="segments">
      <label><input type="radio" name="task-filter" value="all" checked><span>全部</span></label>
      <label><input type="radio" name="task-filter" value="pending"><span>待处理</span></label>
    </div>
  </fieldset>
  <v-panel bordered>
    <div aria-live="polite">
      <div class="results">整理周报 · 已完成</div>
      <div class="empty"><v-text type="secondary">暂无待处理任务，可切换到「全部」查看已完成任务。</v-text></div>
    </div>
  </v-panel>`,
    }),
    composition({
        id: 'textarea-field',
        behavior: 'textarea',
        title: 'Multiline Form Field',
        titleZh: '多行表单字段',
        summary: 'Auto-growing native textarea with a height limit, label, hint and constraint validation.',
        summaryZh: '随内容自动调整高度，达到 240px 后滚动，保留原生校验。',
        keywords: ['textarea', 'field', 'multiline', '表单', '多行输入', '字段'],
        synonyms: { en: ['text area'], zh: ['文本域'] },
        elementRoles: { 'v-text': 'Styles label and persistent hint' },
        guardrails: ['Keep label and textarea in the same DOM tree. Give each instance unique control and hint IDs.'],
        styles: `.ui-recipe textarea { display:block; width:100%; box-sizing:border-box; margin:var(--ui-layout-gap) 0; padding:.6em; font:inherit; color:inherit; background:var(--ui-color-surface); border:1px solid var(--ui-color-border); border-radius:var(--ui-radius); resize:vertical; }
.ui-recipe textarea:user-invalid { border-color:var(--ui-color-danger); }`,
        markup: `
  <label for="note-body"><v-text weight="medium">备注（必填）</v-text></label>
  <textarea id="note-body" name="note" rows="4" required maxlength="200" aria-describedby="note-hint"></textarea>
  <v-text id="note-hint" type="secondary">最多 200 个字符，可分行填写。</v-text>`,
    }),
    composition({
        id: 'popup-controls',
        title: 'Tooltip, Popover & Menu',
        titleZh: '悬浮提示、弹出面板与下拉菜单',
        summary: 'Share popup positioning with focus, dismissal and menu navigation.',
        summaryZh: '悬停或聚焦查看提示，用方向键浏览菜单，按 Esc 关闭。',
        keywords: ['tooltip', 'popover', 'dropdown', 'menu', 'dropdownmenu', '悬浮提示', '下拉菜单', '弹出面板'],
        synonyms: { en: ['dropdown menu'], zh: ['工具提示'] },
        elementRoles: { 'v-popup': 'Positions each layer', 'v-button': 'Opens or dismisses a layer' },
        guardrails: ['Use unique IDs. Keep tooltips noninteractive. Dispose each binding before unmounting. Bind each nested menu separately. Use ArrowRight to enter and ArrowLeft to return.'],
        behavior: 'popup',
        styles: `.ui-recipe .surface { max-width:min(16rem,80vw); max-height:60dvh; overflow:auto; padding:.75rem; border:1px solid var(--ui-color-border); border-radius:var(--ui-radius); background:var(--ui-color-surface); color:var(--ui-color-text); }
.ui-recipe .surface button { color:inherit; font:inherit; text-align:start; background:transparent; border:0; padding:.3rem; cursor:pointer; }
.ui-recipe .surface button:focus { outline:2px solid var(--ui-color-primary); }`,
        markup: `
  <div class="layers ui-row">
    <v-popup data-kind="tooltip" placement="top">
      <v-button slot="anchor" aria-describedby="sync-tip">同步说明</v-button>
      <div class="surface ui-stack" role="tooltip" id="sync-tip">恢复连接后自动同步</div>
    </v-popup>
    <v-popup data-kind="popover">
      <v-button slot="anchor" aria-controls="sync-info">详情</v-button>
      <div class="surface ui-stack" id="sync-info">所有修改已保存<v-button data-initial-focus data-dismiss>关闭</v-button></div>
    </v-popup>
    <v-popup data-kind="menu">
      <v-button slot="anchor" aria-haspopup="menu" aria-controls="sort-menu">排序</v-button>
      <div class="surface ui-stack" id="sort-menu" role="menu" aria-label="排序">
        <button type="button" role="menuitem" tabindex="-1">按名称</button>
        <v-popup data-kind="menu" placement="right">
          <button slot="anchor" type="button" role="menuitem" tabindex="-1" aria-haspopup="menu" aria-controls="sort-order">顺序 ›</button>
          <div class="surface ui-stack" role="menu" id="sort-order" aria-label="顺序">
            <button type="button" role="menuitem" tabindex="-1">升序</button>
            <button type="button" role="menuitem" tabindex="-1">降序</button>
          </div>
        </v-popup>
        <button type="button" role="menuitem" tabindex="-1">按时间</button>
      </div>
    </v-popup>
    <output>默认顺序</output>
  </div>`,
    }),
    composition({
        id: 'split-layout',
        title: 'Resizable Split Pane',
        titleZh: '可拖拽分栏',
        summary: 'Resize columns with pointer capture or keyboard controls.',
        summaryZh: '拖拽或按左右键调宽，Shift 加速，双击或回车复位。',
        keywords: ['splitter', 'resize', 'splitpane', '分栏', '侧栏调宽', '拖拽分隔条'],
        synonyms: { en: ['split pane', 'column resize'], zh: ['双栏布局'] },
        elementRoles: { 'v-divider': 'Focusable adjustable separator', 'v-panel': 'Holds each pane' },
        guardrails: ['Label the separator and connect it to the primary pane. For rows use horizontal orientation and grid-template-rows.'],
        behavior: 'split',
        styles: `.ui-recipe .split { display:grid; grid-template-columns:var(--split,40%) 16px minmax(0,1fr); min-height:12rem; }
.ui-recipe .split v-panel { min-width:0; overflow:auto; }
.ui-recipe .split v-divider { margin:0; height:100%; cursor:col-resize; touch-action:none; user-select:none; }
.ui-recipe .split v-divider:focus-visible { outline:2px solid var(--ui-color-primary); }`,
        markup: `
  <div class="split">
    <v-panel bordered id="outline-pane">大纲</v-panel>
    <v-divider orientation="vertical" aria-label="大纲宽度" aria-controls="outline-pane"></v-divider>
    <v-panel bordered>编辑区</v-panel>
  </div>`,
    }),
    composition({
        id: 'confirm-copy',
        title: 'Copy & Confirm',
        titleZh: '复制反馈与确认框',
        summary: 'Clipboard feedback and native modal confirmation with safe initial focus.',
        summaryZh: '展示复制成功或失败反馈，使用原生对话框确认操作。',
        keywords: ['dialog', 'modal', 'copy', 'clipboard', '确认框', '弹窗', '复制', 'confirmdialog', 'copybutton'],
        synonyms: { en: ['confirm dialog', 'copy button'], zh: ['确认弹窗'] },
        elementRoles: { 'v-button': 'Starts an explicit clipboard or confirmation action' },
        guardrails: ['Clipboard writes require user activation and a secure context. Perform the action only on explicit confirmation.'],
        behavior: 'actions',
        styles: `.ui-recipe dialog { background:var(--ui-color-surface); color:var(--ui-color-text); border:1px solid var(--ui-color-border); border-radius:var(--ui-radius); }
.ui-recipe dialog button { font:inherit; }
.ui-recipe [role=status] { margin-top:var(--ui-layout-gap); }`,
        markup: `
  <p><code>project/example</code></p>
  <v-button data-copy>复制路径</v-button>
  <v-button data-confirm>归档示例</v-button>
  <dialog aria-labelledby="confirm-title">
    <form method="dialog">
      <p id="confirm-title">确认归档示例？</p>
      <button value="cancel" autofocus>取消</button>
      <button value="ok">确认</button>
    </form>
  </dialog>
  <div role="status"></div>`,
    }),
    composition({
        id: 'toggle-toolbar',
        title: 'Toggle Toolbar',
        titleZh: '切换工具栏',
        summary: 'Independent formatting toggles with one Tab stop.',
        summaryZh: '左右键移动，空格或回车切换格式，可同时开启多项。',
        keywords: ['toggle', 'toolbar', 'roving focus', '切换工具栏', '格式切换', '漫游焦点'],
        synonyms: { en: ['toggle button'], zh: ['切换按钮'] },
        elementRoles: { 'v-text': 'Provides the keyboard hint' },
        guardrails: ['Keep button names stable and expose each state with aria-pressed.'],
        behavior: 'controls',
        styles: controlsStyle,
        markup: `
    <v-text type="secondary">左右键移动，空格切换格式</v-text>
    ${formatToolbar('文本格式', '选中多个按钮，查看叠加效果。')}`,
    }),
    composition({
        id: 'tab-panels',
        title: 'Tabs with a Nested Toolbar',
        titleZh: '标签页与嵌套工具栏',
        summary: 'Automatic tab activation for local panels with independent toolbar focus.',
        summaryZh: '方向键选择标签，按 Tab 进入面板，切换后保留工具栏状态。',
        keywords: ['tabs', 'tablist', 'tabpanel', '标签页', '选项卡', '页签'],
        synonyms: { en: ['tab panels'], zh: ['标签切换'] },
        elementRoles: { 'v-panel': 'Frames the local panels' },
        guardrails: ['Use unique tab and panel IDs per instance. Activate on focus only for instant local content.'],
        behavior: 'controls',
        styles: controlsStyle,
        markup: `
  <v-panel bordered>
    <div class="ui-row" role="tablist" aria-label="文稿">
      <button type="button" role="tab" id="draft-tab" aria-controls="draft-body" aria-selected="true">正文</button>
      <button type="button" role="tab" id="info-tab" aria-controls="info-body" aria-selected="false" tabindex="-1">说明</button>
    </div>
    <section role="tabpanel" id="draft-body" aria-labelledby="draft-tab">
      ${formatToolbar('正文格式', '切换到说明，再回来查看格式。')}
    </section>
    <section role="tabpanel" id="info-body" aria-labelledby="info-tab" hidden tabindex="0">格式只应用于正文示例。</section>
  </v-panel>`,
    }),
);

function getBlueprintsSource() {
    return BLUEPRINTS_SOURCE;
}

module.exports = {
    BLUEPRINTS_SOURCE,
    getBlueprintsSource,
};
