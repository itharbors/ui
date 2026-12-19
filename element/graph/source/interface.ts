'use strict';

/**
 * 图序列化文件结构（供 exportGraph / importGraph 使用）
 */
export interface GraphInfo {
    /** 数据格式版本号（当前为 1） */
    version: number;
    /** 视口缩放比例 */
    scale: number;
    /** 视口平移偏移量（缺省为 { x: 0, y: 0 }） */
    offset?: { x: number; y: number };
    /** 图配置快照 */
    option: GraphOption;
    /** 节点字典 */
    nodes: { [uuid: string]: NodeInfo };
    /** 连线字典 */
    lines: { [uuid: string]: LineInfo };
}

/**
 * 图视口与交互配置
 */
export interface GraphOption {
    /** 画布背景色（默认回退 var(--ui-color-bg)） */
    backgroundColor?: string;
    /** 网格基准像素间距（默认 50，随 scale 缩放） */
    gridSize?: number;
    /** 网格线颜色（默认回退 var(--ui-color-grid)） */
    gridColor?: string;
    /** 是否在 (0, 0) 原点绘制圆点与十字基准轴（默认 false） */
    showOriginPoint?: boolean;
    /** 原点与十字轴颜色（默认回退 var(--ui-color-text-secondary)） */
    originPointColor?: string;
    /** 最小允许缩放比例（默认 0.2） */
    minScale?: number;
    /** 最大允许缩放比例（默认 3.0） */
    maxScale?: number;
    /** 拖拽节点时是否开启网格坐标吸附（默认 false） */
    snapToGrid?: boolean;
    /** 开启 snapToGrid 时的吸附步长（默认 10） */
    snapSize?: number;
}

/**
 * 节点数据模型
 */
export interface NodeInfo {
    /** 节点渲染类型（匹配 registerNode 的 nodeType） */
    type: string;
    /** 相对画布世界原点 (0,0) 的坐标 */
    position: { x: number; y: number };
    /** 传递给节点模板 onInit / onUpdate 的业务载荷 */
    details: { [key: string]: any };
}

/**
 * 连线数据模型
 */
export interface LineInfo {
    /** 连线渲染类型（'straight' | 'curve' | 'orthogonal' 或自定义类型） */
    type: string;
    /** 附加业务描述信息 */
    details: { [key: string]: any };
    /** 起始端连接锚点 */
    input: {
        node: string;
        param?: string;
        __fake?: NodeInfo;
    };
    /** 目标端连接锚点 */
    output: {
        node: string;
        param?: string;
        __fake?: NodeInfo;
    };
}

/**
 * 选中节点项信息
 */
export interface SelectNodeInfo {
    id: string;
    target: NodeInfo;
}

/**
 * 选中连线项信息
 */
export interface SelectLineInfo {
    id: string;
    target: LineInfo;
}

/**
 * 端口连线切线出射/进入朝向
 */
export type PathParamRole = 'up' | 'down' | 'left' | 'right' | 'all';
