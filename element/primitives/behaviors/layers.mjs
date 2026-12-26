// All bindings in a document agree on the owner at the start of an interaction.
// Closing the top layer must not give its parent the same pointer or Escape.
const layerStacks = new WeakMap();
const eventOwners = new WeakMap();
export function layerFor(node) {
    const doc = node.ownerDocument;
    const stack = layerStacks.get(doc) ?? [];
    layerStacks.set(doc, stack);
    const layer = {
        show() {
            if (!stack.includes(layer)) stack.push(layer);
        },
        hide() {
            const index = stack.indexOf(layer);
            if (index >= 0) stack.splice(index, 1);
        },
        top(event) {
            if (!event) return stack.at(-1) === layer;
            if (!eventOwners.has(event)) {
                const active = node.getRootNode().activeElement;
                // v-select manages its own Escape and document pointerdown.
                eventOwners.set(event, active?.matches('v-select[open]') ? null : stack.at(-1));
            }
            return eventOwners.get(event) === layer;
        },
        escape(event) {
            if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing ||
                event.keyCode === 229 || !layer.top(event)) return false;
            event.preventDefault();
            event.stopPropagation();
            return !event.repeat;
        },
    };
    return layer;
}
