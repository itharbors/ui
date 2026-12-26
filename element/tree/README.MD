# `@itharbors/ui-tree`

基于 `@itharbors/ui-core` 构建的高性能树形与列表 Web Components 组件（`<v-tree>` / `<v-tree-item>`），内置固定 DOM 池虚拟滚动、百万像素高度映射与自定义行模板机制。

## 快速示例

以下路径适用于仓库[本地预览服务](../../docs/tooling/preview.md)。

```html
<v-tree style="width: 320px; height: 360px;"></v-tree>

<script type="module">
    import '/tree/ui-tree.esm.js';

    const $tree = document.querySelector('v-tree');
    $tree.setTreeData([
        {
            name: 'Root',
            fold: false,
            children: [
                { name: 'Child A' },
                { name: 'Child B' },
            ],
        },
    ]);
</script>
```

完整交互示例请参见 [`./example/`](./example)（`tree.html`、`list.html`、`custom.html`）。

## 设计与规范文档（唯一设计源）

[文档总索引](../../docs/README.md)

本模块的数据模型、虚拟滚动算法与内部事件契约统一维护在仓库根 `docs/` 目录中：

- [`@itharbors/ui-tree` 树形视图设计规范](../../docs/components/tree.md)
