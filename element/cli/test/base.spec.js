'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const PKG_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(PKG_ROOT, '../..');
const BIN_PATH = path.join(PKG_ROOT, 'bin/itharbors-ui.js');

const {
    AGENTS_MARKER_END,
    AGENTS_MARKER_START,
    loadContractStore,
    runCli,
} = require('../dist/index');

async function execCliJson(argv, cwd = REPO_ROOT) {
    let stdout = '';
    let stderr = '';
    const code = await runCli([...argv, '--json'], {
        cwd,
        stdout: (s) => {
            stdout += s;
        },
        stderr: (s) => {
            stderr += s;
        },
    });
    const parsed = stdout.trim() ? JSON.parse(stdout) : null;
    return { code, parsed, stdout, stderr };
}

describe('@itharbors/ui-cli & Local stdio MCP Server', function () {
    this.timeout(15000);

    it('assembles repeated recipes in order and rejects unsupported layouts or editors', async () => {
        const ids = ['tab-panels', 'toggle-toolbar', 'textarea-field', 'textarea-field'];
        const { parsed, code } = await execCliJson(['blueprint', ...ids, '--layout', 'grid', '--density', 'compact']);
        assert.equal(code, 0);
        assert.deepEqual(parsed.ids, ids);
        assert.equal(parsed.imports.length, new Set(parsed.imports).size);
        assert.equal(parsed.code.match(/function mountControls/g).length, 1);
        assert.equal(parsed.code.match(/function bindTextarea/g).length, 1);
        assert.equal(parsed.code.match(/<html /g).length, 1);
        assert.ok(parsed.code.includes('class="ui-assembly ui-grid" data-ui-density="compact"'));
        for (const args of [['unknown'], ['ide-workbench-shell'], ['--layout', 'float'], ['--density', 'bad']]) {
            const result = await execCliJson(['blueprint', ...ids, ...args]);
            assert.equal(result.code, 1);
            assert.ok(result.parsed.error);
        }
    });

    it('applies local density to standalone HTML and rejects unsupported values', async () => {
        const compact = await execCliJson(['blueprint', 'tab-panels', '--density', 'compact']);
        assert.ok(compact.parsed.code.includes('data-ui-density="compact"'));
        const kit = await execCliJson(['build', '标签页', '--density', 'comfortable', '--skin', 'wireframe']);
        assert.ok(kit.parsed.starterCode.includes('data-ui-density="comfortable"'));
        assert.ok(kit.parsed.starterCode.includes('data-ui-skin="wireframe"'));
        assert.ok(kit.parsed.imports.includes("import '@itharbors/ui-themes/layout.css';"));
        assert.strictEqual((await execCliJson(['build', '标签页', '--density', 'unknown'])).code, 1);
        assert.strictEqual((await execCliJson(['blueprint', 'property-inspector', '--density', 'compact'])).code, 1);
    });

    it('1. 零外部运行时依赖校验与 element/cli/data/ 契约快照 100% 字节级同步', () => {
        const pkgJson = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'package.json'), 'utf8'));
        assert.strictEqual(pkgJson.name, '@itharbors/ui-cli');
        assert.strictEqual(pkgJson.version, '0.1.0');
        assert.strictEqual(pkgJson.bin['itharbors-ui'], './bin/itharbors-ui.js');
        assert.deepStrictEqual(pkgJson.dependencies || {}, {}, '@itharbors/ui-cli must have zero runtime dependencies');
        assert.ok(pkgJson.files.includes('bin') && pkgJson.files.includes('dist') && pkgJson.files.includes('data'));
        if (process.platform !== 'win32') {
            const binMode = fs.statSync(BIN_PATH).mode;
            assert.notStrictEqual(binMode & 0o111, 0, 'bin/itharbors-ui.js must have executable permission (+x)');
        }

        for (const file of ['custom-elements.json', 'blueprints.json', 'llms.txt']) {
            const rootBuf = fs.readFileSync(path.join(REPO_ROOT, file));
            const snapBuf = fs.readFileSync(path.join(PKG_ROOT, 'data', file));
            assert.strictEqual(
                Buffer.compare(rootBuf, snapBuf),
                0,
                `element/cli/data/${file} drifted from root ${file}`,
            );
        }
    });

    it('2. CLI 核心查询子命令（manifest / search / component / inspect / tokens / themes / blueprint）确定性输出验证', async () => {
        // manifest --json
        const mf = await execCliJson(['manifest']);
        assert.strictEqual(mf.code, 0);
        assert.strictEqual(mf.parsed.zeroDependencies, true);
        assert.strictEqual(mf.parsed.inventory.elements, 15);
        assert.strictEqual(mf.parsed.inventory.tokens, 30);
        assert.strictEqual(mf.parsed.inventory.themes.length, 4);
        assert.strictEqual(mf.parsed.inventory.blueprints.length, 13);
        assert.strictEqual(mf.parsed.mcp.tools.length, 6);
        assert.strictEqual(mf.parsed.mcp.resources.length, 3);

        // search (English + Chinese)
        const sEn = await execCliJson(['search', 'scrub number']);
        assert.strictEqual(sEn.code, 0);
        assert.ok(sEn.parsed.totalHits > 0);
        assert.ok(sEn.parsed.results.some((r) => r.id === 'v-number'));

        const sZh = await execCliJson(['search', '悬浮快捷命令面板']);
        assert.strictEqual(sZh.code, 0);
        assert.ok(sZh.parsed.results.some((r) => r.id === 'floating-command-toolbar'));
        assert.ok(sZh.parsed.results.some((r) => r.id === 'v-popup'));

        // component & inspect alias (v-button and short name button)
        const c1 = await execCliJson(['component', 'v-button']);
        const c2 = await execCliJson(['inspect', 'button']);
        assert.strictEqual(c1.code, 0);
        assert.strictEqual(c2.code, 0);
        assert.deepStrictEqual(c1.parsed, c2.parsed);
        assert.strictEqual(c1.parsed.tagName, 'v-button');
        assert.strictEqual(c1.parsed.focusModel, 'Host-Focusable');
        assert.strictEqual(c1.parsed.imports.subpath, '@itharbors/ui-primitives/button');

        const cGraph = await execCliJson(['component', 'v-graph']);
        assert.strictEqual(cGraph.code, 0);
        assert.strictEqual(cGraph.parsed.events.length, 14);
        assert.ok(cGraph.parsed.events.every((e) => e.bubbles === false));

        // Unknown component returns non-zero with suggestions
        const cUnknown = await execCliJson(['component', 'v-nonexistent-widget']);
        assert.strictEqual(cUnknown.code, 1);
        assert.ok(cUnknown.parsed.error.includes('Unknown custom element'));
        assert.ok(Array.isArray(cUnknown.parsed.suggestions));

        // tokens & themes
        const tok = await execCliJson(['tokens']);
        assert.strictEqual(tok.code, 0);
        assert.strictEqual(tok.parsed.totalTokens, 30);
        assert.ok(tok.parsed.cascadeOrder.includes('@layer ui-base, ui-themes'));

        const th = await execCliJson(['themes']);
        assert.strictEqual(th.code, 0);
        assert.deepStrictEqual(
            th.parsed.themes.map((t) => t.id),
            ['wireframe', 'ide', 'modern', 'cyber'],
        );

        for (const [intent, id] of [['状态提示', 'status-feedback'], ['分段筛选', 'segmented-filter'], ['多行输入', 'textarea-field'],
            ['Tooltip', 'popup-controls'], ['下拉菜单', 'popup-controls'], ['分栏', 'split-layout'],
            ['Toggle Toolbar', 'toggle-toolbar'], ['标签页与嵌套工具栏', 'tab-panels'],
            ['选项卡', 'tab-panels'], ['切换工具栏', 'toggle-toolbar'],
            ['确认弹窗', 'confirm-copy'], ['复制', 'confirm-copy']]) {
            const kit = await execCliJson(['build', intent]);
            assert.strictEqual(kit.parsed.primaryBlueprint.id, id);
        }

        // blueprint list & detail
        const bpList = await execCliJson(['blueprint']);
        assert.strictEqual(bpList.code, 0);
        assert.strictEqual(bpList.parsed.totalBlueprints, 13);

        const bpOne = await execCliJson(['blueprint', 'schema-flow-builder']);
        assert.strictEqual(bpOne.code, 0);
        assert.strictEqual(bpOne.parsed.id, 'schema-flow-builder');
        assert.ok(bpOne.parsed.code.includes('<!DOCTYPE html>') && bpOne.parsed.code.includes('<v-graph'));
    });

    it('3. build 自然语言组合套件生成器（中英文意图精准匹配 Blueprint + 推荐皮肤 + 护栏）', async () => {
        const enKit = await execCliJson(['build', 'IDE inspector with tree and node graph']);
        assert.strictEqual(enKit.code, 0);
        assert.strictEqual(enKit.parsed.primaryBlueprint.id, 'ide-workbench-shell');
        assert.strictEqual(enKit.parsed.recommendedSkin.id, 'ide');
        assert.ok(enKit.parsed.packages.includes('@itharbors/ui-tree'));
        assert.ok(enKit.parsed.packages.includes('@itharbors/ui-graph'));
        assert.ok(enKit.parsed.elements.some((e) => e.tagName === 'v-tree'));
        assert.ok(enKit.parsed.elements.some((e) => e.tagName === 'v-graph'));
        assert.ok(enKit.parsed.guardrails.some((g) => g.includes('bubbles: false') || g.includes('bubbles is false')));

        const zhKit = await execCliJson(['build', '带大纲树与属性检查器的节点图工作台']);
        assert.strictEqual(zhKit.code, 0);
        assert.strictEqual(zhKit.parsed.primaryBlueprint.id, 'ide-workbench-shell');
        assert.strictEqual(zhKit.parsed.recommendedSkin.id, 'ide');

        const popupKit = await execCliJson(['build', 'Top-Layer 悬浮快捷命令面板突破 overflow:hidden 裁切']);
        assert.strictEqual(popupKit.code, 0);
        assert.strictEqual(popupKit.parsed.primaryBlueprint.id, 'floating-command-toolbar');
        assert.ok(popupKit.parsed.elements.some((e) => e.tagName === 'v-popup'));

        const umlKit = await execCliJson(['build', '可视化流程图与UML类图建模及JSON序列化导入导出']);
        assert.strictEqual(umlKit.code, 0);
        assert.strictEqual(umlKit.parsed.primaryBlueprint.id, 'schema-flow-builder');
    });

    it('preflights all init targets and preserves earlier files on malformed markers', async () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-init-batch-'));
        try {
            const first = path.join(dir, 'first.md');
            const second = path.join(dir, 'second.md');
            fs.writeFileSync(first, 'Existing instructions');
            for (const markers of [AGENTS_MARKER_START, AGENTS_MARKER_END + AGENTS_MARKER_START,
                (AGENTS_MARKER_START + AGENTS_MARKER_END).repeat(2)]) {
                fs.writeFileSync(second, markers);
                const result = await execCliJson(['init', '--dir', dir, '--files', 'first.md,second.md'], dir);
                assert.notStrictEqual(result.code, 0);
                assert.strictEqual(fs.readFileSync(first, 'utf8'), 'Existing instructions');
                assert.strictEqual(fs.readFileSync(second, 'utf8'), markers);
            }
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });

    it('distinguishes MCP negotiation, RPC errors, and tool-level failures', () => {
        const { handleMcpRequest } = require('../dist/mcp');
        const store = loadContractStore({ cwd: REPO_ROOT });
        const call = (method, params) => handleMcpRequest(store, { jsonrpc: '2.0', id: 1, method, params });
        for (const version of ['2025-06-18', '2025-03-26', '2024-11-05']) {
            assert.strictEqual(call('initialize', { protocolVersion: version }).result.protocolVersion, version);
        }
        for (const params of [{}, { protocolVersion: 'unknown' }]) {
            assert.strictEqual(call('initialize', params).result.protocolVersion, '2024-11-05');
        }
        assert.strictEqual(call('tools/call', { name: 'missing' }).error.code, -32602);
        assert.strictEqual(call('resources/read', { uri: 'ui://contract/missing' }).error.code, -32602);
        assert.strictEqual(call('tools/call', { name: 'ui_search', arguments: {} }).result.isError, true);
    });

    it('4. init 受管标记块安全注入、已有文件无损追加与二次切换皮肤幂等原地更新 + 本地版本对齐感知', async () => {
        const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'itharbors-ui-cli-test-'));
        try {
            // Subcase A: Fresh directory -> creates AGENTS.md
            const freshDir = path.join(tmpRoot, 'fresh-app');
            fs.mkdirSync(freshDir, { recursive: true });

            // Verify standalone bundled-snapshot resolution when outside workspace with no node_modules
            const standaloneStore = loadContractStore({ cwd: freshDir });
            assert.strictEqual(standaloneStore.contractSource, 'bundled-snapshot');
            assert.strictEqual(standaloneStore.elements.length, 15);

            const init1 = await execCliJson(['init', '--dir', freshDir, '--skin', 'ide'], freshDir);
            assert.strictEqual(init1.code, 0);
            assert.strictEqual(init1.parsed.files[0].action, 'created');
            const createdText = fs.readFileSync(path.join(freshDir, 'AGENTS.md'), 'utf8');
            assert.ok(createdText.includes(AGENTS_MARKER_START));
            assert.ok(createdText.includes(AGENTS_MARKER_END));
            assert.ok(createdText.includes("@itharbors/ui-themes/ide.css"));

            // Subcase B: Existing AGENTS.md with custom user sections -> appends without losing user text
            const existingDir = path.join(tmpRoot, 'existing-app');
            fs.mkdirSync(existingDir, { recursive: true });
            const agentsFile = path.join(existingDir, 'AGENTS.md');
            const userIntro = '# My Custom Project Rules\n\n- Keep business domain pure.\n- Run `npm run lint` before PRs.\n';
            fs.writeFileSync(agentsFile, userIntro, 'utf8');

            const appendRes = await execCliJson(['init', '--dir', existingDir, '--skin', 'ide'], existingDir);
            assert.strictEqual(appendRes.code, 0);
            assert.strictEqual(appendRes.parsed.files[0].action, 'appended');

            // Add custom trailing user section AFTER the managed end marker
            const userOutro = '\n## Team Deployment Notes\n\nNever modify production secrets.\n';
            fs.appendFileSync(agentsFile, userOutro, 'utf8');

            // Subcase C: Re-run init with --skin modern -> idempotently updates ONLY inside markers, preserving both userIntro & userOutro
            const updateRes = await execCliJson(['init', '--dir', existingDir, '--skin', 'modern'], existingDir);
            assert.strictEqual(updateRes.code, 0);
            assert.strictEqual(updateRes.parsed.files[0].action, 'updated');

            const updatedText = fs.readFileSync(agentsFile, 'utf8');
            assert.ok(updatedText.startsWith(userIntro), 'User header content before start marker must remain intact');
            assert.ok(updatedText.endsWith(userOutro), 'User footer content after end marker must remain intact');
            assert.ok(updatedText.includes("@itharbors/ui-themes/modern.css"));
            assert.ok(!updatedText.includes("@itharbors/ui-themes/ide.css"));
            assert.strictEqual(updatedText.split(AGENTS_MARKER_START).length - 1, 1, 'Must contain exactly one start marker');
            assert.strictEqual(updatedText.split(AGENTS_MARKER_END).length - 1, 1, 'Must contain exactly one end marker');

            // Running init --skin modern again must report unchanged
            const unchangedRes = await execCliJson(['init', '--dir', existingDir, '--skin', 'modern'], existingDir);
            assert.strictEqual(unchangedRes.code, 0);
            assert.strictEqual(unchangedRes.parsed.files[0].action, 'unchanged');

            // Subcase D: Local node_modules/@itharbors/ui-* version-alignment detection
            const localPrimDir = path.join(existingDir, 'node_modules/@itharbors/ui-primitives');
            fs.mkdirSync(localPrimDir, { recursive: true });
            fs.writeFileSync(
                path.join(localPrimDir, 'package.json'),
                JSON.stringify({ name: '@itharbors/ui-primitives', version: '0.9.9-local' }),
            );
            const customLocalCem = JSON.parse(
                fs.readFileSync(path.join(REPO_ROOT, 'element/primitives/custom-elements.json'), 'utf8'),
            );
            customLocalCem.modules[0].declarations[0].summary = 'LOCAL_ALIGNED_SUMMARY_MARKER';
            fs.writeFileSync(path.join(localPrimDir, 'custom-elements.json'), JSON.stringify(customLocalCem));

            const alignedStore = loadContractStore({ cwd: existingDir });
            assert.strictEqual(alignedStore.contractSource, 'local-node_modules');
            assert.strictEqual(alignedStore.detectedVersions['@itharbors/ui-primitives'], '0.9.9-local');
            const firstTag = customLocalCem.modules[0].declarations[0].tagName;
            assert.strictEqual(alignedStore.elementsByTag.get(firstTag).summary, 'LOCAL_ALIGNED_SUMMARY_MARKER');

            // Subcase E: Monorepo hoisted node_modules upward resolution from child workspace apps/editor
            const monorepoRoot = path.join(tmpRoot, 'monorepo-workspace');
            const hoistedPrimDir = path.join(monorepoRoot, 'node_modules/@itharbors/ui-primitives');
            const childAppDir = path.join(monorepoRoot, 'apps/editor');
            fs.mkdirSync(hoistedPrimDir, { recursive: true });
            fs.mkdirSync(childAppDir, { recursive: true });
            fs.writeFileSync(
                path.join(hoistedPrimDir, 'package.json'),
                JSON.stringify({ name: '@itharbors/ui-primitives', version: '0.8.8-hoisted' }),
            );
            const hoistedCem = JSON.parse(
                fs.readFileSync(path.join(REPO_ROOT, 'element/primitives/custom-elements.json'), 'utf8'),
            );
            hoistedCem.modules[0].declarations[0].summary = 'HOISTED_MONOREPO_SUMMARY_MARKER';
            fs.writeFileSync(path.join(hoistedPrimDir, 'custom-elements.json'), JSON.stringify(hoistedCem));

            const hoistedStore = loadContractStore({ cwd: childAppDir });
            assert.strictEqual(hoistedStore.contractSource, 'local-node_modules');
            assert.strictEqual(hoistedStore.detectedVersions['@itharbors/ui-primitives'], '0.8.8-hoisted');
            assert.strictEqual(hoistedStore.elementsByTag.get(firstTag).summary, 'HOISTED_MONOREPO_SUMMARY_MARKER');

            const cliHoistedComp = await execCliJson(['component', firstTag, '--dir', childAppDir], childAppDir);
            assert.strictEqual(cliHoistedComp.code, 0);
            assert.strictEqual(cliHoistedComp.parsed.summary, 'HOISTED_MONOREPO_SUMMARY_MARKER');
        } finally {
            fs.rmSync(tmpRoot, { recursive: true, force: true });
        }
    });

    it('5. 真实子进程 spawn `itharbors-ui mcp` 完成 stdio JSON-RPC 握手、工具调用、资源读取及 Content-Length 双帧兼容验证', async () => {
        const child = spawn(process.execPath, [BIN_PATH, 'mcp'], {
            cwd: REPO_ROOT,
            stdio: ['pipe', 'pipe', 'pipe'],
        });

        let stderrText = '';
        child.stderr.on('data', (chunk) => {
            stderrText += String(chunk);
        });

        // Helper queue reading both NDJSON lines and Content-Length frames from child.stdout
        let outBuf = Buffer.alloc(0);
        const pendingResolvers = [];
        const receivedQueue = [];

        const pushReceived = (msg, framing) => {
            const item = { msg, framing };
            if (pendingResolvers.length > 0) {
                const resolve = pendingResolvers.shift();
                resolve(item);
            } else {
                receivedQueue.push(item);
            }
        };

        child.stdout.on('data', (chunk) => {
            outBuf = Buffer.concat([outBuf, Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)]);
            while (outBuf.length > 0) {
                let lead = 0;
                while (lead < outBuf.length && (outBuf[lead] === 0x0d || outBuf[lead] === 0x0a)) lead++;
                if (lead > 0) outBuf = outBuf.subarray(lead);
                if (outBuf.length === 0) break;

                const preview = outBuf.subarray(0, Math.min(outBuf.length, 24)).toString('ascii');
                if (/^content-length:/i.test(preview)) {
                    const sep = outBuf.indexOf('\r\n\r\n');
                    if (sep === -1) break;
                    const hdr = outBuf.subarray(0, sep).toString('ascii');
                    const m = hdr.match(/content-length:\s*(\d+)/i);
                    const len = Number(m[1]);
                    if (outBuf.length < sep + 4 + len) break;
                    const body = outBuf.subarray(sep + 4, sep + 4 + len).toString('utf8');
                    outBuf = outBuf.subarray(sep + 4 + len);
                    pushReceived(JSON.parse(body), 'content-length');
                } else {
                    const nl = outBuf.indexOf(0x0a);
                    if (nl === -1) break;
                    const line = outBuf.subarray(0, nl).toString('utf8').trim();
                    outBuf = outBuf.subarray(nl + 1);
                    if (line) pushReceived(JSON.parse(line), 'ndjson');
                }
            }
        });

        const nextResponse = () =>
            new Promise((resolve, reject) => {
                if (receivedQueue.length > 0) {
                    resolve(receivedQueue.shift());
                    return;
                }
                const timer = setTimeout(() => reject(new Error(`MCP response timeout. stderr=${stderrText}`)), 5000);
                pendingResolvers.push((val) => {
                    clearTimeout(timer);
                    resolve(val);
                });
            });

        const sendNdjson = (obj) => {
            child.stdin.write(`${JSON.stringify(obj)}\n`);
        };

        const sendContentLength = (obj) => {
            const json = JSON.stringify(obj);
            const bytes = Buffer.byteLength(json, 'utf8');
            child.stdin.write(`Content-Length: ${bytes}\r\n\r\n${json}`);
        };

        try {
            // 1) initialize (NDJSON)
            sendNdjson({
                jsonrpc: '2.0',
                id: 1,
                method: 'initialize',
                params: {
                    protocolVersion: '2024-11-05',
                    capabilities: {},
                    clientInfo: { name: 'mocha-mcp-client', version: '1.0.0' },
                },
            });
            const initRes = await nextResponse();
            assert.strictEqual(initRes.framing, 'ndjson');
            assert.strictEqual(initRes.msg.id, 1);
            assert.strictEqual(initRes.msg.result.protocolVersion, '2024-11-05');
            assert.strictEqual(initRes.msg.result.serverInfo.name, '@itharbors/ui-cli');

            // 2) notifications/initialized (must NOT produce a response) + ping
            sendNdjson({ jsonrpc: '2.0', method: 'notifications/initialized' });
            sendNdjson({ jsonrpc: '2.0', id: 2, method: 'ping' });
            const pingRes = await nextResponse();
            assert.strictEqual(pingRes.msg.id, 2);
            assert.deepStrictEqual(pingRes.msg.result, {});

            // 3) tools/list
            sendNdjson({ jsonrpc: '2.0', id: 3, method: 'tools/list' });
            const toolsRes = await nextResponse();
            const toolNames = toolsRes.msg.result.tools.map((t) => t.name);
            assert.deepStrictEqual(toolNames, [
                'ui_search',
                'ui_get_component',
                'ui_get_tokens',
                'ui_list_blueprints',
                'ui_get_blueprint',
                'ui_compose_kit',
            ]);

            // 4) tools/call -> ui_get_component
            sendNdjson({
                jsonrpc: '2.0',
                id: 4,
                method: 'tools/call',
                params: { name: 'ui_get_component', arguments: { tagOrName: 'v-number' } },
            });
            const compRes = await nextResponse();
            assert.strictEqual(compRes.msg.result.isError, false);
            const compData = JSON.parse(compRes.msg.result.content[0].text);
            assert.strictEqual(compData.tagName, 'v-number');
            assert.strictEqual(compData.focusModel, 'Delegated-Focus');

            // 5) tools/call -> ui_compose_kit via Content-Length header framing (with multi-byte Chinese UTF-8!)
            sendContentLength({
                jsonrpc: '2.0',
                id: 5,
                method: 'tools/call',
                params: {
                    name: 'ui_compose_kit',
                    arguments: { intent: '带大纲树与属性检查器的节点图工作台' },
                },
            });
            const kitRes = await nextResponse();
            assert.strictEqual(kitRes.framing, 'content-length');
            assert.strictEqual(kitRes.msg.id, 5);
            assert.strictEqual(kitRes.msg.result.isError, false);
            const kitData = JSON.parse(kitRes.msg.result.content[0].text);
            assert.strictEqual(kitData.primaryBlueprint.id, 'ide-workbench-shell');
            assert.strictEqual(kitData.recommendedSkin.id, 'ide');

            // 5b) LSP / vscode-jsonrpc multi-header frame with leading Content-Type + fragmented "Content-" prefix chunk
            const multiHeaderReqJson = JSON.stringify({
                jsonrpc: '2.0',
                id: '5b',
                method: 'tools/call',
                params: {
                    name: 'ui_get_blueprint',
                    arguments: { id: 'property-inspector' },
                },
            });
            const multiHeaderByteLen = Buffer.byteLength(multiHeaderReqJson, 'utf8');
            const fullMultiHeaderFrame =
                `Content-Type: application/vscode-jsonrpc; charset=utf-8\r\n` +
                `Content-Length: ${multiHeaderByteLen}\r\n\r\n` +
                multiHeaderReqJson;
            child.stdin.write(fullMultiHeaderFrame.slice(0, 8)); // Fragmented "Content-" prefix without newline
            await new Promise((r) => setTimeout(r, 15));
            child.stdin.write(fullMultiHeaderFrame.slice(8));

            const multiHdrRes = await nextResponse();
            assert.strictEqual(multiHdrRes.framing, 'content-length');
            assert.strictEqual(multiHdrRes.msg.id, '5b');
            assert.strictEqual(multiHdrRes.msg.result.isError, false);
            const bpPayload = JSON.parse(multiHdrRes.msg.result.content[0].text);
            assert.strictEqual(bpPayload.id, 'property-inspector');
            assert.ok(bpPayload.elements.includes('v-number'));

            for (const mode of ['compact', undefined]) {
                sendNdjson({ jsonrpc: '2.0', id: 'density-' + mode, method: 'tools/call',
                    params: { name: 'ui_get_blueprint', arguments: { id: 'tab-panels', density: mode } } });
                const response = await nextResponse();
                const payload = JSON.parse(response.msg.result.content[0].text);
                assert.ok(payload.code.includes(`data-ui-density="${mode || 'auto'}"`));
            }

            sendNdjson({ jsonrpc: '2.0', id: 'assembly', method: 'tools/call', params: {
                name: 'ui_get_blueprint', arguments: { id: 'segmented-filter', additionalIds: ['segmented-filter'], layout: 'grid' },
            } });
            const assemblyResponse = await nextResponse();
            const assembly = JSON.parse(assemblyResponse.msg.result.content[0].text);
            const cli = await execCliJson(['blueprint', 'segmented-filter', 'segmented-filter', '--layout', 'grid']);
            assert.deepEqual(assembly, cli.parsed);

            // 6) resources/list & resources/read -> ui://contract/llms.txt
            sendNdjson({ jsonrpc: '2.0', id: 6, method: 'resources/list' });
            const resList = await nextResponse();
            assert.deepStrictEqual(
                resList.msg.result.resources.map((r) => r.uri),
                [
                    'ui://contract/llms.txt',
                    'ui://contract/custom-elements.json',
                    'ui://contract/blueprints.json',
                ],
            );

            sendNdjson({
                jsonrpc: '2.0',
                id: 7,
                method: 'resources/read',
                params: { uri: 'ui://contract/llms.txt' },
            });
            const llmsRead = await nextResponse();
            assert.strictEqual(llmsRead.msg.id, 7);
            const llmsContent = llmsRead.msg.result.contents[0];
            assert.strictEqual(llmsContent.uri, 'ui://contract/llms.txt');
            assert.strictEqual(llmsContent.mimeType, 'text/plain');
            assert.strictEqual(llmsContent.text, fs.readFileSync(path.join(REPO_ROOT, 'llms.txt'), 'utf8'));

            assert.strictEqual(stderrText, '', 'MCP stdio server must not emit unexpected stderr logs');
        } finally {
            child.stdin.end();
            child.kill('SIGTERM');
        }
    });
});
