'use strict';

/**
 * 纯类与按需注册函数入口（顶层零 customElements.define 副作用，100% Tree-shakeable）
 */
export { TextElement, defineText } from './text/element';
export type { TextType, TextSize, TextWeight } from './text/element';

export { PanelElement, definePanel } from './panel/element';
export type { PanelPadding } from './panel/element';

export { DividerElement, defineDivider } from './divider/element';
export type { DividerOrientation } from './divider/element';

export { ButtonElement, defineButton } from './button/element';
export type { ButtonColor, ButtonVariant, ButtonSize, ButtonType } from './button/element';

export { InputElement, defineInput } from './input/element';
export type { InputType, InputValueDetail } from './input/element';

export { NumberElement, defineNumber, normalizeNumericValue } from './number/element';
export type { NumberValueDetail } from './number/element';

export { CheckboxElement, defineCheckbox } from './checkbox/element';
export type { CheckboxChangeDetail } from './checkbox/element';

export { SwitchElement, defineSwitch } from './switch/element';
export type { SwitchChangeDetail } from './switch/element';

export { PopupElement, definePopup, computePopupPosition } from './popup/element';
export type {
    PopupPlacement,
    PopupSyncWidth,
    RectLike,
    PopupPositionOptions,
    PopupPositionResult,
} from './popup/element';

export { SelectElement, defineSelect } from './select/element';
export type { SelectOption, SelectChangeDetail, SelectOpenChangedDetail } from './select/element';
