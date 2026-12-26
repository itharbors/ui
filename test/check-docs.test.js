'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { checkDocs } = require('../scripts/check-docs');

function page(status = '现行', body = '正文') {
    return '# 示例\n\n- **设计状态**：' + status + '\n- **归属**：示例\n\n' + body;
}

function fixture(t) {
    const root = fs.mkdtempSync(path.join(__dirname, '.docs-'));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    function write(file, text) {
        const dest = path.join(root, file);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, text);
    }
    const index = '[文档](./docs/README.md)';
    const docs = ['composition', 'taxonomy', 'styling-contract'].map(name => 'architecture/' + name + '.md');
    write('README.md', index + ' [中文](README.zh-CN.md) [护栏](AGENTS.md)');
    write('README.zh-CN.md', index + ' [英文](README.md) [护栏](AGENTS.md)');
    write('AGENTS.md', index + docs.map(file => '[规范](docs/' + file + ')').join(' '));
    write('element/sample/package.json', '{}');
    write('element/sample/README.MD', '[索引](../../docs/README.md) [契约](../../docs/architecture/composition.md)');
    for (const file of docs) write('docs/' + file, page());
    const catalog = '| [包](../element/sample/README.MD) | ' + docs.map(file => '[规范](' + file + ')').join('\n');
    write('docs/README.md', catalog);
    function add(file, text) {
        write('docs/' + file, text);
        fs.appendFileSync(path.join(root, 'docs/README.md'), '\n[新增](' + file + ')');
    }
    return { write, add, check: () => checkDocs(root).errors.join('\n') };
}

test('relative links, Chinese and repeated headings, images, HTML and literal examples', t => {
    const { write, add, check } = fixture(t);
    write('docs/assets/x y.svg', '<svg/>');
    add('guides/test.md', page('现行', [
        '## 组合 `API`', '## 组合 `API`', '<a id="v2"></a>',
        '[重复](#组合-api-1) [跨页](../architecture/taxonomy.md#%E7%A4%BA%E4%BE%8B) <a href="#v2">V2</a>',
        '![图][IMAGE] [外链](https://example.org/) `[示例](missing)`',
        '[image]: ../assets/x%20y.svg "图示"', '~~~md', '[示例](missing)', '~~~', '<!-- [隐藏](missing) -->',
    ].join('\n')));
    assert.equal(check(), '');
});

test('bad paths and anchors report the originating line, including on case-insensitive disks', t => {
    const { write, add, check } = fixture(t);
    write('docs/assets/unused.png', 'unused');
    add('guides/test.md', page('现行', '[错](../architecture/Taxonomy.md) [锚](#missing) ![图](missing.svg)\n' +
        '<img src="../../README.md"> [越界](../../../outside) [错码](%xx) [无定义][id]'));
    const errors = check();
    for (const term of ['test.md:6', 'Taxonomy.md', '锚点不存在', 'missing.svg', '无效图片 ../../README.md',
        'outside', '无效 URL 编码', '未定义引用', '图片未被引用']) assert.ok(errors.includes(term), errors);
});

test('linked badges check both destinations and source line ranges have bounds', t => {
    const { write, add, check } = fixture(t);
    write('sample.js', 'first\nsecond\n');
    write('docs/assets/badge.svg', '<svg/>');
    add('guides/badge.md', page('现行', '[![图](../assets/badge.svg)](../../sample.js#L1-L2)'));
    assert.equal(check(), '');
    write('docs/guides/badge.md', page('现行', '[![图](missing.svg)](../../sample.js#L3)'));
    const errors = check();
    assert.match(errors, /无效图片 missing.svg/);
    assert.match(errors, /锚点不存在 ..\/..\/sample.js#L3/);
});

test('root translations keep the same documentation destinations', t => {
    const { write, check } = fixture(t);
    write('README.md', '[文档](docs/README.md) [中文](README.zh-CN.md) [护栏](AGENTS.md) [分类](docs/architecture/taxonomy.md)');
    assert.match(check(), /README.zh-CN.md:1 缺少入口 docs\/architecture\/taxonomy.md/);
});

test('unreachable, indirectly linked and duplicate entries fail independently', t => {
    const { write, add, check } = fixture(t);
    write('docs/components/lost.md', page());
    write('docs/components/indirect.md', page());
    add('guides/test.md', page('现行', '[间接](../components/indirect.md)'));
    add('guides/test.md', page('现行', '[间接](../components/indirect.md)'));
    const errors = check();
    assert.match(errors, /lost.md:1 从总索引不可达/);
    assert.match(errors, /indirect.md:1 总索引/);
    assert.match(errors, /test.md:1 总索引/);
});

test('both languages, guardrails, package ownership and absent package README', t => {
    const { write, check } = fixture(t);
    for (const file of ['README.md', 'README.zh-CN.md', 'AGENTS.md', 'element/sample/README.MD']) write(file, '# Empty');
    write('element/new/package.json', '{}');
    const errors = check();
    for (const term of ['README.md:1 缺少入口 README.zh-CN.md', 'README.zh-CN.md:1 缺少入口 docs/README.md',
        'AGENTS.md:1 缺少入口 docs/architecture/taxonomy.md', 'sample/README.MD:1 缺少入口 docs/architecture/composition.md',
        'element/new:1 子包需要唯一 README']) assert.ok(errors.includes(term), errors);
});

test('invalid names, empty body, missing ownership and misplaced proposals', t => {
    const { add, check } = fixture(t);
    add('roadmap/new-ui.md', page('提案'));
    add('roadmap/evolution.md', page('规划'));
    assert.equal(check(), '');
    add('components/Bad_Name.md', page('提案', '').replace('：示例', '：'));
    const errors = check();
    for (const term of ['文件命名', '缺少一级标题或正文', '缺少归属', '设计状态应为现行']) assert.ok(errors.includes(term), errors);
});

test('archive requires a real date, reason and active destination or explicit termination', t => {
    const { add, check } = fixture(t);
    const record = target => page('已归档', '- **归档原因**：决策完成\n- **去向**：' + target + '\n\n历史记录');
    add('archive/2026-12-20-old.md', record('[规范](../architecture/taxonomy.md)'));
    add('archive/2026-12-21-end.md', record('终止'));
    assert.equal(check(), '');
    add('archive/2026-02-30-other.md', record('[旧方案](2026-12-20-old.md)').replace('归档原因', '说明'));
    const errors = check();
    for (const term of ['归档日期无效', '缺少归档原因', '归档去向']) assert.ok(errors.includes(term), errors);
});
