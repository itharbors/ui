'use strict';

import {
    defineText,
    definePanel,
    defineDivider,
    defineButton,
    defineInput,
    defineNumber,
    defineCheckbox,
    defineSwitch,
    definePopup,
    defineSelect,
} from './pure';

export * from './pure';

export function defineAllPrimitives(): void {
    defineText();
    definePanel();
    defineDivider();
    defineButton();
    defineInput();
    defineNumber();
    defineCheckbox();
    defineSwitch();
    definePopup();
    defineSelect();
}

defineAllPrimitives();
