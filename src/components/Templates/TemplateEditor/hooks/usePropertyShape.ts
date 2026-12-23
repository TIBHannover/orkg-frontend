import { useCallback, useMemo } from 'react';

import type { PropertyUpdatePatch } from '@/components/Templates/TemplateEditor/helpers/actions';
import type { ActionMeta, PropertyRange } from '@/components/Templates/TemplateEditor/helpers/types';
import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';
import useEditorStore from '@/components/Templates/TemplateEditor/hooks/useEditorStore';
import { NO_ISSUES } from '@/components/Templates/TemplateEditor/TemplateEditorProvider/editorStore';

/** Read and edit one property shape of a template draft, addressed by its client key. Re-renders only when that property changes. */
const usePropertyShape = (templateId: string, key: string) => {
    const { dispatch } = useEditorStore();
    const isEditMode = useEditorSelector(({ derived }) => derived.isEditMode);
    const property = useEditorSelector(({ derived }) => derived.propertyByKey.get(templateId)?.get(key));
    const templateIssues = useEditorSelector(({ derived }) => derived.issuesByTemplate[templateId] ?? NO_ISSUES);
    const locked = useEditorSelector(({ derived }) => derived.lockedIds.includes(templateId));

    const issues = useMemo(() => templateIssues.filter((issue) => issue.propertyKey === key), [templateIssues, key]);

    const update = useCallback(
        (patch: PropertyUpdatePatch, meta?: ActionMeta) => dispatch({ type: 'property/update', templateId, key, patch, meta }),
        [dispatch, templateId, key],
    );
    const setRange = useCallback(
        (range: PropertyRange) => dispatch({ type: 'property/setRange', templateId, key, range }),
        [dispatch, templateId, key],
    );

    return { property, issues, isLocked: locked, canEdit: isEditMode && !locked, update, setRange };
};

export default usePropertyShape;
