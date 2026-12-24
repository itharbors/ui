export function mountLayers(root, bindPopup) {
    const disposers = [...root.querySelectorAll('v-popup')].map(el => bindPopup(el, el.dataset.kind));
    const menu = root.querySelector('[role="menu"]');
    function select(e) {
        const item = e.target.closest('[role="menuitem"]');
        if (item && !item.hasAttribute('aria-haspopup')) root.querySelector('output').textContent = item.textContent;
    }
    menu.addEventListener('click', select);
    return () => {
        menu.removeEventListener('click', select);
        disposers.forEach(dispose => dispose());
    };
}
