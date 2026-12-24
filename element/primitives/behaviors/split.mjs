const splits = new WeakMap();
export function bindSplit(handle, initial = 40, options = {}) {
    splits.get(handle)?.();
    const group = handle.parentElement;
    const {
        min = 15, max = 85, step = 2, fastStep = 10, reset = initial,
        unit = '%', property = '--split', precision = 0, onChange,
    } = options;
    const previous = group.style.getPropertyValue(property);
    const priority = group.style.getPropertyPriority(property);
    const vertical = (handle.getAttribute('orientation') ?? handle.getAttribute('aria-orientation')) === 'vertical';
    const coordinate = vertical ? 'clientX' : 'clientY';
    const size = vertical ? 'offsetWidth' : 'offsetHeight';
    const direction = vertical && getComputedStyle(group).direction === 'rtl' ? -1 : 1;
    const controller = new AbortController();
    const listen = (event, fn) => handle.addEventListener(event, fn, { signal: controller.signal });
    let value, drag;
    function set(next) {
        const bounded = Math.max(min, Math.min(max, Number(next.toFixed(precision))));
        if (bounded === value) return;
        const notify = value !== undefined;
        value = bounded;
        group.style.setProperty(property, value + unit);
        handle.setAttribute('aria-valuenow', String(value));
        if (notify) onChange?.(value);
    }
    handle.tabIndex = 0;
    handle.setAttribute('aria-valuemin', String(min));
    handle.setAttribute('aria-valuemax', String(max));
    set(initial);
    listen('pointerdown', e => {
        if (drag || e.button !== 0) return;
        handle.setAttribute('data-resizing', '');
        handle.setPointerCapture(e.pointerId);
        drag = { id: e.pointerId, start: e[coordinate], value };
    });
    listen('pointermove', e => {
        if (drag?.id !== e.pointerId) return;
        const scale = unit === 'px' ? 1 : group[size] ? 100 / group[size] : 0;
        set(drag.value + direction * (e[coordinate] - drag.start) * scale);
    });
    function stop() {
        if (drag && handle.hasPointerCapture(drag.id)) handle.releasePointerCapture(drag.id);
        handle.removeAttribute('data-resizing');
        drag = null;
    }
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        listen(event, e => { if (drag?.id === e.pointerId) stop(); });
    }
    listen('dblclick', () => set(reset));
    listen('keydown', e => {
        const keys = vertical ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
        const delta = e.shiftKey ? fastStep : step;
        if (keys.includes(e.key)) set(value + direction * (keys.indexOf(e.key) ? delta : -delta));
        else if (e.key === 'Home') set(min);
        else if (e.key === 'End') set(max);
        else if (e.key === 'Enter') set(reset);
        else return;
        e.preventDefault();
    });
    function dispose() {
        if (splits.get(handle) !== dispose) return;
        stop();
        controller.abort();
        group.style.setProperty(property, previous, priority);
        splits.delete(handle);
    }
    splits.set(handle, dispose);
    return dispose;
}
