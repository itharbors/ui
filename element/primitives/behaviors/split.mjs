const splits = new WeakMap();
export function bindSplit(handle, initial = 40) {
    splits.get(handle)?.();
    const group = handle.parentElement;
    const vertical = handle.getAttribute('orientation') === 'vertical';
    const coordinate = vertical ? 'clientX' : 'clientY';
    const size = vertical ? 'offsetWidth' : 'offsetHeight';
    const direction = vertical && getComputedStyle(group).direction === 'rtl' ? -1 : 1;
    const controller = new AbortController();
    const listen = (event, fn) => handle.addEventListener(event, fn, { signal: controller.signal });
    let value, drag;
    function set(percent) {
        value = Math.max(15, Math.min(85, Math.round(percent)));
        group.style.setProperty('--split', value + '%');
        handle.setAttribute('aria-valuenow', String(value));
    }
    handle.tabIndex = 0;
    handle.setAttribute('aria-valuemin', '15');
    handle.setAttribute('aria-valuemax', '85');
    set(initial);
    listen('pointerdown', e => {
        if (drag || e.button !== 0) return;
        handle.setPointerCapture(e.pointerId);
        drag = { id: e.pointerId, start: e[coordinate], value };
    });
    listen('pointermove', e => {
        if (drag?.id !== e.pointerId || !group[size]) return;
        set(drag.value + direction * (e[coordinate] - drag.start) * 100 / group[size]);
    });
    function stop() {
        if (drag && handle.hasPointerCapture(drag.id)) handle.releasePointerCapture(drag.id);
        drag = null;
    }
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        listen(event, e => { if (drag?.id === e.pointerId) stop(); });
    }
    listen('dblclick', () => set(initial));
    listen('keydown', e => {
        const keys = vertical ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
        const delta = e.shiftKey ? 10 : 2;
        if (keys.includes(e.key)) set(value + direction * (keys.indexOf(e.key) ? delta : -delta));
        else if (e.key === 'Home') set(15);
        else if (e.key === 'End') set(85);
        else if (e.key === 'Enter') set(initial);
        else return;
        e.preventDefault();
    });
    function dispose() {
        stop();
        controller.abort();
        if (splits.get(handle) === dispose) splits.delete(handle);
    }
    splits.set(handle, dispose);
    return dispose;
}
