import { BaseElement } from './index';

/** Shared lifecycle for form-associated custom elements. */
export abstract class FormElement extends BaseElement {
    static get formAssociated() { return true; }
    protected internals = this.attachInternals?.();
    #reset?: () => void;
    protected syncControl?: () => void;
    #control?: HTMLElement;

    protected formResetCallback() { this.#reset?.(); }
    protected formDisabledCallback() { this.syncControl?.(); }

    protected get unavailable(): boolean {
        return this.hasAttribute('disabled') || !!this.matches?.(':disabled');
    }

    protected get locked(): boolean {
        return this.unavailable || this.hasAttribute('readonly');
    }

    protected bindControl(control: HTMLElement, sync: () => void, reset: () => void) {
        this.#control = control;
        this.syncControl = sync;
        this.#reset = reset;
        this.data.addAttributeListener('required', sync);
        if (control !== this) {
            this.addEventListener('click', e => {
                if (!this.unavailable && e.composedPath?.()[0] === this) control.focus();
            });
            const labels = this.internals?.labels;
            if (labels?.length && !this.hasAttribute('aria-label') && 'ariaLabelledByElements' in control)
                control.ariaLabelledByElements = Array.from(labels) as Element[];
        }
    }

    protected setFieldValue(value: string | number | null) {
        const f = this.internals;
        if (!f) return;
        f.setFormValue(value == null ? null : String(value));
        const required = this.hasAttribute('required');
        this.#control?.setAttribute('aria-required', String(required));
        if (required && (value == null || value === '')) {
            f.setValidity({ valueMissing: true }, 'Please complete this field.', this.#control === this ? undefined : this.#control);
        } else f.setValidity({});
    }

    protected bindText(input: HTMLInputElement, sync: () => void, reset: () => void) {
        const update = () => {
            input.disabled = this.unavailable;
            input.readOnly = this.hasAttribute('readonly');
            sync();
        };
        this.bindControl(input, update, reset);
        for (const key of ['disabled', 'readonly']) this.data.addAttributeListener(key, update);
        for (const key of ['placeholder', 'enterkeyhint', 'aria-label']) {
            this.data.addAttributeListener(key, value => {
                if (this.hasAttribute(key)) input.setAttribute(key, value);
                else input.removeAttribute(key);
            });
        }
        update();
    }

    /** Keep focus in the field while activating a clear button, stepper or list. */
    protected bindAction(target: HTMLElement, click?: (e: MouseEvent) => void) {
        target.addEventListener('pointerdown', e => e.preventDefault());
        if (click) target.addEventListener('click', click);
    }

    protected bindInput(input: HTMLInputElement, handle: (event: Event) => void) {
        input.addEventListener('input', event => {
            event.stopPropagation();
            handle(event);
        });
    }

    protected syncFocusable(target: HTMLElement, tab = '0') {
        const disabled = this.unavailable;
        const value = disabled ? '-1' : tab;
        if (target.getAttribute('tabindex') !== value) target.setAttribute('tabindex', value);
        if (disabled || target !== this) target.setAttribute('aria-disabled', String(disabled));
        else target.removeAttribute('aria-disabled');
    }

    protected bindKeys(control: HTMLElement, handle: (e: KeyboardEvent) => void) {
        control.addEventListener('keydown', e => {
            if (!e.isComposing && e.keyCode !== 229 && !e.defaultPrevented && !this.unavailable) handle(e);
        });
    }

    protected bindFocus(control: HTMLElement, start?: () => void, end?: (e: Event) => void) {
        control.addEventListener('focus', () => {
            if (this.unavailable) return;
            start?.();
            this.reflectState('focused', true);
        });
        control.addEventListener('blur', e => {
            this.reflectState('focused', false);
            if (!this.locked) end?.(e);
        });
    }

    protected bindToggle(role: 'checkbox' | 'switch', sync: () => void, activate: () => void) {
        if (!this.hasAttribute('role')) this.setAttribute('role', role);
        const initial = ['checked', 'indeterminate'].map(a => this.hasAttribute(a));
        this.bindControl(this, sync, () => {
            this.reflectState('checked', initial[0]);
            this.reflectState('indeterminate', initial[1]);
            sync();
        });
        for (const a of ['checked', 'indeterminate', 'disabled', 'value']) this.data.addAttributeListener(a, sync);
        this.bindFocus(this);
        this.addEventListener('click', e => {
            if (this.unavailable) e.preventDefault();
            else if (!e.defaultPrevented) {
                // A wrapping label can forward this very click back to its own control.
                if (this.closest('label')?.control === this) e.preventDefault();
                if (e.composedPath?.()[0] === this) this.focus();
                activate();
            }
        });
        this.bindKeys(this, e => {
            if (e.key === ' ' || (role === 'switch' && e.key === 'Enter')) {
                e.preventDefault();
                if (!e.repeat) activate();
            }
        });
        sync();
    }
}
