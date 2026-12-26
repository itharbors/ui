'use strict';

// Exercise the actual npm export maps outside the workspace, without publishing or fetching.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { tmpdir } = require('node:os');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const cwd = fs.mkdtempSync(path.join(tmpdir(), 'ui-packages-'));
const npm = (args, dir) => process.env.npm_execpath
    ? run(process.execPath, [process.env.npm_execpath, ...args], dir)
    : run('npm', args, dir);
const run = (exe, args, dir = cwd) => execFileSync(exe, args, { cwd: dir, encoding: 'utf8' });
try {
    const packages = JSON.parse(npm(['pack', '--workspaces', '--json', '--pack-destination', cwd], root));
    assert.equal(packages.length, 6);
    fs.writeFileSync(path.join(cwd, 'package.json'), '{"private":true,"type":"module"}');
    npm(['install', '--offline', '--no-audit', '--no-fund', '--ignore-scripts', ...packages.map(p => './' + p.filename)]);
    for (const name of ['core', 'primitives']) {
        const folder = path.join(cwd, 'node_modules/@itharbors/ui-' + name);
        const pkg = JSON.parse(fs.readFileSync(path.join(folder, 'package.json'), 'utf8'));
        assert.equal(pkg.repository.url, 'git+https://github.com/itharbors/ui.git');
        assert.equal(pkg.repository.directory, 'element/' + name);
        assert.deepEqual(fs.readFileSync(path.join(folder, 'LICENSE')), fs.readFileSync(path.join(root, 'LICENSE')));
    }
    const blueprints = require('../blueprints.json').blueprints;
    for (const bp of blueprints) {
        for (const [, name, version, asset] of bp.code.matchAll(/https:\/\/unpkg.com\/(@itharbors\/ui-[\w-]+)@([\d.]+)\/(bundle\/[\w.-]+)/g)) {
            const pkg = packages.find(p => p.name === name);
            assert.equal(version, pkg.version, bp.id + ' ' + name);
            assert.ok(pkg.files.some(f => f.path === asset), name + '/' + asset);
        }
    }
    fs.writeFileSync(path.join(cwd, 'consumer.mts'), `
        import { bindRovingFocus, bindToggle } from '@itharbors/ui-primitives/behaviors/controls';
        import { FormElement } from '@itharbors/ui-core/form';
        import { bindSearch } from '@itharbors/ui-primitives/behaviors/search';
        import { bindForm, bindField } from '@itharbors/ui-primitives/behaviors/form';
        import { bindPopup } from '@itharbors/ui-primitives/behaviors/popup';
        import { bindSplit } from '@itharbors/ui-primitives/behaviors/split';
        import { bindDialog } from '@itharbors/ui-primitives/behaviors/dialog';
        import { bindTextarea } from '@itharbors/ui-primitives/behaviors/textarea';
        import '@itharbors/ui-tree';
        import '@itharbors/ui-themes';
        if (!import.meta.resolve('@itharbors/ui-themes/layout.css').endsWith('/bundle/layout.css')) throw Error('Missing layout CSS');
        import '@itharbors/ui-primitives';
        import { queryGraphOption } from '@itharbors/ui-graph';
        import '@itharbors/ui-graph/flow-chart';
        import '@itharbors/ui-graph/class-diagram';
        for (const bind of [FormElement, bindSearch, bindForm, bindField, bindRovingFocus, bindToggle, bindPopup, bindSplit, bindDialog, bindTextarea]) {
            if (typeof bind !== 'function') throw Error('Missing behavior');
        }
        for (const preset of ['flow-chart', 'class-diagram']) {
            if (queryGraphOption(preset).gridSize !== 40) throw Error('Missing preset ' + preset);
        }
    `);
    run(process.execPath, [require.resolve('typescript/bin/tsc'), 'consumer.mts', '--module', 'NodeNext', '--target', 'ES2022', '--strict']);
    run(process.execPath, ['consumer.mjs']);
    const cli = path.join(cwd, 'node_modules/@itharbors/ui-cli/bin/itharbors-ui.js');
    const manifest = JSON.parse(run(process.execPath, [cli, 'manifest', '--json']));
    assert.deepEqual(manifest.inventory.blueprints, blueprints.map(bp => bp.id));
    const combined = JSON.parse(run(process.execPath, [cli, 'blueprint', 'tab-panels', 'textarea-field', '--json']));
    assert.deepEqual(combined.ids, ['tab-panels', 'textarea-field']);
    assert.ok(combined.code.includes('bp1-note-body'));
    console.log('Offline package checks passed:', packages.map(p => p.id).join(', '));
} catch (error) {
    if (error.stdout) console.error(error.stdout);
    throw error;
} finally {
    fs.rmSync(cwd, { recursive: true, force: true });
}
