'use strict';

import { PopupElement, definePopup, computePopupPosition } from './element';
export type {
    PopupPlacement,
    PopupSyncWidth,
    RectLike,
    PopupPositionOptions,
    PopupPositionResult,
} from './element';

definePopup();

export { PopupElement, definePopup, computePopupPosition };
