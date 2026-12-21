'use strict';

import type { GraphNodeElement } from './index';
import type { LineInfo, NodeInfo, SelectLineInfo, SelectNodeInfo } from '../interface';

// ---- Internal ShadowRoot Coordination Events ----

export interface SelectNodeDetail {
    target: GraphNodeElement;
    clearLines: boolean;
    clearNodes: boolean;
}

export interface UnselectNodeDetail {
    target: GraphNodeElement;
}

export interface ClearSelectNodeDetail {}

export interface MoveNodeDetail {
    node: GraphNodeElement;
    pointerEvent?: PointerEvent | MouseEvent;
}

export interface InterruptMoveNodeDetail {}

export interface ConnectNodeDetail {
    lineType: string;
    node: string;
    param?: string;
    paramDirection?: 'input' | 'output';
    details?: { [key: string]: any };
    pointerEvent?: PointerEvent | MouseEvent;
}

export interface InterruptConnectNodeDetail {}

export interface SelectLineDetail {
    target: SVGGElement;
    additive?: boolean;
}

export interface UnselectLineDetail {
    target: SVGGElement;
}

export interface ClearSelectLineDetail {}

// ---- Public Host (<v-graph>) Notification Events ----

export interface NodeAddedDetail {
    id: string;
    node: NodeInfo;
}

export interface NodeRemovedDetail {
    id: string;
    node: NodeInfo;
}

export interface NodeChangedDetail {
    id: string;
    node: NodeInfo;
}

export interface NodePositionChangedDetail {
    moveList: Array<{
        id: string;
        source: { x: number; y: number };
        target: { x: number; y: number };
    }>;
}

export interface NodeSelectedDetail {
    id: string;
    node: NodeInfo;
}

export interface NodeUnselectedDetail {
    id: string;
    node: NodeInfo;
}

export interface NodeConnectedDetail {
    line: LineInfo;
}

export interface LineAddedDetail {
    id: string;
    line: LineInfo;
}

export interface LineRemovedDetail {
    id: string;
    line: LineInfo;
}

export interface LineChangedDetail {
    id: string;
    line: LineInfo;
}

export interface LineSelectedDetail {
    id: string;
    line: LineInfo;
}

export interface LineUnselectedDetail {
    id: string;
    line: LineInfo;
}

export interface GraphSelectionChangedDetail {
    nodes: SelectNodeInfo[];
    lines: SelectLineInfo[];
}

export interface GraphDeleteRequestedDetail {
    nodes: SelectNodeInfo[];
    lines: SelectLineInfo[];
}
