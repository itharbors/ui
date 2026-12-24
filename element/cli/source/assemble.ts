import type { BlueprintContract } from './types';

// Only consume the marked sections of our own generated Composition templates.
function section(code: string, open: string, close: string) {
    const start = code.indexOf(open);
    const end = code.indexOf(close, start + open.length);
    if (start < 0 || end < 0) throw new Error('Invalid Composition template. Rebuild the blueprint snapshots.');
    return code.slice(start + open.length, end).trim();
}

function instance(bp: BlueprintContract, index: number) {
    const body = section(bp.code, '<body>', '</body>');
    return body.replace(/ (id|name|for|aria-controls|aria-labelledby|aria-describedby)="([^"]+)"/g,
        (_, attr, value: string) => ` ${attr}="${value.replace(/\S+/g, ref => `bp${index}-${ref}`)}"`);
}

export function assembleBlueprints(catalog: BlueprintContract[], ids: string[], layout: unknown = 'stack', density: unknown = 'auto') {
    if (layout !== 'stack' && layout !== 'grid') throw new Error('Expected layout stack or grid.');
    if (!Array.isArray(ids) || !ids.length) throw new Error('Expected an ordered list of blueprint IDs.');
    const parts = ids.map(id => {
        const bp = catalog.find(item => item.id === id);
        if (!bp || bp.category !== 'Composition') throw new Error(`Expected a Composition blueprint. Received ${id}.`);
        if (typeof density !== 'string' || !bp.densities?.includes(density)) throw new Error('Invalid --density.');
        return bp;
    });
    const unique = [...new Set(parts)];
    const merge = (key: 'imports' | 'elements' | 'packages' | 'guardrails') =>
        [...new Set(unique.flatMap(bp => bp[key]))];
    const imports = merge('imports');
    const scripts = new Set(unique.map(bp => section(bp.code, '<script type="module" data-bind>', '</script>')));
    scripts.delete('');
    const styles = unique.map(bp => section(bp.code, '<style data-recipe>', '</style>'));
    const title = parts.map(bp => bp.titleZh).join(' · ');
    const head = parts[0].code.split('<style data-recipe>')[0].replace(/<title>.*?<\/title>/, () => `<title>${title}</title>`);
    const code = `${head}<style data-recipe>
${styles.join('\n')}
.ui-assembly > .ui-recipe { box-sizing: border-box; width: 100%; min-width: 0; margin-block: 0; }
</style>
<script type="module">
${imports.filter(line => !line.includes('.css')).join('\n')}
</script>
${[...scripts].map(script => `<script type="module">\n${script}\n</script>`).join('\n')}
</head>
<body>
<main class="ui-assembly ui-${layout}" data-ui-density="${density}">
${parts.map(instance).join('\n').replaceAll('data-ui-density="auto"', `data-ui-density="${density}"`)}
</main>
</body>
</html>`;
    return { ids, title, layout, density, imports, elements: merge('elements'), packages: merge('packages'),
        guardrails: merge('guardrails'), code };
}
