'use strict';

import '../index';
import { registerLine, registerNode, registerGraphOption } from '../manager';

function getAngle(x1: number, y1: number, x2: number, y2: number) {
    const deltaX = x2 - x1;
    const deltaY = y2 - y1;
    const angleRadians = Math.atan2(deltaY, deltaX);
    return (angleRadians * 180) / Math.PI;
}

registerGraphOption('flow-chart', {
    backgroundColor: '#1e1e1e',
    gridColor: 'rgba(255, 255, 255, 0.05)',
    gridSize: 40,
});

registerLine('flow-chart', 'curve', {
    template: /*svg*/`
        <path class="stroke" d=""></path>
        <path class="background" d=""></path>
        <polygon points=""></polygon>
    `,
    style: /*css*/`
        g[type="curve"] > path.stroke {
            fill: none;
            stroke: #fafafa;
            stroke-width: 1px;
            transition: stroke 0.2s;
        }
        g[type="curve"] > path.background {
            fill: none;
            stroke: transparent;
            stroke-width: 10px;
            cursor: pointer;
        }
        g[type="curve"] > polygon {
            fill: none;
            stroke: #fafafa;
            stroke-width: 1px;
        }
        g[type="curve"][selected] > path.stroke,
        g[type="curve"]:hover > path.stroke,
        g[type="curve"][selected] > polygon,
        g[type="curve"]:hover > polygon {
            stroke: var(--ui-color-primary, #1677ff);
        }
    `,
    updateSVGPath($g, _scale, info) {
        info.transform(
            !info.line.input.param ? 'shortest' : 'normal',
            !info.line.output.param ? 'shortest' : 'normal',
        );
        const angle = getAngle(info.x1, info.y1, info.x2, info.y2);

        const c1x = info.x2;
        const c1y = info.y2;
        const c2x = c1x + 6;
        const c2y = c1y - 10;
        const c3x = c1x - 6;
        const c3y = c1y - 10;

        const a = 10 * Math.cos(((180 - angle) * Math.PI) / 180);
        const b = 10 * Math.sin(((180 - angle) * Math.PI) / 180);

        const dStr = `M${info.x1},${info.y1} L${info.x2 + a},${info.y2 - b}`;
        const $paths = $g.querySelectorAll('path');
        $paths[0]?.setAttribute('d', dStr);
        $paths[1]?.setAttribute('d', dStr);

        const $polygon = $g.querySelector('polygon')!;
        $polygon.setAttribute('points', `${c1x},${c1y} ${c2x},${c2y} ${c3x},${c3y}`);
        $polygon.setAttribute('style', `transform-origin: ${c1x}px ${c1y}px; transform: rotate(${angle - 90}deg)`);
    },
});

// 流程图节点（使用安全的 textContent 渲染文本）
registerNode('flow-chart', 'node', {
    template: /*html*/`
      <section class="content"></section>
    `,
    style: /*css*/`
      :host {
        background: #2b2b30ee;
        border: 1px solid #4b4b55;
        border-radius: 6px;
        color: #f0f0f5;
        font-size: 13px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
        transition: box-shadow 0.2s, border-color 0.2s, background-color 0.2s;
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
      section {
        min-height: 20px;
        padding: 7px 14px;
        text-align: center;
        white-space: nowrap;
      }
    `,
    onInit() {
        this.bindDefaultMoveEvent();
    },
    onUpdate(details) {
        const $content = this.shadowRoot!.querySelector('.content');
        if ($content) {
            $content.textContent = details && details.label !== undefined ? String(details.label) : '';
        }
    },
});
