import type { XYPosition } from '@xyflow/react';
import { createContext, useContext } from 'react';

import type { LinkFrom } from '@/components/Templates/TemplateEditor/helpers/actions';
import type { EntityRef } from '@/components/Templates/TemplateEditor/helpers/types';

export type LinkDialogOptions = {
    /** Property whose range should point at the new/linked template. */
    linkFrom?: LinkFrom;
    /** Where to place the new node (flow coordinates). */
    position?: XYPosition;
    /** Class the new template should target (e.g. the property's current class range). */
    classHint?: EntityRef | null;
};

export type CanvasDialogs = {
    openNewTemplateDialog: (options?: LinkDialogOptions) => void;
    openExistingTemplateDialog: (options?: LinkDialogOptions) => void;
};

export const CanvasDialogsContext = createContext<CanvasDialogs | null>(null);

export const useCanvasDialogs = (): CanvasDialogs => {
    const context = useContext(CanvasDialogsContext);
    if (!context) {
        throw new Error('useCanvasDialogs must be used inside a TemplateWorkspace');
    }
    return context;
};
