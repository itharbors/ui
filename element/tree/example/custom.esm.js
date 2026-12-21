'use strict';

export function initCustomElement($tree) {
    const treeList = [
        {
            name: 'EngineCore',
            fold: false,
            details: {},
            children: [
                {
                    name: 'RenderPipeline.ts',
                    fold: false,
                    details: {
                        color: 'green',
                        tag: 'Ready',
                    },
                    children: [],
                },
                {
                    name: 'PhysicsWorld.ts',
                    fold: false,
                    details: {
                        color: 'red',
                        tag: 'Hotfix',
                    },
                },
            ],
        },
        {
            name: 'EditorPlugins',
            fold: false,
            details: {},
            children: [
                {
                    name: 'ShaderGraphInspector.ts',
                    fold: false,
                    details: {
                        color: 'blue',
                        tag: 'Beta',
                    },
                },
            ],
        },
    ];

    $tree.setTreeData(treeList);

    $tree.registerStyle(/*css*/`
v-tree-item {
    display: flex;
    align-items: center;
    padding: 0 10px;
}
svg[ref=arrow] {
    margin-right: 6px;
    transition: transform 0.2s ease;
    color: var(--ui-color-text-secondary, #8c8c8c);
}
svg[ref=arrow][fold] {
    transform: rotate(-90deg);
}
svg[ref=arrow][hidden] {
    visibility: hidden;
}
span[ref=tab] {
    display: inline-block;
    padding-left: calc(var(--item-tab, 0) * 18px);
}
span[ref=name] {
    flex: 1;
}
span[ref=right] .badge {
    display: inline-block;
    padding: 1px 8px;
    border-radius: 10px;
    font-size: 11px;
    line-height: 16px;
    font-weight: 500;
    color: #fff;
}
v-tree-item[color=green] span[ref=right] .badge {
    background: #00b578;
}
v-tree-item[color=red] span[ref=right] .badge {
    background: #e34d59;
}
v-tree-item[color=blue] span[ref=right] .badge {
    background: #1677ff;
}
    `);

    $tree.registerUpdateItem(($item, data) => {
        const $name = $item.querySelector('[ref=name]');
        const $arrow = $item.querySelector('[ref=arrow]');
        const $right = $item.querySelector('[ref=right]');

        if ($name) {
            $name.textContent = data.name;
        }
        $item.style.setProperty('--item-tab', String(data.tab));

        if ($arrow) {
            if (data.fold) {
                $arrow.setAttribute('fold', '');
            } else {
                $arrow.removeAttribute('fold');
            }
            if (data.arrow) {
                $arrow.removeAttribute('hidden');
            } else {
                $arrow.setAttribute('hidden', '');
            }
        }

        const color = data.data?.details?.color;
        const tag = data.data?.details?.tag || color;
        if ($right) {
            $right.textContent = '';
            if (color) {
                const badge = document.createElement('span');
                badge.className = 'badge';
                badge.textContent = tag;
                $right.appendChild(badge);
                $item.setAttribute('color', color);
            } else {
                $item.removeAttribute('color');
            }
        }
    });
}
