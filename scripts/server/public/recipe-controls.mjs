export function mountControls(root, bindRovingFocus, bindToggle) {
    const cleanup = [];
    for (const list of root.querySelectorAll('[role=tablist]')) {
        const panels = list.parentElement.querySelectorAll(':scope > [role=tabpanel]');
        const binding = bindRovingFocus(list, {
            onMove(active) {
                for (const tab of list.children) tab.setAttribute('aria-selected', String(tab === active));
                for (const panel of panels) panel.hidden = panel.id !== active.getAttribute('aria-controls');
            },
        });
        cleanup.push(binding.dispose);
    }
    for (const toolbar of root.querySelectorAll('[role=toolbar]')) {
        const sample = toolbar.nextElementSibling;
        cleanup.push(bindRovingFocus(toolbar).dispose);
        for (const button of toolbar.querySelectorAll(':scope > button[data-format]')) {
            const update = pressed => sample.classList.toggle(button.dataset.format, pressed);
            update(button.getAttribute('aria-pressed') === 'true');
            cleanup.push(bindToggle(button, { onChange: update }));
        }
    }
    return () => cleanup.forEach(dispose => dispose());
}
