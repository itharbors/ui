'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const ROOT = path.resolve(__dirname, '..');
const { generateCEM, TAG_ORDER } = require('../scripts/cem');

describe('Custom Elements Manifest (CEM v2.1.0), llms.txt & JSX Type Contracts', function () {
    this.timeout(15000);

    let generated;

    before(async () => {
        generated = await generateCEM({ write: false });
    });

    it('1. 精准提取全部 15 个 <v-*> 自定义元素且与磁盘 custom-elements.json 100% 同步', () => {
        assert.strictEqual(TAG_ORDER.length, 15);
        const diskRoot = JSON.parse(fs.readFileSync(path.join(ROOT, 'custom-elements.json'), 'utf8'));
        assert.strictEqual(diskRoot.schemaVersion, '2.1.0');
        assert.deepStrictEqual(diskRoot, generated.rootCEM, 'Root custom-elements.json drifted from AST generator');

        for (const pkg of ['primitives', 'tree', 'graph']) {
            const cemPath = path.join(ROOT, `element/${pkg}/custom-elements.json`);
            assert.ok(fs.existsSync(cemPath), `Missing ${cemPath}`);
            const diskPkgCem = JSON.parse(fs.readFileSync(cemPath, 'utf8'));
            assert.strictEqual(diskPkgCem.schemaVersion, '2.1.0');
            assert.deepStrictEqual(diskPkgCem, generated[`${pkg}CEM`], `${pkg}/custom-elements.json drifted`);

            const pkgJson = JSON.parse(fs.readFileSync(path.join(ROOT, `element/${pkg}/package.json`), 'utf8'));
            assert.strictEqual(pkgJson.customElements, './custom-elements.json');
            assert.ok(Array.isArray(pkgJson.files) && pkgJson.files.includes('custom-elements.json'));
            assert.ok(pkgJson.files.includes('custom-elements-jsx.d.ts'));
        }

        // Collect all customElement declarations across root CEM
        const ceDecls = diskRoot.modules
            .flatMap((m) => m.declarations || [])
            .filter((d) => d.customElement === true);
        assert.strictEqual(ceDecls.length, 15);
        const tags = ceDecls.map((d) => d.tagName).sort();
        assert.deepStrictEqual(tags, [...TAG_ORDER].sort());
    });

    it('2. AST 提取的 observedAttributes 与编译后运行时类的 static observedAttributes 100% 一致', () => {
        const primitives = require('../element/primitives/dist/pure');
        const treePkg = require('../element/tree/dist/index');
        const graphPkg = require('../element/graph/dist/index');
        const corePkg = require('../element/core/dist/index');

        const runtimeCtors = {
            'v-text': primitives.TextElement,
            'v-panel': primitives.PanelElement,
            'v-divider': primitives.DividerElement,
            'v-button': primitives.ButtonElement,
            'v-input': primitives.InputElement,
            'v-number': primitives.NumberElement,
            'v-checkbox': primitives.CheckboxElement,
            'v-switch': primitives.SwitchElement,
            'v-popup': primitives.PopupElement,
            'v-select': primitives.SelectElement,
            'v-tree': treePkg.TreeElement,
            'v-tree-item': treePkg.TreeItemElement,
            'v-graph': graphPkg.GraphElement,
            'v-graph-node': graphPkg.GraphNodeElement,
            'v-graph-node-param': graphPkg.GraphNodeParamElement,
        };

        for (const tag of TAG_ORDER) {
            const Ctor = runtimeCtors[tag];
            assert.ok(Ctor, `Missing runtime constructor for ${tag}`);
            const runtimeObs = Array.isArray(Ctor.observedAttributes) ? Ctor.observedAttributes : [];
            const cemEl = generated.elementsByTag[tag];
            assert.deepStrictEqual(
                cemEl.observedAttributes,
                runtimeObs,
                `observedAttributes mismatch on ${tag}`,
            );
        }

        // Verify all --ui-* tokens in THEME_CSS match extracted designTokens
        const rawTokens = Array.from(corePkg.THEME_CSS.matchAll(/(--ui-[a-z0-9-]+)\s*:/g)).map((m) => m[1]);
        const uniqueRawTokens = Array.from(new Set(rawTokens));
        assert.deepStrictEqual(
            generated.designTokens.map((t) => t.name),
            uniqueRawTokens,
        );
    });

    it('3. 关键解剖结构（::part / exportparts / slots / events / bubbles:false）提取准确无遗漏', () => {
        const selectEl = generated.elementsByTag['v-select'];
        assert.ok(selectEl.exportparts.includes('popup'), '<v-select> must exportparts="popup"');
        assert.ok(selectEl.parts.some((p) => p.name === 'option'), '<v-select> must expose dynamic part="option"');
        assert.ok(selectEl.parts.some((p) => p.name === 'trigger'), '<v-select> must expose part="trigger"');

        const graphEl = generated.elementsByTag['v-graph'];
        assert.strictEqual(graphEl.events.length, 14, '<v-graph> must expose all 14 public host events');
        for (const ev of graphEl.events) {
            assert.strictEqual(ev.bubbles, false, `<v-graph> event "${ev.name}" must enforce bubbles: false`);
        }
        const delEv = graphEl.events.find((e) => e.name === 'delete-requested');
        assert.ok(delEv && delEv.cancelable === true, 'delete-requested must be cancelable: true');

        const graphNodeEl = generated.elementsByTag['v-graph-node'];
        for (const expectedPart of ['base', 'header', 'body', 'ports', 'text']) {
            assert.ok(
                graphNodeEl.parts.some((p) => p.name === expectedPart),
                `<v-graph-node> missing wildcard part "${expectedPart}"`,
            );
        }
    });

    it('4. llms.txt 与预览站 cem-data.js / registry.js 同源零漂移', async () => {
        const diskLlms = fs.readFileSync(path.join(ROOT, 'llms.txt'), 'utf8');
        assert.strictEqual(diskLlms, generated.llmsTxt, 'llms.txt on disk drifted from AST generator');
        for (const tag of TAG_ORDER) {
            assert.ok(diskLlms.includes(`<${tag}>`), `llms.txt missing section for <${tag}>`);
        }

        const registryUrl = new URL(`file://${path.join(ROOT, 'scripts/server/public/registry.js')}`).href;
        const registryMod = await import(registryUrl);
        assert.strictEqual(Object.keys(registryMod.ELEMENTS).length, 15);
        for (const tag of TAG_ORDER) {
            const cemEl = generated.elementsByTag[tag];
            const viewEl = registryMod.ELEMENTS[cemEl.id];
            assert.ok(viewEl, `registry.js ELEMENTS missing ${cemEl.id}`);
            assert.strictEqual(viewEl.gzip, `${cemEl.bundleSize.ownGzipKB} KB gzip`);
            assert.strictEqual(viewEl.focusModel, cemEl.focusModel);
        }

        // Verify blueprints.json SSOT contract & llms.txt indexing
        const diskBlueprints = JSON.parse(fs.readFileSync(path.join(ROOT, 'blueprints.json'), 'utf8'));
        assert.deepStrictEqual(diskBlueprints, generated.blueprintsManifest, 'blueprints.json drifted from generator');
        assert.strictEqual(diskBlueprints.blueprints.length, 13);
        const expectedBpIds = [
            'ide-workbench-shell',
            'property-inspector',
            'tree-graph-sync',
            'floating-command-toolbar',
            'schema-flow-builder',
            'status-feedback',
            'segmented-filter',
            'textarea-field',
            'popup-controls',
            'split-layout',
            'confirm-copy',
            'toggle-toolbar',
            'tab-panels',
        ];
        assert.deepStrictEqual(
            diskBlueprints.blueprints.map((b) => b.id),
            expectedBpIds,
        );
        for (const bp of diskBlueprints.blueprints) {
            assert.ok(diskLlms.includes(bp.id), `llms.txt missing blueprint section for ${bp.id}`);
            assert.ok(registryMod.BLUEPRINTS[bp.id], `registry.js BLUEPRINTS missing ${bp.id}`);
            for (const elTag of bp.elements) {
                assert.ok(TAG_ORDER.includes(elTag), `Blueprint ${bp.id} contains unregistered element ${elTag}`);
            }
        }
    });

    it('5. 生成的 HTMLElementTagNameMap 与 React 19 / JSX IntrinsicElements 类型声明通过严格 TypeScript 编译校验', () => {
        const virtualTsx = path.join(ROOT, '__cem_jsx_typecheck__.tsx');
        const sampleCode = `
import './custom-elements-jsx';

const btn = document.querySelector('v-button')!;
btn.loading = true;
btn.disabled = false;

const tree = document.querySelector('v-tree')!;
tree.setTreeData([{ id: '1', name: 'Root' }]);

const graph = document.querySelector('v-graph')!;
graph.fitView(32);

const action: React.JSX.IntrinsicElements['v-button'] = {
    onkeydown: e => {
        e.currentTarget.loading = e.isComposing;
        // @ts-expect-error Native keyboard events do not have a React wrapper
        e.nativeEvent;
    },
    onkeyup: e => e.code,
    onPointerDown: e => e.currentTarget.setPointerCapture(e.pointerId),
    onPointerUpCapture: e => e.nativeEvent.pointerType,
    onContextMenu: e => { e.preventDefault(); e.nativeEvent.clientX; },
};
const field: React.JSX.IntrinsicElements['v-input'] = {
    ref: instance => instance?.select(),
    oninput: e => e.detail.value.trim(),
    onInput: e => e.nativeEvent.detail.value.trim(),
    onChange: e => {
        // @ts-expect-error React synthetic events do not carry the custom payload directly
        e.detail.value;
        e.nativeEvent.detail.value.trim();
    },
};
const select: React.JSX.IntrinsicElements['v-select'] = {
    'onopen-changed': e => e.detail.open,
    onclear: e => e.detail,
    onChange: e => e.nativeEvent.detail.option,
};

export const SampleView = () => (
    <v-panel title="Inspector" bordered padding="sm">
        <v-text type="primary" weight="bold" code>Token</v-text>
        <v-divider dashed />
        <v-button variant="solid" color="primary" onClick={(e) => e.preventDefault()}>Apply</v-button>
        <v-input value="hello" clearable onInput={(e) => e.nativeEvent.detail.value.toUpperCase()} />
        <v-number value={12} min={0} max={100} scrub onChange={(e) => { const v: number | null = e.nativeEvent.detail.value; void v; }} />
        <v-checkbox checked indeterminate onChange={(e) => { const c: boolean = e.nativeEvent.detail.checked; void c; }} />
        <v-switch checked onChange={(e) => { const c: boolean = e.nativeEvent.detail.checked; void c; }} />
        <v-popup open placement="bottom-start" flip shift />
        <v-select options={[{ value: 'a', label: 'Alpha' }]} onChange={(e) => { const opt = e.nativeEvent.detail.option; void opt; }} />
        <v-tree onfold-changed={e => e.detail.fold} onselection-changed={e => e.detail.selectedIds} selection-mode="multiple" draggable-items onitem-drop={(e) => e.detail.position} />
        <v-graph type="flow-chart" auto-delete onnode-connected={(e) => e.detail.line.input.node} />
    </v-panel>
);
`;
        const options = {
            strict: true,
            noEmit: true,
            jsx: ts.JsxEmit.Preserve,
            target: ts.ScriptTarget.ES2022,
            moduleResolution: ts.ModuleResolutionKind.NodeJs,
        };
        const host = ts.createCompilerHost(options);
        const origGetSourceFile = host.getSourceFile.bind(host);
        host.getSourceFile = (fileName, languageVersion) => {
            if (path.resolve(fileName) === virtualTsx) {
                return ts.createSourceFile(fileName, sampleCode, languageVersion);
            }
            return origGetSourceFile(fileName, languageVersion);
        };

        const program = ts.createProgram([virtualTsx], options, host);
        const diagnostics = ts.getPreEmitDiagnostics(program);
        const formatted = diagnostics.map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'));
        assert.deepStrictEqual(formatted, []);
    });
});
