import { useCallback } from 'react';

import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';
import useEditorStore from '@/components/Templates/TemplateEditor/hooks/useEditorStore';

/** Whether the class ranges of a template are resolved into nested templates on the canvas, and how to ask for it. */
const useTemplateExpansion = (templateId: string) => {
    const { dispatch } = useEditorStore();
    const isExpanded = useEditorSelector(({ state }) => state.ui.expandAll || state.ui.expandedIds.includes(templateId));
    const expand = useCallback(() => dispatch({ type: 'ui/expand', id: templateId }), [dispatch, templateId]);
    return { isExpanded, expand };
};

export default useTemplateExpansion;
