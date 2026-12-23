import { useCallback } from 'react';

import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';
import useEditorStore from '@/components/Templates/TemplateEditor/hooks/useEditorStore';

const useEditorHistory = () => {
    const { dispatch } = useEditorStore();
    const canUndo = useEditorSelector(({ state }) => state.history.past.length > 0);
    const canRedo = useEditorSelector(({ state }) => state.history.future.length > 0);

    const undo = useCallback(() => dispatch({ type: 'history/undo' }), [dispatch]);
    const redo = useCallback(() => dispatch({ type: 'history/redo' }), [dispatch]);

    return { canUndo, canRedo, undo, redo };
};

export default useEditorHistory;
