import { useCallback } from 'react';

import type { EditorSelection } from '@/components/Templates/TemplateEditor/helpers/types';
import useEditorStore from '@/components/Templates/TemplateEditor/hooks/useEditorStore';

/** `dispatch` and `select` without subscribing to the store (both stable). */
const useEditorDispatch = () => {
    const { dispatch } = useEditorStore();
    const select = useCallback((selection: EditorSelection) => dispatch({ type: 'ui/select', selection }), [dispatch]);
    return { dispatch, select };
};

export default useEditorDispatch;
