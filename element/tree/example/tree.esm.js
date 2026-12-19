'use strict';

function moveTreeNodes(roots, sourceIds, targetId, position) {
    const sourceSet = new Set(sourceIds);
    const extracted = [];

    function prune(list) {
        const kept = [];
        for (const item of list) {
            if (sourceSet.has(item.id)) {
                extracted.push(item);
                continue;
            }
            if (Array.isArray(item.children)) {
                item.children = prune(item.children);
            }
            kept.push(item);
        }
        return kept;
    }

    const nextRoots = prune(roots);
    if (extracted.length === 0) {
        return roots;
    }

    function insert(list) {
        const out = [];
        for (const item of list) {
            if (item.id === targetId) {
                if (position === 'before') {
                    out.push(...extracted, item);
                } else if (position === 'after') {
                    out.push(item, ...extracted);
                } else {
                    item.children = Array.isArray(item.children) ? item.children : [];
                    item.fold = false;
                    item.children.push(...extracted);
                    out.push(item);
                }
                continue;
            }
            if (Array.isArray(item.children)) {
                item.children = insert(item.children);
            }
            out.push(item);
        }
        return out;
    }

    return insert(nextRoots);
}

export function initTreeElement($tree, controls = {}) {
    let treeList = [
        {
            id: 'scene-root',
            name: 'MainScene',
            fold: false,
            children: [
                {
                    id: 'camera',
                    name: 'Camera <Perspective>',
                    fold: false,
                    children: [
                        { id: 'cam-post', name: 'PostProcessPipeline' },
                    ],
                },
                {
                    id: 'lighting',
                    name: 'LightingGroup',
                    fold: true,
                    children: [
                        { id: 'sun-light', name: 'DirectionalLight' },
                        { id: 'sky-probe', name: 'SkyReflectionProbe' },
                    ],
                },
                {
                    id: 'player',
                    name: 'PlayerController',
                    fold: false,
                    children: [
                        { id: 'mesh', name: 'SkinnedMeshRenderer' },
                        {
                            id: 'weapon-slot',
                            name: 'WeaponSocket',
                            fold: true,
                            children: [
                                { id: 'deep-blade', name: 'EnergyBlade_LOD0' },
                            ],
                        },
                    ],
                },
                {
                    id: 'locked-layer',
                    name: 'LockedSystemLayer (disabled)',
                    disabled: true,
                },
                {
                    id: 'lazy-assets',
                    name: 'StreamingAssets (lazy load on expand)',
                    fold: true,
                    isLeaf: false,
                },
            ],
        },
        {
            id: 'ui-canvas',
            name: 'UICanvas <Overlay>',
            fold: false,
            children: [
                { id: 'hud-hp', name: 'HealthBarWidget' },
                { id: 'hud-minimap', name: 'MinimapPanel' },
            ],
        },
    ];

    $tree.setTreeData(treeList);

    const appendLog = (msg) => {
        if (!controls.$log) {
            return;
        }
        const row = document.createElement('div');
        row.textContent = `[${new Date().toLocaleTimeString()}] ${msg}`;
        controls.$log.prepend(row);
    };

    $tree.addEventListener('selection-changed', (e) => {
        appendLog(`selection-changed: [${e.detail.selectedIds.join(', ')}]`);
    });

    $tree.addEventListener('fold-changed', (e) => {
        const { id, item, fold } = e.detail;
        appendLog(`fold-changed: ${id} -> fold=${fold}`);
        // 演示懒加载：首次展开 isLeaf=false 且无 children 的节点时动态填充子节点
        if (!fold && id === 'lazy-assets' && !Array.isArray(item.children)) {
            item.children = [
                { id: 'chunk-01', name: 'TerrainChunk_01.bin' },
                { id: 'chunk-02', name: 'TerrainChunk_02.bin' },
            ];
            $tree.setTreeData(treeList);
            appendLog('lazy-loaded 2 children under lazy-assets');
        }
    });

    $tree.addEventListener('item-drop', (e) => {
        const { sourceIds, targetId, position } = e.detail;
        appendLog(`item-drop: [${sourceIds.join(', ')}] -> ${position} ${targetId}`);
        treeList = moveTreeNodes(treeList, sourceIds, targetId, position);
        $tree.setTreeData(treeList);
    });

    if (controls.$filter) {
        controls.$filter.addEventListener('input', () => {
            $tree.setFilter(controls.$filter.value);
        });
    }

    if (controls.$mode) {
        controls.$mode.addEventListener('change', () => {
            $tree.setAttribute('selection-mode', controls.$mode.value);
        });
    }

    if (controls.$themeBtn) {
        let dark = false;
        controls.$themeBtn.addEventListener('click', () => {
            dark = !dark;
            document.documentElement.setAttribute('data-ui-theme', dark ? 'dark' : 'light');
            controls.$themeBtn.textContent = dark ? '切换亮色主题' : '切换暗色主题';
        });
    }

    if (controls.$scrollBtn) {
        controls.$scrollBtn.addEventListener('click', () => {
            $tree.scrollToItem('deep-blade');
            $tree.setSelectedIds(['deep-blade']);
            appendLog('scrollToItem("deep-blade")');
        });
    }
}
