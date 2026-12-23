import { useCallback } from 'react';

import type { EntityRef, PropertyRange } from '@/components/Templates/TemplateEditor/helpers/types';
import useEditorDispatch from '@/components/Templates/TemplateEditor/hooks/useEditorDispatch';
import { guid } from '@/utils';

export type AddPropertyOptions = { path?: EntityRef | null; range?: PropertyRange; index?: number };

/** Adds a property on a template. Shared by the node rows, the property tab, the context menu and predicate creation. */
const useCanvasCommands = () => {
    const { dispatch, select } = useEditorDispatch();

    /** Adds a property and selects it; returns its key, or null when the store refused (unknown or locked template). */
    const addProperty = useCallback(
        (templateId: string, { path, range, index }: AddPropertyOptions = {}) => {
            const key = guid();
            if (!dispatch({ type: 'property/add', templateId, key, path, range, index })) {
                return null;
            }
            select({ kind: 'property', templateId, key });
            return key;
        },
        [dispatch, select],
    );

    return { addProperty };
};

export default useCanvasCommands;
