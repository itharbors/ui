'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { posix } = path;

const INDEX = 'docs/README.md';
const READMES = ['README.md', 'README.zh-CN.md'];
const AGENTS = 'AGENTS.md';
const IMAGE = /\.(?:png|jpe?g|gif|webp|svg|avif|ico)$/i;
const isMarkdown = file => /\.md$/i.test(file);

// Parse the repository's Markdown conventions, keeping source line numbers for diagnostics.
function parse(source, report) {
    const anchors = new Set();
    const links = [];
    const definitions = new Map();
    let fence;
    const lines = source.replace(/<!--[\s\S]*?-->/g, s => s.replace(/[^\n]/g, ' ')).split(/\r?\n/).map(line => {
        const marker = line.match(/^\s*(`{3,}|~{3,})/)?.[1];
        if (fence) {
            if (marker?.startsWith(fence) && marker === line.trim()) fence = null;
            return '';
        }
        if (marker) {
            fence = marker;
            return '';
        }
        const heading = line.match(/^ {0,3}#{1,6}\s+(.+?)\s*#*\s*$/)?.[1];
        if (heading) {
            const base = heading.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').toLowerCase()
                .replace(/[^\p{L}\p{N}\p{M}_ -]/gu, '').replaceAll(' ', '-');
            let slug = base;
            for (let n = 1; anchors.has(slug); n++) slug = base + '-' + n;
            anchors.add(slug);
        }
        const text = line.replace(/(`+).*?\1/g, 'code');
        for (const m of text.matchAll(/<\w+\b[^>]*?\s(?:id|name)=["']([^"']+)["']/gi)) anchors.add(m[1]);
        const def = text.match(/^ {0,3}\[([^\]]+)\]:\s*(?:<([^>]+)>|(\S+))/);
        if (def) definitions.set(def[1].toLowerCase(), def[2] || def[3]);
        return text;
    });
    if (fence) report(lines.length, '代码围栏未闭合');
    lines.forEach((line, i) => {
        const add = (url, image) => links.push({ url, image, line: i + 1 });
        // Resolve images first so [![badge](image)](link) checks both destinations.
        const inline = /(!?)\[[^\[\]]*\]\(\s*(?:<([^>]+)>|((?:[^\s()]|\([^()]*\))*))(?:\s+["'][^"']*["'])?\s*\)/g;
        const plain = line.replace(inline, (match, image, quoted, url) => {
            if (!image) return match;
            add(quoted || url, true);
            return 'image';
        });
        for (const m of plain.matchAll(inline)) {
            add(m[2] || m[3], false);
        }
        for (const m of line.matchAll(/(!?)\[([^\]]+)\]\[([^\]]*)\]/g)) {
            const id = (m[3] || m[2]).toLowerCase();
            if (definitions.has(id)) add(definitions.get(id), !!m[1]);
            else report(i + 1, '未定义引用 ' + id);
        }
        for (const m of line.matchAll(/<(a|img)\s[^>]*?\b(?:href|src)\s*=\s*["']([^"']*)["']/gi)) {
            add(m[2], m[1].toLowerCase() === 'img');
        }
    });
    return { anchors, links, lines };
}

function checkDocs(root) {
    const errors = [];
    const pages = new Map();
    const packages = [];
    const images = new Set();
    const report = (file, line, message) => errors.push(file + ':' + line + ' ' + message);
    const disk = file => path.join(root, file);
    const entries = dir => fs.readdirSync(disk(dir), { withFileTypes: true });
    // Check spelling even on a case-insensitive checkout. Never follow a link out of the repo.
    function stat(file) {
        if (posix.isAbsolute(file) || file.includes('\\') || file.split('/').includes('..')) return;
        let dir = '.';
        for (const segment of file.split('/')) {
            if (!fs.readdirSync(disk(dir)).includes(segment)) return;
            dir = posix.join(dir, segment);
            const info = fs.lstatSync(disk(dir));
            if (info.isSymbolicLink() || (!info.isDirectory() && dir !== file)) return;
        }
        return fs.statSync(disk(file));
    }
    function read(file) {
        if (!stat(file)?.isFile()) {
            report(file, 1, '缺少入口文件');
            return;
        }
        const page = parse(fs.readFileSync(disk(file), 'utf8'), (line, msg) => report(file, line, msg));
        pages.set(file, page);
    }
    function walk(dir) {
        for (const entry of entries(dir)) {
            const file = dir + '/' + entry.name;
            if (entry.isDirectory()) walk(file);
            else if (isMarkdown(file)) read(file);
            else if (IMAGE.test(file)) images.add(file);
        }
    }
    [...READMES, AGENTS].forEach(read);
    if (stat('docs')?.isDirectory()) walk('docs');
    if (!pages.has(INDEX)) report(INDEX, 1, '缺少总索引');
    const workspaces = stat('element')?.isDirectory() ? entries('element') : [];
    if (!workspaces.length) report('element', 1, '缺少工作区目录');
    for (const entry of workspaces) {
        const dir = 'element/' + entry.name;
        if (!entry.isDirectory() || !stat(dir + '/package.json')?.isFile()) continue;
        const names = entries(dir).filter(e => /^README\.md$/i.test(e.name));
        if (names.length !== 1) report(dir, 1, '子包需要唯一 README');
        if (stat(dir + '/design')?.isDirectory()) report(dir, 1, '子包设计归入 docs/');
        for (const { name } of names) {
            packages.push(dir + '/' + name);
            read(dir + '/' + name);
        }
    }

    for (const [file, page] of pages) {
        for (const link of page.links) {
            const { url, image, line } = link;
            if (/^(?:[a-z][\w+.-]*:|\/\/)/i.test(url)) continue;
            let target, anchor;
            try {
                const [pathname, hash = ''] = url.split(/#(.*)/s);
                const dest = decodeURIComponent(pathname.split('?')[0]);
                target = dest ? posix.join(posix.dirname(file), dest).replace(/\/$/, '') : file;
                anchor = decodeURIComponent(hash);
            } catch {
                report(file, line, '无效 URL 编码 ' + url);
                continue;
            }
            const info = stat(target);
            const fail = msg => report(file, line, msg + ' ' + url);
            if (!url || url.startsWith('/') || !info) fail(image ? '无效图片' : '无效相对链接');
            else if (image && (!info.isFile() || !IMAGE.test(target) || !info.size)) fail('无效图片');
            else if (anchor && !hasAnchor(target, anchor, info)) fail('锚点不存在');
            else if (image) images.delete(target);
            else link.target = target;
        }
    }

    function hasAnchor(file, anchor, info) {
        if (pages.has(file)) return pages.get(file).anchors.has(anchor);
        const range = anchor.match(/^L([1-9]\d*)(?:-L([1-9]\d*))?$/);
        if (!range || !info.isFile() || IMAGE.test(file)) return false;
        const last = Number(range[2] || range[1]);
        return last >= Number(range[1]) && last <= fs.readFileSync(disk(file), 'utf8').trimEnd().split('\n').length;
    }
    const outgoing = file => pages.get(file)?.links.filter(l => l.target) || [];
    function requireLinks(file, targets) {
        const found = new Set(outgoing(file).map(l => l.target));
        for (const target of targets) if (!found.has(target)) report(file, 1, '缺少入口 ' + target);
    }
    const index = outgoing(INDEX);
    for (const file of READMES) {
        const other = READMES.find(name => name !== file);
        const shared = outgoing(other).map(l => l.target).filter(target => target.startsWith('docs/'));
        requireLinks(file, new Set([INDEX, other, AGENTS, ...shared]));
    }
    requireLinks(AGENTS, [INDEX, 'docs/architecture/composition.md', 'docs/architecture/taxonomy.md',
        'docs/architecture/styling-contract.md']);
    for (const file of packages) {
        const rows = index.filter(l => l.target === file);
        const owners = index.filter(l => l.line === rows[0]?.line && pages.get(l.target)?.lines[2] === '- **设计状态**：现行');
        if (rows.length !== 1 || !owners.length) report(INDEX, rows[0]?.line || 1, '缺少唯一子包归属行 ' + file);
        requireLinks(file, [INDEX, ...owners.map(l => l.target)]);
    }

    const reachable = new Set([INDEX]);
    for (const file of reachable) {
        for (const { target } of outgoing(file)) if (target.startsWith('docs/') && pages.has(target)) reachable.add(target);
    }
    for (const [file, { lines }] of pages) {
        if (!file.startsWith('docs/') || file === INDEX) continue;
        if (!reachable.has(file)) report(file, 1, '从总索引不可达');
        if (index.filter(l => l.target === file).length !== 1) report(file, 1, '总索引必须直接收录一次');
        const [, section, name] = file.split('/');
        if (!/^docs\/(architecture|components|tooling|guides|roadmap|archive)\/[a-z0-9]+(?:-[a-z0-9]+)*\.md$/.test(file)) {
            report(file, 1, '分区或文件命名不符合约定');
        }
        let status = '现行';
        if (section === 'archive') status = '已归档';
        if (section === 'roadmap') status = name === 'evolution.md' ? '规划' : '提案';
        if (!/^# \S/.test(lines[0]) || !lines.slice(4).some(s => s.trim() && !/^(?:#|---|- \*\*(?:归档原因|去向)\*\*)/.test(s))) {
            report(file, 1, '缺少一级标题或正文');
        }
        if (lines[2] !== '- **设计状态**：' + status || lines.filter(s => s.startsWith('- **设计状态**：')).length !== 1) {
            report(file, 3, '设计状态应为' + status);
        }
        if (!/^- \*\*归属\*\*：\S/.test(lines[3] || '')) report(file, 4, '缺少归属');
        if (section === 'archive') {
            const date = name.slice(0, 10);
            if (!/^\d{4}-\d\d-\d\d-[a-z]/.test(name) || !Number.isFinite(Date.parse(date)) ||
                new Date(date).toISOString().slice(0, 10) !== date) report(file, 1, '归档日期无效');
            if (!lines.some(s => /^- \*\*归档原因\*\*：\S/.test(s))) report(file, 1, '缺少归档原因');
            const dest = lines.findIndex(s => s.startsWith('- **去向**：'));
            if (lines[dest] !== '- **去向**：终止' && !outgoing(file).some(l =>
                l.line === dest + 1 && pages.get(l.target)?.lines[2] === '- **设计状态**：现行')) {
                report(file, 1, '归档去向必须链接现行主文档或写明终止');
            }
        }
    }
    for (const file of images) report(file, 1, '图片未被引用');
    return { errors, pages: pages.size, packages: packages.length };
}

module.exports = { checkDocs };
if (require.main === module) {
    const { errors, pages, packages } = checkDocs(path.resolve(__dirname, '..'));
    if (errors.length) {
        console.error(errors.join('\n'));
        process.exitCode = 1;
    } else console.log('文档检查通过，共 ' + pages + ' 页，' + packages + ' 个子包。');
}
