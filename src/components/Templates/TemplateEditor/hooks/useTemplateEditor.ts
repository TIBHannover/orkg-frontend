import { useCallback } from 'react';

import type { EditorSelection } from '@/components/Templates/TemplateEditor/helpers/types';
import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';
import useEditorStore from '@/components/Templates/TemplateEditor/hooks/useEditorStore';
import type { EditorSnapshot } from '@/components/Templates/TemplateEditor/TemplateEditorProvider/editorStore';

const whole = (snapshot: EditorSnapshot) => snapshot;

/**
 * The whole editor store, re-rendering on every change. Components repeated per node or per
 * property row read their slice through `useTemplateDraft`, `usePropertyShape` or `useEditorSelector`.
 */
const useTemplateEditor = () => {
    const { dispatch } = useEditorStore();
    const { state, derived } = useEditorSelector(whole);

    const select = useCallback((selection: EditorSelection) => dispatch({ type: 'ui/select', selection }), [dispatch]);
    const { lockedIds } = derived;
    const isLocked = useCallback((id: string) => lockedIds.includes(id), [lockedIds]);

    return {
        state,
        dispatch,
        rootId: state.rootId,
        templates: state.templates,
        dirtyIds: derived.dirtyIds,
        isDirty: derived.dirtyIds.length > 0,
        issues: derived.issues,
        issuesByTemplate: derived.issuesByTemplate,
        selection: state.ui.selection,
        select,
        lockedIds,
        isLocked,
    };
};

export default useTemplateEditor;
