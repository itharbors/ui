'use strict';

import '../index';
import { registerLine, registerNode, registerGraphOption } from '../manager';

function getAngle(x1: number, y1: number, x2: number, y2: number) {
    const deltaX = x2 - x1;
    const deltaY = y2 - y1;
    const angleRadians = Math.atan2(deltaY, deltaX);
    return (angleRadians * 180) / Math.PI;
}

registerGraphOption('class-diagram', {
    backgroundColor: '#1e1e1e',
    gridColor: 'rgba(255, 255, 255, 0.05)',
    gridSize: 40,
});

function createUMLArrowLine(
    lineType: string,
    options: { dashed?: boolean; filled?: boolean; diamond?: boolean; tipLength: number },
) {
    const { dashed = false, filled = false, diamond = false, tipLength } = options;
    return {
        template: /*svg*/`
            <path class="stroke" d=""></path>
            <path class="background" d=""></path>
            <polygon points=""></polygon>
        `,
        style: /*css*/`
            g[type="${lineType}"] > path.stroke {
                fill: none;
                stroke: #fafafa;
                stroke-width: 1px;
                ${dashed ? 'stroke-dasharray: 5, 5;' : ''}
            }
            g[type="${lineType}"] > path.background {
                fill: none;
                stroke: transparent;
                stroke-width: 10px;
                cursor: pointer;
            }
            g[type="${lineType}"] > polygon {
                fill: ${filled ? '#fafafa' : 'none'};
                stroke: ${filled ? 'none' : '#fafafa'};
                stroke-width: 1px;
            }
            g[type="${lineType}"][selected] > path.stroke,
            g[type="${lineType}"]:hover > path.stroke {
                stroke: var(--ui-color-primary, #1677ff);
            }
        `,
        updateSVGPath($g: SVGGElement, _scale: number, info: any) {
            info.transform(
                !info.line.input.param ? 'shortest' : 'normal',
                !info.line.output.param ? 'shortest' : 'normal',
            );
            const angle = getAngle(info.x1, info.y1, info.x2, info.y2);

            const a = tipLength * Math.cos(((180 - angle) * Math.PI) / 180);
            const b = tipLength * Math.sin(((180 - angle) * Math.PI) / 180);

            const dStr = `M${info.x1},${info.y1} L${info.x2 + a},${info.y2 - b}`;
            const $paths = $g.querySelectorAll('path');
            $paths[0]?.setAttribute('d', dStr);
            $paths[1]?.setAttribute('d', dStr);

            const c1x = info.x2;
            const c1y = info.y2;
            const c2x = c1x + 6;
            const c2y = c1y - 10;
            const c3x = c1x - 6;
            const c3y = c1y - 10;

            let points: string;
            if (diamond) {
                points = `${c1x},${c1y} ${c2x},${c2y} ${c1x},${c1y - 20} ${c3x},${c3y}`;
            } else if (filled) {
                points = `${c1x},${c1y} ${c2x},${c2y} ${c1x},${c1y - 6} ${c3x},${c3y}`;
            } else {
                points = `${c1x},${c1y} ${c2x},${c2y} ${c3x},${c3y}`;
            }

            const $polygon = $g.querySelector('polygon')!;
            $polygon.setAttribute('points', points);
            $polygon.setAttribute(
                'style',
                `transform-origin: ${c1x}px ${c1y}px; transform: rotate(${angle - 90}deg)`,
            );
        },
    };
}

registerLine('class-diagram', 'inheritance', createUMLArrowLine('inheritance', { tipLength: 10 }));
registerLine('class-diagram', 'realization', createUMLArrowLine('realization', { dashed: true, tipLength: 10 }));
registerLine('class-diagram', 'association', createUMLArrowLine('association', { filled: true, tipLength: 6 }));
registerLine('class-diagram', 'aggregation', createUMLArrowLine('aggregation', { diamond: true, tipLength: 20 }));
registerLine('class-diagram', 'composition', createUMLArrowLine('composition', { diamond: true, filled: true, tipLength: 20 }));
registerLine('class-diagram', 'dependency', createUMLArrowLine('dependency', { dashed: true, filled: true, tipLength: 6 }));

// UML 类图节点（全程使用 textContent 安全渲染泛型签名如 Map<string, Node>）
registerNode('class-diagram', 'class-node', {
    template: /*html*/`
        <header class="class-name"></header>
        <section class="property"></section>
        <section class="function"></section>

        <div class="menu" hidden>
            <div>Inheritance</div>
            <div>Realization</div>
            <div>Association</div>
            <div>Aggregation</div>
            <div>Composition</div>
            <div>Dependency</div>
        </div>
    `,
    style: /*css*/`
        :host {
            background: #27272cee;
            border: 1px solid #484852;
            border-radius: 6px;
            color: #e4e4e7;
            font-size: 12px;
            box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
            transition: box-shadow 0.2s, border-color 0.2s;
            white-space: nowrap;
            user-select: none;
            cursor: grab;
        }
        :host(:hover) {
            border-color: #69b1ff;
        }
        :host([selected]) {
            border-color: #1677ff;
            box-shadow: 0 0 0 2px rgba(22, 119, 255, 0.35), 0 6px 16px rgba(0, 0, 0, 0.45);
        }
        header {
            background: #1765ad;
            color: #ffffff;
            font-weight: 600;
            border-radius: 5px 5px 0 0;
            padding: 5px 12px;
            text-align: center;
        }
        :host header:only-child,
        header {
            border-radius: 5px;
        }
        section {
            border-top: 1px solid #3f3f46;
            padding: 5px 0;
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-size: 11px;
            color: #d4d4d8;
        }
        section:empty {
            display: none;
        }
        section > div {
            padding: 2px 12px;
        }
        .menu {
            position: absolute;
            left: 100%;
            top: 0;
            margin-left: 6px;
            background: #1f1f24;
            border: 1px solid #52525b;
            border-radius: 6px;
            box-shadow: 0 6px 20px rgba(0, 0, 0, 0.5);
            z-index: 20;
            overflow: hidden;
        }
        .menu > div {
            padding: 6px 12px;
            border-bottom: 1px solid #32323a;
            cursor: pointer;
            transition: background-color 0.15s;
        }
        .menu > div:hover {
            background: #1677ff;
            color: #ffffff;
        }
        .menu > div:last-child {
            border: none;
        }
    `,
    onInit() {
        const $menu = this.shadowRoot!.querySelector('.menu') as HTMLElement;

        this.addEventListener('pointerdown', (event: PointerEvent) => {
            event.stopPropagation();
            event.preventDefault();

            if (event.button === 0) {
                if (this.hasConnect()) {
                    this.startConnect('', undefined, undefined, undefined, event);
                    return;
                }
                const additive = Boolean(event.metaKey || event.ctrlKey);
                if (!this.hasAttribute('selected')) {
                    this.select({ clearLines: !additive, clearNodes: !additive });
                }
                this.startMove(event);
                return;
            }

            if (this.hasConnect()) {
                this.startConnect('', undefined, undefined, undefined, event);
                return;
            }

            $menu.removeAttribute('hidden');
            const closeMenu = () => {
                $menu.setAttribute('hidden', '');
                if (typeof document !== 'undefined') {
                    document.removeEventListener('pointerdown', closeMenu, true);
                }
            };
            if (typeof document !== 'undefined') {
                document.addEventListener('pointerdown', closeMenu, true);
            }
        });

        $menu.addEventListener('pointerdown', (event: PointerEvent) => {
            event.stopPropagation();
            event.preventDefault();
            const type = ((event.target as HTMLElement)?.textContent || '').trim().toLowerCase();
            $menu.setAttribute('hidden', '');
            if (type) {
                this.startConnect(type, undefined, undefined, undefined, event);
            }
        });
    },
    onUpdate(details) {
        const $header = this.shadowRoot!.querySelector('.class-name');
        if ($header) {
            $header.textContent = details && details.name !== undefined ? String(details.name) : '';
        }

        const renderSectionList = (selector: string, list: unknown) => {
            const $container = this.shadowRoot!.querySelector(selector);
            if (!$container) {
                return;
            }
            if (typeof $container.replaceChildren === 'function') {
                $container.replaceChildren();
            } else {
                $container.textContent = '';
            }
            if (!Array.isArray(list)) {
                return;
            }
            for (const item of list) {
                const row = document.createElement('div');
                row.textContent = String(item ?? '');
                $container.appendChild(row);
            }
        };

        renderSectionList('.property', details?.property);
        renderSectionList('.function', details?.function);
    },
});
